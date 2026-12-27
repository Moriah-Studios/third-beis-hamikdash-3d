/**
 * French (`fr`) overlay for the 6 guided tours.
 * Translated directly from canonical English `GUIDED_TOURS` in `src/data/guidedTours.ts`.
 * Formal `vous`, typographic apostrophes (`’`), French guillemets (`« … »`),
 * French punctuation spacing, consistent Torah terminology, reverent Divine Names only.
 */
import type { LocaleTourOverlay } from './types';

export const FR_TOURS: Readonly<Record<string, LocaleTourOverlay>> = {
  first_visit: {
    title: 'Première visite : du Har HaBayith au Dévir',
    subtitle: 'Entrez par les portes méridionales du Second Temple jusqu’au Kodesh HaKodachim.',
    stops: {
      visit_overview: {
        title: 'Har HaBayith',
        concise: 'Bienvenue ! Voici le Har HaBayith, la montagne où s’élevait le Beith HaMikdach. Le haut édifice blanc est la Maison d’Hachem. Elle est large à l’avant et étroite à l’arrière, comme un lion. Nous partirons des portes pour aller jusqu’à la salle la plus sainte. Êtes-vous prêt ?',
        full: 'Bienvenue sur le Har HaBayith, le mont du Temple à Jérusalem. Voici le Second Beith HaMikdach après qu’Hérode l’eut reconstruit, la Maison que la Michna Midoth décrit coudée par coudée. Dans ce modèle, une coudée mesure environ quarante-huit centimètres. Le Mont sacré est un carré de cinq cents coudées de côté. La plus grande partie de son espace ouvert se trouve au sud. Vient ensuite l’est, puis le nord, et la plus petite partie est à l’ouest. Observez comment la sainteté s’élève degré par degré. D’abord vient le Mont lui-même, puis le ‘Héil. Après lui viennent l’Ezrat Nachim, le parvis d’Israël et le parvis des Kohanim. En dernier viennent le Héikhal et le Kodesh HaKodachim. Nous suivrons ce même chemin, des portes méridionales jusqu’à la salle la plus intérieure. Le haut édifice blanc est la Maison. Elle est large à l’avant et étroite à l’arrière, et la Michna la compare à un lion.',
      },
      visit_southern_gates: {
        title: 'Les marches du Sud et le parvis extérieur',
        concise: 'Des gens venaient ici de toutes les régions du pays. Ils montaient ces larges marches et entraient par les portes de ‘Houlda. Ils retiraient leurs chaussures, car ce lieu est saint. Tout le monde entrait par la droite. Si quelqu’un était attristé et marchait dans l’autre sens, on s’arrêtait pour le consoler.',
        full: 'Les pèlerins gravissaient ces larges marches méridionales jusqu’aux deux portes de ‘Houlda. Des passages voûtés les faisaient monter sous la muraille sud et déboucher sur le Mont. Avant d’entrer, ils déposaient leur bâton, leurs chaussures et leur ceinture d’argent, et ils ôtaient la poussière de leurs pieds. Personne n’a le droit d’utiliser cette montagne comme raccourci. Chacun entrait par la droite, faisait le tour et sortait par la gauche. Seule une personne dans l’affliction allait dans l’autre sens, et l’on lui demandait pourquoi. Si elle répondait : « Je suis en deuil », on lui répliquait : « Que Celui qui réside dans cette Maison vous console. » Élevons-nous maintenant au-dessus de la muraille. Autour des parvis court le Soreg, une clôture en treillis haute de dix téfa’him. À l’intérieur s’étend le ‘Héil, large de dix coudées. Douze marches basses, chacune haute d’une demi-coudée, montent vers les parvis.',
      },
      visit_ezras_nashim: {
        title: 'Ezrat Nachim et les marches de Nikanor',
        concise: 'Cette grande cour ouverte est l’Ezrat Nachim. À Soukkoth, une grande fête y avait lieu la nuit, avec de la musique, des danses et de géantes lampes d’or. Leur lumière éclairait toute Jérusalem. Pouvez-vous compter les marches ? Il y en a quinze, et les Léviim s’y tenaient pour chanter devant Hachem.',
        full: 'Voici l’Ezrat Nachim, un parvis ouvert de cent trente-cinq coudées de côté. À chaque angle se dresse une chambre sans toit. L’une servait aux Nézirims, une autre contenait le bois destiné à l’autel, une autre servait aux personnes guéries de la tsara’at, et la dernière abritait le vin et l’huile. Une galerie fut bâtie autour du parvis pour la Sim’hat Beith HaChoéva à Soukkoth, avec les femmes en haut et les hommes en bas. Des lampes d’or y brûlaient durant ces nuits, et la Michna rapporte que chaque cour de Jérusalem était illuminée par leur éclat. Regardez maintenant vers l’ouest. Quinze marches courbes, ayant la forme d’une demi-aire de battage circulaire, montent jusqu’à la porte de Nikanor. Elles correspondent aux quinze cantiques du Chir HaMaaloth dans les Téhilim, et les Léviim s’y tenaient avec leurs instruments pour chanter. Les autres portes étaient recouvertes d’or. Les portes de Nikanor restèrent en bronze, car un miracle s’était accompli avec elles. Certains disent que c’était parce que leur bronze brillait comme de l’or.',
      },
      visit_mizbeach: {
        title: 'Mizbéa’h HaOla',
        concise: 'Voici le grand Mizbéa’h, l’autel. Il est aussi large qu’une grande maison. Les Kohanim montent sur une rampe et non sur des marches. Un feu brûle à son sommet jour et nuit. Aucun outil de fer n’a jamais touché ces pierres, car le fer sert à blesser, tandis que le Mizbéa’h apporte la paix et la vie.',
        full: 'En franchissant la porte, nous accédons à l’Azara et au grand autel extérieur, le Mizbéa’h HaOla. Sa base mesure trente-deux coudées de côté, soit plus de quinze mètres. Une rampe s’y élève depuis le sud, car la Torah interdit d’y monter par des marches. Les pierres furent extraites entières d’un sol vierge, et aucun fer ne fut levé sur elles. La Michna explique pourquoi. Le fer fut créé pour raccourcir la vie humaine, et l’autel fut créé pour la prolonger. Il n’est pas convenable de lever ce qui raccourcit sur ce qui prolonge. L’autel était blanchi deux fois par an, une fois pour Pessa’h et une fois pour Soukkoth. Une ligne rouge fait le tour de son milieu pour séparer l’endroit du sang supérieur de celui du sang inférieur. Le feu à son sommet ne doit jamais s’éteindre. Entre l’autel et la Maison se dresse le Kiyor, où les Kohanim se lavent les mains et les pieds avant de servir. De là, douze marches montent vers l’Oulam.',
      },
      visit_ulam_heichal: {
        title: 'L’Oulam et le Héikhal',
        concise: 'Regardez comme ce portail est haut ! À l’intérieur se trouve le Héikhal, une salle resplendissante d’or. À gauche se tient la Ménora. À droite se trouve le Choul’han avec son pain particulier. Au milieu se dresse le petit autel d’or pour la Ketoret parfumée. Seuls les Kohanim peuvent y entrer, pour servir Hachem.',
        full: 'La façade de la Maison s’élève à cent coudées. L’entrée de l’Oulam, le vestibule, est haute de quarante coudées et large de vingt. Cinq grandes poutres franchissent le sommet, chacune plus longue que celle qui se trouve en dessous d’elle. Une vigne d’or se dressait à la porte du Héikhal. Quiconque offrait une feuille, un grain ou une grappe d’or l’apportait, et on la suspendait là. Chaque matin, la grande porte était ouverte, et la Michna dit que son bruit s’entendait jusqu’à Jéricho. Nous regardons maintenant à l’intérieur du Héikhal. Il mesure quarante coudées de long, vingt de large et quarante de haut. À gauche, au sud, se tient la Ménora d’or. À droite, au nord, se dresse le Choul’han avec le Lé’hem HaPanim. Entre eux, un peu plus près de la porte, se trouve l’autel d’or destiné à la Ketoret. Seuls les Kohanim entrent ici, et uniquement pour accomplir le service. Au fond pendent les rideaux, et derrière eux se trouve le Kodesh HaKodachim.',
      },
      visit_kodesh_hakodashim: {
        title: 'Kodesh HaKodachim',
        concise: 'Voici le lieu le plus saint du monde entier. Seul le Kohen Gadol y entrait, et seulement le jour de Yom Kippour. Il y a longtemps, l’Aron reposait sur cette pierre. Dans le Second Beith HaMikdach, il avait été mis à l’abri, et seule la pierre subsistait. Nous prions pour qu’Hachem rebâtisse le Beith HaMikdach très bientôt. Merci d’avoir marché avec nous !',
        full: 'Voici un lieu où une seule personne entrait, un seul jour par an. Dans le Second Beith HaMikdach, deux rideaux y pendaient, séparés d’une coudée. Le rideau extérieur était replié et ouvert au sud, et celui de l’intérieur au nord. À Yom Kippour, le Kohen Gadol marchait entre les deux avec la Ketoret et pénétrait dans le Kodesh HaKodachim. La salle mesure vingt coudées de long et vingt coudées de large. Il n’y avait pas d’Aron dans cette Maison. Nos Sages enseignent que le roi Yochiyahou l’avait caché. Ce qui demeurait était l’Even HaChtiya, la Pierre de Fondation, s’élevant à trois largeurs de doigt au-dessus du sol. Le Kohen Gadol posait la pelle de braises sur la pierre, y versait la Ketoret, et toute la pièce se remplissait de fumée. Puis il ressortait et récitait une prière. Il la faisait brève, afin que le peuple qui l’attendait ne soit pas effrayé. Ici s’achève notre promenade, dans le silence. Puissions-nous voir la Maison rebâtie, rapidement et de nos jours, avec l’Aron revenu à sa place.',
      },
    },
  },
  sacred_vessels: {
    title: 'À la rencontre des ustensiles sacrés',
    subtitle: 'Six ustensiles, de l’Aron HaBrith jusqu’au grand autel.',
    stops: {
      vessel_aron: {
        title: 'Aron HaBrith',
        concise: 'Voici l’Aron, le plus saint de tous les ustensiles. C’est un coffre en bois recouvert d’or à l’intérieur et à l’extérieur. Les Lou’hoth qu’Hachem a données à Moché y sont conservées. Au-dessus se trouvent deux Kérouvim d’or aux ailes déployées. Et voici un prodige : l’Aron se tenait dans la salle, mais il n’occupait aucun espace !',
        full: 'Nous commençons dans la salle la plus intérieure, avec l’Aron HaBrith. Dans ce modèle, il repose sur l’Even HaChtiya, à sa place dans le Kodesh HaKodachim. La Torah donne ses dimensions : deux coudées et demie de long, une coudée et demie de large et une coudée et demie de haut. Betsalel fabriqua trois coffres, l’un dans l’autre. Le coffre du milieu est en bois d’acacia, et les coffres extérieur et intérieur sont en or pur. À l’intérieur reposent les Lou’hoth, les entières avec les brisées. Au-dessus se trouve la Kaporet, un couvercle d’or pur. De ses deux extrémités s’élèvent les Kérouvim, leurs ailes déployées vers le haut et leurs visages tournés l’un vers l’autre. D’entre eux, Hachem parlait à Moché. Les barres restent dans leurs anneaux et ne sont jamais retirées. Nos Sages nous ont transmis une merveille au sujet de cet endroit. La salle est large de vingt coudées, et de chaque côté de l’Aron jusqu’au mur, on mesurait dix coudées entières. L’Aron n’occupait aucun espace.',
      },
      vessel_menorah: {
        title: 'La Ménora',
        concise: 'Voici la Ménora d’or. Elle a été façonnée dans un seul grand bloc d’or, sans qu’aucune pièce ne soit soudée. Comptez les lampes : une, deux, trois, quatre, cinq, six, sept ! Le Kohen monte trois petites marches pour les atteindre. Il les remplit d’huile d’olive pure, et elles brillent toute la nuit.',
        full: 'Du côté sud du Héikhal se dresse la Ménora. Elle mesure dix-huit téfa’him de haut, soit trois coudées, et tout son ensemble fut martelé dans une seule pièce massive d’or pur. Rien n’y fut ajouté. Six branches s’élèvent de la tige centrale, trois de chaque côté. Le modèle les montre droites et obliques, comme dans le dessin du Rambam. Si vous comptez les ornements, vous trouverez vingt-deux coupes, onze boutons et neuf fleurs. Nos Sages disent que Moché eut du mal à se représenter la Ménora, jusqu’à ce qu’Hachem lui montre une Ménora de feu. Les sept lampes brûlent à l’huile d’olive pure. Chaque lampe reçoit un demi-log, de quoi tenir pendant la plus longue nuit d’hiver. Les flammes des deux côtés se tournent vers la lampe du milieu. Devant la Ménora repose une pierre comportant trois marches. Le Kohen se tient dessus pour atteindre les lampes, et il y dépose l’huile et les outils pendant qu’il travaille.',
      },
      vessel_shulchan: {
        title: 'Le Choul’han et le Lé’hem HaPanim',
        concise: 'Cette table en or est le Choul’han. Douze pains spéciaux y sont posés, autant que les tribus d’Israël. Les Kohanim apportent de nouveaux pains chaque Chabbath. Hachem accomplissait ici un miracle. Après une semaine entière, l’ancien pain était encore frais, comme s’il venait d’être cuit !',
        full: 'En face de la Ménora, du côté nord, se tient le Choul’han. C’est une table en bois d’acacia recouverte d’or pur, longue de deux coudées, large d’une coudée et haute d’une coudée et demie, bordée d’une couronne d’or tout autour. Dessus reposent les douze pains du Lé’hem HaPanim, en deux piles de six. Des supports en or maintiennent les piles, et des demi-tubes en or sont placés entre les pains afin que l’air puisse circuler. Avec le pain se trouvent deux coupes d’encens pur. Chaque Chabbath, de nouveaux pains prennent la place des anciens. Un groupe de Kohanim retire l’ancien pain tandis qu’un autre glisse le nouveau, afin que la table ne soit jamais vide devant Hachem. Lorsque les pèlerins venaient pour Yom Tov, les Kohanim soulevaient la table et leur montraient le pain. « Voyez combien vous êtes chers à Hachem », disaient-ils. Après une semaine entière, les pains étaient aussi frais qu’au jour où ils avaient été déposés.',
      },
      vessel_mizbeach_hazahav: {
        title: 'Mizbéa’h HaZahav',
        concise: 'Ce petit autel d’or sert uniquement à la Ketoret. La Ketoret est un mélange de onze épices au parfum merveilleux. Un Kohen la dépose sur des braises ardentes, et une fumée parfumée s’élève tout droit. Il fait cela chaque matin et chaque après-midi. Chaque Kohen espérait que son tour viendrait !',
        full: 'Entre la Ménora et le Choul’han, un peu vers la porte, se dresse le Mizbéa’h HaZahav, l’autel d’or. Il mesure une coudée de long, une coudée de large et deux coudées de haut. Il est fait de bois d’acacia et recouvert d’or pur sur son sommet, ses parois et ses quatre cornes, avec une couronne d’or tout autour. Aucun animal n’y est offert. Cet autel est destiné à la Ketoret, un mélange de onze aromates. Elle est offerte deux fois par jour, le matin lorsqu’on nettoie les lampes et l’après-midi lorsqu’on les allume. Un Kohen étale des braises ardentes sur le dessus. Un autre verse la Ketoret dessus, et une colonne droite de fumée parfumée s’élève. Ce service était si précieux qu’on organisait un tirage au sort parmi les Kohanim qui ne l’avaient jamais accompli. Une fois par an, à Yom Kippour, le Kohen Gadol applique du sang sur les quatre cornes pour faire expiation pour Israël. La Torah appelle cet autel « très saint pour Hachem ».',
      },
      vessel_kiyor: {
        title: 'Le Kiyor',
        concise: 'Voici le Kiyor, un grand bassin de cuivre. Les Kohanim s’y lavent les mains et les pieds avant de servir Hachem. Il possède douze robinets, de sorte que douze Kohanim peuvent se laver ensemble. Le tout premier Kiyor fut façonné avec les miroirs des femmes juives dans le désert, et Hachem aima leur offrande.',
        full: 'Nous sortons dans le parvis. Entre l’Oulam et l’autel, placé légèrement au sud, se tient le Kiyor. C’est un bassin de cuivre posé sur un socle de cuivre. Avant chaque service, les Kohanim s’y lavent les mains et les pieds. La main droite repose sur le pied droit et la main gauche sur le pied gauche, et ils les lavent ensemble. La Torah avertit qu’un Kohen qui sert sans s’être lavé met sa vie en danger. Le premier Kiyor fut fabriqué à partir des miroirs des femmes d’Israël. Rachi nous raconte que Moché ne voulait pas les utiliser. Hachem lui dit : « Accepte-les, car ils Me sont plus chers que tout le reste. » Grâce à ces miroirs, les femmes avaient donné de l’espoir à leurs maris en Égypte. Plus tard, Ben Katin aménagea douze robinets, afin que douze Kohanim puissent se laver à la fois. Il fabriqua aussi une roue qui descendait le bassin dans un puits chaque nuit, afin que son eau reste apte pour le matin.',
      },
      vessel_mizbeach_haolah: {
        title: 'Mizbéa’h HaOla',
        concise: 'Voici le plus grand de tous les ustensiles, le grand Mizbéa’h. Il se dresse dehors, sous le ciel. Les Kohanim gravissent la longue rampe pour atteindre le feu. Cet endroit est très particulier. Avraham et Yits’hak se sont tenus exactement ici il y a longtemps. Un jour prochain, le Mizbéa’h sera rebâti à ce même endroit !',
        full: 'Le dernier ustensile de notre visite est aussi le plus grand. Le Mizbéa’h HaOla se dresse à ciel ouvert au milieu de l’Azara. Sa base mesure trente-deux coudées de chaque côté, et avec ses quatre cornes il s’élève à cinquante-huit téfa’him. Il est bâti en gradins. Tout en bas se trouve le Yessod, le fondement. Au-dessus court le Sovev, la corniche sur laquelle marchent les Kohanim. La grande rampe, le Kévech, monte depuis le sud. Deux rampes étroites s’en détachent, l’une vers le fondement et l’autre vers la corniche. Trois feux sont disposés au sommet. L’un est le grand feu pour les offrandes, l’un fournit les braises pour la Ketoret, et l’un veille à ce que la flamme ne s’éteigne jamais. Le Rambam écrit que l’emplacement de cet autel est précis et ne peut jamais être déplacé. C’est ici qu’Avraham lia Yits’hak. C’est ici que Noa’h bâtit son autel en sortant de l’arche, et ici qu’Adam apporta son offrande. Lorsque l’autel sera rebâti, il se dressera exactement en ce même lieu.',
      },
    },
  },
  day_in_mikdash: {
    title: 'Une journée au Beith HaMikdach',
    subtitle: 'Suivez le service depuis avant l’aube jusqu’à la garde de nuit.',
    stops: {
      day_terumas_hadeshen: {
        title: 'Avant l’aube : Téroumat HaDéchen',
        concise: 'Chut, il fait encore nuit ! Les Kohanim sont déjà réveillés. Ils font un tirage au sort pour savoir qui accomplira la première tâche. Le gagnant monte la rampe tout seul, à la lueur du feu. Il recueille un peu de cendres avec une pelle en argent. Même le nettoyage est un grand honneur dans la Maison d’Hachem.',
        full: 'Il fait encore sombre, et la journée du Mikdach a déjà commencé. Les Kohanim qui souhaitent enlever les cendres se lèvent tôt et s’immergent avant l’arrivée du préposé. Autrefois, ils faisaient la course sur la rampe pour obtenir cet honneur. Après qu’un Kohen fut bousculé et se cassa la jambe, le tribunal instaura un tirage au sort à la place. Celui qui est choisi se lave au Kiyor et monte seul. Il ne porte pas de lampe. Il avance à la lumière du feu de l’autel. Avec une pelle d’argent, il prélève des braises consumées au cœur du feu, redescend la rampe et les dépose sur le sol à son côté est. C’est la Téroumat HaDéchen, le premier service de la journée. Puis ses frères courent se laver et disposer du bois neuf. La journée s’ouvre sur des cendres, et chaque Kohen aspire à cet honneur.',
      },
      day_morning_tamid: {
        title: 'Lever du soleil : le Tamid du matin',
        concise: 'Un Kohen scrute le ciel et s’écrie : « Barkaï ! » C’est le matin ! Alors commence la première offrande du jour. C’est un agneau appelé le Tamid, ce qui signifie « continuel », car on l’apporte chaque jour. Il appartient à tout le peuple juif ensemble, et chacun y a une part.',
        full: 'Le préposé envoie un Kohen observer le ciel. Quand la lumière paraît, il s’écrie : « Barkaï ! Le matin brille. » Matya ben Chmouel enseignait qu’on lui demande si tout l’orient est éclairé jusqu’à ‘Hévron, et il répond oui. On amène maintenant l’agneau du Tamid du matin. Il a été vérifié contre tout défaut, et on lui donne à boire dans une coupe d’or. La grande porte du Héikhal s’ouvre largement, et c’est seulement à ce bruit que l’agneau est abattu, près des anneaux au nord de l’autel. Un Kohen recueille le sang dans un récipient sacré et l’apporte à l’autel. La Torah ordonne deux agneaux par jour, l’un le matin et l’autre l’après-midi. Ils appartiennent à l’ensemble d’Israël, et le demi-chékel de chaque Juif y a sa part. Des hommes d’Israël se tiennent auprès de l’offrande au nom de toute la nation.',
      },
      day_menorah: {
        title: 'Dans le Héikhal : entretenir la Ménora',
        concise: 'Deux Kohanim entrent dans la salle dorée. L’un nettoie les cendres du petit autel d’or. L’autre s’occupe de la Ménora. Il retire les vieilles mèches, essuie chaque lampe et verse de l’huile d’olive fraîche. Une lampe connut un miracle. Elle continuait à brûler, pour montrer qu’Hachem est avec nous.',
        full: 'Pendant qu’on prépare le Tamid, deux Kohanim entrent dans le Héikhal. L’un retire les cendres de l’autel d’or en les recueillant à la main dans un panier d’or appelé le Téni. L’autre s’approche de la Ménora avec une cruche d’or, le Kouz. Il retire les anciennes mèches et l’huile, nettoie chaque lampe, puis place des mèches neuves et de l’huile d’olive pure. Il n’achève pas les sept d’un seul coup. Il entretient cinq lampes, et les deux dernières attendent son second passage. La Torah demande l’huile la plus pure, provenant d’olives broyées pour la lumière. Une lampe était un signe pour le monde entier. Elle recevait la même mesure d’huile que les autres, pourtant c’est à partir d’elle qu’il allumait les autres, et c’est par elle qu’il achevait. Nos Sages appellent cela un témoignage que la Chékhina réside au milieu d’Israël.',
      },
      day_ketores: {
        title: 'La Ketoret',
        concise: 'Kling ! Un Kohen lance la Magréfa, une grande pelle, et son tintement emplit Jérusalem. Alors chacun court à sa place. Un Kohen entre tout seul dans la salle dorée. Il dépose la Ketoret sur les braises, et un nuage parfumé s’élève vers Hachem.',
        full: 'Un tirage au sort a été effectué pour la Ketoret, et le préposé a proclamé : « Que ceux qui n’ont jamais offert la Ketoret viennent tirer au sort ! » En chemin vers le Héikhal, un Kohen jette la Magréfa, une grande pelle, entre l’Oulam et l’autel. La Michna dit qu’elle résonnait si fort que les habitants de Jérusalem ne s’entendaient plus parler. Chaque Kohen qui l’entend sait que ses frères entrent pour se prosterner, et il court se joindre à eux. Chaque Lévi sait que ses frères entrent pour chanter, et il court lui aussi. À l’intérieur, un Kohen étale les braises sur l’autel d’or, se prosterne et sort. Le peuple s’éloigne de l’espace compris entre l’Oulam et l’autel. Un seul Kohen demeure à l’intérieur, seul avec le nuage de Ketoret, et attend le signal du préposé. Puis il l’offre, se prosterne et sort.',
      },
      day_shir: {
        title: 'La bénédiction et le chant du jour',
        concise: 'Les Kohanim lèvent les mains et bénissent tout Israël. Puis les trompettes retentissent et les Léviim chantent. Chaque jour de la semaine a son propre chant tiré des Téhilim. Quand la musique s’arrête un instant, tout le monde se prosterne devant Hachem. Nous disons encore ces chants dans nos prières aujourd’hui !',
        full: 'Les Kohanim se tiennent sur les marches de l’Oulam et lèvent les mains au-dessus de leurs têtes. Ils bénissent le peuple avec les trois versets de Birkat Kohanim, et au Mikdach ils la récitent en une seule bénédiction. Puis vient le vin. Deux Kohanim sonnent des trompettes d’argent. Tandis que le vin est versé sur l’autel, le Ségan agite un linge, Ben Arza frappe la cymbale, et les Léviim commencent à chanter. À chaque pause du chant, les trompettes sonnent et tout le peuple se prosterne. Chaque jour de la semaine possède son propre psaume. Le dimanche, ils chantent : « À Hachem appartient la terre et tout ce qu’elle contient. » Le Chabbath, ils chantent : « Psaume, cantique pour le jour du Chabbath. » La Michna l’appelle un chant pour les temps à venir, pour le jour qui sera entièrement Chabbath. Nous récitons encore ces mêmes psaumes à la fin des prières du matin.',
      },
      day_seder_hakorbanos: {
        title: 'Sédèr HaKorbanoth (l’ordre des offrandes)',
        concise: 'Regardez au nord de l’autel. L’homme qui apporte une Ola appuie ses deux mains sur la tête de l’animal. Cela s’appelle la Semikha. Voyez-vous la coupe que tient le Kohen ? Elle s’appelle un Mizrak.',
        full: 'Entre l’offrande du matin et celle de l’après-midi, observez comment une Ola est apportée. Le propriétaire appuie ses deux mains sur sa tête et confesse ses fautes. L’animal est abattu aussitôt après, au nord de l’autel. Un Kohen recueille le sang dans un Mizrak et le porte à l’autel.',
      },
      day_evening_tamid: {
        title: 'Après-midi : le second Tamid',
        concise: 'C’est l’après-midi, et les Kohanim apportent le second agneau de la journée. Ils offrent de nouveau la Ketoret. Puis un Kohen allume les sept lampes de la Ménora, et elles luisent jusqu’au matin. Quand nous récitons Min’ha l’après-midi, nous nous souvenons de ce moment au Beith HaMikdach.',
        full: 'Tout au long de la journée, les gens ont apporté leurs propres offrandes. Maintenant le soleil descend vers l’ouest, et voici venue l’heure du second agneau, le Tamid de l’après-midi. Un jour ordinaire, il est abattu à huit heures et demie du jour et offert à neuf heures et demie. L’ordre du matin revient, avec le sang, la Ketoret, le vin et le chant. En règle générale, seule l’offrande de Pessa’h peut suivre ce Tamid, qui clôt ainsi les offrandes de la journée. Puis le Kohen allume les sept lampes de la Ménora. La Torah dit qu’elles brûlent du soir jusqu’au matin. Nos prières suivent ces mêmes horaires. Les Sages ont établi Cha’harit en face du Tamid du matin et Min’ha en face du Tamid de l’après-midi. Quand nous nous tenons en prière, nous nous tenons là où s’accomplissait ce service.',
      },
      day_night_watch: {
        title: 'La nuit : les gardes du Mikdach',
        concise: 'C’est maintenant la nuit, et les portes sont fermées. Des gardes se tiennent à vingt-quatre endroits tout autour. Ils ne craignent pas les voleurs. Ils se tiennent ici pour honorer la Maison d’Hachem, comme les gardes au palais d’un roi. Lorsqu’ils se croisent, ils disent : « Chalom, tout va bien. » Bonne nuit, Beith HaMikdach. Nous espérons vous revoir bientôt !',
        full: 'Les portes sont verrouillées et les parvis sont silencieux. Sur l’autel, les dernières parties des offrandes peuvent brûler jusqu’au matin. Toute la nuit, le Beith HaMikdach est gardé à vingt-quatre postes. Les Kohanim veillent à trois d’entre eux et les Léviim à vingt et un. La Maison n’a pas besoin de gardes pour assurer sa sécurité. Le Rambam explique qu’ils sont là pour son honneur. Un palais doté de gardes n’est pas semblable à un palais qui en est dépourvu. L’officier du Har HaBayith passe de poste en poste précédé de torches, et chaque garde se lève et le salue : « Chalom à vous. » Dans le Beith HaMoked, un feu réchauffe les Kohanim, et les anciens dorment en veillant sur les clés de l’Azara. Avant l’aube, les Kohanim feront le tour du parvis avec deux torches. Lorsqu’ils se rencontreront, ils diront : « Chalom, tout est en paix. » Et la journée du Mikdach recommencera. Puissions-nous le voir bientôt, de nos propres yeux.',
      },
    },
  },
  maseches_middos: {
    title: 'Traité Midoth, chapitres 1–5 · Porte après porte',
    subtitle: 'La promenade même de la Michna à travers le Second Temple, des gardes de nuit jusqu’à Lichkat HaGazith.',
    stops: {
      middos_watches_gates: {
        title: 'Les gardes de nuit et les cinq portes du Har HaBayith',
        concise: 'Toute la nuit, des gardes se tenaient autour du Beith HaMikdach. Ils occupaient vingt-quatre postes. Un officier circulait avec des torches, et chaque garde lui disait : « Chalom à vous ! » La montagne avait cinq portes. La plupart des gens entraient par les deux grandes portes du sud, appelées portes de ‘Houlda. La porte de l’est portait une image de la ville de Chouchane.',
        full: 'Massékhet Midoth signifie le traité des mesures. Pourtant il ne commence pas par un nombre. Il commence par des personnes qui restent éveillées. Les Kohanim montaient la garde en trois endroits : à Beith Avtinas, à Beith HaNitsots et à Beith HaMoked. Les Léviim montaient la garde en vingt et un autres endroits. Ils se tenaient aux portes et aux angles du Mont, aux portes et aux angles de l’Azara, auprès de deux de ses chambres et derrière la Maison. L’officier du Har HaBayith faisait sa ronde précédé de torches, et chaque garde se levait et le saluait : « Chalom à vous. » Maintenant la première lueur éclaire les murailles. La Michna compte cinq portes au Har HaBayith. Les deux portes de ‘Houlda au sud servaient à entrer et à sortir. Kiponous était à l’ouest. Tadi était au nord, et la Michna dit qu’on ne l’utilisait pas. Sur la porte orientale figurait une image de Chouchane, la capitale. Par cette porte sortaient le Kohen qui brûlait la vache rousse, la vache elle-même et tous ceux qui l’assistaient, en chemin vers le mont des Oliviers.',
      },
      middos_moked: {
        title: 'Beith HaMoked et les sept portes de l’Azara',
        concise: 'Voyez-vous la coupole ronde ? Voici Beith HaMoked, la maison du feu chaleureux. Les Kohanim marchaient pieds nus sur des sols de pierre froide, alors ils venaient ici se réchauffer. La nuit, ils y dormaient. Les clés du Beith HaMikdach étaient cachées dans le sol, sous une dalle de marbre munie d’un anneau. Sept portes menaient au parvis sacré.',
        full: 'Sept portes donnaient accès à l’Azara : trois au nord, trois au sud et une à l’est. Au sud se trouvaient la porte de l’Allumage, la porte des Premiers-nés et la porte des Eaux. À l’est se trouvait la porte de Nikanor. Au nord se trouvaient la porte de l’Étincelle, la porte du Korban et la porte de Beith HaMoked. Voici Beith HaMoked lui-même, la Maison du Foyer, une grande salle surmontée d’une coupole. Quatre petites pièces s’y ouvraient. Deux reposaient sur un sol saint et deux sur un sol profane, et une ligne de pierres indiquait où l’un s’arrêtait et où l’autre commençait. Dans une pièce, les ‘Hachmonaïm avaient entreposé les pierres de l’autel que les rois grecs avaient profanées. Des banquettes de pierre longeaient la salle. Les anciens de la famille de garde y dormaient, veillant sur les clés de l’Azara. Les jeunes Kohanim dormaient par terre, chacun sur sa propre literie. Dans le sol se trouvait une dalle de marbre munie d’un anneau. Quand venait l’heure de fermer, on soulevait la dalle par son anneau et l’on prenait les clés de la chaîne placée dessous. Un Kohen verrouillait les portes de l’intérieur, et un Lévi dormait à l’extérieur.',
      },
      middos_soreg_nashim: {
        title: 'Le Soreg, le ‘Héil et les quatre chambres d’angle',
        concise: 'Cette clôture basse s’appelle le Soreg. Des ennemis y ouvrirent autrefois treize brèches. Le peuple juif répara chaque trou, et ils se prosternèrent pour remercier Hachem. Passé la clôture s’étend une immense cour avec une salle dans chaque angle. Dans l’une d’elles, les Kohanim vérifiaient chaque morceau de bois. S’ils y trouvaient même un tout petit ver, le bois ne pouvait pas aller sur le Mizbéa’h.',
        full: 'À l’intérieur du Mont se dressait le Soreg, une clôture en treillis haute de dix téfa’him. Les rois grecs y percèrent treize brèches. Les brèches furent refermées, et treize prosternations furent instituées face à elles. Ainsi un lieu de dommage devint un lieu de gratitude. À l’intérieur du Soreg s’étendait le ‘Héil, large de dix coudées, et douze marches, chacune haute d’une demi-coudée et profonde d’une demi-coudée. Au-dessus d’elles se trouve l’Ezrat Nachim, de cent trente-cinq coudées de côté. Elle possède une chambre à ciel ouvert à chaque angle, de quarante coudées sur quarante. Au sud-est, les Nézirims cuisinaient leurs offrandes de paix, coupaient leurs cheveux et les mettaient sous la marmite. Au nord-est, les Kohanim atteints d’un défaut physique inspectaient le bois destiné à l’autel. Tout morceau contenant un ver était impropre. Au nord-ouest se trouvait la chambre des métsoraïm. À propos du sud-ouest, Rabbi Éliézer ben Yaakov déclara : « J’ai oublié à quoi elle servait. » Abba Chaoul s’en souvint. On y conservait le vin et l’huile, et elle s’appelait la Maison des Huiles. La Michna préserve même cet instant d’oubli, parce qu’elle ne veut nous dire que la vérité.',
      },
      middos_nikanor_levels: {
        title: 'Quinze marches, Chaar Nikanor et les niveaux de l’Azara',
        concise: 'Quinze marches rondes montent jusqu’à la porte de Nikanor. Les Léviim s’y tenaient et chantaient des cantiques pour Hachem. Cherchez les petites portes à côté des marches. C’est là que les Léviim rangeaient leurs harpes et leurs cymbales ! Chaque partie du Beith HaMikdach est plus haute que la précédente. Se rapprocher d’Hachem, c’est s’élever.',
        full: 'Quinze marches partent de l’Ezrat Nachim vers le haut. La Michna précise qu’elles n’étaient pas droites. Elles étaient arrondies, comme une demi-aire de battage. Elles correspondent aux quinze cantiques des degrés dans les Téhilim, et les Léviim s’y tenaient pour chanter. À côté des marches, des portes basses s’ouvrent sur des chambres situées sous le parvis d’Israël. Là, les Léviim gardaient leurs harpes, lyres, cymbales et tous leurs instruments. Au sommet se dresse la porte de Nikanor. Toutes les portes y furent revêtues d’or sauf celle-ci. Deux petites pièces se tenaient à ses côtés. Dans l’une, Pin’has gardait les vêtements des Kohanim. Dans l’autre, on préparait l’offrande quotidienne sur la plaque du Kohen Gadol. Passé la porte s’étend le parvis d’Israël, long de cent trente-cinq coudées et large seulement de onze. Vient ensuite le parvis des Kohanim, de même dimension. Rabbi Éliézer ben Yaakov dit qu’il se situait deux coudées et demie plus haut, avec la tribune des Léviim sur le chemin montant. Ainsi, quiconque marchait vers l’ouest montait toujours. Du dallage du Mont jusqu’au sol de la Maison, il s’élevait de vingt-deux coudées.',
      },
      middos_altar_rings: {
        title: 'L’autel à gradins, la rampe, les anneaux et les tables de marbre',
        concise: 'Le grand Mizbéa’h est construit comme des marches géantes, et chaque niveau est plus petit que celui d’en dessous. Les Kohanim montent sur une longue rampe. Les pierres ont été creusées profondément dans le sol, et aucun outil de fer ne les a jamais touchées. De l’autre côté, voyez-vous les anneaux dans le sol et les tables de marbre ? C’est là que les Kohanim préparaient chaque korban pour Hachem.',
        full: 'La Michna bâtit l’autel devant nous en partant du sol. Il mesure trente-deux coudées sur trente-deux. Montez d’une coudée et rentrez d’une coudée, et voici le Yessod, la base. Montez de cinq coudées et rentrez d’une, et voici le Sovev, la corniche sur laquelle marchent les Kohanim. Les cornes et le passage des Kohanim occupent encore une coudée de chaque côté, si bien que l’emplacement du feu mesure vingt-quatre sur vingt-quatre. La rampe au sud mesure trente-deux coudées de long et seize de large. Ses pierres ainsi que celles de l’autel provenaient de la vallée de Beith Kérem. Les ouvriers creusaient sous un sol vierge et en sortaient des pierres entières que nul fer n’avait jamais effleurées. À l’angle sud-ouest se trouvaient deux petits orifices, pareils à deux fines narines. Par eux, le sang descendait dans le canal et s’écoulait vers la vallée du Cédron. Regardez maintenant au nord de l’autel. Des anneaux scellés au sol maintenaient les animaux lors de l’abattage. Près d’eux se dressent huit courts piliers de pierre, chacun surmonté d’un bloc de cèdre et de rangées de crochets de fer. Entre les piliers se trouvent des tables de marbre. C’est là que les offrandes étaient suspendues, dépouillées et lavées. Chaque chose a sa place, et chaque place a sa mesure.',
      },
      middos_ulam_taim: {
        title: 'L’Oulam, les grandes portes, les trente-huit Taïm et la Méssiba',
        concise: 'Quel haut portail ! Derrière lui se trouvent de géantes portes d’or. Chaque matin, un Kohen prenait la clé, entrait par une petite porte latérale et ouvrait les grandes portes de l’intérieur. Trente-huit petites pièces sont construites autour de la Maison, sur trois rangées superposées. Tout l’édifice est large à l’avant et étroit à l’arrière, exactement comme un lion.',
        full: 'Douze marches montent à l’Oulam. Son portail est haut de quarante coudées et large de vingt, sous cinq poutres sculptées. À l’intérieur se trouve la porte du Héikhal, haute de vingt coudées et large de dix. Elle possédait quatre battants, deux à l’intérieur et deux à l’extérieur, et toute la Maison était recouverte d’or sauf derrière les portes. De chaque côté du grand portail se trouvait une petite porte. Personne n’entra jamais par la petite porte du sud. Chaque matin, un Kohen prenait la clé, passait par la petite porte du nord puis par une cellule, et ouvrait le grand portail de l’intérieur. Autour de la Maison s’étendaient trente-huit petites chambres appelées Taïm. Il y en avait quinze au nord, quinze au sud et huit à l’ouest, réparties sur trois étages. Un passage sinueux appelé la Méssiba montait le long du côté nord, continuait le long de l’ouest puis le long du sud, pour atteindre l’étage supérieur. De là, on descendait les artisans dans le Kodesh HaKodachim à l’intérieur de caisses fermées, afin que leurs yeux ne profitent pas du spectacle du lieu saint. La Maison mesurait cent coudées de long et cent coudées de haut. La Michna dit qu’elle était étroite à l’arrière et large à l’avant, et qu’elle ressemblait à un lion.',
      },
      middos_six_chambers: {
        title: 'Les six chambres de l’Azara et Lichkat HaGazith',
        concise: 'Six salles particulières entourent cette cour. L’une servait pour le sel, une pour le bois, et l’une renfermait un puits profond avec une grande roue pour puiser l’eau. Dans la Chambre de la Pierre Taillée siégeait le Sanhédrin, les juges les plus sages du peuple juif. Lorsqu’un nouveau Kohen était prêt à servir, il revêtait des habits blancs, et tout le monde se réjouissait et remerciait Hachem. Yacher koa’h ! Vous avez terminé un traité entier !',
        full: 'L’Azara tout entière mesurait cent quatre-vingt-sept coudées de long et cent trente-cinq de large. Six chambres s’y élevaient, trois au nord et trois au sud. Tel est l’ordre de notre Michna. Le Rambam lit les deux côtés en sens inverse. Dans la Chambre du Sel, on gardait le sel destiné aux offrandes. Dans la Chambre de Parva, on salait les peaux, et sur son toit se trouvait le mikvé du Kohen Gadol à Yom Kippour. Dans la Chambre du Rinçage, on lavait les entrailles des offrandes. De l’autre côté du parvis se trouvait la Chambre du Bois. À côté se dressait la Chambre de la Gola, avec un puits et une roue qui alimentaient toute l’Azara en eau. Et là se trouvait Lichkat HaGazith, la Chambre de la Pierre Taillée, où siégeait le Grand Sanhédrin qui statuait sur la lignée sacerdotale. Si un Kohen était jugé inapte, il s’habillait de noir et repartait. S’il était jugé apte, il revêtait du blanc et entrait servir avec ses frères. Ce jour-là, ils faisaient une fête et disaient : « Béni soit Celui qui a choisi Aharon et ses fils pour se tenir debout et servir devant Hachem ! » Sur ces paroles de joie s’achève Massékhet Midoth.',
      },
    },
  },
  yechezkel_reed: {
    title: 'Ézéchiel 40–48 · Le roseau de mesure de six coudées',
    subtitle: 'Suivez le prophète à travers le futur Beith HaMikdach, de la porte orientale jusqu’à la source vive.',
    stops: {
      reed_east_gate: {
        title: 'Le porche oriental et la cour extérieure',
        concise: 'Le prophète Ézéchiel vivait loin à Bavel, après la destruction du Premier Beith HaMikdach. Hachem lui montra le Beith HaMikdach du futur ! Un homme tenant un long roseau de mesure le guida d’un endroit à l’autre et mesura tout. En premier vint cette grande porte à l’est. À l’intérieur s’étend une vaste cour entourée de trente salles.',
        full: 'C’est la quatorzième année après la chute de Jérusalem. Ézéchiel est en exil à Bavel. Dans une vision, Hachem l’amène en Terre d’Israël et le dépose sur une montagne très élevée. Un homme se tient à la porte, et son aspect est semblable à celui du cuivre. Dans sa main se trouvent un cordeau de lin et un roseau à mesurer. Le roseau est long de six coudées, et chacune de ces coudées possède un téfa’h supplémentaire. Il dit au prophète : « Regarde de tes yeux, écoute de tes oreilles, et applique ton cœur à tout ce que je vais te montrer. » D’abord il mesure la muraille, épaisse d’un roseau et haute d’un roseau. Puis il monte les marches de la porte orientale. Elle mesure cinquante coudées de long et vingt-cinq de large, avec trois loges de garde d’un côté et trois de l’autre, et des palmiers sont sculptés sur ses piliers. À l’intérieur s’étend la cour extérieure, avec trente chambres le long de son dallage. Les portes au nord et au sud ont la même mesure, et sept marches y conduisent. De chaque porte extérieure jusqu’à la porte intérieure qui lui fait face, il y a cent coudées. Une ville gisait en ruines, et Hachem montrait déjà sa Maison, coudée par coudée.',
      },
      reed_inner_gates: {
        title: 'Les portes intérieures, les huit tables de pierre et les quatre cours d’angle',
        concise: 'Maintenant nous montons huit marches jusqu’aux portes intérieures. À la porte du nord se dressent huit tables de pierre, où les Kohanim préparent les korbanoth. À l’intérieur se trouve une cour carrée avec le Mizbéa’h au milieu, devant la Maison d’Hachem. Et dans chaque angle de la grande cour extérieure se trouve une cuisine géante ! On y prépare la nourriture pour les familles qui viennent.',
        full: 'L’homme conduit Ézéchiel vers l’intérieur, jusqu’aux portes de la cour intérieure. Elles ont la même mesure que les portes extérieures, mais ici huit marches montent, soit une de plus qu’auparavant. À la porte septentrionale se trouve une pièce où l’on lave l’offrande consumée. Des tables s’y dressent, quatre de ce côté-ci et quatre de ce côté-là, huit tables en tout, sur lesquelles les offrandes sont abattues. Le prophète voit aussi des tables en pierre taillée, d’une coudée et demie de long et de large et d’une coudée de haut, où l’on dépose les outils. Des crochets longs d’un téfa’h sont fixés tout autour. À côté des portes intérieures se trouvent des chambres pour les Kohanim, les unes pour ceux qui gardent la Maison et les autres pour ceux qui gardent l’autel. Puis l’homme mesure la cour intérieure elle-même. C’est un carré parfait de cent coudées sur cent, et l’autel se dresse devant la Maison. Plus loin dans sa vision, on montre à Ézéchiel quatre autres cours, une dans chaque angle de la cour extérieure. Chacune mesure quarante coudées sur trente, avec des foyers tout autour. C’est là que les offrandes du peuple sont cuites, afin que quiconque vient ait sa place au repas.',
      },
      reed_ulam_heichal: {
        title: 'L’Oulam, les douze marches et les murs d’or',
        concise: 'Nous montons douze larges marches jusqu’à la Maison d’Hachem. Deux grands piliers se dressent à l’avant. À l’intérieur, les murs brillent d’or. Pouvez-vous repérer les sculptures de palmiers ? Entre les palmiers se trouvent des Kérouvim, et chacun a deux visages : le visage d’une personne et le visage d’un jeune lion. Ézéchiel vit tout cela il y a longtemps, et un jour nous le verrons aussi.',
        full: 'Ils atteignent maintenant la Maison elle-même. Le verset dit que des marches montent à l’Oulam, mais ne précise pas combien. Rachi en compte douze, comme dans la Michna, et il y en a donc douze dans ce modèle. Deux colonnes se dressent près des montants, tout comme Yakhin et Boaz se dressaient dans la Maison de Chélomo. L’Oulam mesure vingt coudées de long et onze de large. Au-delà se trouve le portail du Héikhal, large de dix coudées, puis le Héikhal lui-même, de quarante coudées sur vingt. Autour de la Maison s’élèvent les chambres latérales, sur trois niveaux. Chaque niveau est plus large que celui d’en dessous, car le mur s’amincit en retrait pour soutenir ses poutres. Regardez les murs à l’intérieur. Du sol jusqu’au-dessus de l’entrée, le prophète voit des Kérouvim et des palmiers sculptés, un palmier entre un Kérouv et le suivant. Chaque Kérouv a deux visages : le visage d’un être humain tourné vers le palmier d’un côté, et le visage d’un jeune lion tourné vers le palmier de l’autre côté. Dans la Maison de Chélomo, le bois était recouvert d’or, si bien que rien n’en restait nu. Le modèle suit cet exemple ici, et les sculptures resplendissent d’or de chaque côté.',
      },
      reed_incense_altar: {
        title: 'L’autel d’or de l’encens et le Kodesh HaKodachim',
        concise: 'Cet autel est en bois à l’intérieur, et de l’or pur le recouvre entièrement. Ici, le Kohen fait brûler la Ketoret parfumée. Nos Sages disent que votre table à la maison peut aussi être comme un autel, lorsque vous partagez votre repas avec des invités ! Derrière le rideau se trouve la salle la plus sainte du monde, le Kodesh HaKodachim. C’est là que repose l’Aron.',
        full: 'Devant le Kodesh HaKodachim, le prophète voit un autel. Le verset l’appelle un autel de bois, haut de trois coudées et long de deux coudées. Y a-t-il du bois nu à l’intérieur du Héikhal ? La Guémara et les commentateurs nous apprennent comment lire ce verset. L’autel possède une âme de bois, et il est entièrement recouvert d’or pur. C’est l’autel de la Ketoret, l’encens. Dans ce modèle, vous pouvez choisir entre deux de ses mesures : celle d’Ézéchiel et la mesure plus petite de la Torah, d’une coudée de côté et de deux coudées de haut. Le même verset commence par un autel et finit par une table. « Voici la table qui est devant Hachem », dit l’homme. Nos Sages demandent pourquoi, et ils répondent : tant que le Beith HaMikdach se dresse, l’autel expie pour la personne. Aujourd’hui, la table d’une personne expie pour elle lorsqu’elle partage son pain avec des invités. Au-delà de la Parokheth se trouve une pièce de vingt coudées sur vingt. L’homme en dit seulement quelques mots : « Voici le Kodesh HaKodachim. » Dans notre modèle, l’Aron y repose sous les ailes des Kérouvim. Sur toute la terre, il n’est point de lieu plus saint.',
      },
      reed_lishkos_hakodesh: {
        title: 'Lichkot HaKodesh et le bâtiment occidental',
        concise: 'Ces hauts édifices sont les chambres saintes des Kohanim. Ils comportent trois étages, et l’étage supérieur est le plus petit. Ici, les Kohanim mangent la nourriture sainte et conservent leurs vêtements particuliers. Quand ils sortent vers le peuple, ils mettent d’autres habits. L’homme au roseau mesure les quatre côtés. La muraille montre à chacun où commence le lieu saint.',
        full: 'L’homme fait de nouveau sortir Ézéchiel vers les chambres sacrées situées près de la Maison. Elles se font face de part et d’autre d’une allée large de dix coudées. Elles sont bâties sur trois étages, et les salles les plus hautes sont les plus étroites, car les galeries occupent une partie de leur largeur. Le verset ajoute qu’elles n’ont pas de piliers comme ceux des cours. À quoi servent ces pièces ? C’est ici que les Kohanim qui s’approchent d’Hachem mangent les offrandes les plus saintes. C’est ici qu’ils déposent l’offrande végétale, l’offrande expiatoire et l’offrande de culpabilité. Et c’est ici qu’ils laissent les vêtements dans lesquels ils ont officié. Avant de sortir vers le peuple, ils revêtent d’autres habits, car les vêtements du service sont saints. Derrière la Maison, à l’ouest, se dresse un grand édifice. Il mesure soixante-dix coudées sur quatre-vingt-dix, et ses murs ont cinq coudées d’épaisseur. Certains commentateurs y voient un bâtiment séparé, comme dans ce modèle, et d’autres le comptent avec la Maison. En dernier lieu, l’homme mesure les quatre côtés depuis l’extérieur. La muraille qui les entoure fut faite pour séparer le sacré du profane. Elle montre à quiconque vient où commence la terre sainte.',
      },
      reed_kavod_altar: {
        title: 'Le retour de la Gloire d’Hachem et l’autel',
        concise: 'Voici le moment le plus émouvant de toute la vision ! La Gloire d’Hachem revient par la porte de l’est. Sa voix ressemble au grondement des eaux impétueuses, et toute la terre s’illumine. Hachem dit : « Ici Je résiderai au milieu des Enfants d’Israël pour toujours. » Et lorsque nous étudions le Beith HaMikdach, Hachem nous le compte comme si nous aidions à le bâtir !',
        full: 'Des années plus tôt, Ézéchiel avait vu la Gloire d’Hachem quitter la première Maison et s’arrêter sur la montagne à l’est. Il est maintenant ramené à la porte tournée vers l’orient. La Gloire du D.ieu d’Israël arrive par le chemin de l’orient. Sa voix est comme le bruit de grandes eaux, et la terre rayonne de Son éclat. Elle entre par cette même porte, et la Gloire d’Hachem emplit la Maison. Une voix déclare : « Voici le lieu où Je résiderai au milieu des Enfants d’Israël pour toujours. » Puis Hachem dit à Ézéchiel d’enseigner au peuple la forme de la Maison et toutes ses lois. Nos Sages disent que lorsque nous étudions son plan, Hachem nous le compte comme si nous étions occupés à le bâtir. Vient ensuite l’autel. Il s’élève en gradins, et chacun est plus étroit que celui du dessous. L’emplacement du feu s’appelle Ariël. Le verset mesure douze coudées, et nos Sages expliquent que cela se mesure depuis le centre vers chaque côté, soit vingt-quatre en tout. Pendant sept jours l’autel est consacré. Et à partir du huitième jour, dit Hachem, les offrandes seront apportées, et Je vous agréerai avec faveur.',
      },
      reed_spring: {
        title: 'La source qui coule vers l’est jusqu’à la mer Morte',
        concise: 'Un mince filet d’eau sort de sous le seuil du Beith HaMikdach. Il coule près du Mizbéa’h, traverse la porte et descend dans la vallée. Plus il avance, plus il devient profond, jusqu’à former un grand fleuve ! Des arbres fruitiers poussent sur les deux rives. Il rejoint la mer Morte, et alors même cette mer salée se remplit de poissons. Puissions-nous le voir bientôt !',
        full: 'La dernière chose que nous suivons n’est pas un mur mais de l’eau. Ézéchiel revient à la porte de la Maison, et un mince courant s’écoule de sous le seuil. Il file vers l’orient et passe au sud de l’autel. Suivez-le à travers la cour extérieure et au-dehors, près de la porte orientale. L’homme continue d’avancer, un cordeau à la main. Il mesure mille coudées, et l’eau monte jusqu’aux chevilles. Il mesure encore mille coudées, et elle atteint les genoux. Encore mille, et elle atteint les hanches. Encore mille, et c’est un fleuve que nul ne peut traverser à pied. Pourtant aucun autre cours d’eau ne s’y est joint. Il a grandi par lui-même, depuis le lieu saint. Des arbres s’élèvent sur ses deux rives. Leur feuillage ne flétrit point et leurs fruits ne s’épuisent pas. L’eau descend dans la Arava et atteint la mer Morte, et la mer salée est guérie. Des pêcheurs se tiendront à partir d’Ein Guedi et déploieront leurs filets. Les fruits des arbres serviront de nourriture, et leurs feuilles serviront de remède. Ainsi la vision qui avait commencé par un roseau à mesurer s’achève par une bénédiction que nul ne peut mesurer. Puissions-nous la voir bientôt.',
      },
    },
  },
  six_eras_evolution: {
    title: 'Sept Sanctuaires à travers l’histoire · Du Michkan au Troisième Temple',
    subtitle: 'Une même promesse en sept édifices, de la tente du désert jusqu’à la Maison que vit Ézéchiel.',
    stops: {
      evolution_mishkan: {
        title: 'Le Michkan dans le désert',
        concise: 'Notre voyage dans le temps commence dans le désert ! Hachem demanda au peuple juif de Lui bâtir une tente particulière, le Michkan. Elle avait des murs dorés et de magnifiques tentures tissées. La nuée d’Hachem reposait dessus. Quand la nuée s’élevait, il était temps de partir. Les Léviim démontaient tout le Michkan et le portaient jusqu’à l’étape suivante.',
        full: 'Notre voyage à travers le temps commence dans le sable. Israël vient tout juste de sortir d’Égypte, et Hachem dit : « Qu’ils Me fassent un sanctuaire, et Je résiderai parmi eux. » Le peuple apporte tant d’or, d’argent, de cuivre et de laine que Moché doit lui demander de s’arrêter. Betsalel et Oholiav bâtissent une Maison capable de voyager. Quarante-huit hautes planches recouvertes d’or se dressent dans quatre-vingt-seize socles d’argent. Des tentures tissées les recouvrent, puis du poil de chèvre, puis des peaux. Une enceinte de lin blanc entoure le parvis, de cent coudées sur cinquante. À l’intérieur se tiennent la Ménora, le Choul’han et l’autel d’or. Derrière la Parokheth repose l’Aron contenant les Lou’hoth. Tout fut achevé et érigé le premier Nissan, dans la deuxième année après la Sortie d’Égypte. Alors la nuée couvrit la tente, et la Gloire d’Hachem emplit le Michkan. Quand la nuée s’élevait, les Léviim démontaient tout et poursuivaient le chemin. Gardez ce plan à l’esprit : le parvis, le Kodesh et le Kodesh HaKodachim. Nous le retrouverons à chaque étape.',
      },
      evolution_shiloh: {
        title: 'Michkan Chilo : des murs de pierre et un toit de toile',
        concise: 'Nous sommes maintenant en Terre d’Israël, dans une ville appelée Chilo. Le Michkan possède désormais des murs de pierre, mais son toit est toujours fait de tentures. Il est resté ici trois cent soixante-neuf ans ! ‘Hanna vint ici et pria en silence pour avoir un bébé. Hachem l’écouta, et elle eut un fils. Ce fut le prophète Chmouel.',
        full: 'Israël est entré dans le Pays. Pendant quatorze ans, le Michkan se tint à Guilgal, tandis que le Pays était conquis et réparti. Puis il arriva ici, à Chilo, dans les collines d’Éphraïm. Regardez ce qui a changé. Les planches ont disparu, et des murs de pierre ont pris leur place. Mais il n’y a pas de toit en dur. Les tentures du Michkan sont encore tendues par-dessus. C’est pourquoi l’Écriture appelle Chilo à la fois une maison et une tente. Il demeura debout trois cent soixante-neuf ans. Les familles y montaient pour les fêtes. C’est ici que ‘Hanna se tint et pria pour avoir un enfant. Ses lèvres bougeaient et sa voix ne s’entendait pas, et nos Sages apprirent d’elle comment nous devons prier. Éli le Kohen était assis sur son siège près du montant de la porte et la bénit. Son fils Chmouel grandit en ce lieu, et ici, la nuit, Hachem l’appela par son nom. L’époque de Chilo s’acheva dans la tristesse. L’Aron fut emporté au combat, et les Philistins s’en emparèrent. Il revint en Israël, mais jamais à Chilo. Le peuple attendait encore une demeure durable.',
      },
      evolution_givon: {
        title: 'Bama Guédola · Guivon',
        concise: 'La tente de Moché dans les collines de Binyamin. David a transporté l’Arche à Jérusalem, dans sa tente de la Cité de David.',
        full: 'Tsadok et les Cohanim offrent le Tamid. Héman et Yedoutoun dirigent le chant. Les Cohanim sonnent des trompettes d’argent. David a transporté l’Arche à Jérusalem, dans sa tente de la Cité de David. Chélomo offrit mille holocaustes à Guivon. En rêve, il demanda un cœur attentif.',
      },
      evolution_rishon: {
        title: 'Premier Temple : le Beith HaMikdach du roi Chélomo',
        concise: 'Le roi Chélomo bâtit le Premier Beith HaMikdach, ici à Jérusalem. Cela prit sept ans. Les pierres étaient préparées loin de là, si bien que le lieu restait silencieux, sans fracas d’outils de fer. Voyez-vous les deux grands piliers de cuivre ? Ils ont des noms : Yakhin et Boaz ! Chélomo demanda à Hachem d’écouter quiconque prie en direction de cet endroit.',
        full: 'Enfin, une Maison qui ne voyage plus. David acheta cette montagne, l’aire de battage d’Aravna, et prépara tout. Son fils Chélomo commença à bâtir dans la quatrième année de son règne, quatre cent quatre-vingts ans après qu’Israël eut quitté l’Égypte. Les pierres arrivaient prêtes de la carrière, et aucun bruit de marteau ni d’outil de fer ne se fit entendre dans la Maison durant sa construction. Sept ans plus tard, elle était achevée. Elle mesure soixante coudées de long, vingt de large et trente de haut. Deux piliers de cuivre, Yakhin et Boaz, se dressent à l’avant. Dans le parvis se tient la grande Mer, un immense bassin porté par douze bœufs de cuivre. À l’intérieur, dix Ménoroth d’or et dix tables d’or se tenaient à côté de la Ménora et du Choul’han de Moché. Les murs sont revêtus d’or sur des sculptures de Kérouvim, de palmiers et de fleurs. Dans le Dévir, deux grands Kérouvim déploient leurs ailes au-dessus de l’Aron. Lorsque les Kohanim sortirent, la nuée emplit la Maison, comme elle avait jadis empli le Michkan. Chélomo pria pour qu’Hachem écoute chaque prière adressée vers ce lieu, même la prière d’un étranger venu d’une terre lointaine. La Maison demeura debout quatre cent dix ans.',
      },
      evolution_ezra: {
        title: 'Second Temple : le retour de Bavel',
        concise: 'Après soixante-dix tristes années, le peuple juif rentra chez lui depuis Bavel. En tout premier lieu, ils rebâtirent le Mizbéa’h. Puis ils commencèrent à élever le Second Beith HaMikdach. Les jeunes poussaient des cris de joie. Les anciens pleuraient, car ils se souvenaient du premier. Il n’était pas aussi majestueux qu’avant. Mais la Ménora brillait de nouveau à Jérusalem !',
        full: 'La première Maison fut incendiée, et Israël partit en exil à Bavel. Soixante-dix années de ruine s’écoulèrent. Puis Korech, roi de Perse, laissa le peuple rentrer chez lui et bâtir. Ceux qui revinrent étaient peu nombreux, et leurs voisins étaient hostiles. Ils firent donc d’abord le plus urgent. Avant même qu’il n’y eût une Maison, ils rebâtirent l’autel à son emplacement, et le feu de l’offrande quotidienne brûla de nouveau. Puis ils posèrent les fondations de la Maison. Les jeunes poussaient des cris de joie. Les anciens, qui avaient vu la première Maison, pleuraient bruyamment. Le verset dit que personne ne pouvait distinguer le cri de joie du bruit des pleurs. Des ennemis interrompirent les travaux, et les prophètes ‘Haggaï et Zekharia appelèrent le peuple à reprendre. La Maison fut achevée en Adar, la sixième année du roi Daryavech. Le décret de Korech mentionne une hauteur de soixante coudées, avec des assises de grandes pierres et une assise de bois. À l’intérieur, le Dévir était vide. L’Aron ne s’y trouvait plus, seulement l’Even HaChtiya, la Pierre de Fondation. C’était une Maison plus modeste. Mais les lampes étaient allumées, et Israël était rentré chez lui.',
      },
      evolution_herod: {
        title: 'Second Temple après Hérode : la Maison de Massékhet Midoth',
        concise: 'Le roi Hérode rebâtit le Second Beith HaMikdach et le rendit immense. Ses pierres de marbre ressemblaient aux vagues de la mer. Nos Sages ont dit que c’était le plus bel édifice qu’on puisse contempler ! Les gens affluaient du monde entier. Mais il fut détruit, parce que les gens ne s’aimaient pas les uns les autres. Quand nous sommes bienveillants les uns envers les autres, nous aidons à ramener le Beith HaMikdach.',
        full: 'Des centaines d’années ont passé, et la même Maison ressemble maintenant à ceci. Hérode était un roi cruel qui avait fait périr de nombreux Sages. Par la suite, il demanda à Bava ben Bouta, un Sage qui restait, comment il pouvait réparer ses actes. La réponse fut qu’ayant éteint la lumière du monde, il devait s’employer désormais à servir la lumière du monde. Il rebâtit ainsi le Beith HaMikdach. La façade s’élève maintenant à cent coudées. Ses assises de marbre coloré avancent et reculent. Le roi voulait les recouvrir d’or, mais les Sages lui dirent de les laisser telles quelles, car elles ressemblaient aux vagues de la mer. Nos Sages disent : « Quiconque n’a pas vu l’édifice d’Hérode n’a jamais vu un bel édifice. » Voici la Maison que Massékhet Midoth mesure pour nous, avec ses portes, ses quinze marches et son grand autel. Du monde entier, le peuple y montait lors des fêtes. Et pourtant le Dévir était toujours vide. En tout, la seconde Maison demeura debout quatre cent vingt ans. Nos Sages enseignent qu’elle fut détruite à cause de la haine gratuite. Nous savons donc ce qui peut aider à la faire revenir.',
      },
      evolution_shlishi: {
        title: 'Troisième Temple : le futur Beith HaMikdach',
        concise: 'Voici le Beith HaMikdach du futur ! Le prophète Ézéchiel l’a vu en vision. Il possède quelque chose de chaque étape de notre voyage. Il a un parvis sacré comme le Michkan, des murs de pierre comme Chilo, et deux hauts piliers comme la Maison du roi Chélomo. Des gens de toutes les nations viendront ici pour prier. Nous demandons chaque jour à Hachem : « S’il Te plaît, bâtis-le bientôt ! »',
        full: 'Notre dernière étape ne s’est pas encore produite. Voici la Maison qu’Ézéchiel vit à Bavel, tandis que la première gisait en ruines. Chaque porte et chaque cour a sa mesure, et l’homme au roseau lui dit de faire connaître tout cela à Israël. Le Michkan est présent ici, dans ce même plan de parvis, de Kodesh et de Kodesh HaKodachim. La pierre de Chilo est ici, ainsi que les deux piliers de Chélomo et les vagues de marbre que les Sages aimaient. L’Aron est de nouveau à sa place. Le Rambam écrit que le roi Machia’h bâtira le Beith HaMikdach et rassemblera les exilés d’Israël. Rachi écrit qu’il se révélera déjà bâti et descendra du Ciel. Des maîtres ultérieurs expliquent comment ces deux paroles peuvent être vraies. Le prophète Yechayahou dit que cette Maison sera appelée une maison de prière pour toutes les nations. Six sanctuaires, un seul chemin, une seule promesse. Dans le désert, Hachem a dit : « Je résiderai parmi eux. » À Ézéchiel, Il a dit : « Je résiderai là au milieu des Enfants d’Israël pour toujours. » Puisse-t-il être rebâti rapidement, de nos jours.',
      },
    },
  },
  movie_express: {
    title: 'Documentaire express',
    subtitle: 'Survol continu du Har HaBayith au Kodesh HaKodachim, achevé par un panorama crépusculaire.',
    stops: {
      mexp_har_habayis: {
        title: 'Har HaBayith et le Portique Royal',
        concise: 'Bienvenue sur le Har HaBayith à Jérusalem ! Suivez-nous depuis le grand portique du sud vers le Beith HaMikdach.',
        full: 'Bienvenue sur le Har HaBayith à Jérusalem. Au-dessus des marches méridionales s’élève le Portique Royal, rythmé de colonnes corinthiennes et de caissons de cèdre sculptés, ouvrant sur la vaste esplanade entourant le Mont sacré.',
      },
      mexp_ezras_nashim: {
        title: 'Ezrat Nachim',
        concise: 'Cette vaste cour ouverte est l’Ezrat Nachim, encadrée de quatre chambres d’angle et de galeries.',
        full: 'Au-delà du treillis du Soreg et de douze marches s’étend l’Ezrat Nachim, de cent trente-cinq coudées de côté, bordée de quatre chambres à ciel ouvert — dont Lichkat HaÉtsim, où les Kohanim inspectent chaque bûche destinée à l’autel.',
      },
      mexp_nikanor: {
        title: 'Les quinze marches et la Porte de Nikanor',
        concise: 'Quinze marches courbes mènent aux portes de bronze étincelantes de Nikanor, où chantaient les Léviim.',
        full: 'Quinze degrés semi-circulaires s’élèvent telle une demi-aire de battage jusqu’aux battants de bronze corinthien de la Porte de Nikanor, où les Léviim jouaient de la harpe et chantaient les quinze Chir HaMaaloth.',
      },
      mexp_mizbeach: {
        title: 'Mizbéa’h HaOla',
        concise: 'Voici le grand Mizbéa’h blanc bâti de pierres entières sans fer, avec sa rampe et son feu perpétuel.',
        full: 'Au cœur de l’Azara se dresse le grand autel extérieur en pierres brutes blanchies à la chaux, large de trente-deux coudées, gravi par une rampe méridionale lisse tandis que le feu perpétuel monte vers le ciel près du Kiyor de bronze.',
      },
      mexp_ulam: {
        title: 'Le monumental Oulam',
        concise: 'Douze marches montent vers l’immense portail de quarante coudées couronné de poutres sculptées et d’une vigne d’or.',
        full: 'Douze larges marches conduisent à la façade de marbre haute de cent coudées de l’Oulam. Cinq poutres étagées couronnent son portail de quarante coudées, tandis que des grappes de raisin d’or scintillent au-dessus de l’entrée du Sanctuaire.',
      },
      mexp_heichal: {
        title: 'À l’intérieur du Héikhal d’or',
        concise: 'Pénétrez dans le Héikhal doré pour admirer la Ménora, le Choul’han et l’autel d’or de la Ketoret.',
        full: 'Les rayons du soleil pénètrent obliquement dans le Héikhal revêtu d’or. Au sud brille la Ménora à sept branches, au nord se tient le Choul’han des douze pains du Lé’hem HaPanim, et entre eux la Ketoret parfumée s’élève de l’autel d’or.',
      },
      mexp_devir: {
        title: 'Kodesh HaKodachim',
        concise: 'Derrière les deux rideaux repose la salle la plus sainte, où la Pierre de Fondation demeurait dans le silence.',
        full: 'Au-delà des deux Parokhoth repliées en sens opposé de l’Ama Traksin s’étend le Dévir silencieux de vingt coudées sur vingt. Dans le Second Beith HaMikdach, seule l’Even HaChtiya dépassait de trois doigts du sol d’or, visitée une fois l’an par le Kohen Gadol à Yom Kippour.',
      },
      mexp_finale: {
        title: 'Jérusalem au crépuscule · Final panoramique',
        concise: 'Contemplez Jérusalem dans la douce lumière du soir. Nous prions pour voir le Beith HaMikdach rebâti très bientôt !',
        full: 'Tandis que le crépuscule embrase les collines de Jérusalem, les parvis de calcaire et la façade dorée rayonnent au-dessus des vallées du Cédron et du Tyropœon. Puissions-nous mériter de voir la Maison rebâtie rapidement, de nos jours.',
      },
    },
  },
  movie_seven_sanctuaries: {
    title: 'Sept sanctuaires à travers l’histoire',
    subtitle: 'Documentaire chronologique continu à travers les sept sanctuaires, du Sinaï à la vision future.',
    stops: {
      m7_mishkan: {
        title: 'Le Michkan dans le désert',
        concise: 'Vint d’abord le Michkan au désert : un sanctuaire portatif de planches dorées et de tentures tissées au cœur du camp.',
        full: 'Notre récit s’ouvre au pied du mont Sinaï avec le Michkan. Entouré d’un parvis de lin de cent coudées sur cinquante, quarante-huit planches d’acacia recouvertes d’or se dressaient sous les tapisseries aux quatre fils et les toiles de poils de chèvre, guidées au centre des douze tribus par la colonne de nuée et de feu.',
      },
      m7_shiloh: {
        title: 'Michkan Chilo',
        concise: 'À Chilo, des murs de pierre soutinrent les tentures tissées du Michkan pendant trois cent soixante-neuf ans, et ‘Hanna y pria.',
        full: 'Après l’entrée en Erets Israël, le Sanctuaire reposa trois cent soixante-neuf ans sur les collines de Chilo. Des murs de pierre remplacèrent les planches en bas tandis que les tentures sacrées formaient la toiture. Près du montant siégeait Éli le Kohen, et ‘Hanna y éleva la prière silencieuse qui enseigna aux générations comment parler à Hachem.',
      },
      m7_givon: {
        title: 'La Grande Bama de Guivon',
        concise: 'À Guivon se dressaient la Tente de Moché et l’autel de cuivre. Le roi Chélomo y demanda la sagesse à Hachem.',
        full: 'Entre Chilo et Jérusalem s’éleva la Grande Bama de Nov et de Guivon. La Tente de Moché et l’autel d’airain dominaient la crête sous Tsadok le Kohen tandis que l’Aron résidait dans la Cité de David. Le jeune roi Chélomo y offrit mille holocaustes et demanda à Hachem un cœur sage et attentif.',
      },
      m7_rishon: {
        title: 'Le Premier Temple du roi Chélomo',
        concise: 'Le roi Chélomo bâtit le Premier Beith HaMikdach à Jérusalem avec Yakhin et Boaz, des murs sculptés d’or et de grands Kérouvim.',
        full: 'Sur le mont Moriah, le roi Chélomo édifia la Maison permanente en sept années silencieuses sans bruit d’outil de fer. Les colonnes d’airain Yakhin et Boaz encadraient le vestibule ; dix Ménoroth et dix Choul’hanoth d’or rejoignaient ceux de Moché dans le Héikhal éclairé par les fenêtres Chekoufim Atoumim, tandis que deux Kérouvim d’olivier de dix coudées couvraient l’Aron dans le Dévir.',
      },
      m7_ezra: {
        title: 'Ezra et le retour de Bavel',
        concise: 'De retour de Bavel après l’édit de Cyrus, Israël rebâtit d’abord l’autel et acheva un Second Temple plus sobre soixante-dix ans après la destruction, où la Ménora brilla de nouveau.',
        full: 'Cinquante-deux ans après la destruction, à la suite de l’édit de Cyrus, les exilés revenus relevèrent d’abord l’autel et posèrent les fondations de la Seconde Maison parmi les pleurs des anciens et les cris de joie des jeunes. Soutenus par ‘Haggaï et Zékharya, ils achevèrent soixante-dix ans après la destruction une Maison de soixante coudées aux assises de pierre et de cèdre, rallumant la Ménora alors que le Dévir ne contenait plus que l’Even HaChtiya.',
      },
      m7_sheni: {
        title: 'La reconstruction d’Hérode et Massékhet Midoth',
        concise: 'Hérode rebâtit le Second Beith HaMikdach en marbre chatoyant comme les vagues de la mer, entouré de portiques grandioses.',
        full: 'Guidé par Bava ben Bouta, Hérode agrandit le Mont et éleva le Sanctuaire à cent coudées en assises de marbre coloré pareilles aux vagues marines. Nos Sages proclamèrent que quiconque n’a pas vu cet édifice n’a jamais vu une véritable splendeur, entouré du Portique Royal, d’Ezrat Nachim et des parvis décrits dans Massékhet Midoth.',
      },
      m7_shlishi: {
        title: 'Le Troisième Temple de Yé’hezkel',
        concise: 'Enfin paraît le futur Troisième Beith HaMikdach vu par Yé’hezkel, avec l’Aron retrouvé et une Maison de prière pour toutes les nations.',
        full: 'Notre voyage culmine dans le Troisième Beith HaMikdach promis à Yé’hezkel : portes monumentales symétriques, parvis élevés, source vive jaillissant de sous le seuil et Aron HaBrith rétabli au Kodesh HaKodachim — une Maison de prière pour toutes les nations où Hachem promet de résider parmi Israël à jamais.',
      },
    },
  },
  movie_avodah_yomtov: {
    title: 'Avoda quotidienne et fêtes',
    subtitle: 'Du Tamid du matin et Birkat Kohanim jusqu’à Sim’hat Beith HaChoéva et Yom Kippour.',
    stops: {
      may_tamid: {
        title: 'Lever du jour · Le Tamid du matin',
        concise: 'À l’aube s’ouvrent les grandes portes et les Kohanim offrent l’agneau du Tamid du matin au nom de tout Israël.',
        full: 'Quand l’aurore éclaire l’horizon oriental jusqu’à ‘Hévron, le guetteur s’écrie : « Barkaï ! » Les immenses battants du Héikhal s’ouvrent dans un grondement entendu jusqu’à Jéricho, et l’agneau du Tamid du matin est offert au nord de l’autel au nom de tout Israël, financé par le demi-chékel de chacun.',
      },
      may_birkas: {
        title: 'Birkat Kohanim et le chant du jour',
        concise: 'Les Kohanim lèvent les mains sur les marches pour bénir le peuple, les trompettes résonnent et les Léviim chantent.',
        full: 'Après l’ascension du nuage de Ketoret dans le Héikhal, les Kohanim se rassemblent sur les douze marches de l’Oulam et lèvent les mains pour bénir Israël en une seule bénédiction. Les trompettes d’argent retentissent, les libations de vin coulent sur l’autel et les Léviim entonnent le psaume du jour tandis que l’assemblée se prosterne.',
      },
      may_simchas: {
        title: 'Nuits de Soukkoth · Sim’hat Beith HaChoéva',
        concise: 'Les nuits de Soukkoth, de géantes lampes d’or éclairaient toute Jérusalem au rythme des torches et des chants des Léviim.',
        full: 'Durant les nuits de Soukkoth, l’Ezrat Nachim flamboyait de quatre gigantesques candélabres d’or illuminant chaque cour de Jérusalem. Sages et hommes pieux dansaient avec des flambeaux tandis que d’innombrables Léviim jouaient de la harpe, de la flûte et des cymbales sur les quinze marches jusqu’à l’aube du puisage d’eau au Chiloa’h.',
      },
      may_yom_kippur: {
        title: 'Yom Kippour · Entrée au Kodesh HaKodachim',
        concise: 'À Yom Kippour, le Kohen Gadol revêt le lin blanc pur et entre seul dans la salle la plus sainte avec la Ketoret pour prier pour Israël.',
        full: 'Au jour le plus saint de l’année, vêtu des simples habits de lin blanc Bigdei Lavan, le Kohen Gadol traverse seul le Héikhal silencieux et passe entre les deux rideaux de l’Ama Traksin. Portant braises ardentes et Ketoret finement broyée, il emplit le Kodesh HaKodachim d’une nuée parfumée sur l’Even HaChtiya puis ressort en prononçant une brève prière de paix, d’abondance et d’expiation pour tout Israël.',
      },
    },
  },
};

export const LOCALE_TOURS = FR_TOURS;

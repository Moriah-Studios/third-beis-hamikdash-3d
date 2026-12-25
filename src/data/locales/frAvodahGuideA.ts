import type { LocaleStageGuideOverlay } from './types';

/**
 * Pack de localisation français pour le Guide d’Avoda — Partie A
 * (16 guides, 88 étapes). Traduit directement des sources anglaises canoniques
 * (`avodahGuide.ts` et `events.ts`).
 */
export const FR_AVODAH_GUIDES_A: Readonly<Record<string, Readonly<Record<string, LocaleStageGuideOverlay>>>> = {
  tamid: {
    daily_night_watch: {
      headline: '24 postes de garde veillent la nuit sur le Beith HaMikdach : 3 pour les Kohanim à l’intérieur et 21 pour les Léviim hors de l’Azara.',
      facts: {
        who: 'Kohanim, Léviim et l’Ich Har HaBayith',
        where: 'Beith HaMokéd et à l’extérieur des portes de l’Azara',
        rule: 'Le Chabbat, les rondes s’effectuent à la lueur de lampes à huile allumées avant l’entrée du Chabbat, et non avec des torches.',
      },
      steps: [
        'Les gardes prennent position aux 24 postes répartis sur le Har HaBayith et dans l’Azara.',
        'Deux patrouilles de Kohanim font le tour en sens inverse et se saluent : « Chalom, hakol chalom. »',
      ],
      callouts: {
        tm_nw_guard: 'Poste de garde extérieur des Léviim',
        tm_nw_gate: 'Porte orientale de l’Azara',
      },
    },
    daily_terumas_hadeshen: {
      headline: 'Premier Payis : un Kohen pieds nus retire seul les braises consumées dans une Ma’hta en argent avant l’aube.',
      facts: {
        who: 'Le Kohen désigné par le premier tirage au sort (Payis)',
        where: 'Sommet de l’autel extérieur → à l’est du pied du Kévech',
        rule: 'Les cendres demeurent près du Kévech comme signe miraculeux de l’Avoda.',
      },
      steps: [
        'Lavez-vous les mains et les pieds au Kiyor, puis montez seul et pieds nus.',
        'Prélevez des braises incandescentes au cœur du feu et déposez-les en tas à l’est du pied du Kévech.',
      ],
      callouts: {
        tm_th_ash: 'Tas de cendres (est du Kévech)',
        tm_th_ramp: 'Ma’hta en argent et montée',
      },
    },
    daily_maarachah_kiyor: {
      headline: 'La roue de Ben Katin relève le Kiyor tandis que les Kohanim se lavent les mains et les pieds et disposent trois feux sur l’autel.',
      facts: {
        who: 'Les Kohanim du Michmar du matin',
        where: 'Kiyor (entre l’Oulam et l’autel) et foyer de l’autel',
        rule: 'La main droite lave le pied droit et la main gauche lave le pied gauche simultanément.',
      },
      steps: [
        'Remontez le Kiyor depuis sa citerne nocturne à l’aide de la roue de Ben Katin.',
        'Sanctifiez vos mains et vos pieds aux douze becs avant d’entreprendre l’Avoda.',
        'Disposez trois feux : le grand bûcher, celui des braises pour la Kétoreth et le feu perpétuel.',
      ],
      callouts: {
        tm_mk_kiyor: 'Kiyor · 12 becs et roue',
        tm_mk_fire: 'Trois Ma’arakhoth sur l’autel',
      },
      shittos: [
        'Comparez le Kévech méridional classique avec la montée orientale selon le Radak.',
      ],
    },
    daily_morning_tamid_slaughter: {
      headline: 'Au cri de « Barkaï ! », le deuxième Payis répartit 13 Kohanim et l’agneau du Tamid, inspecté pendant 4 jours, est offert.',
      facts: {
        who: 'Le guetteur et les 13 Kohanim du deuxième Payis',
        where: 'Anneaux du nord-ouest de l’Azara',
        rule: 'L’agneau est inspecté 4 jours dans la Lichkath HaTélaïm ; il n’est abattu que lorsque le grand portail s’ouvre.',
      },
      steps: [
        'Le guetteur vérifie que la lueur de l’aube atteint ‘Hévron (« Barkaï ! »).',
        'Inspectez l’agneau une nouvelle fois et donnez-lui à boire dans une coupe en or.',
        'Égorgez-le au nord-ouest de l’autel et recueillez le sang dans un Mizrak.',
      ],
      callouts: {
        tm_ms_lamb: 'Agneau du Tamid du matin (anneaux NO)',
        tm_ms_cup: 'Inspection de 4 jours et coupe en or',
      },
    },
    daily_menorah_dishun: {
      headline: 'Nettoyez l’autel d’or dans le Téni, apprêtez 5 lampes de la Ménora avant la projection du sang et les 2 dernières ensuite.',
      facts: {
        who: 'Deux Kohanim munis du Téni et du Kouz',
        where: 'Héikhal (Ménora et autel d’or)',
        rule: 'La projection du sang du Tamid s’intercale entre les 5 premières lampes et les 2 dernières.',
      },
      steps: [
        'Recueillez les cendres de l’autel d’or dans le Téni en or avant que la Kétoreth ne soit brûlée.',
        'Videz les vieilles mèches et l’huile restante dans le Kouz en or, et mettez de l’huile et des mèches neuves (5 lampes, puis 2).',
        'Laissez le Ner HaMa’aravi allumé pour rallumer les autres lampes au crépuscule.',
      ],
      callouts: {
        tm_md_menorah: 'Ménora · 5 lampes, puis 2',
        tm_md_altar: 'Téni en or et nettoyage de l’autel',
      },
      shittos: [
        'La position du Ner HaMa’aravi dépend de l’orientation de la Ménora : deuxième depuis l’est (est-ouest : Rabbi, Raavad) ou lampe centrale (nord-sud : R’ Elazar b’R’ Shimon, Rambam).',
        'Basculez entre les branches droites obliques et les branches arquées de la Ménora.',
      ],
    },
    daily_shema_ketores_payis: {
      headline: 'Après le Chéma et les Dix Commandements, les troisième et quatrième Payis comptent les doigts pour la Kétoreth et les membres.',
      facts: {
        who: 'Les Kohanim du Michmar et le préposé (Mémouné)',
        where: 'Lichkath HaGazith (illustrée ici dans le parvis)',
        rule: 'Seul un Kohen n’ayant jamais encore offert la Kétoreth peut participer au troisième Payis.',
      },
      steps: [
        'Récitez une bénédiction, les Dix Commandements, le Chéma et les prières du matin.',
        'Le préposé soulève une coiffe (mitsnéfeth) pour marquer le départ et compte les doigts tendus.',
      ],
      callouts: {
        tm_sp_circle: 'Cercle des Kohanim (compte des doigts)',
        tm_sp_memuneh: 'Le Mémouné soulève une coiffe',
      },
    },
    daily_morning_ketores_eivarim: {
      headline: 'La Magréfa retentit, l’assemblée se retire du Héikhal et la Kétoreth parfumée du matin s’élève avec les membres.',
      facts: {
        who: 'Le Kohen de la Kétoreth, le porteur de braises et les porteurs de membres',
        where: 'Autel d’or (Héikhal) et Kévech de l’autel extérieur',
        rule: 'Chaque membre est salé sur la moitié inférieure occidentale du Kévech avant d’être consumé.',
      },
      steps: [
        'Jetez la Magréfa pour signaler aux Kohanim et aux Léviim de prendre leurs postes.',
        'Étalez les braises et offrez la Kétoreth à l’intérieur tandis que chacun se retire.',
        'Portez les membres salés du Tamid et la moitié des ‘Havitin jusqu’au grand bûcher.',
      ],
      callouts: {
        tm_ke_incense: 'Nuée de Kétoreth du matin',
        tm_ke_altar: 'Autel d’or devant la Parokheth',
      },
      shittos: [
        'Basculez entre l’autel d’or de Chémoth (1×1×2) et celui de Yé’hezkel (2×2×3 plaqué d’or).',
      ],
    },
    daily_birkas_kohanim_shir: {
      headline: 'Les Kohanim bénissent Israël d’une seule bénédiction ; les trompettes retentissent, le vin est versé et les Léviim chantent le psaume du jour.',
      facts: {
        who: 'Les Kohanim, le Ségan, Ben Arza et les Léviim sur le Doukhan',
        where: 'Marches de l’Oulam, Doukhan et angle sud-ouest de l’autel',
        rule: 'Les mains sont levées au-dessus des têtes (sans dépasser le Tsits pour le Kohen Gadol). La Michna décrit le Nom tel qu’il est écrit. Après Chimon HaTsadik, les Kohanim ne le prononçaient plus (Yoma 39b).',
      },
      steps: [
        'Les Kohanim lèvent les mains et récitent les trois versets comme une unique bénédiction. Le peuple répond « Baroukh Chem Kevod Malkhouto » (Rachi, Sota 40b) ou « Baroukh Hachem Elokim Elokei Israël » (Rambam, Téfila 14:9).',
        'Le Ségan agite les linges (soudarim), Ben Arza frappe la cymbale et les trompettes sonnent pendant la libation de vin.',
        'Les Léviim chantent le psaume désigné comme Chir Chel Yom.',
      ],
      callouts: {
        tm_bk_steps: 'Birkath Kohanim sur les marches de l’Oulam',
        tm_bk_sig: 'Linges du Ségan et cymbale de Ben Arza',
      },
      shittos: [
        'Comparez l’inscription du Tsits en 1 ligne et en 2 lignes sur le front du Kohen Gadol.',
      ],
    },
    daily_midday_korbanos: {
      headline: 'Entre les deux agneaux du Tamid, les fidèles apportent des ‘Oloth, Chélamim, ‘Hatath et Acham.',
      facts: {
        who: 'Fidèles d’Israël, Kohanim et Sanhédrin',
        where: 'Ezrat Kohanim (uniquement pour la Sémikha, la Ché’hita et la Ténoufa)',
        rule: 'Aucune offrande privée ne peut précéder le Tamid du matin ni suivre celui de l’après-midi.',
      },
      steps: [
        'Le propriétaire appuie les deux mains sur la tête de l’animal et se confesse (Sémikha).',
        'Le Kohen recueille le sang dans un Mizrak et l’applique selon la loi propre à chaque offrande.',
      ],
      callouts: {
        tm_mk_mid: 'Sémikha et recueil au Mizrak',
        tm_mk_tables: 'Rinçage et tables de marbre',
      },
    },
    daily_afternoon_tamid_menorah: {
      headline: 'Le second agneau est égorgé à 8 heures et demie et offert à 9 heures et demie, avec la Kétoreth du soir et l’allumage des 7 lampes.',
      facts: {
        who: 'Les Kohanim et les Léviim du Michmar de l’après-midi',
        where: 'Anneaux du nord-est et Ménora du Héikhal',
        rule: 'Les lampes brûlent du soir au matin ; la libation de vin et la seconde moitié des ‘Havitin accompagnent l’agneau.',
      },
      steps: [
        'Égorgez le second agneau près des anneaux du nord-est (à 8 heures et demie).',
        'Offrez la Kétoreth du soir et allumez les sept lampes de la Ménora.',
      ],
      callouts: {
        tm_at_menorah: 'Les 7 lampes allumées jusqu’à l’aube',
        tm_at_ketores: 'Kétoreth de l’après-midi',
      },
      shittos: [
        'Basculez entre les branches droites et les branches arquées de la Ménora.',
      ],
    },
    daily_evening_neilah: {
      headline: 'Les membres se consument sur l’autel toute la nuit tandis que Ben Guéver et les anciens verrouillent les portes de l’Azara de l’intérieur.',
      facts: {
        who: 'Ben Guéver et les anciens du Beith Av',
        where: 'Porte orientale de l’Azara et dalle de marbre du Beith HaMokéd',
        rule: 'Les clés restent enfermées sous la dalle du sol, attachées à une chaîne sous le lieu de repos des anciens.',
      },
      steps: [
        'Soulevez la dalle de marbre par son anneau et retirez les clés de l’Azara.',
        'Verrouillez les portes de l’intérieur et replacez les clés sous la garde des anciens.',
      ],
      callouts: {
        tm_en_gate: 'Porte de l’Azara verrouillée de l’intérieur',
        tm_en_keys: 'Clés gardées par les anciens du Beith Av',
      },
    },
  },
  yom_kippur: {
    oath_of_kohen_gadol: {
      headline: 'Après sept jours de réclusion à Palhédrin, le Kohen Gadol jure de ne rien modifier à la Loi orale.',
      facts: {
        who: 'Kohen Gadol, anciens du Beith Din et anciens de la Kéhouna',
        where: 'Chambre haute de Beith Avtinas (Yoma 1:5), montrée ici au-dehors, près de l’Oulam',
        rule: 'Il est aspergé d’eau mêlée aux cendres de la Para Adouma les 3e et 7e jours, et maintenu éveillé toute la nuit par la lecture d’Iyov, d’Ezra, des Divréi HaYamim et de Daniel.',
      },
      steps: [
        'Sept jours de réclusion préparent le Kohen Gadol à la sainteté intérieure.',
        'Les anciens du Beith Din le confient au Michmar et lui font prêter serment.',
        'Les deux parties se détournent et pleurent, attristées qu’un tel soupçon ait été nécessaire.',
      ],
      callouts: {
        yk_oath_kg: 'Kohen Gadol en Bigdei Zahav',
        yk_oath_elders: 'Anciens du Beith Din et Michmar',
      },
    },
    morning_tamid: {
      headline: 'Immersion n° 1 : vêtu des huit habits d’or, le Kohen Gadol ouvre la journée par le Tamid du matin.',
      facts: {
        who: 'Kohen Gadol (en huit Bigdei Zahav)',
        where: 'Sommet de l’autel extérieur et Héikhal',
        rule: 'Tout le service de Yom Kippour est accompli exclusivement par le Kohen Gadol seul.',
      },
      steps: [
        'Immergez-vous, sanctifiez mains et pieds, puis revêtez les huit vêtements d’or.',
        'Offrez l’agneau du Tamid du matin, apprêtez la Ménora et brûlez la Kétoreth matinale.',
      ],
      callouts: {
        yk_mt_altar: 'Feu de l’autel et Tamid du matin',
        yk_mt_kg: 'Kohen Gadol · Bigdei Zahav',
      },
      shittos: [
        'Le taureau et les sept agneaux du Moussaf accompagnent-ils le Tamid du matin (Rachi / Rabbi Akiva) ou suivent-ils la lecture de la Torah (Rambam) ?',
        'Basculez entre les hauteurs d’autel selon Rabbi Méïr et le Rambam (53/58 téfa’him) et selon Rabbi Yéhouda (54/60 téfa’him).',
      ],
    },
    white_linen: {
      headline: 'Immersion n° 2 : il quitte l’or et revêt quatre modestes habits de lin blanc pour l’expiation intérieure.',
      facts: {
        who: 'Kohen Gadol (passage de l’or au lin blanc)',
        where: 'Beith HaTévila (toit de Parva au Second Temple)',
        rule: '« Un accusateur ne peut devenir défenseur » : nul vêtement d’or n’est porté dans le Kodesh HaKodachim.',
      },
      steps: [
        'Sanctifiez mains et pieds, retirez les habits d’or et immergez-vous intégralement.',
        'Revêtez quatre habits de lin blanc (lin péloussin du matin) et sanctifiez-vous de nouveau.',
      ],
      callouts: {
        yk_wl_kg: 'Quatre habits de lin (Bigdei Lavan)',
        yk_wl_screen: 'Voile de lin préservant l’intimité',
      },
    },
    first_viduy: {
      headline: 'Entre l’Oulam et l’autel, le Kohen Gadol se confesse sur son taureau pour lui-même et pour sa maison.',
      facts: {
        who: 'Kohen Gadol avec son taureau personnel de ‘Hatath',
        where: 'Entre les marches de l’Oulam et l’autel extérieur',
        rule: 'À l’énoncé du Nom explicite de D.ieu, la foule se prosterne et répond : « Baroukh Chem Kévod Malkhouto Lé’olam Va’ed. »',
      },
      steps: [
        'Appuyez fermement les deux mains sur la tête du taureau, face à l’ouest.',
        'Récitez le premier Vidouï en confessant fautes, iniquités et rébellions.',
      ],
      callouts: {
        yk_v1_bull: 'Taureau du Kohen Gadol',
        yk_v1_kg: 'Sémikha et premier Vidouï',
      },
    },
    goat_lottery: {
      headline: 'Deux lots en or désignent un bouc pour Hachem et un pour Azazel ; la laine écarlate les marque avant le second Vidouï.',
      facts: {
        who: 'Kohen Gadol, Ségan, Roch Beith Av et le Kohen qui remue le sang',
        where: 'À l’est de l’autel, côté nord (urne Kalpi)',
        rule: 'Après le second Vidouï et l’abattage, le sang du taureau est remué (mémarès) afin de ne pas coaguler.',
      },
      steps: [
        'Secouez le Kalpi en bois et tirez simultanément les deux lots en or.',
        'Nouez la laine écarlate sur la tête du bouc d’Azazel et à la gorge du bouc pour Hachem.',
        'Récitez le second Vidouï sur le taureau, égorgez-le, prélevez une Ma’hta de 3 kav de braises et puisez la ‘Hofina.',
      ],
      callouts: {
        yk_lot_kalpi: 'Urne Kalpi et lots en or',
        yk_lot_goat: 'Bouc d’Azazel · ruban écarlate',
        yk_lot_hashem: 'Bouc pour Hachem',
      },
    },
    inner_ketores: {
      headline: 'Entrée 1 sur 4 : portant la Kétoreth non allumée — réfutant les Tsédoukim — il emplit le Dvir d’une nuée.',
      facts: {
        who: 'Kohen Gadol seul, en lin blanc',
        where: 'À l’intérieur du Kodesh HaKodachim (barres de l’Aron / Even HaChtiya)',
        rule: 'La Kétoreth doit être versée sur les braises strictement à l’intérieur du Dvir, jamais à l’extérieur.',
      },
      steps: [
        'Portez la Ma’hta en or pleine de braises dans la main droite et la cuillère de Kétoreth dans la gauche.',
        'Posez la pelle entre les barres de l’Aron (ou sur l’Even HaChtiya) et versez la Kétoreth.',
      ],
      callouts: {
        yk_ik_pan: 'Ma’hta en or et nuée de fumée',
        yk_ik_kg: 'Kohen Gadol · Bigdei Lavan',
      },
      shittos: [
        'Basculez entre l’Even HaChtiya centrale et son emplacement occidental selon le Rambam.',
        'Comparez les rideaux ouverts tirés avec les doubles rideaux décalés de l’Ama Traksin.',
      ],
    },
    short_prayer: {
      headline: 'En sortant à reculons, il s’arrête dans le Héikhal pour une brève prière demandant pluie, rosée et paix.',
      facts: {
        who: 'Kohen Gadol seul',
        where: 'Héikhal extérieur, à l’est de la Parokheth',
        rule: 'Elle reste brève afin que la nation qui attend dehors ne craigne pas qu’il ait péri à l’intérieur.',
      },
      steps: [
        'Sortez à reculons du Kodesh HaKodachim en gardant le visage tourné vers le Sanctuaire.',
        'Prononcez la brève prière demandant que les prières des voyageurs réclamant le beau temps sec ne soient pas exaucées.',
      ],
      callouts: {
        yk_sp_kg: 'Téfila Kétsara',
        yk_sp_veil: 'Face extérieure de la Parokheth',
      },
      shittos: [
        'Basculez entre les rideaux tirés et la double Parokheth repliée en sens opposé.',
      ],
    },
    hazaos_par: {
      headline: 'Entrée 2 sur 4 : d’un geste semblable à un coup de fouet (kématzlif), il asperge le sang du taureau 1 fois vers le haut et 7 vers le bas en comptant à voix haute.',
      facts: {
        who: 'Kohen Gadol tenant le Mizrak du sang du taureau',
        where: 'Kodesh HaKodachim, face à la Kaporèth / Even HaChtiya',
        rule: 'Il compte à voix haute : « Un ; un et un ; un et deux » jusqu’à « un et sept ».',
      },
      steps: [
        'Recevez le sang remué du taureau des mains du Kohen dans le Héikhal extérieur.',
        'Aspergez une fois vers le haut et sept fois vers le bas d’un geste kématzlif.',
      ],
      callouts: {
        yk_hp_target: '1 vers le haut + 7 vers le bas',
        yk_hp_kg: 'Décompte à voix haute de chaque aspersion',
      },
      shittos: [
        'Comparez la position centrale et la position occidentale de l’Even HaChtiya et de l’Aron.',
      ],
    },
    hazaos_sair: {
      headline: 'Entrée 3 sur 4 : sang du bouc dans le Dvir, 8+8 devant la Parokheth, puis cornes de l’autel d’or et 7× sur l’or dégagé.',
      facts: {
        who: 'Kohen Gadol avec les sangs du taureau et du bouc',
        where: 'Dvir → Parokheth → autel d’or → Yessod occidental',
        rule: 'Il écarte les braises du dessus de l’autel d’or (téharo chel mizbéa’h) avant d’asperger 7× directement sur l’or.',
      },
      steps: [
        'Aspergez le sang du bouc 1 vers le haut et 7 vers le bas dans le Dvir, puis 8+8 devant la Parokheth.',
        'Mêlez les deux sangs, appliquez-les sur les 4 cornes, aspergez 7× sur l’or dégagé et versez le reste sur le Yessod occidental.',
      ],
      callouts: {
        yk_hs_veil: '8 + 8 vers la Parokheth',
        yk_hs_gold: 'Autel d’or · 4 cornes et 7×',
      },
      shittos: [
        'Basculez entre l’autel d’or de Chémoth (1×1×2) et celui de Yé’hezkel (2×2×3 plaqué d’or).',
        'Basculez entre le rideau simple tiré et les doubles rideaux décalés de l’Ama Traksin.',
      ],
    },
    azazel: {
      headline: 'Les fautes d’Israël sont confessées sur le bouc d’Azazel ; en parallèle, la chair du taureau et du bouc part au Beith HaDéchen.',
      facts: {
        who: 'Kohen Gadol et escorte désignée (Ich Iti)',
        where: 'Marches et entrée de l’Oulam (ruban écarlate) → désert',
        rule: 'Les Émourim montent sur l’autel extérieur ; la chair brûle hors des trois camps au Beith HaDéchen.',
      },
      steps: [
        'Confessez les fautes de tout Israël sur le bouc vivant et remettez-le à l’Ich Iti.',
        'Disposez les Émourim dans un plat et emportez les carcasses du taureau et du bouc pour les brûler.',
        'Observez le ruban écarlate de l’Oulam blanchir lorsque l’expiation est scellée.',
      ],
      callouts: {
        yk_az_wool: 'Le ruban écarlate devient blanc',
        yk_az_goat: 'Bouc d’Azazel et Ich Iti',
      },
    },
    torah_musaf: {
      headline: 'Immersion n° 3 : il lit A’haréi Moth, Akh BéAssor et BéAssor par cœur avec 8 bénédictions, puis offre le Moussaf en or.',
      facts: {
        who: 'Kohen Gadol (passage du lin blanc aux Bigdei Zahav)',
        where: 'Ezrat Nachim (lecture) → autel extérieur (Moussaf)',
        rule: 'On ne déroule pas le rouleau entre A’haréi Moth et Akh BéAssor ; BéAssor (Bamidbar 29) est récité par cœur.',
      },
      steps: [
        'Lisez la Torah à voix haute et prononcez huit bénédictions sur le rouleau.',
        'Immergez-vous, reprenez les Bigdei Zahav et offrez le Moussaf selon l’ordre halachique retenu.',
      ],
      callouts: {
        yk_tm_altar: 'Moussaf et Tamid de l’après-midi',
        yk_tm_kg: 'Kohen Gadol · 8 bénédictions',
      },
      shittos: [
        'Basculez entre l’ordre du Rambam (bouc extérieur et béliers après la lecture de la Torah) et celui de Rachi / Rabbi Akiva (taureau et 7 agneaux le matin).',
      ],
    },
    retrieve_vessels: {
      headline: 'Entrée 4 sur 4 : vêtu d’un lin blanc hindi plus léger pour l’après-midi, il récupère la cuillère à Kétoreth et la Ma’hta en or.',
      facts: {
        who: 'Kohen Gadol (immersion n° 4 · lin blanc hindi)',
        where: 'Kodesh HaKodachim (dernière entrée de l’année)',
        rule: 'Le lin du matin était péloussin (12/18 mané) ; celui de l’après-midi est hindi (800 zouz / 12 mané).',
      },
      steps: [
        'Immergez-vous, revêtez le lin blanc hindi neuf et entrez dans le Dvir pour la quatrième fois.',
        'Saisissez la Kaf et la Ma’hta vides et emportez-les en sortant à reculons.',
      ],
      callouts: {
        yk_rv_vessels: 'Récupération de la Kaf et de la Ma’hta',
        yk_rv_kg: 'Lin hindi de l’après-midi',
      },
      shittos: [
        'Comparez l’emplacement central et l’emplacement occidental de l’Even HaChtiya.',
      ],
    },
    evening_lamps: {
      headline: 'Immersion n° 5 : de nouveau vêtu d’or, il brûle la Kétoreth du soir, allume la Ménora et est raccompagné chez lui dans la joie.',
      facts: {
        who: 'Kohen Gadol et foule joyeuse de Jérusalem',
        where: 'Héikhal (Ménora et autel d’or) → domicile du Kohen Gadol',
        rule: 'Scelle l’heureux achèvement de toute l’Avoda de Yom Kippour.',
      },
      steps: [
        'Revêtez les Bigdei Zahav, brûlez la Kétoreth du soir et allumez les sept lampes de la Ménora.',
        'Sanctifiez-vous, retirez les habits sacrés et célébrez cet heureux retour par un festin.',
      ],
      callouts: {
        yk_el_menorah: 'Sept lampes de la Ménora',
        yk_el_ketores: 'Kétoreth du soir',
      },
      shittos: [
        'Basculez entre les branches droites selon le Rambam et les branches arquées.',
        'Comparez le trépied selon le Rambam avec le socle en coffret selon Rachi.',
      ],
    },
  },
  korbanos: {
    korban_olah_semichah: {
      headline: '‘Ola (Kodchei Kodachim) : le propriétaire appuie les deux mains sur l’animal ; l’abattage et le recueil du sang ont lieu strictement au nord.',
      facts: {
        who: 'Propriétaire (Sémikha) et Kohen (recueil)',
        where: 'Au nord de l’autel (24 anneaux scellés au sol)',
        rule: 'Entièrement consumée sur le feu : ni le propriétaire ni le Kohen n’en mangent la chair.',
      },
      steps: [
        'Le propriétaire appuie les deux mains sur la tête de l’animal et se confesse.',
        'Égorgez au nord de l’autel et recueillez tout le sang directement dans un Mizrak.',
      ],
      callouts: {
        kb_os_ring: 'Anneaux du nord (Kodchei Kodachim)',
        kb_os_bowl: 'Le Mizrak recueille le sang',
      },
    },
    korban_olah_zerikah: {
      headline: 'Deux jets aux angles opposés (NE et SO) sous le fil rouge atteignent les quatre parois ; le reste s’écoule vers le Yessod.',
      facts: {
        who: 'Le Kohen portant le Mizrak',
        where: 'Angles NE et SO sous le ‘Hout HaSikra → Yessod SO',
        rule: '« Deux dons qui en font quatre » : chaque jet mouille deux parois adjacentes.',
      },
      steps: [
        'Projetez le sang du Mizrak sur l’angle nord-est, puis sur l’angle sud-ouest sous le fil rouge.',
        'Versez le reste du sang (Chirayim) dans les deux orifices sud-ouest vers le Na’hal Kidron.',
      ],
      callouts: {
        kb_oz_sw: 'Angle SO · sous le fil rouge et Yessod',
        kb_oz_line: '‘Hout HaSikra (ligne rouge de séparation)',
      },
      shittos: [
        'Comparez le Yessod partiel (nord et ouest) avec le Yessod faisant tout le tour selon Métsoudath David.',
        'Comparez 53/58 téfa’him (Rabbi Méïr / Rambam) et 54/60 téfa’him (Rabbi Yéhouda).',
      ],
    },
    korban_chatas_karnos: {
      headline: '‘Hatath extérieure : progressant vers la droite sur le Sovev, le Kohen applique le sang au doigt sur les quatre cornes supérieures.',
      facts: {
        who: 'Kohen (consommée par les Kohanim mâles dans l’Azara)',
        where: 'Rebord du Sovev · cornes SE → NE → NO → SO',
        rule: 'Appliqué directement avec l’index droit au-dessus du fil rouge, jamais projeté depuis une coupe.',
      },
      steps: [
        'Montez le Kévech et tournez à droite sur le rebord du Sovev.',
        'Trempez l’index droit dans le Mizrak avant de toucher chacune des quatre cornes.',
        'Versez les Chirayim au Yessod méridional.',
      ],
      callouts: {
        kb_ck_horn: 'Corne au-dessus du ‘Hout HaSikra',
        kb_ck_sovev: 'Rebord du Sovev (tournez à droite)',
      },
      shittos: [
        'Basculez entre le Kévech méridional et la montée orientale selon le Radak.',
        'Comparez la hauteur des cornes à 53/58 ou à 54/60 téfa’him.',
      ],
    },
    korban_chatas_pnimis: {
      headline: '‘Hatath intérieure (y compris Sé’iréi Avoda Zara) : aspergée 7× vers la Parokheth, appliquée aux cornes de l’autel d’or et brûlée dehors.',
      facts: {
        who: 'Kohen Gadol (taureau ou bouc brûlé hors des 3 camps)',
        where: 'Héikhal (Parokheth et autel d’or) → Yessod occidental → Beith HaDéchen',
        rule: 'La chair n’est jamais mangée ; elle est entièrement brûlée au Beith HaDéchen.',
      },
      steps: [
        'Aspergez sept fois avec le doigt en direction de la Parokheth.',
        'Appliquez le sang sur les quatre cornes de l’autel d’or.',
        'Versez le reste sur le Yessod occidental de l’autel extérieur et brûlez la chair au Beith HaDéchen.',
      ],
      callouts: {
        kb_cp_veil: '7× vers la Parokheth',
        kb_cp_altar: 'Autel d’or · 4 cornes',
      },
      shittos: [
        'Basculez entre l’autel de Chémoth (1×1×2) et celui de Yé’hezkel (2×2×3 plaqué d’or).',
      ],
    },
    korban_hefsheit_tables: {
      headline: 'Au Beith HaMitba’hayim, les offrandes sont écorchées sur des crochets de fer fixés au cèdre, lavées sur des tables de marbre et salées.',
      facts: {
        who: 'Les Kohanim du Michmar',
        where: '8 piliers bas et 8 tables de marbre (nord) → Kévech',
        rule: 'Toute offrande exige impérativement du sel (Vayikra 2:13).',
      },
      steps: [
        'Suspendez l’offrande aux crochets de fer, écorchez-la et découpez-la en membres.',
        'Rincez les entrailles sur les huit tables de marbre et lavez les pattes.',
        'Salez tous les membres sur la moitié inférieure occidentale du Kévech.',
        'Montez les membres salés par le Kévech et disposez-les sur le feu de la Ma’arakha Guédola.',
      ],
      callouts: {
        kb_ht_tables: 'Tables de marbre pour le rinçage',
        kb_ht_hooks: 'Piliers bas et crochets de fer',
      },
    },
    korban_shelamim_todah: {
      headline: 'Les Chélamim privés et la Toda aux 40 pains sont Kodachim Kalim ; seuls les deux Chélamim communautaires de Chavouoth sont Kodchei Kodachim.',
      facts: {
        who: 'Propriétaire et famille (Toda : 1 jour et 1 nuit ; Chélamim : 2 jours et 1 nuit)',
        where: 'Abattage partout dans l’Azara ; consommation dans tout Jérusalem',
        rule: 'La Toda comprend 40 pains (30 matsoth, 10 ‘hamets) ; 4 reviennent au Kohen.',
      },
      steps: [
        'Égorgez n’importe où dans l’Azara et appliquez le sang (2 dons qui en font 4).',
        'Balancez ensemble graisses, poitrine et cuisse droite (mains du Kohen placées dessous).',
      ],
      callouts: {
        kb_st_wave: 'Ténoufa (mains sous les mains)',
        kb_st_loaves: '40 pains de la Toda (4 sortes)',
      },
    },
    korban_menachos: {
      headline: 'Fleur de farine, huile et encens parviennent à l’angle sud-ouest pour la Hagacha et la poignée du Komèts à 3 doigts.',
      facts: {
        who: 'Kohen (consommée dans l’Azara par les Kohanim mâles)',
        where: 'Corne sud-ouest (angle de la Hagacha)',
        rule: '5 Ména’hoth volontaires (Solèth, Ma’havath, Mar’hécheth, ‘Halloth/Rékikin) plus ‘Hoté, Kohanim et Néssa’him.',
      },
      steps: [
        'Approchez le récipient du bord de la corne sud-ouest (Hagacha).',
        'Prélevez une poignée rase (Komèts) avec les trois doigts du milieu.',
        'Brûlez le Komèts et toute la Lévona ; les Kohanim consomment le reste.',
      ],
      callouts: {
        kb_mn_corner: 'Angle SO de la Hagacha',
        kb_mn_kometz: 'Komèts à 3 doigts et Lévona',
      },
    },
    korban_haof: {
      headline: 'Les offrandes d’oiseaux se font par Mélika avec l’ongle du pouce : la ‘Ola en haut au SE, la ‘Hatath en bas au SO.',
      facts: {
        who: 'Kohen pratiquant la Mélika (sans couteau)',
        where: '‘Ola : SE au-dessus du fil rouge · ‘Hatath : SO au-dessous',
        rule: 'La ‘Ola détache la tête et jette le jabot à l’est ; la ‘Hatath laisse la tête attachée et est consommée.',
      },
      steps: [
        'Incisez la nuque par l’arrière avec l’ongle du pouce droit du Kohen (Mélika).',
        'Pressez le sang de la ‘Ola en haut au SE ; aspergez et pressez la ‘Hatath en bas au SO.',
      ],
      callouts: {
        kb_hf_se: 'Angle supérieur SE · ‘Olath HaOf',
        kb_hf_line: 'Sous le fil · ‘Hatath HaOf au SO',
      },
    },
    korban_asham: {
      headline: 'Six Achamoth (ici : Acham Guézéloth avec capital et cinquième) sont abattus au nord et consommés dans l’Azara.',
      facts: {
        who: 'Propriétaire (restitution + cinquième) et Kohanim mâles',
        where: 'Abattage au nord → angles NE et SO sous le fil rouge',
        rule: 'Consommé à l’intérieur de l’Azara pendant un jour et une nuit jusqu’à minuit.',
      },
      steps: [
        'Restituez le bien volé augmenté d’un cinquième (‘houmech) avant l’offrande.',
        'Égorgez au nord et projetez le sang en deux dons qui en font quatre.',
      ],
      callouts: {
        kb_as_ram: 'Bélier d’Acham (Kodchei Kodachim)',
        kb_as_silver: 'Capital + restitution d’un cinquième',
      },
    },
    korban_bechor_maaser: {
      headline: 'Békhor, Ma’asser Béhéma et Pessa’h partagent un unique versement face au Yessod (Matana A’hath).',
      facts: {
        who: 'Kohen (Békhor), propriétaire (Ma’asser), groupe (Pessa’h)',
        where: 'Abattage partout dans l’Azara ; mur occidental au-dessus du Yessod',
        rule: 'Chaque dixième bête sortant de l’enclos est marquée à l’ocre rouge (Sikra).',
      },
      steps: [
        'Marquez d’ocre rouge chaque dixième bête quittant l’enclos.',
        'Versez le sang une seule fois nettement face à une paroi pourvue d’un Yessod en bas.',
      ],
      callouts: {
        kb_bm_pour: 'Versement unique (Matana A’hath)',
        kb_bm_pen: 'Dixième bête marquée à la Sikra',
      },
    },
  },
  sukkos: {
    sukkos_lampstands: {
      headline: 'Comme au Second Temple, de jeunes Kohanim grimpent sur des échelles et versent de l’huile dans quatre coupes d’or au sommet de chaque candélabre.',
      facts: {
        who: 'Kohanim, Léviim, anciens et pèlerins joyeux',
        where: 'Ezrat Nachim, Porte de l’Eau et autel extérieur',
        rule: '« Celui qui n’a pas vu Sim’hath Beith HaCho’éva n’a jamais vu de vraie joie de sa vie. »',
      },
      steps: [
        'Comme au Second Temple, de jeunes Kohanim grimpent sur des échelles et versent de l’huile dans quatre coupes d’or au sommet de chaque candélabre.',
        'Les mèches sont taillées dans les vêtements usés des Kohanim.',
        'Cette lumière atteignait jadis chaque cour de Jérusalem.',
        'Ici, les lampes se dressent dans le parvis extérieur.',
      ],
      callouts: {
        sukkos_lampstands_main: 'Les candélabres d’or',
        sukkos_lampstands_ctx: 'Cinquante coudées de hauteur',
      },
      shittos: [
        'Basculez entre le Loulav et l’Arava pour les processions de Hochanoth autour de l’autel.',
      ],
    },
    sukkos_torch_dance: {
      headline: 'Comme au Second Temple, des hommes pieux et vertueux dansent avec des torches enflammées entre les mains.',
      facts: {
        who: 'Kohanim, Léviim, anciens et pèlerins joyeux',
        where: 'Ezrat Nachim, Porte de l’Eau et autel extérieur',
        rule: '« Celui qui n’a pas vu Sim’hath Beith HaCho’éva n’a jamais vu de vraie joie de sa vie. »',
      },
      steps: [
        'Comme au Second Temple, des hommes pieux et vertueux dansent avec des torches enflammées entre les mains.',
        'Les Léviim jouent de la harpe, de la lyre, des cymbales et d’innombrables autres instruments (la Michna Soukka 5:4 mentionne aussi des trompettes ; le Rambam, Loulav 8:13, les omet, car les trompettes reviennent aux Kohanim selon Bamidbar 10:8).',
        'Ici, ils se tiennent sur les huit marches de la porte intérieure.',
      ],
      callouts: {
        sukkos_torch_dance_main: 'La danse des torches',
        sukkos_torch_dance_ctx: 'Harpes, lyres et cymbales',
      },
      shittos: [
        'Basculez entre le Loulav et l’Arava pour les processions de Hochanoth autour de l’autel.',
      ],
    },
    sukkos_trumpets: {
      headline: 'Au Second Temple, deux Kohanim sonnaient tékia, téroua et tékia au chant du coq, à la Porte Supérieure, sur la dixième marche et dans le parvis.',
      facts: {
        who: 'Kohanim, Léviim, anciens et pèlerins joyeux',
        where: 'Ezrat Nachim, Porte de l’Eau et autel extérieur',
        rule: '« Celui qui n’a pas vu Sim’hath Beith HaCho’éva n’a jamais vu de vraie joie de sa vie. »',
      },
      steps: [
        'Au Second Temple, deux Kohanim sonnaient tékia, téroua et tékia au chant du coq, à la Porte Supérieure, sur la dixième marche et dans le parvis.',
        'À la porte orientale, ils se tournaient vers l’ouest et déclaraient : « Quant à nous, nos yeux sont tournés vers Hachem. »',
        'Ici, ils se tiennent à l’intérieur de la porte orientale du parvis extérieur.',
      ],
      callouts: {
        sukkos_trumpets_main: 'Trompettes au chant du coq',
        sukkos_trumpets_ctx: 'À la porte donnant vers l’orient',
      },
      shittos: [
        'Basculez entre le Loulav et l’Arava pour les processions de Hochanoth autour de l’autel.',
      ],
    },
    sukkos_shiloach_drawing: {
      headline: 'Yéchayahou promet : « Vous puiserez de l’eau avec allégresse aux sources du salut. »',
      facts: {
        who: 'Kohanim, Léviim, anciens et pèlerins joyeux',
        where: 'Ezrat Nachim, Porte de l’Eau et autel extérieur',
        rule: '« Celui qui n’a pas vu Sim’hath Beith HaCho’éva n’a jamais vu de vraie joie de sa vie. »',
      },
      steps: [
        'Yéchayahou promet : « Vous puiserez de l’eau avec allégresse aux sources du salut. »',
        'Comme au Second Temple, un Kohen remplit une fiole d’or de trois log d’eau du Chiloa’h et le peuple monte avec lui.',
        'À leur arrivée à la Porte de l’Eau, les trompettes sonnent tékia, téroua et tékia.',
      ],
      callouts: {
        sukkos_shiloach_drawing_main: 'Puisage de l’eau au Chiloa’h',
        sukkos_shiloach_drawing_ctx: '« Vous puiserez de l’eau avec allégresse »',
      },
      shittos: [
        'Basculez entre le Loulav et l’Arava pour les processions de Hochanoth autour de l’autel.',
      ],
    },
    sukkos_nisuch_hamayim: {
      headline: 'L’eau du Chiloa’h est versée dans le Séfel en argent occidental à côté du vin : le cri « Lève la main ! » rappelle l’épisode du Tsédouki.',
      facts: {
        who: 'Kohen portant la fiole d’or de 3 log',
        where: 'Corne SO de l’autel · Séfel occidental en argent',
        rule: 'Depuis qu’un Tsédouki versa l’eau sur ses pieds et fut lapidé d’éthroguim, la foule observe attentivement.',
      },
      steps: [
        'Montez le Kévech et tournez à gauche vers l’angle sud-ouest.',
        'Versez l’eau dans la coupe occidentale tandis que le vin est versé dans la coupe orientale.',
      ],
      callouts: {
        sk_nw_water: 'Séfel occidental · eau',
        sk_nw_wine: 'Séfel oriental · vin',
      },
    },
    sukkos_hoshanos: {
      headline: 'Au fil des 70 taureaux du Moussaf, les Kohanim font le tour de l’autel bordé de saules — avec des Loulavim (R’ Elazar, Rambam) ou des Aravoth (R’ ‘Hanina, Rav Na‘hman).',
      facts: {
        who: 'Kohanim tournant vers la droite (sens antihoraire)',
        where: 'Autour de l’autel extérieur, sous des saules de 11 coudées',
        rule: '1 tour les jours 1 à 6 ; 7 tours à Hochana Rabba (7e jour).',
      },
      steps: [
        'Dressez de grandes branches de saule de Motsa de 11 coudées se courbant au-dessus du bord de l’autel.',
        'Faites le tour en chantant « Ana Hachem hochi’a na » (7× le 7e jour).',
      ],
      callouts: {
        sk_ho_circuit: 'Procession autour de l’autel (Loulav / Arava)',
        sk_ho_willow: '70 taureaux de Moussaf en 7 jours',
      },
      shittos: [
        'Basculez en direct les Kohanim en 3D entre le Loulav et l’Éthrog (R’ Elazar / Rambam) et les grandes Aravoth (R’ ‘Hanina / Rav Na‘hman).',
      ],
    },
    sukkos_shabbos_barrel: {
      headline: 'Le Chabbat, l’eau n’est pas puisée.',
      facts: {
        who: 'Kohanim, Léviim, anciens et pèlerins joyeux',
        where: 'Ezrat Nachim, Porte de l’Eau et autel extérieur',
        rule: '« Celui qui n’a pas vu Sim’hath Beith HaCho’éva n’a jamais vu de vraie joie de sa vie. »',
      },
      steps: [
        'Le Chabbat, l’eau n’est pas puisée.',
        'Comme au Second Temple, un tonneau d’or non sanctifié est rempli au Chiloa’h dès vendredi et conservé dans une chambre.',
        'Le Chabbat matin, un Kohen y remplit la fiole d’or de trois log, monte le Kévech, tourne à gauche et verse l’eau dans la coupe occidentale en argent.',
        'Si le tonneau s’est renversé ou est resté découvert, on puise au Kiyor.',
      ],
      callouts: {
        sukkos_shabbos_barrel_main: 'Le tonneau d’or du Chabbat',
        sukkos_shabbos_barrel_ctx: 'Eau conservée depuis vendredi, non puisée le Chabbat',
      },
      shittos: [
        'Basculez entre le Loulav et l’Arava pour les processions de Hochanoth autour de l’autel.',
      ],
    },
    sukkos_water_gate: {
      headline: 'Comme au Second Temple, les Kohanim accueillent la fiole d’eau à la porte méridionale par tékia, téroua et tékia.',
      facts: {
        who: 'Kohanim, Léviim, anciens et pèlerins joyeux',
        where: 'Ezrat Nachim, Porte de l’Eau et autel extérieur',
        rule: '« Celui qui n’a pas vu Sim’hath Beith HaCho’éva n’a jamais vu de vraie joie de sa vie. »',
      },
      steps: [
        'Comme au Second Temple, les Kohanim accueillent la fiole d’eau à la porte méridionale par tékia, téroua et tékia.',
        'Consultez les sources halachiques principales indiquées ci-dessous.',
      ],
      callouts: {
        sukkos_water_gate_main: 'Trompettes à la Porte de l’Eau',
        sukkos_water_gate_ctx: 'À la porte sud du parvis extérieur',
      },
      shittos: [
        'Basculez entre le Loulav et l’Arava pour les processions de Hochanoth autour de l’autel.',
      ],
    },
  },
  pesach: {
    pesach_three_groups: {
      headline: 'Le Tamid de l’après-midi est offert en premier.',
      facts: {
        who: 'Tout Israël réparti en trois groupes, Kohanim et Léviim',
        where: 'Azara (rangées de Kohanim munis de Mizrakim d’or et d’argent)',
        rule: 'Abattu le 14 Nissan après-midi en trois vagues tandis que les Léviim chantent le Hallel.',
      },
      steps: [
        'Le Tamid de l’après-midi est offert en premier.',
        'Puis le premier groupe entre, l’Azara se remplit et les portes sont refermées.',
        'Les trompettes sonnent tékia, téroua et tékia.',
        'Lorsque le premier groupe sort, le deuxième entre, puis le troisième : « toute l’assemblée de la communauté d’Israël ».',
      ],
      callouts: {
        pesach_three_groups_main: 'Trois groupes emplissent l’Azara',
        pesach_three_groups_ctx: 'Les portes se ferment derrière chaque groupe',
      },
    },
    pesach_mizrakim: {
      headline: 'Un Israélite égorge l’agneau et un Kohen recueille le sang.',
      facts: {
        who: 'Tout Israël réparti en trois groupes, Kohanim et Léviim',
        where: 'Azara (rangées de Kohanim munis de Mizrakim d’or et d’argent)',
        rule: 'Abattu le 14 Nissan après-midi en trois vagues tandis que les Léviim chantent le Hallel.',
      },
      steps: [
        'Un Israélite égorge l’agneau et un Kohen recueille le sang.',
        'Les Kohanim forment de longues rangées depuis ce lieu jusqu’à l’autel.',
        'Une rangée ne tient que des coupes d’argent et la suivante uniquement des coupes d’or.',
        'Chaque Kohen prend une coupe pleine et rend une coupe vide.',
      ],
      callouts: {
        pesach_mizrakim_main: 'Une rangée d’argent et une rangée d’or',
        pesach_mizrakim_ctx: 'Coupes impossibles à poser au sol',
      },
    },
    pesach_hallel: {
      headline: 'Tandis que les offrandes sont apportées, les Léviim chantent le Hallel.',
      facts: {
        who: 'Tout Israël réparti en trois groupes, Kohanim et Léviim',
        where: 'Azara (rangées de Kohanim munis de Mizrakim d’or et d’argent)',
        rule: 'Abattu le 14 Nissan après-midi en trois vagues tandis que les Léviim chantent le Hallel.',
      },
      steps: [
        'Tandis que les offrandes sont apportées, les Léviim chantent le Hallel.',
        'S’ils achèvent le chant, ils le reprennent, puis une troisième fois, bien qu’en pratique ils ne soient jamais allés jusqu’à la troisième.',
        'Une flûte joue devant l’autel, et à chaque lecture les trompettes sonnent tékia, téroua et tékia.',
      ],
      callouts: {
        pesach_hallel_main: 'Le Hallel pour chaque groupe',
        pesach_hallel_ctx: 'Aussitôt terminé, on le reprend',
      },
    },
    pesach_maklos: {
      headline: 'Écorchage sur des crochets de fer ou des bâtons portés sur les épaules ; lorsque la veille de Pessa’h tombe Chabbat, les trois groupes attendent la nuit sur Har HaBayith, dans le ‘Heil et dans l’Azara.',
      facts: {
        who: '‘Habouroth de pèlerins, Kohanim et Léviim assistants',
        where: 'Crochets du Beith HaMitba’hayim et parvis de l’Azara',
        rule: '‘Hagigath Arba’a Assar en semaine au besoin ; l’Azara est rincée à grande eau après le 3e groupe.',
      },
      steps: [
        'Suspendez chaque agneau de Pessa’h à des crochets de fer ou à un bâton lisse porté à deux.',
        'Lavez abondamment le sol de l’Azara dès que le troisième groupe a terminé.',
      ],
      callouts: {
        ps_mk_staves: 'Crochets de fer et bâtons lisses',
        ps_mk_wash: 'Rinçage du dallage de l’Azara',
      },
    },
  },
  shavuos: {
    shavuos_procession: {
      headline: 'Un bœuf marche devant eux, ses cornes recouvertes d’or et une couronne d’olivier sur la tête.',
      facts: {
        who: 'Pèlerins des Bikourim, Kohanim et Léviim',
        where: 'Route des pèlerins → Ezrat Kohanim et autel',
        rule: 'Les Bikourim ouvrent la saison ; les Chétéi HaLé’hem autorisent le nouveau blé à l’intérieur du Beith HaMikdach.',
      },
      steps: [
        'Un bœuf marche devant eux, ses cornes recouvertes d’or et une couronne d’olivier sur la tête.',
        'Une flûte joue jusqu’à leur arrivée au Har HaBayith.',
        'Là, chacun charge son panier sur sa propre épaule.',
      ],
      callouts: {
        shavuos_procession_main: 'La procession des Bikourim',
        shavuos_procession_ctx: 'Un bœuf aux cornes dorées ouvre la marche',
      },
    },
    shavuos_mikra_bikkurim: {
      headline: 'Les Léviim chantent : « Je T’exalte, Hachem, car Tu m’as relevé. »',
      facts: {
        who: 'Pèlerins des Bikourim, Kohanim et Léviim',
        where: 'Route des pèlerins → Ezrat Kohanim et autel',
        rule: 'Les Bikourim ouvrent la saison ; les Chétéi HaLé’hem autorisent le nouveau blé à l’intérieur du Beith HaMikdach.',
      },
      steps: [
        'Les Léviim chantent : « Je T’exalte, Hachem, car Tu m’as relevé. »',
        'L’homme descend le panier de son épaule et le tient par le bord.',
        'Le Kohen glisse sa main en dessous, ils le balancent, puis l’homme achève la lecture d’« Un Araméen voulait perdre mon père », pose le panier près de l’autel, se prosterne et sort.',
      ],
      callouts: {
        shavuos_mikra_bikkurim_main: 'Déclaration sur les prémices',
        shavuos_mikra_bikkurim_ctx: 'Balancement à côté de l’autel',
      },
    },
    shavuos_shtei_halechem: {
      headline: 'Deux pains ‘hamets sont balancés deux fois avec les deux agneaux : les seuls Chélamim communautaires (Kodchei Kodachim).',
      facts: {
        who: 'Kohen balançant les pains et les agneaux',
        where: 'À l’est de l’autel (table des pains)',
        rule: 'Balancés vivants (Ténoufa bé’Hayim) puis après l’abattage ; consommés uniquement par les Kohanim mâles à l’intérieur.',
      },
      steps: [
        'Balancez les deux pains ‘hamets à côté des deux agneaux vivants.',
        'Égorgez au nord et balancez de nouveau avec la poitrine et la cuisse ; un pain revient au Kohen Gadol.',
      ],
      callouts: {
        sv_sl_loaves: 'Deux pains ‘hamets (7×4 téfa’him)',
        sv_sl_lambs: 'Kivséi Atséreth (Kodchei Kodachim)',
      },
    },
    shavuos_new_harvest: {
      headline: 'Le deuxième jour de Pessa’h, l’Omer autorise la nouvelle récolte partout ailleurs.',
      facts: {
        who: 'Pèlerins des Bikourim, Kohanim et Léviim',
        where: 'Route des pèlerins → Ezrat Kohanim et autel',
        rule: 'Les Bikourim ouvrent la saison ; les Chétéi HaLé’hem autorisent le nouveau blé à l’intérieur du Beith HaMikdach.',
      },
      steps: [
        'Le deuxième jour de Pessa’h, l’Omer autorise la nouvelle récolte partout ailleurs.',
        'Les deux pains (Chétéi HaLé’hem) l’autorisent dans le Beith HaMikdach.',
        'Dès lors, on apporte des offrandes de farine issues du nouveau blé et les prémices sont acceptées.',
      ],
      callouts: {
        shavuos_new_harvest_main: 'Nouvelle récolte au Beith HaMikdach',
        shavuos_new_harvest_ctx: 'Les deux pains ouvrent la nouvelle moisson',
      },
    },
  },
  hakhel: {
    hakhel_bimah: {
      headline: 'Les trompettes retentissent dans tout Jérusalem pour rassembler le peuple.',
      facts: {
        who: 'Roi d’Israël, Kohen Gadol et chaque homme, femme et enfant',
        where: 'Estrade en bois dans l’Ezrat Nachim (Ezrat Israël au Second Temple)',
        rule: 'Célébré à Soukkoth après l’année de Chémita ; le roi lit des passages choisis de Dévarim.',
      },
      steps: [
        'Les trompettes retentissent dans tout Jérusalem pour rassembler le peuple.',
        'Une grande estrade de bois se dresse dans le parvis extérieur.',
        '« Rassemble le peuple : les hommes, les femmes, les enfants et l’étranger qui est dans tes portes. »',
        'On y amène aussi les jeunes enfants, afin de récompenser ceux qui les portent.',
      ],
      callouts: {
        hakhel_bimah_main: 'Une estrade de bois',
        hakhel_bimah_ctx: 'Les trompettes convoquent la nation',
      },
    },
    hakhel_passing_scroll: {
      headline: 'L’officiant de la synagogue prend le Séfer Torah et le remet au chef de la synagogue.',
      facts: {
        who: 'Roi d’Israël, Kohen Gadol et chaque homme, femme et enfant',
        where: 'Estrade en bois dans l’Ezrat Nachim (Ezrat Israël au Second Temple)',
        rule: 'Célébré à Soukkoth après l’année de Chémita ; le roi lit des passages choisis de Dévarim.',
      },
      steps: [
        'L’officiant de la synagogue prend le Séfer Torah et le remet au chef de la synagogue.',
        'Celui-ci le passe au Ségan, le Ségan au Kohen Gadol, et le Kohen Gadol au roi.',
      ],
      callouts: {
        hakhel_passing_scroll_main: 'Le rouleau est transmis au roi',
        hakhel_passing_scroll_ctx: 'De main en main, par respect',
      },
    },
    hakhel_king_reads: {
      headline: 'Le roi lit depuis le début de Dévarim jusqu’au Chéma, puis « Véhaya im chamoa », les dîmes, le passage du roi, les bénédictions et les malédictions.',
      facts: {
        who: 'Roi d’Israël, Kohen Gadol et chaque homme, femme et enfant',
        where: 'Estrade en bois dans l’Ezrat Nachim (Ezrat Israël au Second Temple)',
        rule: 'Célébré à Soukkoth après l’année de Chémita ; le roi lit des passages choisis de Dévarim.',
      },
      steps: [
        'Le roi lit depuis le début de Dévarim jusqu’au Chéma, puis « Véhaya im chamoa », les dîmes, le passage du roi, les bénédictions et les malédictions.',
        'Il a le droit de lire assis ; s’il se tient debout, il est loué, comme le fut le roi Agrippa au Second Temple.',
      ],
      callouts: {
        hakhel_king_reads_main: 'Le roi lit Dévarim',
        hakhel_king_reads_ctx: 'D’« Élé HaDévarim » aux bénédictions et malédictions',
      },
    },
    hakhel_as_at_sinai: {
      headline: 'Après la lecture suivent huit bénédictions : pour la Torah, l’Avoda, la reconnaissance, les fêtes, le Beith HaMikdach, Israël, les Kohanim et la prière.',
      facts: {
        who: 'Roi d’Israël, Kohen Gadol et chaque homme, femme et enfant',
        where: 'Estrade en bois dans l’Ezrat Nachim (Ezrat Israël au Second Temple)',
        rule: 'Célébré à Soukkoth après l’année de Chémita ; le roi lit des passages choisis de Dévarim.',
      },
      steps: [
        'Après la lecture suivent huit bénédictions : pour la Torah, l’Avoda, la reconnaissance, les fêtes, le Beith HaMikdach, Israël, les Kohanim et la prière.',
        'Le Rambam écrit que chacun doit écouter avec crainte révérencielle et une joie frémissante, comme au jour où la Torah fut donnée au Sinaï, comme s’il l’entendait de Hachem Lui-même.',
      ],
      callouts: {
        hakhel_as_at_sinai_main: 'Comme au jour du don de la Torah',
        hakhel_as_at_sinai_ctx: 'Huit bénédictions après la lecture',
      },
    },
  },
  yovel: {
    yovel_sanhedrin: {
      headline: '« Je rétablirai tes juges comme autrefois. »',
      facts: {
        who: 'Grand Sanhédrin et tout Israël',
        where: 'Lichkath HaGazith et tout le pays d’Israël',
        rule: 'À Yom Kippour de la 50e année, le Chofar proclame la liberté et le retour des terres ancestrales.',
      },
      steps: [
        '« Je rétablirai tes juges comme autrefois. »',
        'Soixante et onze anciens siègent en demi-cercle afin que chacun puisse voir les autres, et deux scribes se tiennent devant eux.',
        'Seul le Grand Beith Din compte les années et sanctifie la cinquantième.',
        'Yé’hezkel ne décrivant pas leur salle, ils sont représentés ici dans le parvis extérieur.',
      ],
      callouts: {
        yovel_sanhedrin_main: 'Le Sanhédrin sanctifie l’année',
        yovel_sanhedrin_ctx: 'Soixante et onze en demi-cercle',
      },
    },
    yovel_shofar: {
      headline: 'Lorsque le Yovel est observé, le Beith Din sonne le Chofar en premier à Yom Kippour.',
      facts: {
        who: 'Grand Sanhédrin et tout Israël',
        where: 'Lichkath HaGazith et tout le pays d’Israël',
        rule: 'À Yom Kippour de la 50e année, le Chofar proclame la liberté et le retour des terres ancestrales.',
      },
      steps: [
        'Lorsque le Yovel est observé, le Beith Din sonne le Chofar en premier à Yom Kippour.',
        'Puis chaque Israélite émet neuf sonneries.',
        'Le Rambam tranche que ce Chofar est la corne recourbée d’un bélier, comme à Roch Hachana.',
        'Rabbi Yéhouda enseigne que pour le Yovel, il s’agit de la corne d’un bouquetin sauvage.',
      ],
      callouts: {
        yovel_shofar_main: 'Le Chofar du Yovel',
        yovel_shofar_ctx: 'Le Beith Din sonne en premier',
      },
    },
    yovel_freedom: {
      headline: 'Dès Roch Hachana de l’année du Yovel, les serviteurs hébreux ne rentrent pas chez eux mais cessent de travailler pour leurs maîtres.',
      facts: {
        who: 'Grand Sanhédrin et tout Israël',
        where: 'Lichkath HaGazith et tout le pays d’Israël',
        rule: 'À Yom Kippour de la 50e année, le Chofar proclame la liberté et le retour des terres ancestrales.',
      },
      steps: [
        'Dès Roch Hachana de l’année du Yovel, les serviteurs hébreux ne rentrent pas chez eux mais cessent de travailler pour leurs maîtres.',
        'Ils mangent, boivent et se réjouissent, des couronnes sur la tête, jusqu’à ce que Yom Kippour arrive, que le Beith Din sonne le Chofar, qu’ils retournent dans leurs foyers et que les champs reviennent à leurs propriétaires.',
      ],
      callouts: {
        yovel_freedom_main: 'Les serviteurs deviennent libres',
        yovel_freedom_ctx: 'Dix jours avec des couronnes sur la tête',
      },
    },
    yovel_proclamation: {
      headline: '« Vous ferez retentir le Chofar dans tout votre pays. »',
      facts: {
        who: 'Grand Sanhédrin et tout Israël',
        where: 'Lichkath HaGazith et tout le pays d’Israël',
        rule: 'À Yom Kippour de la 50e année, le Chofar proclame la liberté et le retour des terres ancestrales.',
      },
      steps: [
        '« Vous ferez retentir le Chofar dans tout votre pays. »',
        'Lorsque le Yovel est observé, le son se propage depuis le Beith Din jusqu’à chaque région dans les frontières d’Israël.',
        'Le Yovel ne s’applique que lorsque toutes les tribus vivent dans le Pays, chacune sur son lot.',
        'Les anneaux de lumière symbolisent la propagation du son.',
      ],
      callouts: {
        yovel_proclamation_main: 'Dans tout votre pays',
        yovel_proclamation_ctx: '« Proclamez la liberté dans le pays »',
      },
    },
  },
  rosh_chodesh: {
    rc_night_watch: {
      headline: 'Yé’hezkel mentionne une chambre pour les Kohanim chargés de la garde de la Maison.',
      facts: {
        who: 'Kohanim de garde, sonneurs de trompettes et Léviim',
        where: 'Azara, Doukhan et autel extérieur',
        rule: 'Deux trompettes d’argent retentissent pendant le Moussaf (avec le bouc ‘Hatath pour Hachem).',
      },
      steps: [
        'Yé’hezkel mentionne une chambre pour les Kohanim chargés de la garde de la Maison.',
        'Les postes sont disposés comme dans la Michna : trois pour les Kohanim et vingt et un pour les Léviim.',
        'Le préposé visite chaque poste précédé de torches allumées, et le garde le salue : « La paix soit sur vous. »',
      ],
      callouts: {
        rc_night_watch_main: 'La garde nocturne',
        rc_night_watch_ctx: 'Sentinelles en vingt-quatre endroits',
      },
    },
    rc_inspection: {
      headline: 'Comme au Second Temple, les Kohanim se divisent en deux groupes avant l’aube.',
      facts: {
        who: 'Kohanim de garde, sonneurs de trompettes et Léviim',
        where: 'Azara, Doukhan et autel extérieur',
        rule: 'Deux trompettes d’argent retentissent pendant le Moussaf (avec le bouc ‘Hatath pour Hachem).',
      },
      steps: [
        'Comme au Second Temple, les Kohanim se divisent en deux groupes avant l’aube.',
        'Le Chabbat, ils emploient des lampes allumées à l’avance.',
        'Les autres jours, ils portent deux torches.',
        'L’un fait le tour par l’est et l’autre par l’ouest, en inspectant tout sur leur passage.',
      ],
      callouts: {
        rc_inspection_main: 'La ronde d’avant l’aube',
        rc_inspection_ctx: '« Paix ! Tout est en paix. »',
      },
    },
    rc_musaf: {
      headline: 'Les trompettes d’argent annoncent le Moussaf de Roch ‘Hodech — avec le Sé’ir ‘Hatath particulier offert pour Hachem.',
      facts: {
        who: 'Deux Kohanim trompettistes et chœur des Léviim',
        where: 'Côté de l’autel et estrade du Doukhan',
        rule: '2 taureaux, 1 bélier, 7 agneaux et 1 bouc en offrande d’expiation (pour la diminution de la lune).',
      },
      steps: [
        'Sonnez des trompettes d’argent martelé pendant les holocaustes du Moussaf.',
        'Chantez le psaume de Roch ‘Hodech ; récitez le Hallel selon la coutume.',
      ],
      callouts: {
        rc_ms_trumpets: 'Deux ‘Hatsotsroth d’argent',
        rc_ms_altar: 'Moussaf + Sé’ir ‘Hatath pour Hachem',
      },
    },
    rc_birkas_kohanim: {
      headline: 'Après la Kétoreth, les Kohanim se tiennent sur les marches de l’Oulam.',
      facts: {
        who: 'Kohanim de garde, sonneurs de trompettes et Léviim',
        where: 'Azara, Doukhan et autel extérieur',
        rule: 'Deux trompettes d’argent retentissent pendant le Moussaf (avec le bouc ‘Hatath pour Hachem).',
      },
      steps: [
        'Après la Kétoreth, les Kohanim se tiennent sur les marches de l’Oulam.',
        'Ils lèvent les mains au-dessus de leurs têtes et récitent les trois versets comme une seule bénédiction, en prononçant le Nom tel qu’il est écrit.',
        'Le Kohen Gadol ne lève pas les mains plus haut que le Tsits.',
        'Plus tard, à chaque pause du chant des Léviim, le peuple se prosterne.',
      ],
      callouts: {
        rc_birkas_kohanim_main: 'Birkath Kohanim',
        rc_birkas_kohanim_ctx: 'Depuis les marches de l’Oulam',
      },
    },
  },
  parah_adumah: {
    parah_causeway: {
      headline: 'Après 7 jours de réclusion à Beith HaÉven et l’immersion Tévoul Yom, le Kohen traverse la chaussée à arches vers le Har HaMich’ha.',
      facts: {
        who: 'Kohen chargé de la combustion, aides, anciens et enfants purs assis sur des portes posées sur des bœufs',
        where: 'Chaussée à doubles arches au-dessus du Na’hal Kidron',
        rule: 'Les doubles arches font écran contre une tombe cachée ; le statut Tévoul Yom réfute les Tsédoukim.',
      },
      steps: [
        'Des enfants, assis sur des portes posées sur des bœufs, des coupes de pierre à la main, vont puiser l’eau du Chiloa’h.',
        'Traversez la chaussée voûtée tandis que les anciens précèdent le cortège vers la montagne.',
      ],
      callouts: {
        pa_cw_bridge: 'Arches superposées',
        pa_cw_heifer: 'Para Adouma et Kohen Tévoul Yom',
      },
    },
    parah_sightline: {
      headline: 'Le Kohen se tient au sommet du Har HaMich’ha et se tourne vers l’ouest.',
      facts: {
        who: 'Kohen chargé de la combustion (Tévoul Yom), aides et anciens',
        where: 'Chaussée à doubles arches → Har HaMich’ha',
        rule: 'Préparée hors du camp face à l’entrée du Héikhal, par-dessus le mur oriental bâti plus bas.',
      },
      steps: [
        'Le Kohen se tient au sommet du Har HaMich’ha et se tourne vers l’ouest.',
        'Il regarde à travers la porte orientale du parvis extérieur et celle du parvis intérieur jusqu’à l’entrée du Héikhal, puis asperge le sang sept fois dans sa direction.',
        'Au Second Temple, le mur oriental fut bâti bas précisément à cette fin.',
      ],
      callouts: {
        parah_sightline_main: 'Face à l’entrée du Héikhal',
        parah_sightline_ctx: 'À travers les portes vers la Maison',
      },
    },
    parah_pyre: {
      headline: 'Le bois est empilé comme une tour — cèdre, pin, cyprès et figuier lisse — percée d’ouvertures et orientée vers l’ouest.',
      facts: {
        who: 'Kohen chargé de la combustion (Tévoul Yom), aides et anciens',
        where: 'Chaussée à doubles arches → Har HaMich’ha',
        rule: 'Préparée hors du camp face à l’entrée du Héikhal, par-dessus le mur oriental bâti plus bas.',
      },
      steps: [
        'Le bois est empilé comme une tour — cèdre, pin, cyprès et figuier lisse — percée d’ouvertures et orientée vers l’ouest.',
        'Après l’aspersion, le Kohen allume le bûcher.',
        'Il demande trois fois pour chaque élément : « Est-ce du bois de cèdre ? Est-ce de l’hysope ? Est-ce de la laine écarlate ? »',
        'Ils répondent « Oui ! », puis il les lie ensemble et les jette dans le feu.',
      ],
      callouts: {
        parah_pyre_main: 'Cèdre, hysope et laine écarlate',
        parah_pyre_ctx: 'Le bûcher sur le Har HaMich’ha',
      },
    },
    parah_ashes: {
      headline: 'Une fois la combustion achevée, on bat les restes avec des bâtons et on les tamise.',
      facts: {
        who: 'Kohen chargé de la combustion (Tévoul Yom), aides et anciens',
        where: 'Chaussée à doubles arches → Har HaMich’ha',
        rule: 'Préparée hors du camp face à l’entrée du Héikhal, par-dessus le mur oriental bâti plus bas.',
      },
      steps: [
        'Une fois la combustion achevée, on bat les restes avec des bâtons et on les tamise.',
        'Les cendres sont réparties en trois parts.',
        'Une part est conservée dans le ‘Héil, gardée pour les générations futures.',
        'Une part reste sur le Har HaMich’ha pour les aspersions sur Israël, et la dernière est partagée entre tous les Michmaroth de Kohanim qui sanctifient l’eau avec elle.',
      ],
      callouts: {
        parah_ashes_main: 'Les cendres en trois parts',
        parah_ashes_ctx: 'Le ‘Héil, la montagne et les Michmaroth',
      },
    },
  },
  shabbos_lechem: {
    shabbos_entering_watch: {
      headline: 'Vingt-quatre Michmaroth de Kohanim officient à tour de rôle, une semaine chacun, et se relaient le Chabbat.',
      facts: {
        who: 'Michmaroth entrant et sortant, Kohen Gadol et Léviim',
        where: 'Choul’han du Héikhal et autel extérieur',
        rule: '12 pains frais remplacent simultanément ceux de la semaine écoulée sans laisser la table nue ; les deux Bazikhim brûlent après le Moussaf.',
      },
      steps: [
        'Vingt-quatre Michmaroth de Kohanim officient à tour de rôle, une semaine chacun, et se relaient le Chabbat.',
        'Le Michmar sortant offre le Tamid du matin et le Moussaf.',
        'Le Michmar entrant offre le Tamid de l’après-midi, et ceux qui sortent bénissent ceux qui arrivent : « Que Celui qui a fait résider Son Nom dans cette Maison fasse régner parmi vous l’amour, la fraternité, la paix et l’amitié. »',
      ],
      callouts: {
        shabbos_entering_watch_main: 'La bénédiction des Michmaroth',
        shabbos_entering_watch_ctx: 'Amour, fraternité, paix et amitié',
      },
      shittos: [
        'Basculez la forme des pains entre le coffret ouvert (Rambam) et la barque oscillante (Rabbi Yo’hanan).',
        'Comparez les Bazikhim posés à côté des pains (Rambam) ou au sommet des piles (Rachi).',
      ],
    },
    shabbos_lechem_exchange: {
      headline: 'Quatre Kohanim entrent dans le Héikhal.',
      facts: {
        who: 'Michmaroth entrant et sortant, Kohen Gadol et Léviim',
        where: 'Choul’han du Héikhal et autel extérieur',
        rule: '12 pains frais remplacent simultanément ceux de la semaine écoulée sans laisser la table nue ; les deux Bazikhim brûlent après le Moussaf.',
      },
      steps: [
        'Quatre Kohanim entrent dans le Héikhal.',
        'Deux portent les nouveaux pains en deux rangées, et deux portent les Bazikhim, les coupes d’encens.',
        'Quatre les ont précédés pour retirer les anciens pains : tandis que ceux-ci tirent, les autres posent, un téfa’h contre un téfa’h, car il est écrit : « devant Moi constamment ».',
      ],
      callouts: {
        shabbos_lechem_exchange_main: 'L’échange des pains',
        shabbos_lechem_exchange_ctx: 'Un téfa’h contre un téfa’h',
      },
      shittos: [
        'Basculez la forme des pains entre le coffret ouvert (Rambam) et la barque oscillante (Rabbi Yo’hanan).',
        'Comparez les Bazikhim posés à côté des pains (Rambam) ou au sommet des piles (Rachi).',
      ],
    },
    shabbos_bazichim_burning: {
      headline: 'Après le Moussaf de Chabbat, les deux coupes d’encens brûlent et les 12 pains sont partagés (4 ou 5 pour le Kohen Gadol, ou la moitié).',
      facts: {
        who: 'Michmaroth entrant et sortant et Kohen Gadol',
        where: 'Autel extérieur (2e bûcher) et parvis nord/sud',
        rule: '6/6 (ou 7/5 selon Rabbi Yéhouda) ; le Kohen Gadol en reçoit 4 ou 5 (les Sages), toujours 5 (Rabbi), ou la moitié de chaque Michmar (Rambam).',
      },
      steps: [
        'Faites brûler les deux Bazikhim d’or remplis d’encens après le Moussaf de Chabbat.',
        'Partagez les pains encore chauds par miracle entre les Michmaroth entrant et sortant.',
      ],
      callouts: {
        sh_bb_bazich: 'Bazikhim d’encens',
        sh_bb_loaves: 'Douze pains du Lé’hem HaPanim',
      },
      shittos: [
        'Comparez les Bazikhim reposant à côté des pains (Rambam) ou au sommet des piles (Rachi).',
        'Basculez la forme des pains entre le coffret ouvert (Rambam) et la barque oscillante (Rabbi Yo’hanan).',
      ],
    },
    shabbos_musaf_song: {
      headline: 'Les trompettes retentissent sur le vin des offrandes et les Léviim chantent.',
      facts: {
        who: 'Michmaroth entrant et sortant, Kohen Gadol et Léviim',
        where: 'Choul’han du Héikhal et autel extérieur',
        rule: '12 pains frais remplacent simultanément ceux de la semaine écoulée sans laisser la table nue ; les deux Bazikhim brûlent après le Moussaf.',
      },
      steps: [
        'Les trompettes retentissent sur le vin des offrandes et les Léviim chantent.',
        'Au Tamid du matin de Chabbat, ils chantent « Psaume, cantique pour le jour du Chabbat ».',
        'Au Moussaf, ils chantent le cantique Ha’azinou, une section chaque Chabbat, achevé en six semaines.',
        'À Min’ha, ils chantent un passage chaque Chabbat selon un cycle de trois semaines.',
      ],
      callouts: {
        shabbos_musaf_song_main: 'Les chants du Chabbat',
        shabbos_musaf_song_ctx: '« Psaume, cantique pour le jour du Chabbat »',
      },
      shittos: [
        'Basculez la forme des pains entre le coffret ouvert (Rambam) et la barque oscillante (Rabbi Yo’hanan).',
        'Comparez les Bazikhim posés à côté des pains (Rambam) ou au sommet des piles (Rachi).',
      ],
    },
  },
  kiddush_hachodesh: {
    kh_witnesses: {
      headline: 'Quiconque a aperçu la nouvelle lune se hâte vers Jérusalem.',
      facts: {
        who: 'Témoins, Sanhédrin et messagers des signaux de feu',
        where: 'Beith Ya’azek → chaîne de signaux sur le Har HaMich’ha',
        rule: 'Le Beith Din proclame « Mékoudach ! » ; des feux de cèdre et d’olivier annoncent le nouveau mois jusqu’à Babel.',
      },
      steps: [
        'Quiconque a aperçu la nouvelle lune se hâte vers Jérusalem.',
        'Les témoins se rassemblent dans une vaste cour nommée Beith Ya’azek.',
        'Le Beith Din les y interroge, en commençant par le couple arrivé en premier.',
        'On demande au plus âgé : « Dis-nous comment tu as vu la lune : devant le soleil ou derrière lui ? Au nord ou au sud ? »',
      ],
      callouts: {
        kh_witnesses_main: 'Les témoins de la nouvelle lune',
        kh_witnesses_ctx: '« Dis-nous comment tu as vu la lune »',
      },
    },
    kh_mekudash: {
      headline: 'Les paroles des deux témoins concordent.',
      facts: {
        who: 'Témoins, Sanhédrin et messagers des signaux de feu',
        where: 'Beith Ya’azek → chaîne de signaux sur le Har HaMich’ha',
        rule: 'Le Beith Din proclame « Mékoudach ! » ; des feux de cèdre et d’olivier annoncent le nouveau mois jusqu’à Babel.',
      },
      steps: [
        'Les paroles des deux témoins concordent.',
        'Le chef du Beith Din dit « Mékoudach » (« Sanctifié »), et tout le peuple répond après lui : « Mékoudach, mékoudach ! »',
        'Cela ne s’accomplit que de jour.',
        'Si la nuit tombe avant que le mot ne soit prononcé, le mois n’est pas sanctifié ce jour-là.',
      ],
      callouts: {
        kh_mekudash_main: '« Mékoudach ! »',
        kh_mekudash_ctx: 'Le chef du Beith Din parle et tout le peuple répond',
      },
    },
    kh_masuos_olives: {
      headline: 'La nuit suivant le trentième jour, un homme se tient au sommet du Har HaMich’ha, le mont des Oliviers.',
      facts: {
        who: 'Témoins, Sanhédrin et messagers des signaux de feu',
        where: 'Beith Ya’azek → chaîne de signaux sur le Har HaMich’ha',
        rule: 'Le Beith Din proclame « Mékoudach ! » ; des feux de cèdre et d’olivier annoncent le nouveau mois jusqu’à Babel.',
      },
      steps: [
        'La nuit suivant le trentième jour, un homme se tient au sommet du Har HaMich’ha, le mont des Oliviers.',
        'Il tient de longues perches de cèdre entourées de roseaux, de bois résineux et d’étoupe de lin liés par une corde, et il y met le feu.',
        'Il agite la flamme de droite à gauche et de haut en bas jusqu’à voir un autre homme répondre de même sur la montagne voisine.',
      ],
      callouts: {
        kh_masuos_olives_main: 'Le signal de feu sur le Har HaMich’ha',
        kh_masuos_olives_ctx: 'Perches de cèdre, roseaux, bois résineux et lin',
      },
    },
    kh_beacon_chain: {
      headline: 'Du Har HaMich’ha, le feu passe à Sartava, de Sartava à Grofina, de Grofina à ‘Havran et de ‘Havran à Beith Biltin.',
      facts: {
        who: 'Témoins, Sanhédrin et messagers des signaux de feu',
        where: 'Beith Ya’azek → chaîne de signaux sur le Har HaMich’ha',
        rule: 'Le Beith Din proclame « Mékoudach ! » ; des feux de cèdre et d’olivier annoncent le nouveau mois jusqu’à Babel.',
      },
      steps: [
        'Du Har HaMich’ha, le feu passe à Sartava, de Sartava à Grofina, de Grofina à ‘Havran et de ‘Havran à Beith Biltin.',
        'Là-bas, l’homme agite sa torche jusqu’à voir tout l’exil devant lui tel un immense brasier, car chacun monte sur son toit avec une torche.',
        'Plus tard, les Koutim allumèrent de faux feux, et l’on envoya désormais des messagers.',
      ],
      callouts: {
        kh_beacon_chain_main: 'De montagne en montagne',
        kh_beacon_chain_ctx: 'Har HaMich’ha, Sartava, Grofina, ‘Havran, Beith Biltin',
      },
    },
  },
  korban_haomer: {
    omer_night_reaping: {
      headline: 'Les messagers du Beith Din ont lié l’orge en gerbes avant Yom Tov.',
      facts: {
        who: 'Moissonneurs, témoins et Kohen officiant',
        where: 'Champ d’orge de la vallée → angle sud-ouest de l’autel',
        rule: 'Moissonné avec solennité dans la nuit du 16 Nissan ; autorise la nouvelle récolte dans tout le pays.',
      },
      steps: [
        'Les messagers du Beith Din ont lié l’orge en gerbes avant Yom Tov.',
        'Les habitants des villes voisines s’assemblent afin que la moisson se fasse devant une grande foule.',
        'Le moissonneur demande : « Le soleil s’est-il couché ? » — « Oui ! »',
        '« Avec cette faucille ? » — « Dans ce panier ? » Chaque question est posée trois fois contre les Baytoussim.',
      ],
      callouts: {
        omer_night_reaping_main: 'Moisson de l’Omer la nuit',
        omer_night_reaping_ctx: 'Trois hommes, trois paniers, trois faucilles',
      },
    },
    omer_parching_sieves: {
      headline: 'Les paniers sont apportés dans l’Azara.',
      facts: {
        who: 'Moissonneurs, témoins et Kohen officiant',
        where: 'Champ d’orge de la vallée → angle sud-ouest de l’autel',
        rule: 'Moissonné avec solennité dans la nuit du 16 Nissan ; autorise la nouvelle récolte dans tout le pays.',
      },
      steps: [
        'Les paniers sont apportés dans l’Azara.',
        'Le grain est grillé dans un tuyau percé de trous, « afin que le feu atteigne toute la récolte ».',
        'On l’étale dans l’Azara au vent, on le moud en gruau, et l’on en prélève un issaron tamisé dans treize tamis.',
      ],
      callouts: {
        omer_parching_sieves_main: 'Feu, vent et treize tamis',
        omer_parching_sieves_ctx: 'De trois séa d’orge à un issaron',
      },
    },
    omer_tenufah: {
      headline: 'Au matin, la farine est mêlée d’huile et l’on dépose de l’encens dessus.',
      facts: {
        who: 'Moissonneurs, témoins et Kohen officiant',
        where: 'Champ d’orge de la vallée → angle sud-ouest de l’autel',
        rule: 'Moissonné avec solennité dans la nuit du 16 Nissan ; autorise la nouvelle récolte dans tout le pays.',
      },
      steps: [
        'Au matin, la farine est mêlée d’huile et l’on dépose de l’encens dessus.',
        'Du côté est, un Kohen la balance d’avant en arrière, de haut en bas.',
        'Il l’approche de l’angle sud-ouest de l’autel, en prélève une poignée et la brûle sur l’autel.',
        'Le reste est mangé par les Kohanim, et un agneau est offert avec l’Omer.',
      ],
      callouts: {
        omer_tenufah_main: 'Le balancement de l’Omer',
        omer_tenufah_ctx: 'D’avant en arrière, de haut en bas',
      },
    },
    omer_chadash_permitted: {
      headline: 'L’Omer ayant été offert, le grain nouveau est immédiatement permis.',
      facts: {
        who: 'Moissonneurs, témoins et Kohen officiant',
        where: 'Champ d’orge de la vallée → angle sud-ouest de l’autel',
        rule: 'Moissonné avec solennité dans la nuit du 16 Nissan ; autorise la nouvelle récolte dans tout le pays.',
      },
      steps: [
        'L’Omer ayant été offert, le grain nouveau est immédiatement permis.',
        'Ceux qui quittent l’Azara trouvent le marché de Jérusalem déjà rempli de farine et de grain grillé.',
        'Ceux qui habitent loin peuvent en manger dès midi, sachant que le Beith Din n’est point lent à agir.',
        'À compter de ce jour, Israël dénombre sept semaines jusqu’à Chavouoth.',
      ],
      callouts: {
        omer_chadash_permitted_main: 'Le grain nouveau est permis',
        omer_chadash_permitted_ctx: '« Rempli de farine et de grain grillé »',
      },
    },
  },
  rosh_hashanah: {
    rh_shofar_trumpets: {
      headline: 'Aux portes orientales, le Chofar retentit longuement entre deux courtes trompettes d’argent : corne de bouquetin (Michna) ou de bélier (Rambam).',
      facts: {
        who: 'Sonneur de Chofar et deux Kohanim trompettistes',
        where: 'Portes orientales et Har HaBayith uniquement',
        rule: 'Le Chofar dure plus longtemps que les trompettes car la mitsva du jour de Roch Hachana est le Chofar.',
      },
      steps: [
        'Commencez à sonner le Chofar et les trompettes d’argent ensemble.',
        'Les trompettes cessent plus tôt tandis que le Chofar prolonge la sonnerie.',
      ],
      callouts: {
        rh_st_shofar: 'Chofar (bouquetin / bélier)',
        rh_st_trumpets: '‘Hatsotsroth d’argent',
      },
      shittos: [
        'Basculez en direct le Chofar en 3D entre la corne droite de bouquetin (Michna) et la corne recourbée de bélier (Rambam / Rabbi Yéhouda).',
      ],
    },
    rh_musaf_offerings: {
      headline: 'Le Moussaf du jour comprend un taureau, un bélier, sept agneaux et un bouc en offrande d’expiation.',
      facts: {
        who: 'Sonneur de Chofar, trompettistes, Léviim et assemblée',
        where: 'Portes orientales et autel',
        rule: 'Le Chofar sonne longuement, les trompettes brièvement — uniquement aux portes orientales du Beith HaMikdach.',
      },
      steps: [
        'Le Moussaf du jour comprend un taureau, un bélier, sept agneaux et un bouc en offrande d’expiation.',
        'Le Moussaf de Roch ‘Hodech est offert aussi, car ce jour réunit les deux célébrations.',
        'Pendant le Moussaf, les Léviim chantent : « Chantez avec allégresse à D.ieu, notre force. »',
        'Au Tamid de l’après-midi, ils chantent : « La voix de Hachem fait trembler le désert. »',
      ],
      callouts: {
        rh_musaf_offerings_main: 'Le Moussaf du jour',
        rh_musaf_offerings_ctx: '« Chantez avec allégresse à D.ieu, notre force »',
      },
      shittos: [
        'Basculez entre la corne droite de bouquetin (Michna) et la corne recourbée de bélier (Rambam).',
      ],
    },
    rh_malchuyos: {
      headline: 'L’assemblée se tient dans la crainte révérencielle pour entendre Malkhouyoth, Zikhronoth et Chofaroth avec tékia-téroua-tékia.',
      facts: {
        who: 'Kohanim et nation assemblée',
        where: 'Portes orientales et parvis extérieurs',
        rule: 'Trois séries de trois sonneries accompagnent les bénédictions de dix versets.',
      },
      steps: [
        'Récitez dix versets chacun pour la Royauté, le Souvenir et le Chofar.',
        'Écoutez tékia, téroua et tékia après chaque bénédiction.',
      ],
      callouts: {
        rh_ml_crowd: 'La nation debout dans la crainte',
        rh_ml_blow: 'Chofar et trompettes',
      },
      shittos: [
        'Basculez entre la corne droite de bouquetin et la corne recourbée de bélier.',
      ],
    },
  },
  chanukas_habayis: {
    chanukah_bayis_procession: {
      headline: 'Les lois de l’autel sont transmises à Yé’hezkel pour le jour où il sera érigé.',
      facts: {
        who: 'Dirigeants, Kohanim, Léviim et tout Israël assemblé',
        where: 'Parvis, autel et inauguration du Sanctuaire',
        rule: 'Marque la consécration sacrée et les offrandes inaugurales du Beith HaMikdach.',
      },
      steps: [
        'Les lois de l’autel sont transmises à Yé’hezkel pour le jour où il sera érigé.',
        'D’abord, les Kohanim de la lignée de Tsadok reçoivent un jeune taureau en ‘Hatath, et son sang est appliqué sur les quatre cornes de l’autel.',
        'Le deuxième jour, ils apportent un bouc, puis un taureau et un bélier.',
        'Ils procèdent ainsi pendant sept jours consécutifs.',
      ],
      callouts: {
        chanukah_bayis_procession_main: 'Les premiers jours de l’autel',
        chanukah_bayis_procession_ctx: '« Sept jours ils expieront pour l’autel »',
      },
    },
    chanukah_bayis_cloud: {
      headline: 'Yé’hezkel est conduit à la porte tournée vers l’orient.',
      facts: {
        who: 'Dirigeants, Kohanim, Léviim et tout Israël assemblé',
        where: 'Parvis, autel et inauguration du Sanctuaire',
        rule: 'Marque la consécration sacrée et les offrandes inaugurales du Beith HaMikdach.',
      },
      steps: [
        'Yé’hezkel est conduit à la porte tournée vers l’orient.',
        '« Voici que la gloire du D.ieu d’Israël venait du côté de l’orient. »',
        '« Sa voix était comme le grondement des grandes eaux, et la terre resplendissait de Sa gloire. »',
        'La gloire entre dans la Maison par cette porte ; un souffle élève Yé’hezkel dans le parvis intérieur, et la gloire de Hachem emplit la Maison.',
      ],
      callouts: {
        chanukah_bayis_cloud_main: 'La gloire vient de l’orient',
        chanukah_bayis_cloud_ctx: '« Et la terre resplendissait de Sa gloire »',
      },
    },
    chanukah_bayis_fire: {
      headline: 'Hachem déclare au sujet de Jérusalem : « Je serai pour elle une muraille de feu tout autour, et Je serai une gloire au milieu d’elle. »',
      facts: {
        who: 'Dirigeants, Kohanim, Léviim et tout Israël assemblé',
        where: 'Parvis, autel et inauguration du Sanctuaire',
        rule: 'Marque la consécration sacrée et les offrandes inaugurales du Beith HaMikdach.',
      },
      steps: [
        'Hachem déclare au sujet de Jérusalem : « Je serai pour elle une muraille de feu tout autour, et Je serai une gloire au milieu d’elle. »',
        'La Guémara enseigne à partir de ce verset : « J’ai allumé un feu dans Sion, et c’est par le feu que Je la rebâtirai. »',
        'Ici, le feu descend du ciel sur l’autel, comme au jour de la dédicace de Chlomo.',
        'Cette mise en scène résulte d’un choix de ce modèle.',
      ],
      callouts: {
        chanukah_bayis_fire_main: 'Une muraille de feu tout autour',
        chanukah_bayis_fire_ctx: '« Et Je serai une gloire au milieu d’elle »',
      },
    },
    chanukah_bayis_feast: {
      headline: 'Une fois les sept jours achevés, dès le huitième jour les Kohanim offriront sur l’autel vos holocaustes et vos offrandes de paix.',
      facts: {
        who: 'Dirigeants, Kohanim, Léviim et tout Israël assemblé',
        where: 'Parvis, autel et inauguration du Sanctuaire',
        rule: 'Marque la consécration sacrée et les offrandes inaugurales du Beith HaMikdach.',
      },
      steps: [
        'Une fois les sept jours achevés : « dès le huitième jour, les Kohanim offriront sur l’autel vos holocaustes et vos offrandes de paix, et Je vous agréerai. »',
        'Le peuple se réjouit devant la Maison achevée.',
        'Il est dit à Yé’hezkel à son sujet : « J’établirai Mon Sanctuaire au milieu d’eux pour toujours. »',
        'Le festin est représenté à des fins pédagogiques.',
      ],
      callouts: {
        chanukah_bayis_feast_main: 'À partir du huitième jour',
        chanukah_bayis_feast_ctx: '« Et Je vous agréerai »',
      },
    },
  },
  tu_bav_eitzim: {
    eitzim_procession: {
      headline: 'Au Second Temple, les fils de Zatou montaient en ce jour en portant du bois sur leurs épaules.',
      facts: {
        who: 'Familles apportant le bois et Kohanim inspectant les bûches',
        where: 'Lichkath HaÉts (chambre d’inspection du bois)',
        rule: 'Du bois exempt de vers est trié par les Kohanim pour le feu perpétuel de l’autel.',
      },
      steps: [
        'Au Second Temple, les fils de Zatou montaient en ce jour en portant du bois sur leurs épaules.',
        'Les Kohanim, les Léviim et quiconque ignorait sa tribu montaient avec eux.',
        'Ils offraient des ‘Oloth volontaires, et ce jour était pour eux comme un Yom Tov.',
      ],
      callouts: {
        eitzim_procession_main: 'La procession du bois',
        eitzim_procession_ctx: 'Un jour semblable à Yom Tov pour la famille',
      },
    },
    eitzim_lishkah: {
      headline: 'Au Second Temple, cette tâche avait lieu dans la chambre nord-est de l’Ezrat Nachim.',
      facts: {
        who: 'Familles apportant le bois et Kohanim inspectant les bûches',
        where: 'Lichkath HaÉts (chambre d’inspection du bois)',
        rule: 'Du bois exempt de vers est trié par les Kohanim pour le feu perpétuel de l’autel.',
      },
      steps: [
        'Au Second Temple, cette tâche avait lieu dans la chambre nord-est de l’Ezrat Nachim.',
        'Les Kohanim porteurs d’un défaut physique empêchant le service cherchaient les vers dans le bois.',
        'Toute bûche dans laquelle un ver était trouvé était déclarée impropre à l’autel.',
      ],
      callouts: {
        eitzim_lishkah_main: 'L’inspection du bois',
        eitzim_lishkah_ctx: 'Une bûche véreuse est écartée de l’autel',
      },
    },
    eitzim_maarachah: {
      headline: 'Les Kohanim montent les nouvelles bûches par le Kévech et les disposent avec ordre sur le feu de l’autel.',
      facts: {
        who: 'Familles apportant le bois et Kohanim inspectant les bûches',
        where: 'Lichkath HaÉts (chambre d’inspection du bois)',
        rule: 'Du bois exempt de vers est trié par les Kohanim pour le feu perpétuel de l’autel.',
      },
      steps: [
        'Les Kohanim montent les nouvelles bûches par le Kévech et les disposent avec ordre sur le feu de l’autel.',
        'Entre les bûches, ils laissent un espace pour le petit bois servant à les embraser.',
        'À partir du 15 Av, le soleil faiblit et le bois nouvellement coupé ne sèche plus suffisamment.',
        'C’est pourquoi on cesse en ce jour de couper du bois pour l’autel : on l’appelle « le jour de la rupture de la hache ».',
      ],
      callouts: {
        eitzim_maarachah_main: 'Le bois sur l’autel',
        eitzim_maarachah_ctx: '« Le jour de la rupture de la hache »',
      },
    },
  },
};

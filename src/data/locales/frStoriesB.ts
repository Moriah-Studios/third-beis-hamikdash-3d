/**
 * French (`fr`) overlay for stories batch B (38 stories, 152 scenes).
 * Translated directly from canonical English `TANACH_STORIES` (`src/data/stories*.ts`).
 * Formal *vous*, typographic apostrophe `’`, French guillemets `« … »`, French punctuation spacing,
 * consistent Torah/Mikdash terminology, reverent Divine names only (`Hachem`, `D.ieu`, `l’Éternel`).
 */
import type { LocaleStoryOverlay } from './types';

export const FR_STORIES_B: Readonly<Record<string, LocaleStoryOverlay>> = {
  ben_kamtzar_yishmael_pabi: {
    title: 'Ben Kamtsar et Yichmaël ben Pabi',
    sourceBadge: 'Michna Yoma 3:11 · Yoma 35b, 38a–b · Pessa’him 57a',
    scenes: {
      kamtzar_four_quills: {
        title: 'Quatre plumes, un seul mot',
        narration: 'Ben Kamtsar tient quatre plumes de roseau entre ses doigts et trace un mot de quatre lettres d’un seul trait. Le Bartenoura explique qu’il écrivait ainsi le Nom de quatre lettres. Pourtant, il refusait d’enseigner son art aux autres. Lorsque les Sages lui demandèrent pourquoi, il ne sut rien répondre.',
      },
      pabi_avodah_integrity: {
        title: 'Une tunique offerte au public',
        narration: 'La mère de Yichmaël ben Pabi lui confectionna une tunique d’une valeur de cent mané. Il la porta pour le service individuel (avodat ya’hid), puis la transféra à la propriété du public. L’Azara elle-même l’appela à entrer et à servir. Pourtant, Abba Chaoul ben Batnith se lamente sur sa maison, dont les serviteurs frappaient le peuple à coups de bâton.',
      },
      sages_measure_legacy: {
        title: 'Deux listes dans la Michna',
        narration: 'Ici, les Sages se réunissent face à Chaar Nikanor et étudient deux listes. Ben Gamla, Ben Katin, Monbaz, Hélène et Nikanor firent des dons au Beith HaMikdach et sont loués. La seconde liste nomme ceux qui refusaient d’enseigner leur savoir. La Guémara rapporte que les autres surent trouver une explication, mais pas Ben Kamtsar.',
      },
      zecher_tzaddik_livrachah: {
        title: 'La mémoire du juste',
        narration: 'La lumière de l’après-midi traverse Chaar Nikanor et se pose sur les quinze marches semi-circulaires. De ceux qui ont donné pour honorer le Beith HaMikdach, la Michna déclare : « Zékher tsadik livrakha », la mémoire du juste est source de bénédiction. Quiconque évoque un tsadik doit le bénir.',
      },
    },
  },
  nakdimon_twelve_cisterns: {
    title: 'Nakdimon ben Gourion et les douze citernes d’eau',
    sourceBadge: 'Taanith 19b–20a · Avoth deRabbi Nathan 6',
    scenes: {
      nakdimon_parched_pilgrims: {
        title: 'De l’eau pour les Oléi Réguel',
        narration: 'Tout Israël monte à Jérusalem pour la fête, et il n’y a plus d’eau à boire. Nakdimon ben Gourion se rend auprès d’un dignitaire romain (hégmon) et lui emprunte douze citernes d’eau pour les pèlerins. Il s’engage à restituer douze citernes d’eau avant un jour fixé, ou à verser douze talents d’argent.',
      },
      nakdimon_creditor_deadline: {
        title: '« J’ai encore du temps aujourd’hui »',
        narration: 'Le jour convenu arrive, et aucune goutte de pluie n’est tombée. Le matin, à midi, puis de nouveau l’après-midi, le dignitaire romain réclame son eau ou son argent. À chaque fois, Nakdimon répond que la journée n’est pas encore achevée. Le Romain se moque : « Il n’a pas plu de toute l’année, et il pleuvrait maintenant ? »',
      },
      nakdimon_mikdash_prayer: {
        title: '« C’est pour Votre honneur que je l’ai fait »',
        narration: 'Nakdimon entre dans le Beith HaMikdach le cœur affligé, s’enveloppe et prie. On le voit ici dans l’Ezrat Nachim : « Maître de l’Univers, il est connu devant Vous que je n’ai pas agi pour mon propre honneur ni pour la maison de mon père, mais pour Votre honneur, afin que les pèlerins aient de l’eau ! »',
      },
      nakdimon_rain_and_sun: {
        title: 'La pluie, puis le soleil',
        narration: 'Aussitôt la pluie tombe, et les douze citernes se remplissent jusqu’à déborder. Le dignitaire prétend alors que le soleil s’est déjà couché et que la pluie lui appartient. Nakdimon retourne dans le Beith HaMikdach et prie de nouveau. Les nuages se dissipent et le soleil brille : la journée n’est pas finie. C’est pourquoi on l’appela Nakdimon — parce que le soleil se fraya un chemin pour lui.',
      },
    },
  },
  omer_night_harvest: {
    title: 'La moisson nocturne de l’Omer et les Chtei HaLé’hem',
    sourceBadge: 'Michna Ménachoth 10:3–4 · Ménachoth 65a–b, 76b · Avoth 5:5',
    scenes: {
      omer_kidron_reaping: {
        title: '« Moissonnerai-je ? » « Moissonne ! »',
        narration: 'C’est la nuit qui suit le premier jour de Pessa’h. Des foules venues des bourgades voisines se rassemblent dans un champ d’orge de la vallée du Kidron, hors de Jérusalem, pour moissonner trois séa. « Le soleil s’est-il couché ? » « Oui ! » « Avec cette faucille ? » « Oui ! » « Dans ce panier ? » « Oui ! » Le Chabbath, il demande aussi : « En ce Chabbath ? » « Oui ! » « Moissonnerai-je ? » « Moissonne ! » Chaque question est posée trois fois.',
      },
      omer_thirteen_sieves: {
        title: 'Treize tamis, un issaron',
        narration: 'La même nuit, l’orge est apportée dans l’Azara. Elle est grillée dans un récipient percé de trous, afin que le feu atteigne chaque grain, puis étendue pour que le vent la traverse. Elle est moulue grossièrement, puis passée par treize tamis, jusqu’à ce qu’il ne reste qu’un seul issaron de fine farine d’orge pour l’Omer.',
      },
      omer_tenufah_waving: {
        title: 'La nouvelle récolte est permise',
        narration: 'Le Kohen mêle la farine à de l’huile et y ajoute de la lévona (encens). Il balance l’Omer à l’est du Mizbéa’h, comme représenté ici, d’avant en arrière, de haut en bas. Puis il l’approche jusqu’à toucher l’angle sud-ouest (hagacha) et fait brûler la poignée (komets) sur le Mizbéa’h. Dès lors, tout Israël peut manger de la nouvelle récolte.',
      },
      omer_shtei_halechem: {
        title: 'Cinquante jours plus tard, deux pains',
        narration: 'Israël compte sept semaines depuis l’Omer, et le cinquantième jour arrive Chavouoth. Deux pains de blé nouveau, cuits en ‘hamets, sont balancés avec deux agneaux en offrande de paix communautaire. La Michna compte cela parmi les dix miracles : jamais aucune invalidité ne fut trouvée dans l’Omer ni dans les Chtei HaLé’hem.',
      },
    },
  },
  ten_miracles_mikdash: {
    title: 'Les dix miracles manifestes du Beith HaMikdach',
    sourceBadge: 'Michna Avoth 5:5 · Yoma 21a–b',
    scenes: {
      miracle_straight_smoke: {
        title: 'Le vent ne l’emportait pas',
        narration: 'La Michna énumère dix miracles accomplis pour nos pères dans le Beith HaMikdach. Voici l’un d’eux : jamais le vent ne vainquit la colonne de fumée qui s’élevait du Mizbéa’h. La Guémara explique qu’elle pouvait onduler comme un palmier, mais ne se dispersait jamais.',
      },
      miracle_rain_altar_fire: {
        title: 'La pluie n’éteignait pas le feu',
        narration: 'Le Mizbéa’h se dresse à ciel ouvert. La pluie tombe sur le parvis, sur les Kohanim et sur le bûcher lui-même. Pourtant, jamais la pluie n’éteignit le feu de la pile de bois sur le Mizbéa’h.',
      },
      miracle_standing_prostrating: {
        title: 'Serrés debout, à l’aise prosternés',
        narration: 'Lors des fêtes de pèlerinage, la foule se tient serrée épaule contre épaule. Mais au moment de se prosterner, chacun dispose d’un large espace. Rachi explique que quatre coudées s’ouvraient entre deux voisins, afin que nul n’entende la confession de l’autre et que personne n’ait honte. La foule est représentée ici dans l’Ezrat Nachim.',
      },
      miracle_spotless_azarah: {
        title: 'Ni mouche ni viande avariée',
        narration: 'Au nord du Mizbéa’h s’étend Beith HaMitba’hayim, où les Korbanoth sont préparés sur des tables de marbre sous la chaleur du jour. Aucune mouche n’y fut jamais vue, et la viande sainte ne se gâta jamais. Quiconque venait servir Hachem dans Sa Maison pouvait contempler ces miracles.',
      },
    },
  },
  choni_hameagel_rain: {
    title: '‘Honi HaMéaguel et la prière pour la pluie',
    sourceBadge: 'Michna Taanith 3:8 · Taanith 23a',
    scenes: {
      choni_adar_drought: {
        title: 'Adar, et toujours aucune pluie',
        narration: 'La plus grande partie d’Adar s’est écoulée, et la pluie n’est pas tombée. Le peuple demande à ‘Honi HaMéaguel de prier. Il est si certain d’être exaucé qu’il leur dit de rentrer leurs fours d’argile de Pessa’h, pour que la pluie ne les abîme pas. Il prie, mais aucune pluie ne tombe. La scène se déroule au sud du Soreg, sur le Har HaBayith.',
      },
      choni_chalk_circle: {
        title: 'Il trace un cercle et s’y tient debout',
        narration: '‘Honi trace un cercle et se place au centre : « Maître de l’Univers, Vos enfants se sont tournés vers moi parce que je suis comme un familier de Votre maison. Je jure par Votre grand Nom que je ne bougerai pas d’ici tant que Vous n’aurez pas pitié de Vos enfants. »',
      },
      choni_rain_of_blessing: {
        title: 'Pluies de bienveillance, de bénédiction et de générosité',
        narration: 'Quelques gouttes tombent. « Ce n’est pas cela que j’ai demandé, mais des pluies capables de remplir les citernes, les fossés et les grottes. » Alors un déluge se déchaîne avec violence. « Ce n’est pas cela que j’ai demandé, mais des pluies de bienveillance, de bénédiction et de générosité. » Aussitôt, la pluie tombe avec mesure.',
      },
      choni_thanksgiving_mount: {
        title: 'Un taureau d’action de grâce sur le Har HaBayith',
        narration: 'Il pleut tant que le peuple monte se réfugier sur le Har HaBayith. À la limite de l’Azara, ‘Honi s’écrie : « Amenez-moi un taureau d’action de grâce ! » Il pose ses deux mains sur lui (sémikha) et prie pour que la pluie cesse. Les nuages se dispersent et le soleil brille. Chimon ben Chéta’h lui fait dire : « Si tu n’étais pas ‘Honi, je te mettrais au ban. Mais tu es comme un fils chéri qui supplie son père, et son père exauce son vœu. “Que ton père et ta mère se réjouissent.” »',
      },
    },
  },
  nikanor_metzora_threshold: {
    title: 'Chaar Nikanor et le seuil de la purification',
    sourceBadge: 'Michna Négaïm 14:8–10 · Sota 7a · Middoth 2:5 · Rambam, Mé’housréi Kappara 1:2–4',
    scenes: {
      metzora_chamber_exit: {
        title: 'Le huitième jour commence',
        narration: 'Il a compté sept jours, s’est rasé et s’est immergé. Le huitième jour, il s’immerge une fois encore (sa troisième immersion en tout) dans Lichkat HaMétsoraïm, la chambre à ciel ouvert située à l’angle nord-ouest de l’Ezrat Nachim. Le voici qui sort vêtu d’habits propres, en chemin vers Chaar Nikanor.',
      },
      metzora_fifteen_steps: {
        title: 'L’ascension des quinze marches',
        narration: 'Quinze marches, arrondies comme la moitié d’une aire de battage, montent de l’Ezrat Nachim jusqu’à Chaar Nikanor. Il est guéri et pur, mais tant que ses offrandes n’ont pas été présentées, son expiation reste inachevée et il ne peut pénétrer dans l’Azara. Il se tient devant cette porte, où les Kohanim purifient également les accouchées.',
      },
      metzora_nikanor_rite: {
        title: 'Il se tient à la porte, le Kohen se tient dedans',
        narration: 'Chaar Nikanor ne reçut pas la sainteté de l’Azara, afin qu’il puisse s’y tenir et tendre vers l’intérieur. Il avance la tête, et le Kohen applique du sang de l’Acham sur son oreille droite. Il avance la main pour le pouce droit, puis le pied pour le gros orteil droit. Ensuite, de l’huile prélevée du log est appliquée aux mêmes endroits.',
      },
      metzora_restored_family: {
        title: 'De retour parmi les siens',
        narration: 'Tant qu’il était métsora, il devait demeurer isolé hors du camp. Maintenant que ses offrandes ont été apportées, le Kohen a expié pour lui, et il est pur. Il redescend dans l’Ezrat Nachim, où sa famille et ses proches l’attendent.',
      },
    },
  },
  tzitz_choshen_vestments: {
    title: 'Le Tsits et le ‘Hochen : les huit vêtements d’or',
    sourceBadge: 'Chémoth 28:1–39 · Yoma 71b–73b · Zéva’him 88b · Rambam, Kléi HaMikdach 8–10',
    scenes: {
      vestments_eight_garments: {
        title: 'Huit vêtements, chacun expie',
        narration: 'Les Kohanim disposent les huit vêtements du Kohen Gadol : tunique, braies, ceinture, turban, Méïl, Éphod, ‘Hochen et Tsits. La Torah place les vêtements juste à côté des offrandes, et la Guémara explique pourquoi : tout comme les offrandes expient, les vêtements expient aussi. Le turban, porté haut sur la tête, expie l’arrogance.',
      },
      vestments_choshen_ephod: {
        title: 'Les noms des tribus sur son cœur',
        narration: 'Douze pierres précieuses sont serties d’or sur le ‘Hochen, en quatre rangées de trois. Chacune porte gravé le nom d’une tribu. Deux pierres de Choham sur les épaules de l’Éphod portent encore les noms, six sur chaque pierre. Au Second Temple, les Ourim et Toumim demeuraient à l’intérieur du ‘Hochen pour compléter les huit vêtements, mais n’étaient plus consultés (Rambam, Kléi HaMikdach 10:10).',
      },
      vestments_tzitz_forehead: {
        title: '« Kodesh LaHachem »',
        narration: 'Le Tsits est une plaque d’or pur, large de deux doigts, qui s’étend d’une oreille à l’autre. Les mots « Kodesh LaHachem » y apparaissent en relief. Trois cordons de tékheleth l’attachent derrière la tête et au-dessus de la Mitsnéfeth. Il repose sur le front du Kohen Gadol et expie l’impudence.',
      },
      vestments_meil_bells: {
        title: 'Le tintement des clochettes d’or',
        narration: 'Le Kohen Gadol gravit les marches de l’Oulam vêtu du Méïl, entièrement tissé de tékheleth. Des clochettes d’or alternant avec des grenades de tékheleth, d’argaman et de laine cramoisie pendent le long de son ourlet. La Guémara compte soixante-douze clochettes, et Rabbi Dossa en compte trente-six. Leur son retentit lorsqu’il entre dans le Kodesh, et il expie le péché de la médisance (lachon hara).',
      },
    },
  },
  sefiras_hashekel_vault: {
    title: 'Séfirat HaChékel et Téroumat HaLichka',
    sourceBadge: 'Michna Chékalim 1:1–3, 3:1–4, 6:5 · Rambam, Chékalim 1:9, 2:1–10',
    scenes: {
      shekel_adar_proclamation: {
        title: 'L’appel au demi-chékel',
        narration: 'Le premier Adar, on proclame l’appel au demi-chékel. Le quinze, les changeurs s’assoient à leurs tables dans les villes, et le vingt-cinq dans le Mikdach, comme représenté ici dans l’Ezrat Nachim. Treize troncs en forme de chofar se dressent dans le Mikdach : l’un est destiné aux chékalim de l’année en cours, et un autre à ceux de l’année précédente.',
      },
      shekel_pocketless_entry: {
        title: 'Aucun endroit où cacher une pièce',
        narration: 'Trois fois par an, on prélève des pièces dans la chambre des chékalim. Celui qui y pénètre ne peut porter ni vêtement à pli ou ourlet, ni chaussures, ni sandales, ni téfillin, ni amulette. Car s’il s’appauvrissait ou s’enrichissait ensuite, on pourrait l’accuser d’avoir fauté envers la chambre ou d’y avoir puisé. L’homme doit être irréprochable aux yeux des créatures, comme devant Hachem.',
      },
      shekel_alef_beis_gimmel: {
        title: 'Alef, Beith, Guimel',
        narration: '« Dois-je prélever ? » demande-t-il, et par trois fois on lui répond : « Prélève ! » Il remplit trois paniers de trois séa chacun, marqués Alef, Beith et Guimel, en couvrant les deux premiers d’une peau de cuir et en laissant le troisième découvert. Le premier correspond à Erets Israël, le second aux villes environnantes, et le troisième à Babylone, à la Médie et aux terres lointaines. Il inclut aussi dans son intention les pièces qui ne sont pas encore arrivées.',
      },
      shekel_equal_tamid: {
        title: 'Chaque Juif détient une part égale',
        narration: 'Les pièces de la chambre financent le Tamid, les offrandes du Moussaf et leurs libations, présentés chaque matin et chaque après-midi pour tout Israël. « Le riche ne donnera pas davantage, et le pauvre ne donnera pas moins que le demi-chékel. » Quiconque donne possède une part strictement égale dans l’offrande quotidienne (la coupe de pièces montrée ici symbolise ce fonds commun).',
      },
    },
  },
  sanhedrin_gazis: {
    title: 'Le Sanhédrin de soixante-et-onze à Lichkat HaGazith',
    sourceBadge: 'Sanhédrin 4:3–4, 11:2, 86b–88b · Middoth 5:4',
    scenes: {
      gazis_ascent: {
        title: 'Trois tribunaux ascendants à travers le Har HaBayith',
        narration: 'Lorsqu’une question halakhique difficile surgit dans une ville d’Israël, le sage local monte à Jérusalem : d’abord au tribunal de vingt-trois juges à l’entrée du Har HaBayith, puis au second tribunal de vingt-trois à la porte de l’Azara dans l’Ezrat Nachim, et si le doute persiste, jusqu’au Grand Sanhédrin de soixante-et-onze.',
      },
      gazis_semicircle: {
        title: '« Comme la moitié d’une aire ronde » à Lichkat HaGazith',
        narration: 'À cheval sur le mur sud de l’Azara — pour moitié sur sol saint et pour moitié sur sol profane, car seuls les rois de la maison de David peuvent s’asseoir dans l’Azara — Lichkat HaGazith accueille les soixante-et-onze anciens en un vaste demi-cercle dans sa moitié profane (l’Av Beith Din à la droite du Nassi et le ‘Hakham à sa gauche), avec deux scribes debout consignant acquittements et condamnations, et trois rangées de disciples assis devant eux.',
      },
      gazis_lineage: {
        title: 'Examiner la prêtrise — vêtus de blanc pour l’Avoda',
        narration: 'C’est là aussi que le Grand Sanhédrin vérifie la généalogie et l’aptitude des Kohanim. Le Kohen reconnu pur et sans défaut s’enveloppe d’un lin blanc éclatant, franchit la limite vers l’Azara pour servir auprès de ses frères, et célèbre un jour de fête en s’écriant : « Béni soit l’Omniprésent qu’aucune tache n’ait été trouvée dans la descendance d’Aharon ! »',
      },
      gazis_torah: {
        title: '« De Sion sortira la Torah »',
        narration: 'Siégeant depuis le Tamid du matin jusqu’à celui de l’après-midi tout près de l’Autel et du Sanctuaire, le Sanhédrin procède au vote et diffuse une loi de Torah claire et unifiée dans chaque communauté — maintenant tout Israël uni dans une Halakha vivante.',
      },
    },
  },
  parah_adumah: {
    title: 'La procession de la Para Adouma sur la chaussée orientale',
    sourceBadge: 'Bamidbar 19:1–10 · Para 3:6–11 · Middoth 1:3, 2:4',
    scenes: {
      parah_heifer: {
        title: 'La vache rousse sans défaut approche de Chaar Chouchan',
        narration: 'Après sept jours de purification rigoureuse, le Kohen Gadol vêtu de lin blanc s’apprête à conduire la génisse entièrement rousse et sans défaut — sur laquelle aucun joug ne fut jamais posé — à travers l’esplanade orientale vers Chaar Chouchan, surmontée du relief sculpté de Chouchan HaBira.',
      },
      parah_causeway: {
        title: 'Arches sur arches au-dessus de la vallée du Kidron',
        narration: 'Depuis Chaar Chouchan s’étire une haute chaussée de pierre bâtie d’arches sur arches, chaque arche centrée sur un pilier plein en dessous, afin qu’aucune tombe cachée dans la vallée ne transmette d’impureté vers le haut. Les anciens d’Israël marchent à pied en tête tandis que le Kohen, la génisse et leurs aides avancent vers le Har HaMich’ha.',
      },
      parah_sightline: {
        title: 'Par-dessus le mur oriental abaissé, droit vers l’entrée du Héikhal',
        narration: 'Chaque muraille du Har HaBayith s’élevait très haut sauf le mur oriental, volontairement abaissé pour que le Kohen debout sur le Har HaMich’ha, tourné vers l’ouest, puisse plonger le regard au-dessus du mur et du linteau de la porte orientale jusque dans l’entrée du Héikhal en aspergeant sept fois le sang de sa paume nue vers le Kodesh HaKodachim.',
      },
      parah_ashes: {
        title: 'Cèdre, hysope et laine cramoisie — des cendres partagées en trois',
        narration: 'Du bois de cèdre, de l’hysope et de la laine écarlate sont jetés dans la haute tour de bois enflammée. Une fois consumées, les cendres sont broyées, tamisées et divisées en trois parts — pour le ‘Héil, pour le Har HaMich’ha et pour les vingt-quatre gardes sacerdotales — purifiant Israël jusqu’à ce que la dixième vache rousse soit préparée par Mélekh HaMachia’h.',
      },
    },
  },
  hakhel_king: {
    title: 'Hakhel — Le roi lit la Torah dans l’Ezrat Nachim',
    sourceBadge: 'Dévarim 31:10–13 · Sota 7:8, 41a–b · Rambam, Hilkhoth ‘Haguiga 3:1–6',
    scenes: {
      hakhel_galleries: {
        title: 'Hommes, femmes et enfants emplissent l’Ezrat Nachim',
        narration: 'À l’issue du premier jour de fête de Soukkoth suivant l’année de Chemitta, les trompettes résonnent dans tout Jérusalem. Une haute Bima de bois se dresse au centre de l’Ezrat Nachim tandis qu’hommes, femmes et même jeunes enfants remplissent le parvis et les galeries — amenés afin qu’une récompense soit accordée à ceux qui les portent.',
      },
      hakhel_relay: {
        title: 'Le Séfer Torah passe de main en main',
        narration: 'Pour glorifier la Torah à travers de nombreuses mains honorées, le ministre de la synagogue saisit le Séfer Torah et le remet au chef de la synagogue ; celui-ci le donne au Ségan, le Ségan le transmet au Kohen Gadol, et le Kohen Gadol le présente au roi, qui se tient debout avec révérence pour le recevoir.',
      },
      hakhel_brother: {
        title: '« Ne crains pas, Agrippas — tu es notre frère ! »',
        narration: 'Bien qu’il lui soit permis de s’asseoir, le roi Agrippas se tient debout pour lire dans Dévarim — depuis « Élé HaDévarim » et le Chéma jusqu’aux dîmes, au passage royal, aux bénédictions et aux malédictions — s’attirant l’éloge des Sages. Lorsqu’il parvient à « Tu ne pourras placer sur toi un étranger », des larmes coulent sur ses joues, et la multitude s’écrie : « Ne crains pas, Agrippas — tu es notre frère, tu es notre frère ! » (La Guémara met en garde contre la flatterie en Sota 41b, soulignant à la fois la chaleur de l’instant et l’exigence rigoureuse de la Torah.)',
      },
      hakhel_trumpets: {
        title: 'Huit bénédictions et trompettes d’argent — comme au mont Sinaï',
        narration: 'Le roi récite huit bénédictions : une avant la lecture de la Torah, et sept ensuite — sur l’Avoda, l’action de grâce, les fêtes, le Mikdach, Israël, les Kohanim et la prière. Tandis que les trompettes d’argent résonnent à travers l’Ezrat Nachim, chaque auditeur écoute la Torah dans une crainte et une joie frémissante, comme s’il se tenait à nouveau au mont Sinaï.',
      },
    },
  },
  shechinah_return: {
    title: 'Le retour de la Chékhina et la Porte d’Orient scellée',
    sourceBadge: 'Ézéchiel 43:1–12 · 44:1–3 · Rambam, Mélakhim 11:1',
    scenes: {
      shechinah_east: {
        title: '« Voici que la Gloire du D.ieu d’Israël venait de l’Orient ! »',
        narration: 'Conduit vers la grande Porte d’Orient du Sanctuaire futur, Ézéchiel contemple la Gloire de Hachem approchant depuis l’est — Sa voix comme le grondement des grandes eaux, et la terre entière illuminée par Sa Présence rayonnante.',
      },
      shechinah_enters: {
        title: 'La Gloire de Hachem remplit le Troisième Beith HaMikdach',
        narration: 'Franchissant les Portes d’Orient pour pénétrer dans la Maison haute de cent coudées, la Gloire de Hachem emplit tout le Troisième Sanctuaire. Une voix retentit de l’intérieur : « Voici le lieu de Mon trône et le lieu de la plante de Mes pieds, où Je demeurerai parmi les enfants d’Israël à jamais ! »',
      },
      shechinah_sealed: {
        title: '« Cette porte demeurera fermée — elle ne sera pas ouverte »',
        narration: 'Ézéchiel est ramené vers la porte extérieure du Sanctuaire tournée vers l’orient, et elle est fermée. Hachem déclare : « Cette porte restera fermée ; elle ne sera pas ouverte et nul homme n’y entrera, car Hachem, le D.ieu d’Israël, est entré par elle — et elle restera fermée. » La scène suit le Malbim, qui y voit la porte orientale du parvis extérieur. La Michna, le Rambam et Rachi y voient le guichet sud du Héikhal.',
      },
      shechinah_nasi: {
        title: 'Le Nassi dans le vestibule de la porte — « Hachem Chamma ! » à jamais',
        narration: 'Pourtant, le Nassi — que le Radak identifie au roi Machia’h — entre par le vestibule occidental de cette porte pour s’asseoir et prendre le pain devant Hachem (un repas festif permis en dehors du Parvis intérieur, comme du pain de Chélamim) et ressort par le même chemin, tandis que le Sanctuaire rebâti demeure dans une paix éternelle et que la ville se nomme dès ce jour « Hachem Chamma — Hachem est Là ! »',
      },
    },
  },
  asarah_beteves: {
    title: 'Dix Téveth : le siège de Jérusalem',
    sourceBadge: 'Mélakhim II 25:1–3 · Yirmiyahou 7:2 · Ézéchiel 24:1–2 · Zékharia 8:19',
    scenes: {
      teves_siege_rings: {
        title: 'Les travaux de siège se referment autour de Jérusalem',
        narration: 'Le dix Téveth, dans la neuvième année du roi Tsidkiyahou, Névoukhadnetsar campe contre Jérusalem et dresse tout autour un dayek — levées de terre et palissades de bois. Ézéchiel enseigne le devoir de la sentinelle : voyant venir l’épée, elle sonne du chofar pour avertir le peuple. De l’autre côté du Na’hal Kidron luisent les feux de garde tandis que l’alerte résonne du rempart, appelant chaque cœur à s’éveiller.',
      },
      teves_yirmiyahu_teshuvah: {
        title: '« Tiens-toi à la porte de la Maison de Hachem »',
        narration: 'Faisant écho à l’appel qu’il lança jadis à la porte orientale de la Maison de Hachem aux jours de Yéhoyakim, Yirmiyahou HaNavi s’adresse aux envoyés du roi Tsidkiyahou et au peuple de Yéhouda : ne placez pas votre confiance dans les seules pierres, mais réformez vos voies et vos actes. Le Rambam enseigne que c’est là le cœur même de chaque jour de jeûne : éveiller nos cœurs et ouvrir les chemins de la téchouva.',
      },
      teves_yechezkel_day: {
        title: '« Inscris le nom de ce jour, de ce jour même »',
        narration: 'Le dix Téveth — « bé-etsem hayom hazé », l’expression exacte que la Torah emploie pour Yom Kippour — Hachem ordonne à Ézéchiel, dans la lointaine Babylone, de consigner le jour même où le roi de Babylone s’appuya contre Jérusalem. Au-delà du mur oriental monte déjà la sombre fumée du siège, et pourtant dans l’Azara les Kohanim gravissent encore le Kévech et entretiennent la flamme du Tamid.',
      },
      teves_water_ration: {
        title: 'Eau et pain sous le siège',
        narration: 'Tandis que le siège commence sur le Har HaBayith, au-dessus de l’Ophel et de la Cité de David, chaque cruche puisée à la citerne d’eau de pluie (bor) préserve la vie. Dans les mois suivants, à mesure que l’étau se resserrait jusqu’à Tammouz, les pains d’orge devinrent rares jusqu’à ce qu’« il n’y eût plus de pain pour le peuple du pays », mais les défenseurs partageaient ce qui restait et tenaient leurs postes.',
      },
      teves_broad_wall_watch: {
        title: 'Tenir le Mur large de ‘Hizkiyahou',
        narration: 'Sur la Colline occidentale, le Mur large de ‘Hizkiyahou — épais de sept mètres d’imposants moellons — protège les demeures du quartier de la Michné. Des sentinelles munies de chofars veillent près des braseros rougeoyants au sommet des assises de pierre, tandis que la ligne de siège babylonienne brûle sur les crêtes au-delà de la vallée.',
      },
      teves_zechariah_joy: {
        title: 'Le jeûne du dixième mois devient allégresse',
        narration: 'Un lever de soleil doré couronne le Troisième Beith HaMikdach. Les trompettes d’argent et les lyres des Léviim accueillent un monde où s’accomplit la promesse de Zékharia : le jeûne du dixième mois « deviendra joie, allégresse et fêtes heureuses » — s’achevant par l’appel éternel à « aimer la vérité et la paix ».',
      },
    },
  },
  shivah_asar_betammuz: {
    title: 'Dix-sept Tammouz : la brèche dans les murailles',
    sourceBadge: 'Taanith 4:6 · 28b · Yérouchalmi Taanith 4:5 · Sota 49b · Zékharia 8:19',
    scenes: {
      tammuz_luchos: {
        title: 'Les Lou’hoth intactes et les Lou’hoth brisées, ensemble',
        narration: 'Le premier deuil du dix-sept Tammouz est le bris des premières Lou’hoth. Quelques mois plus tard, une fois le Michkan érigé et les secondes Lou’hoth données, rien de saint ne fut jeté : les secondes Lou’hoth intactes et les fragments des premières reposaient ensemble dans l’Aron HaBrith, et la Guémara en déduit le devoir d’honorer un ancien qui a oublié son étude. Elles sont représentées ici à côté de l’Aron pour que vous puissiez les voir ; en vérité, elles reposent à l’intérieur.',
      },
      tammuz_wall_breach: {
        title: 'La muraille de la ville est percée',
        narration: 'À l’époque du Premier Temple, la brèche fut ouverte le neuf Tammouz. À l’époque du Second, elle le fut le dix-sept, et c’est cette date que nous gardons. Le Yérouchalmi explique que dans une telle détresse, le compte même des jours devint confus. En ce jour, nous rappelons aussi l’autodafé de la Torah par Apostomos et la profanation du Héikhal, laissés non représentés. La fumée dérive au-delà du rempart nord, et les défenseurs tiennent ferme autour du Har HaBayith.',
      },
      tammuz_tamid_ceases: {
        title: 'Le Tamid quotidien s’interrompt',
        narration: 'Pendant des générations, un agneau fut offert chaque matin et chaque après-midi. Sota 49b relate un siège antérieur à l’époque des ‘Hachmonaïm (avant la reconstruction d’Hérode), où l’on descendait des paniers du haut de la muraille pour faire monter des agneaux destinés au Tamid. Maintenant les paniers pendent vides et aucun agneau ne reste. Les Kohanim s’inclinent en silence près du Mizbéa’h. La Michna ne précise pas à quelle époque le Tamid cessa ce jour-là, et le Rambam le situe au Premier Temple.',
      },
      tammuz_fourth_joy: {
        title: 'Des portes ouvertes et un Tamid qui ne cesse jamais',
        narration: 'Les portes nord et sud du Troisième Beith HaMikdach se tiennent grandes ouvertes (et la porte orientale intérieure s’ouvre le Chabbath et à Roch ‘Hodech), tandis que la porte orientale extérieure demeure scellée en l’honneur de la Chékhina, selon l’explication du Malbim sur Ézéchiel 44. Nul ne viendra plus jamais ouvrir de brèche. « Le jeûne du quatrième mois deviendra joie et allégresse. » Les Léviim et les Kohanim proclament la joie du Tamid rétabli.',
      },
    },
  },
  tishah_beav: {
    title: 'Ticha BeAv : deux destructions et une promesse intacte',
    sourceBadge: 'Mélakhim II 25:8–9 · Taanith 29a, 30b · Chémoth Rabba 2:2 · Zékharia 8:19',
    scenes: {
      av_first_temple_dusk: {
        title: 'Vers le soir du neuf Av',
        narration: 'L’ennemi entra dans le Héikhal le sept Av. Vers le soir du neuf, il y mit le feu, et l’incendie brûla tout au long du dix. La fumée s’élève au-dessus de la Maison bâtie par Chélomo. L’Aron HaBrith ne fut pas emporté : selon l’avis consigné dans Yoma, le roi Yochiyahou l’avait dissimulé en son lieu profondément sous terre.',
      },
      av_keys_heavenward: {
        title: 'Les clés sont rendues au Ciel',
        narration: 'De jeunes Kohanim grimpent sur le toit du Héikhal en tenant ses clés dans leurs mains : « Maître de l’Univers, puisque nous n’avons pas mérité d’être des intendants fidèles, que les clés Vous soient rendues ! » Ils les lancent vers le Ciel. Taanith 29a rapporte ce geste à propos du Premier Temple. Avoth deRabbi Nathan évoque des Kohanim qui firent de même lors de la perte du Second, et c’est cette Maison qui est représentée ici.',
      },
      av_kotel_endures: {
        title: 'Le Mur Occidental demeure',
        narration: '« La Chékhina n’a jamais quitté le Kotel HaMaaravi. » Ce plan rapproché met en lumière les assises inférieures hérodiennes préservées et reconstitue la rue pavée en contrebas, où gisent d’immenses pierres effondrées lors de la destruction, telles que les fouilles les mirent au jour. Des Juifs sont venus prier face à ce mur à chaque génération.',
      },
      av_fifth_joy: {
        title: 'Ceux qui l’ont pleurée contemplent sa joie',
        narration: '« Quiconque porte le deuil de Jérusalem mérite de contempler sa joie. » Une lumière dorée se répand sur le Troisième Beith HaMikdach éternel, et le jeûne du cinquième mois est devenu un jour de fête. Les petits-enfants des endeuillés dansent dans ses parvis.',
      },
    },
  },
  tzom_gedalyah: {
    title: 'Tsom Guedalya : la dernière braise et le retour à Sion',
    sourceBadge: 'Mélakhim II 25:22–26 · Yirmiyahou 40–41 · Roch Hachana 18b · Ezra 3:1–6',
    scenes: {
      gedalyah_pilgrims: {
        title: 'Un reste se rassemble, et des pèlerins prennent la route',
        narration: 'Après la destruction, Guedalya ben A’hikam réunit le reste de Yéhouda à Mitspa. « Demeurez dans le pays », leur dit-il, et ils récoltent vin et fruits d’été en abondance. Pendant ce temps, quatre-vingts hommes en deuil partent de Chékhem, Chilo et Chomron, portant Min’ha et lévona pour la Maison de Hachem, ignorant le drame prêt à frapper Mitspa. Cette vue montre la montagne en ruine qu’ils espéraient atteindre.',
      },
      gedalyah_ember_out: {
        title: 'La dernière braise s’éteint',
        narration: 'Le trois Tichri, Guedalya est assassiné à Mitspa par Yichmaël ben Nétanya, et le reste fuit en Égypte par crainte. Le Rambam dit qu’alors s’éteignit la dernière braise d’Israël. Nous jeûnons pour lui parce que « la mort des justes équivaut à l’incendie de la Maison de notre D.ieu ». Le meurtre eut lieu à Mitspa ; ce foyer mourant sur le mont en ruine illustre la métaphore du Rambam.',
      },
      gedalyah_ezra_altar: {
        title: 'Au septième mois, le feu revient',
        narration: 'Les soixante-dix années de domination de Babylone prennent fin, et les exilés reviennent. En Tichri, le mois même de la mort de Guedalya, ils se rassemblent à Jérusalem comme un seul homme. Yéchoua ben Yotsadak et Zéroubavel rétablissent le Mizbéa’h sur ses fondations exactes, et le Tamid est offert à nouveau matin et après-midi. La braise brûle encore. La Maison n’était pas encore fondée ; vous la voyez ici telle qu’elle s’élèvera plus tard.',
      },
      gedalyah_seventh_joy: {
        title: '« Aimez la vérité et la paix »',
        narration: '« Le jeûne du septième mois deviendra joie et allégresse. » Guedalya tenta de maintenir un peuple brisé uni dans la paix. Zékharia achève sa promesse sur cette même injonction : « Aimez la vérité et la paix. » À la porte méridionale intérieure du Troisième Beith HaMikdach, tout Israël entre ensemble.',
      },
    },
  },
  jerusalem_expansion: {
    title: 'Extension cérémonielle de Jérusalem et de l’Azara',
    sourceBadge: 'Chévouoth 14a–15b · Rambam, Beith HaBé’hira 6:10–13',
    scenes: {
      expansion_assembly: {
        title: 'Roi, prophète, Ourim et Toumim et Sanhédrin de soixante-et-onze',
        narration: 'Ni les murailles de Jérusalem ni les parvis du Beith HaMikdach ne peuvent jamais être agrandis par simple décret royal. Comme le codifie le Rambam d’après Chévouoth, toute extension exige un roi, un prophète, le Kohen Gadol portant les Ourim et Toumim, et le Grand Sanhédrin de soixante-et-onze réunis ensemble devant le Sanctuaire (pour Jérusalem, on emploie deux pains de Toda ; pour l’Azara, les restes d’une Min’ha, chéyaréi min’ha).',
      },
      expansion_todah_procession: {
        title: 'Deux pains de Toda le long de la nouvelle limite',
        narration: 'Marchant le long du nouveau périmètre tracé, des Kohanim portent deux pains ‘hamets de Toda devant le Sanhédrin (Beith HaBé’hira 6:12 : le tribunal les suit). Sur la parole du prophète, comme l’explique Chévouoth 15b, le pain intérieur plus proche du Sanctuaire est porté en avant et mangé dans la nouvelle enceinte pour sceller sa sainteté, tandis que le pain extérieur qui suit est brûlé au terme du parcours.',
      },
      expansion_tehillim_corner: {
        title: '« Mizmor Chir ‘Hanoukat HaBayith » à chaque angle du nouveau mur',
        narration: 'S’arrêtant à l’angle sud-est extérieur (mise en scène stylisée des limites au sein du Grand Parvis ; l’extension de l’Azara elle-même utilise les restes de Min’ha), le chœur des Léviim élève lyres de cèdre, harpes et cymbales de bronze tandis que les Kohanim sonnent des trompettes d’argent. Récitant le Psaume 30 — « Mizmor Chir ‘Hanoukat HaBayith » — et le Psaume 91, ils consacrent chaque pierre et chaque angle à jamais.',
      },
    },
  },
  urim_vetumim_inquiry: {
    title: 'Consultation des Ourim et Toumim',
    sourceBadge: 'Yoma 73a–b · Rambam, Kléi HaMikdach 10:10–12',
    scenes: {
      urim_approach: {
        title: 'Uniquement pour le roi, le Beith Din (Sanhédrin) ou le besoin de la nation',
        narration: 'À l’époque du Premier Temple — alors que la Chékhina résidait visiblement dans le Dévir — les Ourim et Toumim ne pouvaient jamais être consultés pour une affaire privée. Seuls un roi, le Grand Beith Din (Sanhédrin), ou celui dont dépendait toute la communauté s’approchaient du Kohen Gadol dans l’Azara, face à l’Aron.',
      },
      urim_question: {
        title: 'Tourné vers l’ouest — une seule question murmurée à la fois',
        narration: 'Revêtu des huit Bigdéi Zahav, le Kohen Gadol se tient dans l’Ezrat Kohanim, tourné vers l’ouest face à l’Aron et à la Chékhina. Le roi ou le représentant du Beith Din se tient humblement derrière lui dans l’Ezrat Israël — jamais face à lui comme un égal — et murmure une unique question à voix basse, tel un fidèle priant seul devant son Créateur.',
      },
      urim_letters_answer: {
        title: 'Les pierres du ‘Hochen s’avancent et brillent de la réponse',
        narration: 'Gravés sur les douze pierres précieuses du ‘Hochen figurent les noms des douze tribus, Avraham, Yits’hak, Yaakov et Chivtéi Yéchouroun (le Rambam 9:7 écrit Chivtéi Yah) — contenant chaque lettre de l’alphabet hébraïque. Enveloppé par Roua’h HaKodesh, le Kohen Gadol abaisse les yeux tandis que les lettres choisies s’avancent légèrement et luisent d’une chaude lumière dorée, épelant le conseil divin.',
      },
    },
  },
  hillel_pesach_shabbos: {
    title: 'Hillel et le Korban Pessa’h le Chabbath',
    sourceBadge: 'Pessa’him 66a–b · Tossefta Pessa’him 4:13–14',
    scenes: {
      hillel_shabbos_question: {
        title: 'La veille de Pessa’h tombe un Chabbath',
        narration: 'Le quatorze Nissan tombe un Chabbath. Au pied des quinze marches, les pèlerins attendent avec leurs agneaux tandis que les anciens des Bnéi Béteira interrogent leur mémoire. La halakha leur a échappé : le Korban Pessa’h supplante-t-il le Chabbath ou non ? Quelqu’un s’avance : « Il y a un homme monté de Babylone, Hillel le Babylonien, qui a servi les deux grands de la génération, Chémaya et Avtalyon. »',
      },
      hillel_three_proofs: {
        title: '« En son temps fixé » — même le Chabbath',
        narration: 'Se tenant debout devant les anciens — car seuls les rois de la maison de David peuvent s’asseoir dans l’Azara — Hillel apporte trois preuves. Guézéra chava : la Torah dit « en son temps fixé » pour le Tamid comme pour le Pessa’h. Kal va’homer : le Tamid n’entraîne pas de peine de kareth et pourtant supplante le Chabbath ; le Pessa’h, qui l’entraîne, doit d’autant plus le supplanter. Hékéch : tous deux sont des offrandes communautaires. Mais ils réfutent chaque preuve jusqu’à ce qu’il proclame : « Ainsi l’ai-je entendu de Chémaya et Avtalyon ! »',
      },
      hillel_knife_fleece: {
        title: '« Ils sont fils de prophètes »',
        narration: 'Qu’en est-il de ceux qui ont oublié d’apporter leur couteau avant Chabbath ? Hillel répond qu’il entendit jadis cette halakha mais l’a oubliée : « Laissez faire Israël — s’ils ne sont pas prophètes, ils sont fils de prophètes ! » Et le peuple sait aussitôt comment agir : celui qui amène un agneau glisse le couteau dans sa laine, et celui qui amène un chevreau le place entre ses cornes. Voyant cela, Hillel se souvient de l’enseignement de ses maîtres.',
      },
      hillel_crowned_nasi: {
        title: 'Les Bnéi Béteira nomment Hillel Nassi',
        narration: 'Les anciens des Bnéi Béteira renoncent à leur propre honneur devant la vérité de la Torah et nomment Hillel Nassi au-dessus d’eux. Les trompettes d’argent retentissent, des rangées de Kohanim se passent de main en main les coupes d’or et d’argent, et les Léviim chantent le Hallel tandis que tout Israël apporte le Korban Pessa’h en son temps.',
      },
    },
  },
  hillel_simchas_hashoevah: {
    title: 'Hillel à Sim’hat Beith HaChoéva : « Si Je suis ici, tous sont ici ! »',
    sourceBadge: 'Soukka 53a · Avoth 2:6',
    scenes: {
      hillel_lamps_glow: {
        title: 'Chaque cour de Jérusalem est illuminée',
        narration: 'C’est une nuit de Soukkoth dans l’Ezrat Nachim. Quatre candélabres d’or, hauts chacun de cinquante coudées, brûlent au-dessus du parvis, et aucune cour de Jérusalem n’échappe à leur clarté. En dessous, des hommes pieux et des hommes de bonnes actions dansent torches en main.',
      },
      hillel_im_ani_kan: {
        title: '« Si Je suis ici, tous sont ici »',
        narration: 'Hillel HaZaken se réjouit devant les quinze marches et déclare : « Si Je suis ici, tous sont ici ; et si Je ne suis pas ici, qui est ici ? » Rachi explique qu’il parle au nom de Hachem : tant que la Chékhina réside dans cette Maison, son honneur demeure et tous y affluent.',
      },
      hillel_heart_feet: {
        title: '« Là-bas me portent mes pieds »',
        narration: 'Les porteurs de torches s’arrêtent pour écouter tandis que Hillel dit : « Vers le lieu que j’aime, là-bas me portent mes pieds. » Il poursuit au nom de Hachem : « Si tu viens dans Ma Maison, Je viendrai dans ta maison », comme l’affirme la Torah : « En tout lieu où Je ferai mentionner Mon Nom, Je viendrai à toi et Je te bénirai. »',
      },
      hillel_levite_songs: {
        title: 'Les Léviim chantent sur les quinze marches',
        narration: 'Les Léviim se tiennent sur les quinze marches, correspondant aux quinze Cantiques des Montées dans les Téhillim. Ils jouent de la harpe, de la lyre, des cymbales et d’innombrables instruments, accompagnés de la flûte de Beith HaChoéva. « Quiconque n’a pas vu la joie de Beith HaChoéva n’a jamais vu de vraie joie de sa vie. »',
      },
    },
  },
  bava_ben_buta_semichah: {
    title: 'Bava ben Bouta : 3 000 ovins et la Sémikha à Yom Tov',
    sourceBadge: 'Bétsa 20a–b · ‘Haguiga 16b',
    scenes: {
      bava_debate_yom_tov: {
        title: 'Peut-on s’appuyer sur une offrande à Yom Tov ?',
        narration: 'C’est Yom Tov dans l’Ezrat Israël. Les disciples de Beith Chammaï et de Beith Hillel débattent : un homme peut-il appuyer ses mains sur son offrande de fête aujourd’hui ? Beith Chammaï disent non, et Beith Hillel disent oui. C’est une question débattue par les maîtres de chaque génération depuis le premier des Zougot.',
      },
      bava_three_thousand: {
        title: 'Trois mille moutons et boucs de Kédar',
        narration: 'Beith Chammaï sont sur le point de faire trancher la loi selon leur avis. Mais l’un de leurs propres anciens, Bava ben Bouta, sait que la halakha suit Beith Hillel. Il fait amener trois mille moutons et boucs de Kédar, vérifie qu’ils sont exempts de défaut et les fait monter sur le Har HaBayith : « Quiconque souhaite imposer les mains, qu’il vienne et les impose ! »',
      },
      bava_hillel_semichah: {
        title: 'Appuyer les deux mains sur l’offrande',
        narration: 'L’un après l’autre, les propriétaires avancent dans la partie nord du parvis. Un Israélite est autorisé à entrer dans l’Ezrat Kohanim pour cette mitsva. Chacun appuie fermement ses deux mains sur la tête de son offrande. Ce jour-là, la halakha fut fixée comme Beith Hillel, et nul ne souleva la moindre objection.',
      },
      bava_shalmei_simchah: {
        title: 'Se réjouir ensemble devant Hachem',
        narration: 'Près des quinze marches au pied de Chaar Nikanor, familles, sages et Kohanim partagent l’allégresse de Yom Tov et leurs Chalméi Sim’ha. Bava ben Bouta appartenait à une école, et pourtant il défendit l’avis qu’il savait vrai. Les deux écoles continuaient néanmoins de se traiter avec amour et amitié, comme il est écrit : « Aimez la vérité et la paix. »',
      },
    },
  },
  rabbi_yishmael_lifnai: {
    title: 'Rabbi Yichmaël ben Élicha entre Lifnaï VeLifnim',
    sourceBadge: 'Bérakhoth 7a · Yoma 5:1',
    scenes: {
      yishmael_white_linen: {
        title: 'Le lin blanc de Yom Kippour',
        narration: 'C’est Yom Kippour. Rabbi Yichmaël ben Élicha traverse le Héikhal doré vêtu d’un simple lin blanc, portant les braises ardentes et la Kétoreth. Devant lui pendent les deux rideaux de la Parokheth, séparés d’une coudée. Celui de l’extérieur est replié ouvert au sud, et celui de l’intérieur au nord.',
      },
      yishmael_ketores_devir: {
        title: 'La pelle d’or sur Even HaChtiya',
        narration: '« Une fois, j’entrai offrir la Kétoreth Lifnaï VeLifnim », rapporte Rabbi Yichmaël. Il pose la pelle d’or sur Even HaChtiya et dépose l’encens parfumé sur les braises. À l’extérieur, tout Israël attend et prie.',
      },
      yishmael_barcheni: {
        title: '« Yichmaël, Mon fils, bénis-Moi ! »',
        narration: 'Une lumière dorée et paisible emplit le Kodesh HaKodachim. Nous ne montrons que de la lumière et rien de plus, car aucune image ne saurait représenter ce qui est saint au-delà de toute forme. Et l’on dit à Rabbi Yichmaël : « Yichmaël, Mon fils, bénis-Moi ! »',
      },
      yishmael_mercy_blessing: {
        title: '« Que Votre miséricorde l’emporte sur Votre colère »',
        narration: 'La tête inclinée, Rabbi Yichmaël répond : « Puisse Votre volonté être que Votre miséricorde l’emporte sur Votre colère, que Votre miséricorde prévale sur Vos attributs, que Vous traitiez Vos enfants avec la mesure de miséricorde et que Vous alliez au-delà de la rigueur de la loi à leur égard. » La Guémara en déduit de ne jamais prendre à la légère la bénédiction d’un homme ordinaire.',
      },
    },
  },
  kamtza_bar_kamtza: {
    title: 'Kamtsa et Bar Kamtsa : l’offrande au défaut caché',
    sourceBadge: 'Guittin 55b–56a · Yoma 9b',
    scenes: {
      kamtza_blemish_found: {
        title: 'Un défaut caché sur le veau de l’empereur',
        narration: 'Humilié lors d’un banquet tandis que les Sages présents gardaient le silence, Bar Kamtsa affirme à l’empereur romain que les Juifs se sont rebellés. Pour les éprouver, l’empereur envoie un superbe veau en offrande, et en chemin Bar Kamtsa le blesse. Les Kohanim chargés de l’examiner s’arrêtent effrayés : un minuscule défaut marque la lèvre supérieure — et selon certains l’œil — ce qui le rend invalide ici, bien que Rome n’y voie pas de tare.',
      },
      kamtza_sages_dilemma: {
        title: 'La paix avec Rome ou la loi de l’Autel ?',
        narration: 'Près de Lichkat HaGazith, les Sages pèsent un choix déchirant. La plupart sont prêts à offrir le veau afin de préserver la paix avec l’empire. Rabbi Zékharia ben Avkoulas s’y oppose : « Les gens diront qu’on peut offrir des animaux tarés sur l’Autel. »',
      },
      kamtza_zechariah_pause: {
        title: 'Rabbi Zékharia ben Avkoulas retient son bras',
        narration: 'Certains proposent d’arrêter le délateur par la force, afin qu’il ne retourne pas à Rome. Rabbi Zékharia hésite à nouveau : « Les gens diront que celui qui cause un défaut à une offrande est mis à mort. » Le veau n’est pas offert, le délateur n’est pas arrêté, et les ombres s’allongent. Rabbi Yo’hanan dira plus tard que cette humilité de Rabbi Zékharia ben Avkoulas détruisit notre Maison, brûla notre Sanctuaire et nous exila de notre terre.',
      },
      kamtza_ahavas_yisrael: {
        title: 'Ce que la haine a brisé, l’amour peut le réparer',
        narration: 'Pourquoi le Second Temple fut-il détruit, alors que ses habitants étudiaient la Torah, observaient les mitsvoth et accomplissaient des actes de bonté ? Parce que régnait parmi eux la haine gratuite, enseigne la Guémara. Cela nous montre comment réparer la faute : près du Soreg, sous les derniers rayons illuminant la façade dorée, des Juifs se tiennent unis comme un seul homme, car l’amour de chaque frère rapproche la Maison.',
      },
    },
  },
  dir_haeitzim_aron: {
    title: 'La dalle surélevée de Lichkat Dir HaEtsim',
    sourceBadge: 'Michna Chékalim 6:1–2 · Yoma 53b–54a',
    scenes: {
      dir_sorting_wood: {
        title: 'Un humble service dans la Chambre du bois',
        narration: 'Dans la chambre ouverte au nord-est de l’Ezrat Nachim, un Kohen qu’un défaut empêche de servir à l’Autel conserve néanmoins une part dans son feu. Il examine une à une les bûches de figuier, de noyer et d’olivier sauvage, car tout bois rongé par un ver ne peut monter sur le Mizbéa’h.',
      },
      dir_raised_tile: {
        title: 'Une pierre différente des autres',
        narration: 'Tout en travaillant, le regard du Kohen se pose sur le sol. Une dalle ne ressemble pas à ses voisines. La famille de Rabban Gamliel et celle de Rabbi ‘Hananya, adjoint des Kohanim, avaient coutume de s’incliner une fois supplémentaire face à cette chambre, car elles tenaient de leurs pères la tradition que l’Aron y est caché.',
      },
      dir_silent_secret: {
        title: 'Le secret qu’il n’eut pas le temps d’achever',
        narration: 'Il se tourne vers son compagnon Kohen pour lui révéler ce qu’il vient de voir. Avant qu’il n’achève sa phrase, son âme s’envole, et la pierre garde son secret. Ils surent alors avec certitude que l’Aron y reposait. Le joint doré visible ici n’est qu’un signe évoquant cette sainteté cachée.',
      },
      dir_hidden_matmoniyos: {
        title: 'Dans des caveaux profonds et sinueux',
        narration: 'Où se trouve l’Aron ? Un avis de la Guémara dit qu’il fut emmené à Babylone, un autre qu’il est caché en son propre emplacement, et un troisième sous cette chambre du bois. Le Rambam écrit que lorsque Chélomo bâtit la Maison, sachant qu’elle serait un jour détruite, il prépara un lieu souterrain pour y cacher l’Aron, dans des caveaux profonds et sinueux. Le roi Yochiyahou l’y fit dissimuler. Nous attendons le jour où il sera révélé.',
      },
    },
  },
  yochanan_ben_zakkai_doors: {
    title: 'Rabban Yo’hanan ben Zakkaï et les portes qui s’ouvrent d’elles-mêmes',
    sourceBadge: 'Yoma 39b · Zékharia 11:1 · Guittin 56a–b · Roch Hachana 31a–b',
    scenes: {
      rybz_doors_open: {
        title: 'Les portes s’ouvrent toutes seules',
        narration: 'Au cours des quarante dernières années avant la destruction, les signes changent. Le sort « Pour Hachem » ne monte plus dans la main droite, et la lampe occidentale ne reste plus allumée. Les grandes portes du Héikhal sont verrouillées le soir, et pourtant elles s’ouvrent d’elles-mêmes sans que nul ne les touche, faisant trembler les Kohanim de garde.',
      },
      rybz_heichal_rebuke: {
        title: '« Héikhal, Héikhal, pourquoi t’effraies-tu toi-même ? »',
        narration: 'Rabban Yo’hanan ben Zakkaï fait face au seuil ouvert et le réprimande : « Héikhal, Héikhal, pourquoi t’effraies-tu toi-même ? Je sais que ta fin est d’être détruit. Déjà Zékharia ben Iddo a prophétisé à ton sujet : “Ouvre tes portes, Liban, et que le feu consume tes cèdres !” »',
      },
      rybz_yavneh_request: {
        title: '« Donne-moi Yavné et ses Sages »',
        narration: 'Des années plus tard, Jérusalem est assiégée par Rome. Porté hors de la ville dans une bière de bois par ses disciples Rabbi Éliézer et Rabbi Yéhochoua, Rabban Yo’hanan ben Zakkaï atteint le camp de Vespasien au-delà des remparts. Le général romain l’autorise à formuler un souhait. Il demande ce qui maintiendra Israël en vie : « Donne-moi Yavné et ses Sages. »',
      },
      rybz_torah_rebuilds: {
        title: '« Car la Torah sortira de Sion »',
        narration: 'La Torah sauvée à Yavné accompagna Israël à travers chaque exil. Ici, le matin se lève sur le Troisième Beith HaMikdach, et des Sages étudient de nouveau la Torah devant la Maison. « Car de Sion sortira la Torah, et la parole de Hachem de Jérusalem. » Puissions-nous le voir bientôt, de nos jours !',
      },
    },
  },
  yechezkel_measuring_reed: {
    title: 'La vision d’Ézéchiel : le guide mesureur et le roseau de six coudées',
    sourceBadge: 'Ézéchiel 40–43 · Tan’houma Tsav 14',
    scenes: {
      yechezkel_six_amah_reed: {
        title: 'Un cordeau de lin et un roseau de six coudées',
        narration: 'La vingt-cinquième année de l’exil, Ézéchiel est transporté en vision vers Erets Israël et posé sur une très haute montagne. À la porte, il aperçoit un être brillant comme du bronze, tenant un cordeau de lin et un roseau de mesure long de six coudées — chacune formée d’une coudée et d’un téfa’h. Nous ne le représentons que comme une lumière. Il mesure le mur : un roseau d’épaisseur et un roseau de hauteur.',
      },
      yechezkel_gate_chambers: {
        title: 'Trois loges d’un côté, trois de l’autre',
        narration: 'La mesure se poursuit à travers le portail oriental, long de cinquante coudées et large de vingt-cinq. Trois loges de garde se dressent de chaque côté, toutes d’une même mesure : un roseau de long et un roseau de large. Des palmiers sont sculptés sur les pilastres. Chaque détail est révélé à un prophète en exil, car la Maison sera bâtie.',
      },
      yechezkel_inner_court: {
        title: 'Cent sur cent, et l’Autel devant la Maison',
        narration: 'Huit marches montent à travers la porte intérieure jusqu’au parvis, long de cent coudées et large de cent — un carré parfait — avec l’Autel dressé devant la Maison. Au-delà, douze marches d’une demi-coudée chacune montent vers l’Oulam, comme le montre ce modèle.',
      },
      yechezkel_write_design: {
        title: '« Écris-le sous leurs yeux »',
        narration: '« Parle de la Maison à la maison d’Israël… et écris-la sous leurs yeux. » Ézéchiel demanda : ils sont en exil, peuvent-ils donc la bâtir ? Hachem répondit : parce que Mes enfants sont en exil, la construction de Ma Maison resterait-elle interrompue ? Qu’ils étudient la forme de la Maison, et Je le compterai comme s’ils la bâtissaient. Le grand carré devant vous est cette étude, et nous attendons la Maison elle-même.',
      },
    },
  },
  yechezkel_healing_river: {
    title: 'Le fleuve de guérison qui coule vers la mer Morte',
    sourceBadge: 'Ézéchiel 47:1–12 · Yoma 77b–78a',
    scenes: {
      river_threshold_trickle: {
        title: 'Des eaux jaillissant sous le seuil',
        narration: 'Ézéchiel est ramené à l’entrée de la Maison et voit de l’eau sourdre de sous le seuil, en direction de l’orient. La Guémara enseigne qu’elle quitte le Kodesh HaKodachim aussi mince que les antennes d’une sauterelle, et à l’Oulam elle n’est encore large que d’un fil (légèrement élargie ici pour être visible). De là, elle s’écoule le long du côté sud des marches de l’Oulam.',
      },
      river_ankle_to_waist: {
        title: 'Aux chevilles, aux genoux, aux reins',
        narration: 'Le ruisseau longe le sud du Mizbéa’h et sort au-delà de la porte vers la vallée orientale. Là, le guide mesure des intervalles de mille coudées (condensés ici en quatre stations) : l’eau atteint les chevilles d’Ézéchiel, puis ses genoux, puis ses reins, et devient enfin un fleuve infranchissable.',
      },
      river_healing_orchards: {
        title: 'Des fruits pour nourriture et des feuilles pour guérison',
        narration: 'En dehors du Har HaBayith, dans la vallée à l’est, des arbres de toute sorte poussent sur les deux rives. Aucun arbre n’est planté sur la montagne même. Leurs feuilles ne se flétrissent jamais, et ils donnent des fruits nouveaux chaque mois, « car leurs eaux sortent du Mikdach ». Leurs fruits servent de nourriture et leurs feuilles de remède.',
      },
      river_dead_sea_healed: {
        title: 'La mer Morte est guérie',
        narration: 'Devant nous s’étend la verte vallée orientale où le fleuve amorce son cours, scintillant de vie le long de son lit. Dans la prophétie d’Ézéchiel, il poursuit sa route par-delà l’horizon jusqu’à la mer de Sel, dont les eaux sont guéries — regorgeant de poissons, tandis que les pêcheurs déploient leurs filets près d’Ein Guédi. Puissions-nous le voir bientôt, de nos jours !',
      },
    },
  },
  nasi_shabbos_gate_yechezkel: {
    title: 'L’offrande du Nassi à la porte, Chabbath et Roch ‘Hodech',
    sourceBadge: 'Ézéchiel 46:1–12 · Radak · Métsoudoth · Malbim sur Ézéchiel 46',
    scenes: {
      nasi_weekday_shut_gate: {
        title: 'Six jours durant, la porte reste fermée',
        narration: 'Nous nous tenons à l’intérieur de la porte orientale du parvis intérieur, devant ses vantaux clos. Il est dit à Ézéchiel que cette porte restera fermée les six jours ouvrables, et sera ouverte le Chabbath et à Roch ‘Hodech. Si le Nassi apporte une offrande volontaire un jour de semaine, la porte est ouverte pour lui, puis refermée dès qu’il se retire.',
      },
      nasi_shabbos_east_open: {
        title: 'Le Chabbath, la porte s’ouvre',
        narration: 'Le Chabbath et à Roch ‘Hodech, la porte demeure ouverte et ne se referme qu’au soir. Le Nassi arrive du dehors par le vestibule de la porte et se tient près du montant tandis que les Kohanim présentent ses offrandes. Le peuple aussi se prosterne devant Hachem, à l’entrée de cette porte.',
      },
      nasi_threshold_offering: {
        title: 'Le Nassi se prosterne sur le seuil',
        narration: 'Nous regardons vers l’ouest depuis la porte, en direction du Mizbéa’h. Le Chabbath, nous voyons l’Ola du Nassi : six agneaux sans défaut et un bélier sans défaut (à Roch ‘Hodech, un jeune taureau y est ajouté). Les Kohanim offrent son Ola et ses Chélamim, tandis que le Nassi se prosterne sur le seuil de la porte.',
      },
      nasi_north_south_pilgrims: {
        title: 'Entrer par le nord, sortir par le sud',
        narration: 'Lors des Moadim, le peuple vient pieds nus, en vêtements de Yom Tov, pour se prosterner devant Hachem. Celui qui entre par la porte nord sort par la porte sud, et celui qui entre par le sud sort par le nord. Nul ne revient par la porte où il est entré. Le Nassi marche au milieu d’eux, entrant et sortant avec tout le peuple.',
      },
    },
  },
  kibbutz_galuyos_birkas_kohanim: {
    title: 'Kibbouts Galouyot et l’éternelle Birkat Kohanim',
    sourceBadge: 'Bamidbar 6:22–27 · Yéchayahou 2:2–3, 56:7 · Tamid 7:2 · Rambam, Mélakhim 12',
    scenes: {
      kibbutz_global_arrival: {
        title: 'De tous les confins de la terre',
        narration: 'Des familles arrivent des quatre coins du monde. Elles s’avancent pieds nus et en habits de Yom Tov, franchissant les portes nord et sud et traversant le vaste parvis oriental, les enfants aux côtés de leurs parents. Machia’h a bâti le Mikdach et rassemble les exilés d’Israël, qui disent : « Venez, montons à la montagne de Hachem, à la Maison du D.ieu de Yaakov. »',
      },
      kibbutz_kohanim_duchan: {
        title: 'Les Kohanim montent vers l’Oulam',
        narration: 'L’Avoda du matin est achevée. Pieds nus et vêtus de lin blanc, les Kohanim gravissent les douze marches de l’Oulam. Dans le Mikdach, ces marches forment leur Dou’han, l’estrade d’où ils bénissent le peuple. Ils s’alignent en rangs devant le portail doré, le visage tourné vers l’assemblée.',
      },
      kibbutz_birkas_kohanim: {
        title: '« Que Hachem vous bénisse et vous garde »',
        narration: 'Nous nous tenons derrière les Kohanim en contemplant l’Azara vers l’orient. Ils élèvent les mains au-dessus de leur tête, selon la règle du Mikdach, et prononcent les trois versets en une seule bénédiction. Le peuple écoute, la tête inclinée : « Ils placeront Mon Nom sur les enfants d’Israël, et Moi Je les bénirai. »',
      },
      kibbutz_house_of_prayer: {
        title: '« Une maison de prière pour tous les peuples »',
        narration: 'Le regard s’élève au-dessus des parvis, et la Maison rayonne d’or dans la lumière de l’après-midi : « Car Ma Maison sera appelée une maison de prière pour tous les peuples. » Le verset suivant désigne Hachem comme Celui « Qui rassemble les dispersés d’Israël ». Du Michkan jusqu’au Troisième Beith HaMikdach, chaque récit présenté ici mène à cette Maison. Puissions-nous la voir bientôt, de nos jours, Amen !',
      },
    },
  },
  chanah_shiloh: {
    title: 'La prière silencieuse de ‘Hanna à Chilo',
    sourceBadge: 'Chémouel I 1 · Bérakhoth 31a',
    scenes: {
      chanah_approach: {
        title: 'L’ascension annuelle vers Chilo',
        narration: 'Année après année, Elkana et ‘Hanna montent de Ramatayim vers le Sanctuaire de Chilo aux murs de pierre, recouvert des tentures tissées du Michkan.',
      },
      chanah_doorpost: {
        title: '« Seules ses lèvres remuaient » — apprendre au monde à prier',
        narration: 'Debout devant le Héikhal tandis qu’Éli HaKohen est assis près du montant de la porte, ‘Hanna épanche son cœur dans une Amida murmurée en silence — enseignant à toutes les générations les lois de la prière.',
      },
      chanah_blessing: {
        title: '« Va en paix — que le D.ieu d’Israël exauce ta demande »',
        narration: 'Reconnaissant la profondeur de sa ferveur, Éli la bénit avec Roua’h HaKodesh. Son visage n’est plus abattu, et dans l’année elle berce le jeune Chémouel HaNavi.',
      },
      chanah_shmuel: {
        title: '« C’est pour cet enfant que j’ai prié » — le jeune Chémouel au Sanctuaire',
        narration: 'Une fois le jeune Chémouel sevré, ‘Hanna et Elkana reviennent à Chilo avec trois taureaux, une épha de farine et une outre de vin, le consacrant au service de Hachem dans le Sanctuaire : « C’est pour cet enfant que j’ai prié, et Hachem m’a accordé ma demande. »',
      },
    },
  },
  shlomo_dedication: {
    title: 'L’inauguration du Premier Temple par le roi Chélomo',
    sourceBadge: 'Mélakhim I 8 · Moed Katan 9a',
    scenes: {
      shlomo_assemble: {
        title: 'Tout Israël se rassemble au mois de Tichri',
        narration: 'Sept années de pierres taillées en silence dans la carrière et de cèdre du Liban s’achèvent onze mois plus tard, en Tichri. Les anciens et les tribus emplissent le grand Parvis intérieur (Azara) devant les deux colonnes de bronze Yakhin et Boaz.',
      },
      shlomo_aron: {
        title: 'L’Aron entre sous les Kérouvim de dix coudées',
        narration: 'Les Kohanim portent l’Aron HaBrith entre les parois d’or du Héikhal jusque dans le Dévir de cèdre et d’or, sous les ailes déployées des deux immenses Kérouvim — et une Nuée rayonnante remplit la Maison !',
      },
      shlomo_prayer: {
        title: '« Les cieux mêmes ne peuvent Vous contenir »',
        narration: 'Debout devant le grand Autel de pierre de Chélomo (large de vingt coudées au foyer au-dessus de sa base de vingt-huit coudées), tandis que la Mer de fonte repose sur douze taureaux au sud-est de la Maison, soit au sud-ouest de l’Autel (I Melakhim 7:39), le roi Chélomo étend ses paumes vers le Ciel, priant Hachem d’exaucer toute prière tournée vers cette Maison.',
      },
      shlomo_fire: {
        title: 'Un feu céleste descend et quatorze jours de joie',
        narration: 'Un feu descend du Ciel sur l’Autel tandis que tout Israël se prosterne sur le dallage en proclamant « Ki tov, ki lé-olam ‘hasdo ! » — célébrant sept jours d’inauguration (mangeant même le jour de Yom Kippour, approuvé par une voix céleste) ainsi que les sept jours de Soukkoth.',
      },
    },
  },
  shimon_hatzaddik: {
    title: 'Les quarante années de miracles de Chimon HaTsadik',
    sourceBadge: 'Yoma 39a–b · Avoth 1:2',
    scenes: {
      shimon_goral: {
        title: 'Miracle 1 : le sort « LaHachem » toujours dans sa main droite',
        narration: 'Durant toutes les quarante années où Chimon HaTsadik — l’un des derniers membres de la Grande Assemblée — servit comme Kohen Gadol au Second Temple, chaque Yom Kippour, vêtu des Bigdéi Lavan lors du tirage au sort des boucs, le simple lot en bois de buis (echkéroa) « LaHachem » montait miraculeusement dans sa main droite. Les lots en or ne vinrent que plus tard, avec Ben Gamla.',
      },
      shimon_wool: {
        title: 'Miracle 2 : le ruban cramoisi blanchissait toujours comme la neige',
        narration: 'Devant l’immense portail de l’Oulam, le fil de laine cramoisi noué pour Yom Kippour devenait invariablement aussi blanc que la neige — proclamant le pardon divin manifeste à travers Israël.',
      },
      shimon_menorah: {
        title: 'Miracle 3 : la lampe occidentale brûlait sans interruption',
        narration: 'À l’intérieur du Héikhal doré, bien que chaque godet reçoive exactement le même demi-log d’huile d’olive pure, le Ner HaMaaravi brûlait sans cesse jour et nuit — allumant toutes les autres lampes à partir de sa flamme avant d’être nettoyé, rempli de sa mesure d’huile et rallumé par elles.',
      },
      shimon_fire: {
        title: 'Miracle 4 : deux bûches entretenaient le grand feu de l’Autel',
        narration: 'Une fois le feu disposé sur le Mizbéa’h et les deux bûches prescrites ajoutées par les Kohanim, il brûlait tout le jour jusqu’au soir sans nécessiter d’autre bois — et la bénédiction reposait sur l’Omer, les Chtei HaLé’hem et le Lé’hem HaPanim.',
      },
    },
  },
  agrippas_bikkurim: {
    title: 'Le roi Agrippas portant son panier de Bikourim',
    sourceBadge: 'Bikourim 3:3–8 · Sota 41a',
    scenes: {
      agrippas_steps: {
        title: 'La flûte et le bœuf aux cornes dorées montent vers Jérusalem',
        narration: 'Devant le haut Mur méridional d’Hérode et les larges marches de ‘Houlda, les cultivateurs de chaque contrée marchent derrière un bœuf aux cornes dorées couronné de rameaux d’olivier, tandis que les artisans de Jérusalem se lèvent pour les saluer.',
      },
      agrippas_shoulder: {
        title: 'Même le roi Agrippas hisse le panier sur son épaule !',
        narration: 'Arrivé sur le Har HaBayith, chaque pèlerin — fût-ce le roi Agrippas lui-même — charge son propre panier de Bikourim sur son épaule et marche humblement vers l’Azara sous le Sanctuaire de marbre étincelant.',
      },
      agrippas_hallel: {
        title: '« Aromimkha Hachem Ki Dilitani ! »',
        narration: 'Alors que le roi franchit Chaar Nikanor pour pénétrer dans l’Azara, le chœur des Léviim sur le Dou’han entonne le Psaume 30 : « Je Vous exalte, Hachem, car Vous m’avez relevé ! »',
      },
      agrippas_tenufah: {
        title: 'Ténoufa et Mikra Bikourim à l’angle sud-ouest',
        narration: 'Debout près de l’angle sud-ouest du grand Autel, le Kohen glisse ses mains sous celles du roi et balance le panier avec lui pendant « Arami Oved Avi » — puis il le dépose au pied du Mizbéa’h et se prosterne en signe de gratitude.',
      },
    },
  },
  rabbi_akiva_promise: {
    title: 'Le rire de Rabbi Akiva et la promesse du Troisième Temple',
    sourceBadge: 'Makkoth 24b · Mikhah 3:12 · Zékharia 8:4–5 · Ézéchiel 40–47',
    scenes: {
      akiva_twilight: {
        title: 'Un renard sort des ruines du Kodesh HaKodachim',
        narration: 'Rabban Gamliel, Rabbi Élazar ben Azarya, Rabbi Yéhochoua et Rabbi Akiva gravissent le Har HaBayith en ruine. Un renard sort d’entre les pierres du Kodesh HaKodachim — et les trois Sages pleurent, tandis que Rabbi Akiva sourit vers le ciel d’orient. « Akiva, pourquoi ris-tu ? » « Et vous, pourquoi pleurez-vous ? » « L’endroit dont il est écrit : “l’étranger qui s’en approche mourra”, voici que des renards y courent ! Ne pleurerions-nous pas ? »',
      },
      akiva_faith: {
        title: '« De même que la prophétie d’Ouria s’est réalisée, celle de Zékharia s’accomplira ! »',
        narration: '« C’est précisément pourquoi je ris », répond Rabbi Akiva. Ouria a prédit la ruine (Mikhah 3:12) ; Zékharia a prédit la consolation (8:4–5). Le Maharcha note que Yéchayahou 8:2 les associe comme deux témoins : puisque les paroles d’Ouria se sont réalisées, celles de Zékharia sont certaines. Mais les Sages le croyaient aussi — et pleuraient encore. Le Rabbi de Loubavitch (Likoutéi Si’hoth vol. 19, Chabbath Na’hamou ; vol. 9, Vaét’hanan III) ajoute pourquoi Rabbi Akiva rit à cet instant précis : l’Écriture fait dépendre la prophétie de Zékharia de celle d’Ouria, « Sion sera labourée comme un champ ». Nul ne laboure un champ pour le ruiner : le labour est la première étape active en vue d’une récolte bien plus vaste. Ainsi, le ‘Hourban n’est pas seulement le signe d’une consolation ultérieure ; il fait partie de la préparation du Troisième Beith HaMikdach éternel. D’où la double consolation de Chabbath Na’hamou : « Akiva, ni’hamtanou ! Akiva, ni’hamtanou ! »',
      },
      akiva_shlishi_dawn: {
        title: 'Zékharia 8:4–5 accompli à l’aube dans le Troisième Beith HaMikdach',
        narration: 'Le matin se lève sur le Sanctuaire de 500 × 500 coudées décrit par Ézéchiel, et la promesse de Zékharia s’accomplit sous nos yeux : « des vieillards et des vieilles femmes s’assiéront sur les places, chacun un bâton à la main à cause du grand âge — et les places seront pleines de garçons et de filles jouant. » Les familles montent pieds nus tandis que deux Kohanim sonnent des ‘Hatsotsroth d’argent pour saluer l’aube, sous la Maison haute de cent coudées rayonnante d’or et de marbre.',
      },
      akiva_spring: {
        title: 'La source vive coule au-delà de la Porte d’Orient',
        narration: 'Jaillissant du Kodesh HaKodachim (Yoma 77b), la source d’Ézéchiel 47 sort de sous le seuil de la Maison (Ézéchiel 47:1), longe le Mizbéa’h et sort par la porte orientale, comme l’explique le Metsoudat David. Au-delà de la porte — hors du Har HaBayith, où nul arbre ne peut être planté (Dévarim 16:21) — le ruisseau s’élargit en fleuve de guérison, et des arbres fruitiers bordent ses deux rives, donnant des fruits nouveaux chaque mois et des feuilles pour la guérison (Ézéchiel 47:12). Bimhéira béyaméinou !',
      },
    },
  },
  esrog_nisuch: {
    title: 'Les Étroguim de Soukkoth — Nissou’h HaMayim',
    sourceBadge: 'Michna Soukka 4:9 · Soukka 48b · Tossefta Soukka 3:16',
    scenes: {
      esrog_water_gate: {
        title: 'La fiole d’or venue du Chiloa’h',
        narration: 'Le matin de Soukkoth, la joyeuse procession remonte de la source du Chiloa’h en portant une fiole d’or étincelante contenant trois log d’eau vive. En franchissant Chaar HaMayim au sud de l’Azara, les Kohanim sonnent Tékia–Térou’a–Tékia sur les trompettes d’argent tandis que les pèlerins réunis au sud de l’Ezrat Israël lèvent leurs loulavim (main droite) et leurs étroguim (main gauche).',
      },
      esrog_feet_pour: {
        title: '« Lève tes mains ! » — le défi du Sadducéen',
        narration: 'Au sommet de l’angle sud-ouest du Mizbéa’h se dressent les deux coupes d’argent (séfalim) destinées au vin et à l’eau. Parce qu’un Kohen Gadol sadducéen (Tossefta : boéthussien) rejetait la Loi orale de Nissou’h HaMayim (Halakha LéMoché MiSinaï), il incline délibérément la fiole d’or vers le bas et verse l’eau sacrée sur ses propres pieds plutôt que dans l’entonnoir d’argent !',
      },
      esrog_pelted: {
        title: 'Une pluie d’étroguim dans l’Azara',
        narration: 'Aussitôt, les pèlerins assemblés dans l’Ezrat Israël crient leur juste indignation et bombardent le Kohen Gadol rebelle avec leurs étroguim dorés ! Les cédrats lumineux décrivent de longs arcs paraboliques à travers l’Azara ensoleillée vers l’angle sud-ouest de l’Autel — si violemment que la corne (kéren) de l’angle du Mizbéa’h est ébréchée ce jour-là.',
      },
      esrog_salt_horn: {
        title: 'Le bloc de sel et le cri « Hagba yadékha ! »',
        narration: 'Comme une pierre d’autel assez ébréchée pour accrocher l’ongle est invalide, on presse un bloc de sel scintillant (sel de Sodome selon la tradition) dans la corne sud-ouest endommagée — non pour la rendre apte aux sacrifices, mais par respect pour le Mizbéa’h afin qu’il ne demeure jamais visiblement abîmé. Une fois l’Autel réparé, à chaque Soukkoth Israël crie au Kohen officiant : « Lève tes mains ! »',
      },
    },
  },
  yehoyada_yoash: {
    title: 'Le couronnement du roi Yoach âgé de sept ans dans l’Azara',
    sourceBadge: 'Mélakhim II 11–12 · Divrei HaYamim II 22–24',
    scenes: {
      yoash_hidden: {
        title: 'Six années caché dans la Maison de Hachem',
        narration: 'Sauvé nourrisson de l’impie Atalia par sa tante Yéhochéva et par Yéhoyada HaKohen Gadol, le dernier héritier survivant de la maison de David grandit secrètement pendant six ans dans une chambre supérieure dissimulée du Premier Temple (Rachi : au-dessus du Kodesh HaKodachim).',
      },
      yoash_guards: {
        title: 'Les lances et boucliers du roi David entourent l’Azara',
        narration: 'La septième année, un jour de Chabbath, Yéhoyada fait sortir les lances et les boucliers dorés du roi David entreposés dans le Sanctuaire, et dispose les gardes entrantes et sortantes de Léviim en un arc protecteur allant de l’aile droite à l’aile gauche de la Maison, encerclant le Mizbéa’h.',
      },
      yoash_crowned: {
        title: '« Yé’hi HaMélekh ! » — couronne et Torah posées sur Yoach',
        narration: 'Yéhoyada conduit le jeune Yoach, âgé de sept ans, près de la colonne royale dans l’Azara, pose sur lui la couronne royale (HaNézer) et le témoignage du Séfer Torah (HaÉdout — Avoda Zara 44a enseigne que la couronne miraculeuse portait elle-même témoignage), puis l’oint roi. Les trompettes éclatent tandis que le peuple dans l’Ezrat Israël applaudit et s’écrie : « Vive le roi ! »',
      },
      yoash_chest: {
        title: 'Le coffre de bois percé à côté de l’Autel',
        narration: 'Vingt-trois ans plus tard, se souvenant du Sanctuaire qui l’avait abrité, le roi Yoach place avec Yéhoyada un coffre de bois au couvercle percé d’un trou sur le côté droit (nord) en entrant dans la Maison, près du seuil de la Porte d’Orient. Tout Yéhouda apporte joyeusement de l’argent pour réparer chaque fissure du Premier Temple.',
      },
    },
  },
  rabban_gamliel_shohevah: {
    title: 'Rabban Chimon ben Gamliel et les huit torches',
    sourceBadge: 'Michna Soukka 5:1–4 · Soukka 51a–53a',
    scenes: {
      shohevah_lamps: {
        title: 'Quatre candélabres d’or de cinquante coudées illuminent Jérusalem',
        narration: 'À la tombée du premier jour de Soukkoth, quatre jeunes Kohanim gravissent les quatre échelles de chaque immense candélabre d’or dans l’Ezrat Nachim, portant chacun 30 log d’huile pure — soit 120 log par candélabre (480 log pour les quatre candélabres et leurs seize vasques d’or) — jusqu’à ce qu’aucune cour de Jérusalem ne reste sans lumière !',
      },
      shohevah_torches: {
        title: 'Huit torches enflammées — sans jamais se toucher',
        narration: 'Des sages pieux et des hommes de bonnes actions dansent devant les candélabres avec des torches ardentes et des chants de louange. Rabban Chimon ben Gamliel lance huit torches enflammées en l’air simultanément — lançant l’une tout en rattrapant l’autre sans qu’elles ne se touchent ni ne frôlent le sol — puis se prosterne en kida en équilibre sur ses deux pouces pour baiser le dallage du parvis !',
      },
      shohevah_steps: {
        title: 'Les quinze Chir HaMaaloth sur les marches semi-circulaires',
        narration: 'D’innombrables Léviim se dressent sur les quinze marches semi-circulaires descendant de Chaar Nikanor vers l’Ezrat Nachim — correspondant aux quinze Cantiques des Montées dans les Téhillim — jouant de la harpe, de la lyre, des cymbales et des trompettes toute la nuit.',
      },
      shohevah_dawn: {
        title: '« Nos yeux sont tournés vers Hachem ! » — trompettes de l’aube à la Porte d’Orient',
        narration: 'Au chant du coq, deux Kohanim sonnent Tékia–Térou’a–Tékia à Chaar Nikanor, puis sur la dixième marche, puis dans le parvis, en marchant jusqu’à la Porte d’Orient. Se retournant vers l’ouest face au Héikhal, ils proclament : « Nos ancêtres tournaient le dos à cette Maison, mais nous sommes à Hachem et vers Hachem sont tournés nos yeux ! »',
      },
    },
  },
  chanukah_menorah: {
    title: 'Les ‘Hachmonaïm purifient le Temple et le miracle de l’huile',
    sourceBadge: 'Chabbath 21b · Middoth 1:6 · Ménachoth 28b',
    scenes: {
      chanukah_stones: {
        title: 'Déposer les pierres profanées de l’Autel (Beith HaMoked)',
        narration: 'Le 23 Mar’hechvan (avant la nouvelle inauguration du 25 Kislev), les ‘Hachmonaïm démontent les pierres de l’Autel extérieur profané par les Grecs et les entreposent avec respect dans Beith HaMoked — jusqu’à la venue du prophète Éliyahou — tout en bâtissant un nouveau Mizbéa’h pur en pierres intactes. (La Michna place les pierres dans la chambre nord-est de Beith HaMoked. L’emplacement de ce bâtiment dans la Maison d’Ezra n’est pas consigné ; le modèle ne le construit donc pas et montre les pierres mises de côté au nord de l’Azara.)',
      },
      chanukah_cruse: {
        title: 'Sept broches de fer et une fiole portant le sceau du Kohen Gadol',
        narration: 'La Ménora d’or ayant été pillée, les ‘Hachmonaïm façonnent un chandelier à sept branches avec des broches de fer recouvertes d’étain. Fouillant le Héikhal plongé dans l’obscurité, ils découvrent une unique fiole intacte d’huile d’olive pure portant encore le sceau préservé du Kohen Gadol.',
      },
      chanukah_kindling: {
        title: 'L’huile d’un seul jour brûle miraculeusement huit jours',
        narration: 'La fiole solitaire contient à peine assez d’huile pour une seule nuit — pourtant, tandis que le Kohen verse l’huile et allume les sept lampes, un miracle s’accomplit au cœur du Sanctuaire : les flammes brûlent avec constance pendant huit jours sans faiblir.',
      },
      chanukah_hallel: {
        title: 'Huit jours de Hallel et d’action de grâce pour toutes les générations',
        narration: 'Huit jours entiers durant, les lampes miraculeuses brûlent jusqu’à ce que de la nouvelle huile d’olive pure soit pressée et apportée à Jérusalem. Dehors, dans l’Azara, Kohanim, Léviim et tout Israël entonnent un joyeux Hallel et des chants de louange — instituant dès l’année suivante les huit jours de ‘Hanouka à jamais.',
      },
    },
  },
};

/**
 * Pack de localisation français (`fr`) pour les 8 parcours interactifs,
 * les libellés courts des époques, le guide et les candidats d’inspection de l’agneau,
 * les fruits du panier de Bikourim, les interactions d’étape et l’interface de parcours.
 *
 * Traduit directement des sources anglaises canoniques (`playthroughs.ts`,
 * `playthroughWorldData.ts`, `playthroughOverlay.ts`).
 * Noms divins respectueux uniquement (`Hachem`, `D.ieu`, `l’Éternel`).
 */
import type { MinigameText } from '../playthroughMinigameText';
import type {
  LocaleBystanderDirections,
  LocaleBystanderEntry,
  LocalePlaythroughOverlay,
  LocalePlaythroughPack,
  LocalePlaythroughUi,
} from './types';

export const FR_PLAYTHROUGHS: Readonly<Record<string, LocalePlaythroughOverlay>> = {
  oleh_regel_pesach: {
    title: 'Olé Réguel la veille de Pessa’h',
    subtitle: 'Partez des collines de Jérusalem jusqu’à l’Azara comble avec le Korban Pessa’h de votre ‘Haboura',
    roleBadge: 'Olé Réguel',
    completionTitle: '‘Hag Pessa’h Kacher VéSaméa’h !',
    completionSummary: 'Vous avez inspecté un agneau de Pessa’h sans défaut, gravi les Chaaréi ‘Houlda, acquis votre sceau de Néssakhim, pris place dans l’Azara tandis que les Léviim chantaient le Hallel, et rapporté votre Korban Pessa’h rôti à votre ‘Haboura à Jérusalem.',
    steps: {
      pesach_acquire: {
        location: 'Marché de l’Ophel au pied du mur méridional',
        title: 'Acquérir le Korban Pessa’h',
        narrative: 'Nous sommes le 14 Nissan. Des dizaines de milliers de pèlerins remplissent la route de l’Ophel au pied du mur méridional d’Hérode, haut de 45 mètres. Avant de monter, vous devez choisir un Korban Pessa’h valide pour votre ‘Haboura.',
        prompt: 'Quel animal choisissez-vous pour votre Korban Pessa’h ?',
        choices: {
          lamb_valid: {
            label: 'Un agneau mâle sans défaut dans sa première année',
            feedback: 'Cacherout confirmée ! Un Korban Pessa’h doit être un agneau ou un chevreau mâle âgé de moins d’un an, exempt de tout défaut (moum).',
            badge: 'Korban Pessa’h',
          },
          ram_two_years: {
            label: 'Un bélier adulte de deux ans',
            feedback: 'Invalide pour Pessa’h ! Dès qu’un mouton dépasse sa première année (365 jours), il est considéré comme un ayil (bélier) et ne peut être offert en Korban Pessa’h.',
          },
          eyelid_nick: {
            label: 'Un agneau d’un an présentant une minuscule entaille à la paupière',
            feedback: 'Inapte (Ba’al Moum) ! Même une fente imperceptible sur la paupière rend l’animal impropre à l’autel ; les Kohanim inspectent chaque korban pendant quatre jours.',
          },
        },
      },
      pesach_chuldah: {
        location: 'Marches du sud et Double Porte de ‘Houlda',
        title: 'Purification et montée par Chaaréi ‘Houlda',
        narrative: 'Vous vous tenez sur les marches du sud, alternativement larges et étroites, devant l’imposante Double Porte. Des mikvaoth bordent l’esplanade en contrebas.',
        prompt: 'Comment vous préparez-vous et entrez-vous sur le Har HaBayith ?',
        choices: {
          enter_right_clean: {
            label: 'S’immerger, retirer chaussures et bourse à la ceinture, et entrer par la porte de droite',
            feedback: 'Halakha exacte ! On ne peut entrer sur le Har HaBayith avec un bâton, des chaussures, une bourse (pounda) ou de la poussière aux pieds — et tous ceux qui entrent tournent à droite (sauf les endeuillés et les excommuniés, qui contournent par la gauche afin que chacun puisse les consoler).',
            badge: 'Entré en pureté',
          },
          shortcut_left: {
            label: 'Garder vos sandales de voyage et emprunter le tunnel de gauche plus court',
            feedback: 'Interdit ! Les chaussures et les raccourcis (kapandaria) sont prohibés sur le Har HaBayith, et le passage de gauche est réservé aux endeuillés qui reçoivent le réconfort.',
          },
        },
      },
      pesach_chosamos: {
        location: 'Esplanade du Har HaBayith et Portique Royal',
        title: 'Ma’hatsit HaChékel et jetons de Néssakhim',
        narrative: 'En sortant du passage voûté de ‘Houlda vers l’esplanade baignée de soleil, vous dépassez les changeurs de monnaie et approchez le préposé aux ‘Hossamoth (sceaux de Néssakhim) pour votre offrande de ‘Haguiga.',
        prompt: 'Comment obtenez-vous le vin, la farine et l’huile pour vos Néssakhim ?',
        choices: {
          buy_seal: {
            label: 'Payer le trésorier pour recevoir un sceau estampillé (‘Hossam), puis l’échanger auprès de l’intendant des libations',
            feedback: 'Parfait ! Yo’hanan ben Pin’has délivrait quatre sceaux estampillés (Éguel, Zakhar, Guedi, ‘Hoté) que les pèlerins échangeaient auprès d’A’hiya contre des mesures exactes de farine, d’huile et de vin.',
            badge: 'Sceau de Néssakhim',
          },
          bring_jugs: {
            label: 'Apporter directement des cruches de vin non contrôlées de votre ville',
            feedback: 'Risqué ! Les Néssakhim du Temple exigeaient une pureté rigoureuse et les mesures exactes du sanctuaire ; le système des ‘Hossamoth garantissait à chaque pèlerin des libations pures et conformes.',
          },
        },
      },
      pesach_azarah: {
        location: 'À l’intérieur de l’Azara, devant le Mizbéa’h',
        title: 'Les trois groupes (Chaloch Kitoth) et le Hallel',
        narrative: 'Le Tamid de l’après-midi vient d’être offert plus tôt ! L’Azara se remplit avec le premier groupe, les grandes portes de bronze se verrouillent, les trompettes d’argent sonnent Tékia – Téroua – Tékia, et les Léviim entonnent le Hallel tandis que les rangées de Kohanim s’alignent avec des Mizrakim d’argent et d’or.',
        prompt: 'Pourquoi les Mizrakim (bassins de sang) des Kohanim ont-ils un fond pointu ?',
        choices: {
          pointed_bottom: {
            label: 'Afin qu’aucun Kohen ne puisse poser le bassin et laisser le sang se figer',
            feedback: 'Précisément ! Les Kohanim se transmettent chaque Mizrak pointu de main en main directement jusqu’à l’autel, reçoivent en retour un récipient vide, et aspergent le sang contre le Yessod en une chaîne ininterrompue.',
            badge: 'Hallel dans l’Azara',
          },
          faster_stack: {
            label: 'Afin qu’on puisse les empiler proprement sur les tables de marbre',
            feedback: 'Tout l’inverse ! Leur base pointue empêche délibérément de les poser sur une table ou sur le sol, afin que le sang demeure liquide jusqu’à son aspersion sur le soubassement de l’autel.',
          },
        },
      },
      pesach_chaburah: {
        location: 'En quittant le Har HaBayith au crépuscule',
        title: 'Porter le Pessa’h à votre ‘Haboura',
        narrative: 'Un crépuscule doré descend sur Jérusalem tandis que des milliers de pèlerins sortent avec leurs agneaux de Pessa’h dépouillés portés proprement sur les épaules, se dirigeant vers les fours d’argile dans les cours de la Ville Haute et de la Ville Basse, pour rôtir le Pessa’h et le manger avec de la Matsa et du Maror.',
        prompt: 'Comment le Korban Pessa’h doit-il être préparé ce soir ?',
        choices: {
          roast_pomegranate: {
            label: 'Rôti entier sur une broche en bois de grenadier, sans briser aucun os',
            feedback: 'Accompli selon la Halakha ! Rôti entier sur une broche en grenadier (qui ne laisse s’écouler aucune humidité), consommé à l’intérieur des murailles de Jérusalem avec de la Matsa et du Maror avant minuit.',
            badge: 'Séder à Jérusalem',
          },
          boil_pot: {
            label: 'Bouilli doucement dans un chaudron de cuivre avec des herbes',
            feedback: 'Interdit ! « Al tokhlou miménou na ouVachel mévouchal bamayim, ki im tzli ech » — il ne peut être que rôti sur le feu, jamais bouilli dans l’eau.',
          },
        },
      },
    },
  },

  kohen_morning_payis: {
    title: 'Kohen de garde : le Payis du matin',
    subtitle: 'Entrez dans le tour de garde de l’aube des Kohanim, du premier Payis et du Kiyor jusqu’à l’autel d’or de la Kétoreth',
    roleBadge: 'Kohen de garde',
    completionTitle: 'Avoda du matin accomplie !',
    completionSummary: 'Vous avez remporté le premier Payis, sanctifié vos mains et vos pieds au Kiyor, pris la Ma’hta en argent sur le Kévech pour Téroumath HaDéchen, offert l’unique Kétoreth d’une vie dans le Héikhal doré, et béni Israël depuis les marches de l’Oulam.',
    steps: {
      kohen_payis: {
        location: 'L’Azara, près de la Lichkath HaGazith',
        title: 'Le premier Payis près de la Lichkath HaGazith',
        narrative: 'Avant que la première lueur n’atteigne le Har HaZéithim, le Mémouné frappe à la chambre et invite les Kohanim à s’immerger. Les Kohanim immergés se rassemblent près de la Lichkath HaGazith et forment un cercle pour tirer au sort le premier Payis de Téroumath HaDéchen. Le Mémouné retire le turban d’un Kohen pour marquer le départ et annonce un nombre élevé.',
        prompt: 'Comment les Kohanim participent-ils au décompte du Payis ?',
        choices: {
          extend_one_finger: {
            label: 'Tendre un seul doigt (on ne compte jamais les personnes directement)',
            feedback: 'Vous avez remporté le Payis ! Comme il est interdit de compter les Juifs directement, chaque Kohen tend un doigt. Avant de pouvoir prendre la pelle en argent (Ma’hta) et monter la rampe, vous devez d’abord vous rendre au Kiyor pour sanctifier vos mains et vos pieds.',
            badge: 'Téroumath HaDéchen',
          },
          two_fingers: {
            label: 'Tendre deux doigts pour doubler vos chances de gagner',
            feedback: 'Un seul doigt ! Même si un Kohen malade en tend deux, un seul est compté afin que personne ne puisse fausser le tirage sacré.',
          },
        },
      },
      kohen_kiyor: {
        location: 'Entre l’Oulam et le Mizbéa’h',
        title: 'Sanctifier mains et pieds au Kiyor',
        narrative: 'Le Payis vous a désigné. Revêtu de vos quatre vêtements blancs en lin (Bigdei Kehouna), vous vous hâtez vers le Kiyor de cuivre remonté de sa citerne grâce à la roue de Ben Katin (Moukhni). Ce n’est qu’après avoir sanctifié vos mains et vos pieds que vous pourrez prendre la Ma’hta en argent et monter la rampe pour Téroumath HaDéchen.',
        prompt: 'Comment un Kohen sanctifie-t-il ses mains et ses pieds au Kiyor ?',
        choices: {
          right_hand_right_foot: {
            label: 'Placer la main droite sur le pied droit et la main gauche sur le pied gauche simultanément sous le bec',
            feedback: 'Michna et Guémara exactes ! En lavant simultanément la main droite avec le pied droit et la main gauche avec le pied gauche à l’eau jaillissant des becs, mains et pieds sont sanctifiés d’un seul geste. Vous prenez maintenant la pelle en argent (Ma’hta) et montez la rampe pour Téroumath HaDéchen.',
            badge: 'Kiddouch Yadayim',
          },
          sit_wash: {
            label: 'S’asseoir sur un banc de marbre et plonger les mains directement dans le bassin',
            feedback: 'Invalide ! L’Avoda et la sanctification doivent s’accomplir debout, avec l’eau coulant des becs du Kiyor — jamais assis ni en plongeant les mains directement dans le bassin.',
          },
        },
      },
      kohen_tamid: {
        location: 'Bein HaOulam VéLaMizbéa’h',
        title: 'La lueur de l’aube et l’ouverture du Grand Portail',
        narrative: 'Le guetteur s’écrie depuis le toit : « Barkaï ! » (« Le jour brille ! »). « A-t-elle atteint ‘Hévron ? » — « Oui ! » Aussitôt, les Kohanim vont déverrouiller le monumental Grand Portail du Héikhal — dont le grincement retentissant s’entend jusqu’à Jéricho !',
        prompt: 'Quel instant précis donne le signal au Cho’het d’égorger le Tamid du matin ?',
        choices: {
          gate_sound: {
            label: 'Le moment où le Grand Portail du Héikhal s’ouvre',
            feedback: 'Michna exacte ! Le Cho’het se tient prêt près des anneaux au nord du Mizbéa’h et n’égorge pas avant d’entendre le Grand Portail du Héikhal s’ouvrir.',
            badge: 'Tamid Chel Cha’har',
          },
          midnight_slaughter: {
            label: 'À minuit, avant que le guetteur n’observe le ciel à l’est',
            feedback: 'Trop tôt ! Tout Tamid égorgé avant le véritable lever du jour (« Héir pnei kol hamizra’h ») est invalide.',
          },
        },
      },
      kohen_ketores: {
        location: 'Dans le Héikhal doré devant le Mizbéa’h HaZahav',
        title: '‘Hadachim LaKétoreth — une fois dans une vie !',
        narrative: 'Le Mémouné proclame : « ‘Hadachim laKétoreth boou véhafissou ! » — SEULS les Kohanim qui n’ont jamais offert la Kétoreth auparavant peuvent prendre part au troisième Payis, car son offrande apporte bénédiction et richesse. Vous gagnez ! Vous voilà debout dans le Héikhal doré, tenant le bazakh d’or débordant.',
        prompt: 'Que doit-il se passer juste avant que vous ne versiez la Kétoreth sur les braises d’or ?',
        choices: {
          wait_haktiru: {
            label: 'Tout le monde se retire de Bein HaOulam VéLaMizbéa’h ; attendez l’appel du Mémouné : « Haktirou ! »',
            feedback: 'Sublime ! Debout entièrement seul dans le Héikhal doré tandis que le silence tombe sur l’Azara, vous entendez « Haktirou ! », versez les onze épices odorantes sur les braises ardentes, vous inclinez et sortez lentement !',
            badge: 'Kétoreth HaSamim',
          },
          offer_with_crowd: {
            label: 'Inviter les autres Kohanim dans le Héikhal pour observer de près',
            feedback: 'Interdit ! Pendant la Kétoreth, tous les Kohanim doivent se retirer même de Bein HaOulam VéLaMizbéa’h (« VéKhol adam lo yihyé b’Ohel Mo’éd »).',
          },
        },
      },
      kohen_birkas: {
        location: 'Les douze marches de l’Oulam',
        title: 'Birkath Kohanim et Chir Chel Yom',
        narrative: 'Avançant sur les larges marches de l’Oulam aux côtés de vos frères Kohanim, vous levez les mains au-dessus de l’assemblée inclinée dans l’Azara, tandis que les Léviim préparent leurs harpes, leurs lyres et leur cymbale sur le Doukhan.',
        prompt: 'Comment la Birkath Kohanim est-elle prononcée au Beith HaMikdach ?',
        choices: {
          shem_meforash_one: {
            label: 'En une seule bénédiction continue avec le Nom explicite (Chem HaMéforach), mains levées au-dessus de la tête',
            feedback: 'Oui ! Dans le Mikdach, les Kohanim lèvent les mains au-dessus de la tête, et prononcent une seule bénédiction. La Michna décrit le Nom tel qu’il est écrit. Après Chimon HaTsadik, les Kohanim ne le prononçaient plus (Yoma 39b). Le peuple répond « Baroukh Chem Kevod Malkhouto LeOlam VaEd » (Rachi, Sota 40b), ou « Baroukh Hachem Elokim Elokei Israël min haolam véad haolam » (Rambam, Téfila 14:9).',
            badge: 'Birkath Kohanim',
          },
          three_blessings_amen: {
            label: 'Divisée en trois versets distincts avec Amen après chacun, mains à hauteur d’épaules',
            feedback: 'C’est l’usage hors du Temple (b’medina) ! À l’intérieur du Beith HaMikdach, c’est une unique bénédiction ininterrompue avec les mains levées au-dessus de la tête ; la Michna décrit le Nom tel qu’il est écrit, bien qu’après Chimon HaTsadik les Kohanim ne le prononçaient plus (Yoma 39b).',
          },
        },
      },
    },
  },

  bikkurim_shavuos: {
    title: 'Apporter les Bikourim à Chavouoth',
    subtitle: 'Marchez derrière le bœuf aux cornes dorées et les flûtes jusqu’à Jérusalem pour offrir vos prémices au Mizbéa’h',
    roleBadge: 'Pèlerin des Bikourim',
    completionTitle: 'Bikourim agréés avec joie !',
    completionSummary: 'Vous avez cueilli les Sept Espèces d’Eretz Israël, marché en musique vers Jérusalem, levé votre panier sur votre épaule sur le Har HaBayith, l’avez balancé avec le Kohen, et récité Arami Oved Avi devant Hachem.',
    steps: {
      bikkurim_species: {
        location: 'En approchant de Jérusalem par le sud',
        title: 'Récolter votre panier de Bikourim',
        narrative: 'Lorsque la première figue, grappe de raisin ou grenade a mûri dans votre verger, vous avez noué un jonc autour d’elle en déclarant : « Haréi éilou bikourim ! » Vous préparez maintenant votre panier pour la montée à Jérusalem.',
        prompt: 'Quels produits sont valides pour la mitsva des Bikourim ?',
        choices: {
          seven_species: {
            label: 'Strictement les Sept Espèces d’Eretz Israël (blé, orge, raisin, figues, grenades, olives, dattes)',
            feedback: 'Exact ! Les Bikourim s’apportent exclusivement des Sept Espèces — et le mieux est d’apporter chaque espèce dans un récipient séparé. Lorsqu’elles sont réunies dans un même panier, on les dispose en couches : l’orge en bas, puis le blé, les olives, les dattes, les grenades et les figues au sommet, entourées de grappes de raisin à l’extérieur.',
            badge: 'Panier des Sept Espèces',
          },
          apples_melons: {
            label: 'De douces pommes, des melons et des amandes de votre verger de la vallée',
            feedback: 'Invalide pour les Bikourim ! Seules les Sept Espèces énumérées dans Dévarim 8, 8 sont éligibles à la mitsva des Bikourim.',
          },
        },
      },
      bikkurim_procession: {
        location: 'Entrée de Jérusalem au pied du mur méridional',
        title: 'La procession de la flûte et du bœuf doré',
        narrative: 'Le bœuf marche en tête de la procession de votre ville, ses cornes recouvertes d’or et une couronne de rameaux d’olivier sur la tête, tandis qu’une flûte joue jusqu’au Har HaBayith. Les artisans de Jérusalem se tiennent sur le seuil de leurs ateliers.',
        prompt: 'Comment les artisans de Jérusalem accueillent-ils les pèlerins des Bikourim ?',
        choices: {
          artisans_rise: {
            label: 'Ils interrompent leur travail, se lèvent par respect et s’écrient : « Nos frères, soyez les bienvenus en paix ! »',
            feedback: 'Qu’une mitsva est précieuse en son heure ! Bien que les artisans soient normalement dispensés de se lever même devant des sages de la Torah pendant leur travail, ils se lèvent pour honorer ceux qui apportent les Bikourim.',
            badge: 'Accueil de Jérusalem',
          },
          remain_seated: {
            label: 'Ils restent assis à leur établi afin de ne pas interrompre leur travail',
            feedback: 'Non — la Michna s’émerveille de voir tous les artisans de Jérusalem se lever de leur ouvrage pour saluer avec joie la procession des Bikourim !',
          },
        },
      },
      bikkurim_shoulder: {
        location: 'Traversée du Har HaBayith vers l’Azara',
        title: 'Lever le panier sur votre épaule',
        narrative: 'Vous montez sur le Har HaBayith lui-même, et le monumental sanctuaire de marbre haut de 100 coudées se dresse devant vous. La flûte a joué devant vous jusqu’au Har HaBayith. Ici elle s’arrête (Bikourim 3:4), et chacun porte son propre panier jusqu’à l’Azara.',
        prompt: 'Qui porte le panier des Bikourim à travers le Har HaBayith ?',
        choices: {
          own_shoulder: {
            label: 'Vous le levez sur votre propre épaule — comme le fit même le roi Agrippas !',
            feedback: 'Quelle humilité et quelle majesté ! Même le roi Agrippas hissait le panier sur son épaule et entrait dans l’Azara tandis que les Léviim chantaient : « Aromimkha Hachem ki dilissani ! »',
            badge: 'L’honneur du roi Agrippas',
          },
          hand_to_servant: {
            label: 'Le confier à un porteur lévite à la porte extérieure',
            feedback: 'Non ! Chaque Israélite — de l’humble cultivateur jusqu’au roi lui-même — porte son propre panier sur l’épaule depuis le Har HaBayith jusque dans l’Azara.',
          },
        },
      },
      bikkurim_tenufah: {
        location: 'Angle sud-ouest du Mizbéa’h',
        title: 'Ténoufa et récitation d’Arami Oved Avi',
        narrative: 'Debout près du grand Mizbéa’h, le Kohen glisse ses mains sous les vôtres qui tiennent le bord du panier. Ensemble, vous l’agitez (Ténoufa) dans toutes les directions tandis que vous récitez l’action de grâce de l’histoire juive.',
        prompt: 'Où déposez-vous votre panier après avoir achevé Mikra Bikourim ?',
        choices: {
          place_beside_altar: {
            label: 'Le déposer près du côté sud-ouest du Mizbéa’h, vous prosterner (Hichta’havaya) et passer la nuit à Jérusalem',
            feedback: 'Accompli ! Vous posez le panier près de l’autel, vous vous prosternez devant Hachem, et vous accomplissez la mitsva de Lina (passer la nuit à Jérusalem avant de rentrer chez vous le lendemain matin).',
            badge: 'Mikra Bikourim',
          },
          leave_immediately: {
            label: 'Reprendre immédiatement les fruits avec vous à la maison',
            feedback: 'Non — les Bikourim font partie des 24 dons sacerdotaux consommés en pureté à Jérusalem par les Kohanim du Michmar, et le pèlerin doit passer la nuit sur place (Lina) !',
          },
        },
      },
    },
  },

  yom_kippur_kohen_gadol: {
    title: 'Yom Kippour : sur les pas du Kohen Gadol',
    subtitle: 'Vivez le recueillement du jour le plus saint dans le lieu le plus saint sur terre',
    roleBadge: 'Kohen Gadol',
    completionTitle: 'Expiation scellée — « Heureux l’œil qui a vu tout cela ! »',
    completionSummary: 'Vous vous êtes immergé et avez revêtu les Bigdei Lavan d’un blanc pur, vous êtes confessé sur votre taureau, avez tiré les Goraloth en or, êtes entré seul dans le Kodesh HaKodachim avec la nuée de Kétoreth sur l’Even HaChtiya, et êtes ressorti voir le fil cramoisi devenir blanc comme neige.',
    steps: {
      yk_bigdei_lavan: {
        location: 'Bein HaOulam VéLaMizbéa’h',
        title: 'Des Bigdei Zahav au lin blanc pur',
        narrative: 'Le Tamid du matin est achevé. Avant qu’on n’amène les deux boucs, vous vous immergez derrière un rideau de lin et retirez les huit vêtements royaux en or — même le ‘Hochen et le Tsits — pour ne revêtir que les quatre simples Bigdei Lavan en lin blanc. Puis vous posez les deux mains sur votre taureau et prononcez le premier Vidouy pour vous et votre maisonnée.',
        prompt: 'Pourquoi le Kohen Gadol ne porte-t-il JAMAIS d’or à l’intérieur du Kodesh HaKodachim ?',
        choices: {
          no_prosecutor: {
            label: '« Ein katégor na’assé sanégor » — l’or rappelle la faute du Veau d’or et ne peut servir d’avocat à l’intérieur',
            feedback: 'Vérité profonde ! Dans le Kodesh HaKodachim, le Kohen Gadol se tient comme un humble serviteur vêtu de lin blanc pur, sans jamais porter d’or qui pourrait rappeler la faute du Veau d’or.',
            badge: 'Bigdei Lavan',
          },
          too_heavy: {
            label: 'Simplement parce que les vêtements d’or sont trop lourds pour marcher',
            feedback: 'Le Kohen Gadol porte les Bigdei Zahav toute la journée pour les services extérieurs ! À l’intérieur du Saint des Saints, la raison est précisément qu’« un accusateur (l’or) ne peut devenir défenseur ».',
          },
        },
      },
      yk_goralos: {
        location: 'À l’est de l’Azara, près de Chaar Nikanor',
        title: 'Tirer les deux lots d’or (Goraloth)',
        narrative: 'Maintenant vêtu de lin blanc et après le premier Vidouy, deux boucs identiques se tiennent devant vous — l’un à droite, l’autre à gauche. Vous secouez l’urne en bois (Kalpi) et plongez les deux mains d’un seul coup pour tirer les deux lots d’or : « LaHachem » et « LaAzazel ».',
        prompt: 'Lorsque le lot « LaHachem » monte dans votre main droite, qu’annonce le Ségan ?',
        choices: {
          raise_right_hand: {
            label: '« Mon maître le Kohen Gadol, élevez votre main droite ! » — un heureux présage pour Israël',
            feedback: 'Un signe merveilleux ! Pendant les quarante années où servit Chimon HaTsaddik, le lot « LaHachem » monta miraculeusement dans la main droite chaque année sans exception.',
            badge: 'Goral LaHachem',
          },
          whisper_silently: {
            label: 'Garder le résultat secret jusqu’au coucher du soleil',
            feedback: 'Non ! Le Kohen Gadol pose les lots sur la tête des boucs, proclame à voix haute « LaHachem ‘Hatath ! », et tous les Kohanim ainsi que le peuple se prosternent !',
          },
        },
      },
      yk_devir: {
        location: 'Dans le Kodesh HaKodachim près de l’Even HaChtiya',
        title: 'Entrer dans le Kodesh HaKodachim',
        narrative: 'Tenant la pelle d’or remplie de braises ardentes dans votre main droite et la louche de Kétoreth doublement broyée dans la gauche, vous franchissez les deux rideaux de Parokheth vers la chambre silencieuse où repose l’Even HaChtiya.',
        prompt: 'Comment sortez-vous du Kodesh HaKodachim une fois la pièce remplie de la nuée d’encens ?',
        choices: {
          back_out_short_prayer: {
            label: 'Sortir à reculons face au Saint, puis prononcer une brève prière dans le Héikhal pour ne pas effrayer Israël',
            feedback: 'Révérence saisissante ! Vous reculez sans jamais tourner le dos à la Chékhina, faites une brève pause dans le Héikhal extérieur pour prier pour une année de pluie, de rosée et de paix, puis sortez en paix !',
            badge: 'Lifnei VéLifnim',
          },
          long_prayer_inside: {
            label: 'Rester à l’intérieur du Kodesh HaKodachim pendant une heure à prier longuement',
            feedback: 'Jamais ! La Michna avertit qu’il ne doit PAS prolonger sa prière de peur que le peuple inquiet au-dehors ne craigne qu’il ne soit mort dans le Saint des Saints.',
          },
        },
      },
      yk_crimson_wool: {
        location: 'Devant la haute entrée de l’Oulam',
        title: 'Le fil cramoisi devient blanc comme neige',
        narrative: 'Dès que parvient au Temple la nouvelle que le bouc pour Azazel a atteint la falaise du désert, tous les regards se tournent vers la bande de laine cramoisie attachée à l’entrée de l’Oulam — et en un éclair prodigieux, elle devient d’un blanc pur !',
        prompt: 'Quel verset d’Yéchayaou s’accomplit sous les yeux du peuple ?',
        choices: {
          yeshayahu_white: {
            label: '« Si vos péchés sont comme l’écarlate, ils blanchiront comme la neige » (Yéchayaou 1, 18)',
            feedback: 'Expiation scellée ! Dans vos propres vêtements vous sortez en paix, et le peuple vous raccompagne chez vous. Vous faites une fête pour vos amis, car vous êtes sorti en paix du Sanctuaire.',
            badge: 'Kappara scellée',
          },
          no_sign: {
            label: 'Le fil reste inchangé et sert uniquement de tenture décorative',
            feedback: 'Non — son blanchiment miraculeux était le signe manifeste du pardon de Hachem décrit dans Yoma 6, 8 !',
          },
        },
      },
    },
  },

  sukkos_simchas_beis_hashoevah: {
    title: 'Soukkoth : puisage de l’eau et danse aux flambeaux',
    subtitle: 'Puisez de l’eau vive à la source du Chiloa’h, versez le Nissoukh HaMayim et réjouissez-vous sous les candélabres d’or de 50 coudées',
    roleBadge: 'Kohen de l’eau de Soukkoth',
    completionTitle: 'La véritable Sim’hath Beith HaChoéva !',
    completionSummary: 'Vous avez puisé trois loguim d’eau vive du Chiloa’h dans la flasque en or, franchi Chaar HaMayim au triple son des trompettes, assisté au Nissoukh HaMayim à l’angle sud-ouest, et dansé sous les candélabres enflammés de l’Ezrat Nachim.',
    steps: {
      sukkos_shiloach: {
        location: 'Vallée du sud descendant vers le Chiloa’h',
        title: 'Puiser l’eau à la source du Chiloa’h',
        narrative: 'À l’aube de Soukkoth, une foule joyeuse descend au sud du Temple le long de la colline de la Cité de David vers la source vive du Chiloa’h, portant une flasque en or étincelante (tzélo’hith chel zahav).',
        prompt: 'Combien d’eau vive la flasque en or contient-elle ?',
        choices: {
          three_luggin: {
            label: 'Trois loguim (env. 1 litre) puisés directement à la source courante du Chiloa’h',
            feedback: 'Michna exacte ! Une flasque en or d’une contenance de trois loguim est remplie au Chiloa’h puis portée en triomphe jusqu’au Temple.',
            badge: 'Flasque en or du Chiloa’h',
          },
          rainwater_cistern: {
            label: 'De l’eau de pluie stockée dans une citerne du parvis',
            feedback: 'Non ! La joie particulière du Nissoukh HaMayim à Soukkoth puise de l’eau vive et fraîche spécifiquement à la source du Chiloa’h, en contrebas de Jérusalem.',
          },
        },
      },
      sukkos_water_gate: {
        location: 'Mur sud de l’Azara — Chaar HaMayim',
        title: 'Entrer par Chaar HaMayim au son des trompettes',
        narrative: 'Dès que la flasque en or atteint Chaar HaMayim sur le côté sud de l’Azara, les Kohanim lèvent leurs trompettes d’argent et sonnent Tékia – Téroua – Tékia !',
        prompt: 'Quel verset donne son nom à la Sim’hath Beith HaChoéva ?',
        choices: {
          ushavtem_mayim: {
            label: '« Ouchavtem mayim bésasson miMa’ayanéi haYéchoua » — puiser le Roua’h HaKodech dans la joie !',
            feedback: 'Oui ! Le Yérouchalmi explique que par la joie transcendante de ce puisage, les justes puisaient l’inspiration prophétique (Roua’h HaKodech) elle-même !',
            badge: 'Chaar HaMayim',
          },
          water_washing: {
            label: 'Il évoque simplement le lavage du dallage du parvis',
            feedback: 'Bien plus profond ! Elle tire son nom du puisage joyeux de l’eau de libation de Soukkoth — « Ouchavtem mayim bésasson ! »',
          },
        },
      },
      sukkos_nisuch: {
        location: 'Sommet du grand Mizbéa’h',
        title: 'Nissoukh HaMayim à l’angle sud-ouest',
        narrative: 'Vous gravissez la rampe et tournez à gauche vers l’angle sud-ouest du Mizbéa’h, où se dressent deux coupes d’argent étincelantes (Séfalim) — celle de l’est pour le vin, et celle de l’ouest (dotée d’un bec plus étroit pour que les deux s’écoulent ensemble !) pour l’eau.',
        prompt: 'Que crie la foule dans l’Azara au Kohen qui verse l’eau ?',
        choices: {
          hagbah_yadecha: {
            label: '« Hagba yadékha ! » (« Lève ta main bien haut ! ») pour que tous voient l’eau entrer dans la coupe d’argent',
            feedback: 'Michna exacte ! Une fois, un Kohen sadducéen versa l’eau sur ses pieds et le peuple le lapida de ses éthroguim — depuis lors, chaque Kohen lève les mains bien haut afin que tous puissent voir !',
            badge: 'Nissoukh HaMayim',
          },
          pour_in_secret: {
            label: 'La verser discrètement derrière un rideau, hors de vue',
            feedback: 'Tout l’inverse ! Parce que le Nissoukh HaMayim est une tradition orale transmise par la Torah (Halakha LéMoché MiSinaï), il était versé publiquement, les mains levées !',
          },
        },
      },
      sukkos_torchlight: {
        location: 'Ezrat Nachim et les 15 marches semi-circulaires',
        title: 'Toute la nuit aux flambeaux sous les candélabres de 50 coudées',
        narrative: 'La nuit tombe — pourtant chaque cour de Jérusalem brille comme en plein midi grâce aux candélabres en or hauts de 50 coudées allumés dans l’Ezrat Nachim ! La Michna donne à chaque candélabre quatre coupes d’or et quatre échelles. Elle ne dit pas combien il y en avait, et le modèle en montre quatre. Les ‘Hassidim jonglent avec huit torches enflammées tandis que d’innombrables instruments lévitiques résonnent depuis les 15 marches.',
        prompt: 'Que déclarèrent nos Sages à propos de la Sim’hath Beith HaChoéva ?',
        choices: {
          never_saw_joy: {
            label: '« Celui qui n’a jamais vu la Sim’hath Beith HaChoéva n’a jamais vu la vraie joie de sa vie ! »',
            feedback: '‘Hag Saméa’h ! Du crépuscule à l’aube se poursuivaient les danses, les torches et les Chir HaMa’aloth — jusqu’à ce que les deux Kohanim sonnent les trompettes à la Porte Supérieure quand le jour se levait sur le Har HaZéithim !',
            badge: 'Sim’hath Beith HaChoéva',
          },
          ended_at_dusk: {
            label: 'C’était une brève cérémonie de dix minutes juste après le coucher du soleil',
            feedback: 'Pas du tout ! « Lo raïnou chéna b’éinéinou » — on célébrait avec joie toute la nuit sans dormir jusqu’au Tamid du matin !',
          },
        },
      },
    },
  },

  levi_duchan_watch: {
    title: 'Lévite sur le Doukhan et garde de nuit',
    subtitle: 'Veillez durant la garde nocturne, prenez votre instrument, attendez la cymbale et chantez le psaume du jour',
    roleBadge: 'Lévi',
    completionTitle: '‘Hazak ouBaroukh, Lévi !',
    completionSummary: 'Vous avez assuré la garde de nuit et répondu à l’officier par la paix, pris votre instrument dans les réserves des Léviim, attendu sur le Doukhan le son de la cymbale sans pénétrer dans le parvis des Kohanim, et chanté le psaume du jour.',
    steps: {
      levi_night_watch: {
        location: 'Porte extérieure du Har HaBayith',
        title: 'Garde de nuit à la porte extérieure',
        narrative: 'Avant l’aube, vous vous tenez à votre poste, l’un des vingt et un endroits où les Léviim montent la garde. Trois autres postes sont tenus par des Kohanim. L’officier du Mont effectue sa ronde précédé de torches allumées, et le voici arrivé jusqu’à vous.',
        prompt: 'L’officier du Mont atteint votre poste. Que faites-vous ?',
        choices: {
          stand_shalom: {
            label: 'Rester ferme à votre poste et répondre : « Chalom alékha ! »',
            feedback: 'Exact ! Un garde debout à son poste répond par la paix et l’officier poursuit sa ronde. S’il trouve un garde endormi, il le frappe de son bâton et peut mettre le feu à ses vêtements.',
            badge: 'Garde nocturne des Léviim',
          },
          sit_rest: {
            label: 'Vous asseoir sur la marche et lui faire un signe de tête',
            feedback: 'Non ! Un garde en service ne s’assoit pas et ne dort pas. La Michna rapporte que le garde endormi est frappé et que ses vêtements peuvent être brûlés.',
          },
          leave_post: {
            label: 'Quitter votre poste et entrer vous réchauffer près du feu',
            feedback: 'Non ! Les Léviim gardent de l’extérieur et demeurent à l’emplacement qui leur est assigné. Les postes de garde intérieurs appartiennent aux Kohanim, et un Lévi ne quitte pas son poste.',
          },
        },
      },
      levi_instrument_vaults: {
        location: 'Voûtes sous l’Ezrath Israël, ouvrant sur l’Ezrat Nachim',
        title: 'Les réserves d’instruments des Léviim',
        narrative: 'Avant le service du matin, les Léviim prennent leurs instruments dans les chambres situées sous l’Ezrath Israël, qui s’ouvrent vers l’Ezrat Nachim. Chaque Lévi prend le kinnor, le nével ou les cymbales correspondant à sa place dans le chœur.',
        prompt: 'Quel est le nombre minimal de Léviim autorisés à se tenir sur le Doukhan pour chanter ?',
        choices: {
          twelve: {
            label: 'Douze',
            feedback: 'Exact ! Pas moins de douze Léviim se tiennent sur le Doukhan. Avec eux se trouvent au moins deux névalim, au moins neuf kinnoroth et une cymbale.',
            badge: 'Gardien des instruments',
          },
          three_families: {
            label: 'Trois, un pour chaque famille des Léviim',
            feedback: 'Non ! Les Léviim comptent trois familles, mais la Michna fixe le nombre minimal de chantres à douze.',
          },
          twenty_four: {
            label: 'Vingt-quatre, un pour chaque Michmar des Kohanim',
            feedback: 'Non ! Les vingt-quatre tours de garde concernent les Kohanim. La Michna fixe le nombre minimal de Léviim sur le Doukhan à douze.',
          },
        },
      },
      levi_segan_sudar: {
        location: 'Le Doukhan, en bordure du parvis des Kohanim',
        title: 'Les linges du Ségan et la cymbale',
        narrative: 'Nous sommes lundi. L’agneau du Tamid est sur l’autel et le Kohen se tient à l’angle avec le vin. Vous attendez parmi les Léviim. Le Ségan lève les linges (soudarim) dans ses mains, Ben Arza frappe la cymbale et le chant commence.',
        prompt: 'Où vous tenez-vous, et quand commencez-vous à chanter ?',
        choices: {
          wait_cymbal: {
            label: 'Rester sur le Doukhan, ne jamais entrer dans le parvis des Kohanim, et ne commencer qu’au son de la cymbale',
            feedback: 'Exact ! Le Lévi demeure sur le Doukhan et ne pénètre pas dans l’espace des Kohanim. Le chant débute à la cymbale, au moment où le vin est versé sur l’autel.',
            badge: 'Le signal de la cymbale',
          },
          step_to_altar: {
            label: 'Vous avancer vers l’autel pour voir la libation de plus près',
            feedback: 'Non ! Le parvis des Kohanim est plus saint que la place des Léviim. Un Lévi officie depuis le Doukhan et ne s’avance pas jusqu’à l’autel.',
          },
          sing_early: {
            label: 'Commencer à chanter dès que le vin est apporté en haut',
            feedback: 'Non ! Le chant attend le signal. Le Ségan lève les linges, la cymbale retentit, et seulement alors les Léviim chantent.',
          },
          help_gatekeepers: {
            label: 'Quitter les chanteurs et aider les portiers à fermer les portes',
            feedback: 'Non ! Un chanteur ne fait pas le travail d’un portier. Rabbi Yéhochoua ben ‘Hananya alla aider Rabbi Yo’hanan ben Goudguéda à fermer les portes, et on lui dit : « Mon fils, retourne en arrière. Tu es des chanteurs et non des portiers » (Arakhin 11b).',
          },
        },
      },
      levi_shir_shel_yom: {
        location: 'Le Doukhan',
        title: 'Chir Chel Yom sur le Doukhan',
        narrative: 'La cymbale retentit. Vous élevez votre voix et votre kinnor avec le chœur dans le psaume du jour. À chaque pause, les Kohanim sonnent les trompettes d’argent et le peuple se prosterne.',
        prompt: 'Quel psaume les Léviim chantent-ils lors du Tamid du lundi ?',
        choices: {
          gadol_hashem: {
            label: 'Téhilim 48 : « Gadol Hachem ouMéhoulal Méod »',
            feedback: 'Exact ! Le deuxième jour de la semaine, les Léviim chantaient « Grand est Hachem et hautement loué », car en ce jour Il partagea Son monde et y régna.',
            badge: 'Cantique du jour',
          },
          shir_shabbos: {
            label: 'Téhilim 92 : « Mizmor chir léYom haChabbat »',
            feedback: 'Non ! Ce psaume se chante le Chabbat. Le lundi, les Léviim chantent le psaume 48.',
          },
          lahashem_haaretz: {
            label: 'Téhilim 24 : « LaHachem haAretz ouMéloah »',
            feedback: 'Non ! Ce psaume se chante le premier jour de la semaine. Le lundi, les Léviim chantent le psaume 48.',
          },
        },
      },
    },
  },

  shabbos_watch_lechem: {
    title: 'Relève de Chabbat et Lé’hem HaPanim',
    subtitle: 'Recevez la bénédiction du Michmar sortant, remplacez le pain sans interruption, brûlez l’encens et partagez les pains chauds',
    roleBadge: 'Kohen du Michmar entrant',
    completionTitle: 'Chabbat Chalom, Michmar !',
    completionSummary: 'Vous avez reçu la bénédiction du Michmar sortant, aidé à échanger les douze pains main contre main, déposé les anciens pains sur la table d’or pendant que l’encens montait sur l’autel, et partagé le pain chaud avec vos frères.',
    steps: {
      shab_blessing: {
        location: 'L’Azara, matin de Chabbat',
        title: 'La bénédiction des Michmaroth',
        narrative: 'C’est le matin de Chabbat et votre Michmar de Kohanim entre pour sa semaine. Le Michmar sortant se rassemble avec vous avant le service et vous bénit lors de la relève des gardes.',
        prompt: 'Que se disent les Michmaroth l’un à l’autre lors de la relève ?',
        choices: {
          blessing_watches: {
            label: 'Recevoir la bénédiction : « Celui qui a fait résider Son Nom dans cette Maison fasse résider parmi vous l’amour, la fraternité, la paix et l’amitié », et répondre Amen',
            feedback: 'Exact ! C’est la bénédiction que la Guémara rapporte pour la relève des Michmaroth. Ils ne se croisent pas en silence.',
            badge: 'Bénédiction des Michmaroth',
          },
          birkas_kohanim: {
            label: 'Dire la Birkath Kohanim, « Yévarekhékha Hachem », sur le Michmar sortant',
            feedback: 'Non ! La Birkath Kohanim est prononcée par les Kohanim sur le peuple. Les Michmaroth ont une bénédiction qui leur est propre lors de la relève.',
          },
          silent_pass: {
            label: 'Croiser le Michmar sortant en silence afin de ne pas retarder le service',
            feedback: 'Non ! Nos Sages rapportent une bénédiction fixe entre les Michmaroth, récitée avant le service sans le retarder.',
          },
        },
      },
      shab_swap: {
        location: 'Héikhal, devant le Choul’han',
        title: 'Une main prend, une main pose',
        narrative: 'Les nouveaux pains attendent sur la table de marbre dans l’Oulam. Huit Kohanim entrent dans le Héikhal : quatre pour retirer les anciens pains et quatre pour poser les nouveaux. Le Choul’han d’or ne doit jamais rester vide ; aussi lève-t-on les anciens au moment précis où l’on pose les nouveaux.',
        prompt: 'Comment les Kohanim changent-ils les pains afin que la table ne soit jamais vide ?',
        choices: {
          eight_hands: {
            label: 'Quatre Kohanim soulèvent les anciens pains tandis que quatre posent les nouveaux, main à côté de main',
            feedback: 'Exact ! Les anciens pains sont retirés au moment où les nouveaux sont déposés, afin d’accomplir « devant Moi constamment » et que la table ne demeure jamais nue.',
            badge: 'Une table jamais vide',
          },
          clear_table_first: {
            label: 'Débarrasser d’abord toute la table, puis disposer les douze nouveaux pains',
            feedback: 'Non ! Le Choul’han ne reste jamais nu, pas même un instant. Selon la Michna, les nouveaux pains sont posés tandis que les anciens sont retirés.',
          },
          one_kohen_alone: {
            label: 'Envoyer un seul Kohen remplacer les pains un par un',
            feedback: 'Non ! La Michna décrit huit Kohanim, quatre pour prendre et quatre pour déposer, agissant ensemble devant la table.',
          },
        },
      },
      shab_bazichim: {
        location: 'Oulam et autel de la ‘Ola',
        title: 'Encens sur l’autel, anciens pains sur la table d’or',
        narrative: 'Les anciens pains sortent du Héikhal avec les deux coupes d’encens (bézikhéi lévona). Dans l’Oulam se dressent deux tables, l’une en marbre et l’une en or. Le pain neuf attend sur la table de marbre, et l’ancien pain est déposé sur celle en or. Puis l’encens est brûlé sur l’autel.',
        prompt: 'Où déposez-vous les anciens pains à leur sortie ?',
        choices: {
          golden_table: {
            label: 'Sur la table d’or',
            feedback: 'Exact ! On élève en sainteté et on ne redescend jamais (Ma’alin baKodech véEin Moridin). Le pain neuf entre par la table de marbre et l’ancien sort par celle en or. Ensuite, les deux coupes d’encens sont brûlées et le pain peut être mangé.',
            badge: 'Bézikhéi Lévona',
          },
          marble_table: {
            label: 'Sur la table de marbre, à côté des pains neufs',
            feedback: 'Non ! La table de marbre est destinée au pain neuf qui entre. La sainteté s’élève sans jamais redescendre ; l’ancien pain sort donc par la table d’or.',
          },
          on_floor: {
            label: 'Directement sur le sol près de la porte, jusqu’à ce que les coupes soient brûlées',
            feedback: 'Non ! On ne pose pas le pain sacré sur le sol. Les anciens pains sont disposés sur une table — celle en or — et ne sont consommés qu’après que l’encens a été consumé.',
          },
        },
      },
      shab_share: {
        location: 'L’Azara, près du Héikhal',
        title: 'Le pain chaud',
        narrative: 'Après que l’encens a été consumé, les douze pains sont partagés dans le lieu saint. Les pains ont été disposés une semaine auparavant, et pourtant ils sont aussi chauds qu’au jour où ils ont été cuits !',
        prompt: 'Comment les douze pains sont-ils partagés entre les deux Michmaroth ?',
        choices: {
          six_and_six: {
            label: 'Six pour le Michmar entrant et six pour le Michmar sortant',
            feedback: 'Exact ! Selon le premier avis de la Michna, chaque Michmar reçoit six pains. Rabbi Yéhouda les répartit en sept pour celui qui entre et cinq pour celui qui sort. Et le pain est aussi chaud qu’à sa cuisson — l’un des miracles de la Maison.',
            badge: 'Le pain chaud',
          },
          all_to_kohen_gadol: {
            label: 'Les douze vont tous au Kohen Gadol',
            feedback: 'Non ! Les pains sont partagés entre les Kohanim des deux Michmaroth qui officient dans le service.',
          },
          ten_and_two: {
            label: 'Dix pour le Michmar entrant et deux pour le Michmar sortant',
            feedback: 'Non ! Aucun avis dans la Michna ne partage ainsi le pain. Le premier avis donne six pains à chaque Michmar, et Rabbi Yéhouda sept et cinq.',
          },
        },
      },
    },
  },

  parah_adumah_kohen: {
    title: 'Kohen de la Para Adouma',
    subtitle: 'Préparez-vous à Beith HaEven, menez la vache rousse sur la chaussée à arches, aspergez sept fois vers le Héikhal et répartissez les cendres',
    roleBadge: 'Kohen de la Para',
    completionTitle: 'Les cendres sont prêtes !',
    completionSummary: 'Vous êtes demeuré à l’écart sept jours, avez conduit la vache rousse par-dessus les arches, aspergé son sang sept fois face au sanctuaire, jeté le cèdre, l’hysope et la laine cramoisie dans le feu, et mis les cendres de côté pour la purification d’Israël.',
    steps: {
      parah_beis_haeven: {
        location: 'Lichkath Beith HaEven, au nord-est du sanctuaire',
        title: 'Sept jours à l’écart dans Beith HaEven',
        narrative: 'Pendant sept jours avant l’incinération, le Kohen qui brûlera la vache est tenu à l’écart de sa maison, dans une chambre au nord-est du sanctuaire. Il est aspergé de l’eau de purification (méi ‘hatath). Le matin de l’incinération, les Sages le font venir comme un tévoul yom — immergé dans l’attente de la tombée de la nuit — afin de réfuter les Sadducéens.',
        prompt: 'Dans quel état le Kohen se présente-t-il à l’incinération le matin du service ?',
        choices: {
          tevul_yom: {
            label: 'Comme un tévoul yom s’étant immergé, afin de répondre aux Sadducéens',
            feedback: 'Exact ! Les Sages permirent à celui qui ne s’était immergé que le jour même de brûler la vache, contre les Sadducéens qui soutenaient que seul celui qui est pleinement pur après la tombée de la nuit peut accomplir ce rite.',
            badge: 'Sept jours à l’écart',
          },
          wait_nightfall: {
            label: 'Uniquement après la tombée de la nuit, afin d’être totalement pur',
            feedback: 'Non ! Telle était l’opinion des Sadducéens. Les Sages chargèrent délibérément un tévoul yom du service pour les réfuter.',
          },
          skip_immersion: {
            label: 'Sans immersion, car la cérémonie a lieu hors du sanctuaire',
            feedback: 'Non ! Il reste à l’écart sept jours, est aspergé et s’immerge avant l’incinération. La vache est préparée dans la plus grande pureté.',
          },
        },
      },
      parah_causeway: {
        location: 'La chaussée à l’est du Mont',
        title: 'La chaussée sur arches',
        narrative: 'Vous conduisez la vache rousse, qui n’a jamais porté de joug, hors du Mont par la porte orientale. Devant vous s’étire une chaussée enjambant la vallée du Kidron, bâtie sur des arches reposant sur d’autres arches. Les Sages la construisirent afin qu’aucune tombe dissimulée ne puisse se trouver sous le chemin de la vache et des Kohanim.',
        prompt: 'Pourquoi la chaussée est-elle bâtie d’arches superposées ?',
        choices: {
          arches_hidden_grave: {
            label: 'Afin qu’aucune tombe dissimulée (kéver hatéhom) ne se trouve sous le chemin de la vache',
            feedback: 'Exact ! L’espace vide sous les arches élimine le risque d’une tombe des profondeurs, afin que les Kohanim et la vache demeurent purs en route vers le Har HaMich’ha.',
            badge: 'Arches sur arches',
          },
          flood_road: {
            label: 'Pour surélever la route au-dessus des crues du torrent',
            feedback: 'Non ! La Michna indique une tout autre raison : la crainte d’une tombe cachée dans les profondeurs.',
          },
          wide_road: {
            label: 'Pour élargir le chemin destiné à la foule des pèlerins',
            feedback: 'Non ! Ce n’est pas pour les pèlerins. Les arches assurent la pureté, afin qu’aucune tombe ne soit dissimulée en dessous.',
          },
        },
      },
      parah_sightline: {
        location: 'Har HaMich’ha, dans l’axe de la porte orientale',
        title: 'Sept aspersions face au Héikhal',
        narrative: 'Sur le Har HaMich’ha, la vache est égorgée. Le Kohen se place de sorte à voir directement l’entrée du Héikhal droit devant lui au-dessus du muret oriental abaissé. Il trempe son doigt dans le sang et asperge sept fois en direction du Kodesh HaKodachim.',
        prompt: 'Vers quoi le Kohen se tourne-t-il lorsqu’il asperge le sang ?',
        choices: {
          face_heichal: {
            label: 'Droit vers l’entrée du Héikhal',
            feedback: 'Exact ! « El nokha’h pnei Ohel Mo’éd » signifie que ses yeux sont tournés vers l’entrée du sanctuaire lorsqu’il asperge sept fois.',
            badge: 'Sept aspersions',
          },
          face_olives: {
            label: 'Vers le versant du mont des Oliviers, en tournant le dos au sanctuaire',
            feedback: 'Non ! Il fait face au sanctuaire et non à l’opposé. Le verset dit : face à l’entrée de l’Ohel Mo’éd.',
          },
          face_altar: {
            label: 'Vers l’autel extérieur, comme pour les autres sacrifices expiatoires',
            feedback: 'Non ! Le sang de la vache rousse n’est pas aspergé sur l’autel. Il est aspergé sept fois face à l’entrée du sanctuaire.',
          },
        },
      },
      parah_ashes: {
        location: 'Le bûcher sur le Har HaMich’ha',
        title: 'Cèdre, hysope, laine cramoisie et cendres',
        narrative: 'La vache se consume entièrement sous les yeux du Kohen. Il prend du bois de cèdre, de l’hysope et de la laine cramoisie (chéni tola’ath) et les jette dans le feu. Une fois la combustion achevée, les cendres sont battues, tamisées et partagées.',
        prompt: 'Comment les cendres sont-elles réparties ?',
        choices: {
          three_portions: {
            label: 'En trois parts : sur le ‘Héil, sur le Har HaMich’ha et parmi les Michmaroth des Kohanim',
            feedback: 'Exact ! Une part est conservée sur le ‘Héil pour les générations, une sur le Har HaMich’ha pour l’aspersion sur Israël, et une est partagée entre les Michmaroth, qui en sanctifient l’eau de purification.',
            badge: 'Les cendres de pureté',
          },
          one_jar: {
            label: 'Toutes dans une seule jarre, déposée dans le Héikhal',
            feedback: 'Non ! Les cendres sont conservées hors du sanctuaire pour l’eau de purification (méi nidda), et non entreposées dans le Héikhal.',
          },
          scatter_kidron: {
            label: 'Les disperser dans le torrent afin qu’il n’en reste rien',
            feedback: 'Non ! Les cendres ne sont pas jetées. Elles sont gardées pour l’assemblée d’Israël comme eau de purification.',
          },
        },
      },
    },
  },
};

export const FR_ERA_SHORT_LABELS: Readonly<Record<string, string>> = {
  mishkan: 'Michkan (Sinaï)',
  shiloh: 'Michkan Chilo',
  givon: 'Bama Guédola · Guivon',
  bayis_rishon: 'Premier Temple',
  bayis_sheni_ezra: 'Second Temple (Ezra)',
  bayis_sheni: 'Second Temple (Hérode)',
  bayis_shlishi: 'Troisième Temple',
};

export const FR_SHEEP_GUIDE: readonly string[] = [
  'Âge : mouton ou chèvre mâle dans sa 1re année (sans grandes cornes de bélier adulte)',
  'Yeux : yeux limpides et paupières intactes (même une minuscule fente à la paupière disqualifie)',
  'Oreilles : cartilage lisse sans aucune encoche ni fente',
  'Pattes : appui sain et régulier sur les quatre pattes, sans boiterie',
];

export const FR_SHEEP_CANDIDATES: Readonly<Record<string, {
  readonly name: string;
  readonly summary: string;
  readonly checks: Readonly<Record<string, { readonly label: string; readonly finding: string }>>;
  readonly rejectReason?: string;
}>> = {
  cand_ram: {
    name: '1. Bélier aux larges épaules',
    summary: 'Grand mouton à toison crème doté d’épaisses cornes recourbées.',
    checks: {
      age: {
        label: 'Âge et cornes',
        finding: 'Cornes adultes recourbées complètes — env. 2 ans (Ayil). Trop âgé pour le Korban Pessa’h !',
      },
      eyes: {
        label: 'Yeux et paupières',
        finding: 'Les yeux et les paupières sont parfaitement limpides et intacts.',
      },
      ears: {
        label: 'Oreilles',
        finding: 'Les deux oreilles sont lisses et sans encoche.',
      },
      legs: {
        label: 'Pattes et démarche',
        finding: 'Il se tient fort et stable sur ses quatre pattes.',
      },
    },
    rejectReason: 'Inapte : a dépassé sa première année (Para 1, 3 ; Chémoth 12, 5).',
  },
  cand_eye: {
    name: '2. Jeune agneau crème',
    summary: 'Vif jeune agneau mâle dans sa première année — examinez son visage de près !',
    checks: {
      age: {
        label: 'Âge et cornes',
        finding: 'Agneau mâle dans sa première année — âge valide !',
      },
      eyes: {
        label: 'Yeux et paupières',
        finding: 'Défaut repéré ! Minuscule entaille à la paupière droite (Ris ha’ayin) — Ba’al Moum !',
      },
      ears: {
        label: 'Oreilles',
        finding: 'Les oreilles sont entières et propres.',
      },
      legs: {
        label: 'Pattes et démarche',
        finding: 'Se déplace vivement avec des membres sains.',
      },
    },
    rejectReason: 'Inapte (Ba’al Moum) : une fente à la paupière disqualifie un korban (Békhoroth 6, 1).',
  },
  cand_ear: {
    name: '3. Agneau à laine tachetée',
    summary: 'Agneau mâle de première année aux yeux vifs — vérifiez ses oreilles !',
    checks: {
      age: {
        label: 'Âge et cornes',
        finding: 'Jeune mâle dans sa première année — âge valide !',
      },
      eyes: {
        label: 'Yeux et paupières',
        finding: 'Les deux yeux et les paupières sont parfaitement sains.',
      },
      ears: {
        label: 'Oreilles',
        finding: 'Défaut repéré ! Petite encoche dans le cartilage de l’oreille gauche — Ba’al Moum !',
      },
      legs: {
        label: 'Pattes et démarche',
        finding: 'Les quatre pattes sont solides et régulières.',
      },
    },
    rejectReason: 'Inapte (Ba’al Moum) : même une minuscule encoche dans le cartilage de l’oreille disqualifie (Békhoroth 6, 1).',
  },
  cand_kosher: {
    name: '4. Jeune agneau d’un blanc pur',
    summary: 'Doux agneau de première année d’un blanc pur — effectuez les 4 vérifications halakhiques pour le confirmer !',
    checks: {
      age: {
        label: 'Âge et cornes',
        finding: 'Vérifié : agneau mâle dans sa première année (Ben Chana) !',
      },
      eyes: {
        label: 'Yeux et paupières',
        finding: 'Vérifié : yeux vifs et limpides, paupières totalement intactes !',
      },
      ears: {
        label: 'Oreilles',
        finding: 'Vérifié : les deux oreilles parfaitement lisses sans aucune encoche !',
      },
      legs: {
        label: 'Pattes et démarche',
        finding: 'Vérifié : se tient équilibré et en bonne santé sur ses quatre pattes !',
      },
    },
    rejectReason: 'Tamim — 100 % cacher pour le Korban Pessa’h !',
  },
};

export const FR_BIKKURIM_ITEMS: Readonly<Record<string, { readonly label: string; readonly note: string }>> = {
  grapes: {
    label: 'Raisins frais',
    note: 'L’une des Sept Espèces — couronne le sommet du panier !',
  },
  figs: {
    label: 'Figues mûres',
    note: 'L’une des Sept Espèces — doux prémices du verger !',
  },
  apples: {
    label: 'Pommes de la vallée',
    note: 'Hors des Sept Espèces — les pommes sont dispensées de Bikourim (Bikourim 1, 3).',
  },
  pomegranates: {
    label: 'Grenades rubis',
    note: 'L’une des Sept Espèces — disposées avec soin entre des brins de jonc !',
  },
  olives: {
    label: 'Olives de Galilée',
    note: 'L’une des Sept Espèces — Eretz Zéith Chémen !',
  },
  almonds: {
    label: 'Amandes de montagne',
    note: 'Hors des Sept Espèces — seules les 7 énumérées dans Dévarim 8, 8 comptent.',
  },
  dates: {
    label: 'Dattes au miel du Jourdain',
    note: 'L’une des Sept Espèces — « ouDévach » (miel de dattes) !',
  },
  wheat: {
    label: 'Gerbes de blé doré',
    note: 'L’une des Sept Espèces — disposées juste au-dessus de l’orge !',
  },
  barley: {
    label: 'Épis d’orge',
    note: 'L’une des Sept Espèces — il se place en premier, au fond du panier !',
  },
};

export const FR_STEP_INTERACTIONS: Readonly<Record<string, readonly {
  readonly actorName: string;
  readonly actionVerb: string;
  readonly greeting: string;
}[]>> = {
  oleh_regel_pesach: [
    {
      actorName: 'Berger du troupeau',
      actionVerb: 'Inspecter les agneaux',
      greeting: '« Chalom aléikhem, Olé Réguel ! Regardez attentivement le troupeau avant de choisir le Korban Pessa’h de votre ‘Haboura. »',
    },
    {
      actorName: 'Gardien à l’entrée',
      actionVerb: 'Parler au gardien',
      greeting: '« Bienvenue sur la montée du Har HaBayith ! Vérifiez vos pieds et vos effets avant de fouler le sol saint. »',
    },
    {
      actorName: 'Yo’hanan — Préposé aux sceaux',
      actionVerb: 'Acquérir un sceau de Néssakhim',
      greeting: '« Éguel, Zakhar, Guedi ou ‘Hoté — indiquez le sceau qu’il vous faut pour vos libations de fête ! »',
    },
    {
      actorName: 'Kohen de la chaîne des Mizrakim',
      actionVerb: 'Prendre place avec les Kohanim',
      greeting: '« Halélouya ! Les portes sont fermées et nos rangées de Mizrakim d’argent et d’or s’étirent droit jusqu’à l’autel ! »',
    },
    {
      actorName: 'Ancien de votre ‘Haboura',
      actionVerb: 'Rejoindre votre ‘Haboura',
      greeting: '« Baroukh Hachem, notre Korban Pessa’h est prêt ! Venez — expliquez aux plus jeunes comment nous le préparons ce soir. »',
    },
  ],
  kohen_morning_payis: [
    {
      actorName: 'Le Mémouné (Préposé aux tirages)',
      actionVerb: 'Rejoindre le cercle du Payis',
      greeting: '« Frères qui vous êtes immergés, formez le cercle pour le premier Payis ! Observez ma main et préparez votre décompte ! »',
    },
    {
      actorName: 'Le Kiyor de cuivre',
      actionVerb: 'Sanctifier mains et pieds',
      greeting: 'Le Payis est à vous. L’eau fraîche scintille dans les becs de cuivre hissés par la roue de Ben Katin. Tenez-vous pieds nus et sanctifiez-vous avant de prendre la Ma’hta.',
    },
    {
      actorName: 'Guetteur du Grand Portail',
      actionVerb: 'Vérifier le signal de l’aube',
      greeting: '« Barkaï ! Le ciel à l’est resplendit jusqu’à ‘Hévron ! Écoutez attentivement le signal destiné au Cho’het. »',
    },
    {
      actorName: 'Autel d’or de l’encens',
      actionVerb: 'Offrir la Kétoreth',
      greeting: 'Des braises ardentes rougeoient sur le Mizbéa’h HaZahav en or dans un silence recueilli. Votre bazakh d’or déborde de onze épices.',
    },
    {
      actorName: 'Frères Kohanim sur les marches',
      actionVerb: 'Prononcer la Birkath Kohanim',
      greeting: '« Placez-vous à nos côtés face à l’assemblée, mon frère — il est temps de bénir le peuple d’Israël ! »',
    },
  ],
  bikkurim_shavuos: [
    {
      actorName: 'Étal de paniers de Bikourim',
      actionVerb: 'Préparer votre panier de Bikourim',
      greeting: 'Les prémices fraîchement mûris d’Eretz Israël reposent devant vous. Choisissez uniquement ce que la Torah prescrit pour les Bikourim.',
    },
    {
      actorName: 'Artisan de Jérusalem et bœuf doré',
      actionVerb: 'Saluer l’artisan',
      greeting: 'La flûte précède le bœuf aux cornes dorées couronné de rameaux d’olivier tandis que les artisans de Jérusalem remarquent votre procession !',
    },
    {
      actorName: 'Entrée de l’Azara',
      actionVerb: 'Monter sur le Har HaBayith',
      greeting: '« Ici commence la montée intérieure ! Décidez comment votre panier sera porté devant les Léviim qui chantent. »',
    },
    {
      actorName: 'Kohen à l’angle sud-ouest',
      actionVerb: 'Balancer et réciter Arami Oved Avi',
      greeting: '« Tenez le bord de votre panier pendant que je place mes mains sous les vôtres — balancez-le maintenant devant Hachem ! »',
    },
  ],
  yom_kippur_kohen_gadol: [
    {
      actorName: 'Écran de lin pour l’immersion',
      actionVerb: 'Revêtir les Bigdei Lavan',
      greeting: 'Les Kohanim déploient le rideau de lin blanc pur tandis que vous vous apprêtez à retirer vos huit Bigdei Zahav.',
    },
    {
      actorName: 'Le Ségan et les deux boucs',
      actionVerb: 'Tirer les Goraloth d’or',
      greeting: '« Mon maître le Kohen Gadol, le Kalpi en bois et les deux boucs sont prêts à votre droite et à votre gauche. »',
    },
    {
      actorName: 'Dans le Kodesh HaKodachim',
      actionVerb: 'Offrir la Kétoreth de Yom Kippour',
      greeting: 'Une crainte sacrée emplit le Saint des Saints. La fumée odorante s’élève en volutes tandis que tout Israël attend au-dehors le souffle suspendu.',
    },
    {
      actorName: 'Laine cramoisie à l’Oulam',
      actionVerb: 'Contempler le fil cramoisi',
      greeting: 'Un silence parcourt l’Azara comble tandis que chaque regard se lève vers la bande cramoisie attachée à l’entrée monumentale !',
    },
  ],
  sukkos_simchas_beis_hashoevah: [
    {
      actorName: 'Kohen puiseur au Chiloa’h',
      actionVerb: 'Remplir la flasque en or',
      greeting: '« ‘Hag Saméa’h ! Écoutez la foule joyeuse chanter tandis que nous plongeons la tzélo’hith en or dans la source vive du Chiloa’h ! »',
    },
    {
      actorName: 'Sonneurs de trompette à Chaar HaMayim',
      actionVerb: 'Entrer par Chaar HaMayim',
      greeting: '« Tékia — Téroua — Tékia ! Bienvenue avec l’eau vive de la source à Chaar HaMayim ! »',
    },
    {
      actorName: 'Coupes d’argent (Séfalim) sur le Mizbéa’h',
      actionVerb: 'Verser le Nissoukh HaMayim',
      greeting: 'Au sommet du grand autel, à l’angle sud-ouest, deux coupes d’argent étincelantes attendent l’eau et le vin !',
    },
    {
      actorName: '‘Hassidim et candélabres d’or de 50 coudées',
      actionVerb: 'Rejoindre la danse aux flambeaux',
      greeting: '« Venez danser sous les candélabres d’or de 50 coudées, chacun muni de quatre coupes d’or et de quatre échelles ! Tout Jérusalem resplendit comme en plein midi ! »',
    },
  ],
  levi_duchan_watch: [
    {
      actorName: 'Officier de la garde de nuit',
      actionVerb: 'Saluer l’officier',
      greeting: '« Êtes-vous éveillé, Lévi ? Tenez bon à votre poste. La nuit entière appartient à la garde ! »',
    },
    {
      actorName: 'Gardien lévite des instruments',
      actionVerb: 'Prendre les instruments',
      greeting: '« Prenez le kinnor et le nével, et portez les cymbales avec soin. Au moins douze Léviim doivent se tenir aujourd’hui sur le Doukhan ! »',
    },
    {
      actorName: 'Le Ségan avec les linges',
      actionVerb: 'Guetter le signal',
      greeting: '« Restez sur le Doukhan. Quand mes linges se lèvent, la cymbale retentit. Seulement alors commence votre chant ! »',
    },
    {
      actorName: 'Chœur des Léviim',
      actionVerb: 'Se joindre au chant',
      greeting: '« Élevez votre voix avec le chœur ! À chaque pause, les trompettes d’argent retentissent et le peuple se prosterne. »',
    },
  ],
  shabbos_watch_lechem: [
    {
      actorName: 'Le Michmar sortant',
      actionVerb: 'Recevoir la bénédiction',
      greeting: '« Chabbat Chalom ! Notre semaine s’achève et la vôtre commence. Écoutez la bénédiction que nous vous adressons. »',
    },
    {
      actorName: 'Huit Kohanim à la table',
      actionVerb: 'Remplacer les pains',
      greeting: '« Quatre lèvent, quatre posent. Main contre main, et la table ne demeure jamais vide ! »',
    },
    {
      actorName: 'Kohanim aux deux tables',
      actionVerb: 'Déposer les anciens pains',
      greeting: '« On élève en sainteté sans jamais redescendre. Les anciens pains sortent sur la table d’or, et l’encens monte sur l’autel. »',
    },
    {
      actorName: 'Les deux Michmaroth',
      actionVerb: 'Partager les pains',
      greeting: '« Prenez et mangez ! Vieux d’une semaine, et pourtant encore aussi chauds qu’à l’heure de leur cuisson. »',
    },
  ],
  parah_adumah_kohen: [
    {
      actorName: 'Serviteurs de la Lichkath Beith HaEven',
      actionVerb: 'Se préparer à l’incinération',
      greeting: '« Pendant sept jours vous demeurez à l’écart, et l’eau de purification est aspergée sur vous. Gardez-vous pur pour l’incinération. »',
    },
    {
      actorName: 'Kohanim menant la vache',
      actionVerb: 'Conduire la vache',
      greeting: '« Une vache entièrement rousse qui n’a jamais porté de joug ! Marchez devant elle vers l’est et suivez le chemin de pureté. »',
    },
    {
      actorName: 'Confrères Kohanim au bûcher',
      actionVerb: 'Asperger sept fois',
      greeting: '« Tournez-vous vers l’entrée du Héikhal. Trempez, aspergez et comptez sept fois, dans le silence et la pureté. »',
    },
    {
      actorName: 'Kohanim à l’incinération',
      actionVerb: 'Jeter le cèdre et l’hysope',
      greeting: '« Bois de cèdre, hysope et laine cramoisie. Jetez-les dans le feu, puis attendez les cendres. »',
    },
  ],
};

export const FR_BYSTANDERS: Readonly<Record<string, LocaleBystanderEntry>> = {
  bystander_levi_camp: {
    name: 'Lévi de la famille de Kehath',
    role: 'Gardien du Michkan',
    speech: '« Nous campons tout contre le parvis pour garder les objets sacrés, et nous les portons sur l’épaule chaque fois que la Nuée s’élève ! »',
    citation: 'Bamidbar 3, 29–31 · 7, 9',
    eras: {
      givon: { speech: 'Nos ancêtres ont porté les objets sacrés sur l’épaule à travers le désert.' },
      shiloh: { speech: 'Nos ancêtres ont porté les objets sacrés sur l’épaule à travers le désert.' },
    },
  },
  bystander_pilgrim_camp: {
    name: 'Famille de la tribu de Yehouda',
    role: 'Fidèles du campement',
    speech: '« Regardez le rideau de l’est, en tékhélet, argaman et écarlate : le parfum de la Kétoreth vient jusqu’ici ! »',
    citation: 'Chémoth 27, 16',
  },
  bystander_woman_shiloh_camp: {
    name: 'Femme d’Éphraïm à l’entrée',
    role: 'Mère en pèlerinage, dans le camp extérieur',
    ambientCallout: '« Priez avec le cœur, comme ‘Hanna à Chilo. »',
    speech: '« Ici, près de l’entrée extérieure, nous épanchons notre cœur dans une prière silencieuse — comme ‘Hanna à Chilo, dont les lèvres remuaient sans bruit et dont la prière est devenue le modèle de toutes les générations d’Israël. »',
    citation: 'Chemouel I 1, 13 · Berakhoth 31a',
    eras: {
      givon: { speech: 'La tente de Moché et l’autel de bronze de Betsalel sont ici à Guivon. L’Arche est dans la tente de David.', citation: 'Divré Hayamim II 1, 3–5' },
      mishkan: {
        speech: 'Chaque famille campe sous sa bannière autour du Ohel Moed.',
        citation: 'Bamidbar 2, 2',
      },
    },
  },
  bystander_shlishi_pilgrim: {
    name: 'Compagnon de pèlerinage',
    role: 'Pèlerin en habits de Yom Tov',
    ambientCallout: '« ‘Hag Saméa’h ! Regardez la porte de l’est ! »',
    speech: '« Biméhéra béyaménou ! Marcher enfin pieds nus sur le Mont que nous avons étudié dans Yé’hezkel et dans Middoth ! »',
    citation: 'Yé’hezkel 42, 15–20 · Middoth 2, 1',
  },
  bystander_shlishi_woman: {
    name: 'Pèlerine juive sur l’esplanade extérieure',
    role: 'Pèlerine en tenue de Yom Tov pudique',
    ambientCallout: '« Regardez la source vive de Yé’hezkel ! »',
    speech: '« Être debout, pieds nus, sur le dallage extérieur du Temple rebâti, et voir les eaux vives couler vers l’est depuis le seuil du Sanctuaire, comme Yé’hezkel l’a prophétisé : les prières de nos mères pendant deux mille ans sont exaucées ! »',
    citation: 'Yé’hezkel 40, 17–19 · 47, 1–12',
  },
  bystander_shlishi_shofar: {
    name: 'Les treize troncs en forme de Chofar',
    role: 'Troncs d’offrandes du Temple',
    ambientCallout: 'Donnez le Ma’hatsith HaChékel',
    speech: 'Treize troncs en forme de trompe (Chofaroth), marqués selon leur usage : Chekalim, offrandes d’oiseaux, bois, encens et dons volontaires.',
    tactileLabel: 'Déposer un demi-shékel d’argent',
    tactileResult: 'Un tintement ! Votre demi-shékel d’argent tombe dans le tronc recourbé : vous avez votre part dans le Tamid de la communauté !',
    citation: 'Chékalim 6, 5',
  },
  bystander_shlishi_levi: {
    name: 'Lévi chanteur sur le Doukhan',
    role: 'Musicien lévite',
    ambientCallout: '« Écoutez les harpes des Léviim ! »',
    speech: '« Attendez le début de la libation de vin : douze instruments des Léviim jouent ensemble pour le Chir Chel Yom ! »',
    tactileLabel: 'Écouter les trompettes et les harpes',
    tactileResult: 'Les trompettes d’argent sonnent Tekia–Teroua–Tekia dans la Azara, et les Léviim entonnent le Chir Chel Yom !',
    citation: 'Arakhin 2, 3–6 · Tamid 7, 3',
  },
  bystander_shlishi_kohen: {
    name: 'Kohen près des anneaux d’abattage',
    role: 'Kohen de la garde',
    ambientCallout: '« Chalom, avancez avec soin près des anneaux. »',
    speech: '« Vingt-quatre anneaux fixés dans le dallage du nord, des tables de marbre et des poutres de cèdre : ici, tout reste impeccable. »',
    citation: 'Middoth 3, 5 · Tamid 3, 5',
  },
  bystander_rishon_levi: {
    name: 'Lévi du chœur d’Assaf',
    role: 'Musicien du Temple',
    speech: '« Le roi David a réparti les chanteurs en vingt-quatre gardes. Écoutez les cymbales de bronze résonner contre le cèdre du Liban ! »',
    citation: 'Divré HaYamim I 25, 1–8',
  },
  bystander_rishon_kohen: {
    name: 'Kohen près de la Mer de bronze',
    role: 'Garde de Yehoyariv',
    speech: '« Regardez les douze bœufs de bronze qui portent la Mer du roi Chélomo : deux mille bath d’eau pure pour les Kohanim ! »',
    citation: 'Melakhim I 7, 23–26',
  },
  bystander_sheni_azarah_kohen: {
    name: 'Kohen de la garde de la Azara',
    role: 'Ezrath Kohanim',
    ambientCallout: '« Tout Israël attend votre Avoda ! »',
    speech: '« Ici, dans la Azara, les Kohanim remuent le sang du taureau pour qu’il ne fige pas, et regardent l’entrée du Oulam avec crainte et en silence. »',
    citation: 'Yoma 4, 3 · Middoth 2, 6',
  },
  bystander_sheni_rings_kohen: {
    name: 'Kohen près des anneaux du nord',
    role: 'Beith HaMitba’haïm',
    ambientCallout: '« Les anneaux du nord sont prêts. »',
    speech: '« Vingt-quatre anneaux au nord du Mizbéa’h de 32 × 32 amoth, huit tables de marbre et les piliers de cèdre du Beith HaMitba’haïm. »',
    citation: 'Middoth 3, 5 · Yoma 4, 3',
  },
  bystander_galil_pilgrim: {
    name: 'Pèlerin de Galilée',
    role: 'Compagnon de pèlerinage',
    ambientCallout: '« Chalom aléikhem ! Nous venons de Tsippori ! »',
    speech: '« Nous avons marché quatre jours depuis Tsippori ! Levez les yeux vers ces énormes pierres de taille : qui a jamais vu un édifice pareil ? »',
    citation: 'Baba Bathra 4a',
    eras: {
      bayis_sheni_ezra: {
        speech: 'Après la reconstruction du Temple, ceux qui étaient revenus d’exil célébrèrent Pessa’h dans la joie.',
        citation: 'Ezra 6, 19–22',
      },
    },
  },
  bystander_sheni_huldah_mother: {
    name: 'Mère de Galilée sur les marches du sud',
    role: 'Famille de pèlerins aux portes de ‘Houlda',
    ambientCallout: '« Nous montons en famille pour la fête ! »',
    speech: '« Trois fois par an, toute notre famille monte de Galilée par ces larges marches du sud jusqu’à la double porte de ‘Houlda : parents et enfants se réjouissent ensemble devant Hachem aux Chaloch Régalim ! »',
    citation: 'Dévarim 16, 16 · Pessa’him 64b',
    eras: {
      bayis_sheni_ezra: {
        name: 'Mère en pèlerinage',
        role: 'Famille de pèlerins',
        speech: 'Nous amenons notre famille pour nous réjouir devant Hachem.',
      },
    },
  },
  bystander_mikveh_pool: {
    name: 'Marches du Mikvé des pèlerins',
    role: 'Bassin de purification',
    ambientCallout: 'Purifiez-vous avant de monter',
    speech: 'Des dizaines de mikvaoth taillés dans la roche bordaient les marches du sud, pour que des dizaines de milliers de pèlerins puissent s’immerger avant d’entrer sur le Har HaBayith.',
    tactileLabel: 'Se laver et s’immerger',
    tactileResult: 'L’eau de pluie fraîche vous ranime. Vous ressortez en état de pureté, prêt à monter pieds nus sur le Har HaBayith !',
    citation: '‘Haguiga 3, 6 · Berakhoth 9, 5',
    eras: {
      bayis_sheni_ezra: { speech: 'Les pèlerins se préparent à approcher du Sanctuaire en état de pureté.' },
    },
  },
  bystander_sheni_shofar: {
    name: 'Les treize troncs en forme de Chofar',
    role: 'Troncs d’offrandes de l’Ezrath Nachim',
    ambientCallout: 'Donnez le Ma’hatsith HaChékel',
    speech: 'Treize troncs en forme de trompe se trouvaient dans le Temple. Les pèlerins y déposaient leur demi-shékel annuel et leurs dons volontaires.',
    tactileLabel: 'Déposer un demi-shékel d’argent',
    tactileResult: 'Un tintement ! Votre demi-shékel d’argent résonne dans le tronc recourbé : vous avez votre part dans chaque Tamid quotidien !',
    citation: 'Chékalim 6, 5',
  },
  bystander_sheni_ezras_nashim_woman: {
    name: 'Mère de Jérusalem dans l’Ezrath Nachim',
    role: 'Fidèle près des troncs en forme de Chofar',
    ambientCallout: '« Ici, nous apportons les Kinnim et nous regardons depuis les balcons ! »',
    speech: '« Ici, dans l’Ezrath Nachim, les jeunes mères déposent des pièces dans le tronc des Kinnim pour leurs offrandes d’oiseaux. Et les nuits de Souccoth, nous remplissons les balcons de bois (Guezouztra) pour regarder la danse des torches de Sim’hath Beith HaChoéva ! »',
    citation: 'Middoth 2, 5 · Chékalim 6, 5 · Soucca 51b',
  },
  bystander_soreg_tablet: {
    name: 'Le treillis du Soreg et son inscription',
    role: 'Clôture de dix tefa’him',
    ambientCallout: 'Lire l’inscription du Soreg',
    speech: 'Avertissement gravé dans la pierre le long du Soreg, haut de dix tefa’him, qui marque la limite du ‘Héil. Les rois grecs y ouvrirent treize brèches, réparées par la suite.',
    citation: 'Middoth 2, 3 · Kélim 1, 8',
    eras: {
      bayis_sheni_ezra: { speech: 'Le Soreg marque la limite du ‘Héil.' },
    },
  },
  bystander_sheni_levi: {
    name: 'Lévi sur les quinze marches',
    role: 'Chanteur des Chir HaMaaloth',
    ambientCallout: '« Le Chir HaMaaloth commence ! »',
    speech: '« Quinze marches en demi-cercle, comme les quinze Chir HaMaaloth des Tehilim : ici résonnent nos harpes et nos lyres ! »',
    tactileLabel: 'Écouter le chœur des Léviim et les trompettes',
    tactileResult: 'Harpes, lyres et trompettes d’argent résonnent dans toute l’Ezrath Nachim !',
    citation: 'Middoth 2, 5 · Soucca 5, 4',
  },
};

export const FR_BYSTANDER_DIRECTIONS: LocaleBystanderDirections = {
  compass: {
    east: 'vers l’est (Mizra’h)',
    west: 'vers l’ouest (Maarav)',
    south: 'vers le sud (Darom)',
    north: 'vers le nord (Tsafon)',
    southeast: 'vers le sud-est',
    southwest: 'vers le sud-ouest',
    northeast: 'vers le nord-est',
    northwest: 'vers le nord-ouest',
  },
  tips: {
    kohen_gadol_alone: 'Tous les Kohanim se sont retirés du Sanctuaire pour que vous y entriez dans la crainte et le silence.',
    kohen_gadol_azarah: 'Le Ségan et vos frères Kohanim vous attendent dans la Azara.',
    levi: 'Rappel : les Léviim montent la garde et chantent sur le Doukhan. Ils n’entrent jamais dans la cour des Kohanim.',
    kohen: 'Rappel : on sert pieds nus sur le dallage sacré. Avancez directement avec votre garde.',
    mishkan: 'Entrez par le rideau du parvis, à l’est. Seuls les Kohanim s’approchent du Ohel Moed.',
    har_habayis_circuit: 'Sur le Har HaBayith, circulez par la droite (Middoth 2, 2). Les Israélites vont jusqu’à l’Ezrath Israël, et les Kohanim servent plus loin, près du Mizbéa’h.',
    pilgrim_path: 'Suivez les points dorés et restez à droite avec le flot des pèlerins (Middoth 2, 2).',
  },
  line: (compass, distM, name, verb, tip) => `Indications : allez ${compass}, à env. ${distM} m, jusqu’à l’étape « ${name} » (${verb}). ${tip}`,
};

export const FR_PT_UI: LocalePlaythroughUi = {
  listen: 'Écouter',
  stop: 'Arrêter',
  walkThere: 'S’y rendre',
  hintOhTouch: 'Utilisez le joystick pour marcher · Faites glisser pour pivoter · Touchez le sol pour avancer ou les personnes pour parler',
  hintOhDesk: 'ZQSD/Flèches marcher · Glisser pivoter · Molette zoomer · Cliquer au sol marcher · Maj+clic inspecter un lieu',
  hintFpTouch: 'Utilisez le joystick pour marcher · Faites glisser pour regarder · Touchez les personnes, animaux ou lieux',
  hintFpDesk: 'ZQSD/Flèches marcher · Glisser regarder · Appuyez sur E ou cliquez sur les personnes, animaux ou lieux du Temple',
  petLamb: 'Caresser l’agneau',
  liftBasket: 'Lever le panier',
  raiseFlask: 'Élever la flasque',
  liftShovel: 'Lever la pelle',
  greet: 'Saluer',
  bow: 'S’incliner',
  askWay: 'Demander son chemin',
  rotLeft: 'Tourner la vue à gauche',
  rotRight: 'Tourner la vue à droite',
  shoulder: 'Basse',
  angled: 'Moyenne',
  topdown: 'Dessus',
  chooseEra: 'Choisir une époque',
  completeBanner: 'Parcours terminé !',
  playMode: 'Mode de jeu',
  modeFp: '1re pers.',
  modeOh: 'Survol',
  modeStory: 'Récit',
  sfx: 'Sons',
  muted: 'Muet',
  sfxTitle: 'Activer ou couper les sons du parcours',
  detailsTitle: 'Tenue et Halakha',
  exit: 'Quitter',
  nearby: 'À proximité',
  arrived: 'Arrivé !',
  sheepGuideTitle: 'Guide halakhique : que vérifier sur l’agneau ?',
  sheepBlemishFound: 'Défaut repéré — inspectez un autre agneau',
  sheepPickReady: 'Choisir cet agneau pour Pessa’h !',
  sheepPickPending: 'Sélectionner cet agneau (vérifiez d’abord les 4 points)',
  sheepCheckAll: 'Soyez minutieux ! Inspectez les 4 zones (âge, yeux, oreilles, pattes) avant de certifier cet agneau pour l’autel !',
  bikkurimPrompt: (n: number) => `Placez 4 fruits valides des Sept Espèces dans votre panier (${n}/4) :`,
  payisPrompt: 'Cercle des Kohanim pour Téroumath HaDéchen — comment participez-vous au décompte ?',
  payisOne: 'Tendre 1 doigt (on ne compte jamais les personnes directement)',
  payisTwo: 'Tendre 2 doigts pour doubler vos chances',
  payisWrong: 'Un Kohen en bonne santé ne tend qu’un seul doigt — en tendre deux compte pour un ou n’est toléré que pour un infirme (Yoma 23a). Essayez de tendre un doigt !',
  payisWon: 'Le Mémouné proclame « 77 ! » et compte autour du cercle : 1… 24… 58… 77 — votre doigt remporte le Payis !',
  payisClaim: 'Prendre la pelle Ma’hta en argent',
  goralPrompt: 'Tirage des deux lots du Kalpi :',
  goralShake: 'Secouer le Kalpi',
  goralShaken: 'Les lots sont mélangés dans l’urne. Plongez les deux mains d’un seul coup pour tirer !',
  goralDraw: 'Tirer les deux lots !',
  goralDrawn: 'Le lot « LaHachem » est monté dans votre main droite ! Le Ségan s’écrie avec joie : « Mon maître le Kohen Gadol, élevez votre main droite ! »',
  expand: 'Développer',
  hide: 'Masquer',
  complete: 'Terminé',
  nextPrefix: 'Suivant : ',
  replay: 'Rejouer',
  templeSurroundings: 'Abords du Temple',
  close: 'Fermer',
  fullSources: 'Sources complètes',
  keepWalking: 'Continuer la marche',
  followDir: 'Suivre les indications',
  sources: 'Sources',
  stepOf: (a: number, b: number) => `Étape ${a} / ${b}`,
  stepShort: (a: number, b: number) => `Étape ${a}/${b}`,
  continueStory: 'Continuer',
  continueWalk: 'Continuer la marche',
  completeJourney: 'Terminer le parcours',
  toastGreet: 'Vous avez salué les pèlerins et les Kohanim à proximité !',
  toastBow: 'Vous vous êtes incliné avec respect face au sanctuaire (Middoth 2, 3)',
  toastLamb: 'Votre agneau de Pessa’h sans défaut bondit joyeusement à vos côtés !',
  toastItem: 'Vous avez levé l’offrande que vous portez !',
  toastHere: 'juste ici',
  toastDist: (m: number) => `à env. ${m} m`,
  toastNext: (name: string, dir: string) => `Prochaine étape : ${name} (${dir}) — suivez les points dorés ou cliquez sur « S’y rendre » !`,
  vrDist: (m: number) => `À ${m} m`,
  vrNearby: 'À proximité : ',
  vrTeleport: 'Aller à l’étape',
  vrOpenStation: 'Ouvrir le dialogue',
  vrNextStep: 'Étape suivante',
  vrPayisOne: 'Tendre 1 doigt',
  vrPayisWon: 'Le Mémouné a annoncé « 77 ! » et votre doigt a remporté le tirage du Payis !',
  vrGoralDraw: 'Tirer les deux lots',
  vrSheepCert: 'Certifier cet agneau',
  dirAhead: 'droit devant',
  dirBehind: 'derrière',
  dirRight: 'à droite',
  dirBackRight: 'en arrière à droite',
  dirLeft: 'à gauche',
  dirBackLeft: 'en arrière à gauche',
  verbInspect: 'Lire l’inscription',
  verbSpeak: 'Parler avec',
  greetReplies: ['« Chalom aléikhem ! »', '« Beroukhim habaïm ! »', '« ‘Hag Saméa’h ! »'],
  metersUnit: 'm',
  pressEToPrefix: '[E] ',
};

export const LOCALE_PLAYTHROUGHS: LocalePlaythroughPack = {
  playthroughs: FR_PLAYTHROUGHS,
  eraShortLabels: FR_ERA_SHORT_LABELS,
  sheepGuide: FR_SHEEP_GUIDE,
  sheepCandidates: FR_SHEEP_CANDIDATES,
  bikkurimItems: FR_BIKKURIM_ITEMS,
  stepInteractions: FR_STEP_INTERACTIONS,
  bystanders: FR_BYSTANDERS,
  bystanderDirections: FR_BYSTANDER_DIRECTIONS,
  ptUi: FR_PT_UI,
};

/** Les mots des mini-jeux des parcours. Même forme que l’anglais dans `playthroughMinigameText.ts`. */
export const MINIGAME_TEXT: MinigameText = {
  ui: {
    play: 'Jouer au mini-jeu',
    question: 'Répondre plutôt à une question',
    again: 'Rejouer',
    calm: 'Sans chrono',
    calmHint: 'Jouez tour par tour, à votre rythme. Rien ne bouge tout seul.',
    start: 'Commencer',
    keys: 'Les touches 1 à 9 actionnent les boutons.',
    lesson: 'À cette étape',
    about: 'À propos de ce moment',
    perfect: 'Parfait !',
    good: 'Très bien !',
    finished: 'Terminé !',
    rating: '{0} grenades sur 3',
    streak: 'À la suite : {0}',
  },
  lamb: {
    name: 'Inspectez les agneaux',
    goal: 'Touchez les cornes, les yeux, les oreilles ou les pattes pour regarder à la loupe.',
    judge: 'Regardez bien. Cet endroit est-il intact ?',
    sound: 'Intact',
    blemish: 'Inapte',
    again: 'Regardez encore.',
    certify: 'Choisir cet agneau',
    four: 'Vérifiez les quatre endroits avant de choisir.',
    other: 'Celui-ci ne peut pas être offert. Inspectez-en un autre.',
    done: 'Un agneau mâle sans défaut, dans sa première année. Il convient au Pessa’h de votre groupe.',
    fact: 'Une entaille dans la seule peau de l’oreille ne disqualifie pas. Une entaille dans le cartilage, si.',
  },
  seals: {
    name: 'Trouvez le bon sceau',
    goal: 'Quel sceau achète la farine, l’huile et le vin de ce korban ?',
    ox: 'Un bœuf',
    ewe: 'Une brebis',
    ram: 'Un bélier',
    metzora: 'Les trois bêtes du métsora',
    pesach: 'Un Korban Pessa’h',
    egel: 'Veau',
    zachar: 'Mâle',
    gedi: 'Chevreau',
    chotei: 'Pécheur',
    none: 'Aucun sceau',
    egelFor: 'Le sceau « Veau » sert pour tous les bovins, grands et petits.',
    zacharFor: 'Le sceau « Mâle » sert pour les béliers seulement.',
    gediFor: 'Le sceau « Chevreau » sert pour les ovins et les caprins, sauf les béliers.',
    choteiFor: 'Le sceau « Pécheur » sert pour les trois bêtes du métsora.',
    noneFor: 'Le Korban Pessa’h ne demande ni farine, ni huile, ni vin. Il n’a donc pas besoin de sceau.',
    redeem: 'À vous d’être l’intendant. Mesurez ce que vaut le sceau « {0} ».',
    flour: 'Farine, dixièmes d’épha',
    oil: 'Huile, log',
    wine: 'Vin, log',
    more: 'Plus : {0}',
    less: 'Moins : {0}',
    give: 'Remettre',
    tooMuch: 'Trop : {0}.',
    tooLittle: 'Pas assez : {0}.',
    done: 'La mesure exacte ! Le soir, les deux préposés se retrouvent, et l’argent doit correspondre aux sceaux.',
  },
  relay: {
    name: 'Le relais des bassins',
    goal: 'Un bassin plein avance vers l’autel. Un bassin vide revient.',
    altar: 'Vers l’autel',
    back: 'Retour, à remplir',
    goldRow: 'Vers la rangée d’or',
    full: 'Un bassin d’argent plein',
    empty: 'Un bassin d’argent vide',
    gold: 'Un bassin d’or',
    fullMsg: 'Celui-ci est plein. Passez-le vers l’autel.',
    emptyMsg: 'Celui-ci est vide. Renvoyez-le pour qu’on le remplisse.',
    goldMsg: 'Une rangée est toute d’argent ou toute d’or. On ne les mélange pas.',
    slow: 'Ne vous arrêtez pas ! Les bassins n’ont pas de fond plat, pour que personne n’en pose un et que le sang ne fige pas.',
    done: 'Dix bassins sans arrêt, pendant que les Léviim chantent le Hallel. Sans fond plat, aucun bassin ne peut être posé.',
  },
  payis: {
    name: 'Le compte du Payis',
    goal: 'Les Kohanim forment un cercle. Que tendez-vous ?',
    one: 'Un doigt',
    two: 'Deux doigts',
    thumb: 'Le pouce',
    twoMsg: 'Seul un Kohen faible ou malade peut tendre deux doigts, et même alors il n’est compté qu’une fois. Tendez-en un.',
    thumbMsg: 'Pas de pouce au Mikdach. Il s’écarte loin de la main, et un tricheur pourrait fausser le compte.',
    follow: 'Le Mémouné soulève le turban d’un Kohen. Le compte part de lui, et le nombre est {0}. Suivez la lumière !',
    where: 'La lumière s’est éteinte. Comptez encore {0}. Où s’arrête le compte ?',
    prev: 'Un en arrière',
    next: 'Un en avant',
    here: 'Il s’arrête ici',
    miss: 'Pas là. Comptez encore {0} depuis la dernière lumière.',
    trial: 'Exact ! C’était un essai. Voici maintenant le vrai Payis.',
    done: 'Le compte s’arrête à votre doigt. Le Payis est à vous ! On compte les doigts, car on ne compte pas Israël par têtes.',
  },
  ketores: {
    name: 'Composez la Kétoreth',
    goal: 'Avant le service, la famille d’Avtinas préparait la Kétoreth dans sa chambre. Trouvez parmi les jarres les onze épices, le sel et l’herbe à fumée.',
    tzori: 'Baume',
    tziporen: 'Onyx odorant',
    chelbenah: 'Galbanum',
    levonah: 'Encens blanc',
    mor: 'Myrrhe',
    ketziah: 'Casse',
    nerd: 'Nard',
    karkom: 'Safran',
    kosht: 'Costus',
    kilufah: 'Écorce odorante',
    kinamon: 'Cannelle',
    salt: 'Sel de Sodome',
    smoke: 'Herbe à fumée',
    honey: 'Miel',
    leaven: 'Levain',
    maneh: 'Mané dans le mélange : {0}',
    chelbenahMsg: 'Son odeur est âcre, et il doit pourtant y être. Un jeûne sans les pécheurs d’Israël n’est pas un jeûne.',
    honeyMsg: 'Pas de miel ! Une goutte rendrait le parfum irrésistible, mais la Torah interdit le miel sur l’autel.',
    leavenMsg: 'Aucun levain ne monte en fumée sur l’autel.',
    saltMsg: 'Un quart de kav de sel de Sodome rejoint les épices.',
    smokeMsg: 'Un peu de cette herbe, et la fumée monte droite comme un bâton.',
    grind: 'Les 368 mané y sont : un par jour de l’année et trois pour Yom Kippour. Pilez et dites : Hadek hétev, hétev hadek.',
    hadek: 'Hadek',
    heitev: 'Hétev',
    grindMsg: 'Gardez l’ordre : Hadek hétev, hétev hadek.',
    done: 'Pilé très fin. On dit « Hadek hétev » en pilant, car la voix fait du bien aux épices.',
  },
  menorah: {
    name: 'Préparez la Ménora',
    goalFive: 'Deux lampes restent allumées pour l’instant. Nettoyez les cinq autres.',
    lamp: 'Lampe {0} depuis l’est',
    leave: 'Laissez-la. Les deux lampes de l’est restent allumées à leur place.',
    goalPause: 'Cinq lampes sont propres. Que faire ensuite ?',
    wait: 'Attendre le sang du Tamid',
    goOn: 'Nettoyer tout de suite les deux dernières',
    pauseMsg: 'D’abord le sang du Tamid. Il vient entre les cinq lampes et les deux.',
    goalEast: 'Le sang du Tamid a été offert. Laquelle des deux nettoyez-vous ?',
    westMsg: 'Laissez-la brûler ! C’est le Ner HaMaaravi. Vers le soir, on allume la Ménora à partir d’elle.',
    goalOil: 'Combien d’huile met-on dans chaque lampe ?',
    quarter: 'Un quart de log',
    half: 'Un demi-log',
    whole: 'Un log entier',
    oilMsg: 'Un demi-log par lampe, assez pour la nuit la plus longue de l’année.',
    goalEvening: 'Le soir vient. À partir de quelle lampe allumez-vous les autres ?',
    eveningMsg: 'À partir du Ner HaMaaravi, la lampe restée allumée.',
    done: 'Sept lampes brillent, toutes allumées à partir du Ner HaMaaravi. Pour le Rambam, c’est la lampe du milieu.',
    east: 'Est',
    west: 'Ouest',
  },
  orchard: {
    name: 'Remplissez le Téné',
    goalTie: 'Les premiers fruits sont mûrs. Nouez un jonc sur chacune des Sept Espèces.',
    goalPack: 'Remplissez le panier de bas en haut. Que mettez-vous maintenant ?',
    packMsg: 'Pas encore. De bas en haut : orge, blé, olives, dattes, grenades et figues, avec des feuilles entre elles. Le raisin fait le tour à l’extérieur.',
    goalBasket: 'Quel panier apportez-vous ?',
    gold: 'Or',
    silver: 'Argent',
    willow: 'Saule pelé',
    metalMsg: 'Les riches apportent de l’or et de l’argent, et on leur rend le panier. Le panier de saule du pauvre reste au Kohen.',
    willowMsg: 'Un panier de saule pelé reste au Kohen avec les fruits. Aux riches, on rend l’or et l’argent.',
    done: 'Votre Téné est plein, chaque espèce à sa place. En route vers Jérusalem !',
  },
  tenufah: {
    name: 'Balancez les prémices',
    goalLower: 'Vous avez dit « Higadti hayom ». Le panier est encore sur votre épaule. Et maintenant ?',
    lower: 'Le descendre et tenir le bord',
    early: 'Le balancer depuis l’épaule',
    earlyMsg: 'On le descend d’abord et on le tient par le bord. Le Kohen met sa main dessous, puis on le balance.',
    goalWave: 'Balancez, aller et retour, vers les quatre côtés. Faites glisser le panier ou touchez un côté.',
    goalUp: 'Maintenant, levez-le et abaissez-le.',
    east: 'Est',
    south: 'Sud',
    west: 'Ouest',
    north: 'Nord',
    up: 'Haut',
    down: 'Bas',
    upMsg: 'D’abord aller et retour vers les quatre côtés. Ensuite vers le haut et vers le bas.',
    againMsg: 'Vous avez déjà balancé de ce côté.',
    v1: '« Arami oved avi. » Un Araméen voulait perdre mon père.',
    v2: '« Les Égyptiens nous ont maltraités. »',
    v3: '« Nous avons crié vers Hachem. »',
    v4: '« Hachem nous a fait sortir d’Égypte. »',
    v5: '« Il nous a donné ce pays. »',
    v6: '« Et maintenant, voici que j’ai apporté les prémices de la terre. »',
    goalSet: 'La lecture est finie. Où va le panier ?',
    set: 'À côté de l’autel',
    home: 'De retour chez moi',
    setMsg: 'On le pose à côté de l’autel. Puis on se prosterne et on sort.',
    bow: 'Se prosterner devant Hachem',
    done: 'Aller et retour pour Celui à qui appartiennent les quatre côtés, haut et bas pour Celui à qui appartiennent le ciel et la terre.',
  },
  garments: {
    name: 'Cinq immersions, dix ablutions',
    goal: '{0}. Que faites-vous ensuite ?',
    s1: 'Le Tamid du matin',
    s2: 'Le service du jour, à l’intérieur',
    s3: 'Les deux béliers',
    s4: 'La sortie de la cuillère et de la pelle',
    s5: 'La Kétoreth de l’après-midi et les lampes',
    s6: 'La fin du jour',
    wash: 'Laver mains et pieds',
    immerse: 'Se dévêtir et s’immerger',
    gold: 'Mettre l’or',
    white: 'Mettre le lin blanc',
    own: 'Mettre mes propres habits',
    garmentMsg: 'Le lin blanc pour le service à l’intérieur, l’or pour le service à l’extérieur.',
    orderMsg: 'À chaque changement, il se lave, se dévêt, s’immerge et s’habille. Une fois habillé, il se lave de nouveau.',
    firstMsg: 'Il arrive dans ses propres habits. La première immersion n’est donc pas précédée d’une ablution.',
    lastMsg: 'À la fin du jour, il se lave les mains et les pieds, retire les habits d’or et revêt ses propres habits. Il n’y a pas de sixième immersion.',
    immersions: 'Immersions : {0}',
    washings: 'Ablutions : {0}',
    done: 'Cinq immersions et dix ablutions en un seul jour !',
  },
  kalpi: {
    name: 'Tirez les lots',
    goalShake: 'Les deux lots sont dans la Kalpi. Mélangez-les.',
    shake: 'Secouer la Kalpi',
    goalDraw: 'Tirez maintenant des deux mains à la fois.',
    left: 'Main gauche',
    right: 'Main droite',
    both: 'Les deux mains ensemble',
    oneMsg: 'Pas une main après l’autre. Les deux mains remontent ensemble.',
    callRight: 'Le lot « LaHachem » est monté à droite. Quelle main levez-vous ?',
    callLeft: 'Le lot « LaHachem » est monté à gauche. Quelle main levez-vous ?',
    raiseRight: 'Lever la droite',
    raiseLeft: 'Lever la gauche',
    raiseMsg: 'Levez la main qui tient le lot « LaHachem ».',
    saidRight: 'Le Ségan dit : « Mon maître le Kohen Gadol, élevez votre main droite ! »',
    saidLeft: 'Le chef de la famille de service dit : « Mon maître le Kohen Gadol, élevez votre main gauche ! »',
    goalPlace: 'Posez maintenant les lots sur les deux boucs.',
    same: 'Chacun de son côté',
    cross: 'En les croisant',
    placeMsg: 'Le lot de droite va sur le bouc de droite, et celui de gauche sur le bouc de gauche.',
    doneRight: 'Il proclame « LaHachem ‘Hatath ! » La droite est un bon signe pour Israël, et tous se réjouissent.',
    doneLeft: 'Il proclame « LaHachem ‘Hatath ! » Certaines années le lot montait à droite, d’autres années à gauche.',
  },
  hazaos: {
    name: 'Une vers le haut, sept vers le bas',
    goalFirst: 'La première aspersion. De quel côté ?',
    up: 'Vers le haut',
    down: 'Vers le bas',
    firstMsg: 'D’abord une vers le haut, puis sept vers le bas.',
    goalCount: 'Continuez et comptez vous-même. Appuyez ensuite sur « Terminé ».',
    count: 'A’hat|A’hat véa’hat|A’hat ouchtayim|A’hat véchaloch|A’hat vé’arba|A’hat vé’hamech|A’hat vachech|A’hat vachéva',
    heart: 'Gardez le compte dans votre cœur',
    finish: 'Terminé',
    beat: 'Attendez que la lumière soit au milieu.',
    few: 'Pas encore. Vous en avez compté {0} vers le bas.',
    many: 'C’est plus de sept. Recomptez celles vers le bas.',
    done: 'Une vers le haut et sept vers le bas, k’matzlif (d’un mouvement de fouet), vers le Kapporeth puis vers le Parokheth — en visant vers eux et non dessus. On recompte la première avec chacune des autres, pour ne pas se tromper.',
  },
  nisuch: {
    name: 'Versez l’eau et le vin',
    goalBowl: 'Deux coupes d’argent se trouvent à la corne sud-ouest. Laquelle est pour l’eau ?',
    west: 'La coupe de l’ouest',
    east: 'La coupe de l’est',
    bowlMsg: 'L’eau va dans la coupe de l’ouest et le vin dans celle de l’est. Si on les a inversés, le service reste valable.',
    goalRaise: 'Le peuple vous appelle. Que faites-vous ?',
    raise: 'Lever la main',
    low: 'Verser près du sol',
    raiseMsg: 'Levez la main ! Une fois, un homme versa l’eau sur ses pieds, et tout le peuple lui lança ses éthroguim.',
    goalPour: 'Versez les deux pour qu’ils finissent ensemble.',
    water: 'Eau',
    wine: 'Vin',
    waterMsg: 'L’eau va trop vite. Versez plus de vin.',
    wineMsg: 'Le vin va trop vite. Versez plus d’eau.',
    done: 'Ils ont fini ensemble ! Le bec du vin est plus large que celui de l’eau, car le vin coule plus lentement.',
  },
  trumpets: {
    name: 'Tékia, Téroua, Tékia',
    goal1: 'Tékia : tenez un son long et égal.',
    goal2: 'Téroua : touchez pour trois sons courts.',
    goal3: 'Tékia : tenez de nouveau un son long.',
    turn1: 'Premier son. Que sonnez-vous ?',
    turn2: 'Deuxième son. Que sonnez-vous ?',
    turn3: 'Troisième son. Que sonnez-vous ?',
    sound: 'Trompette',
    long: 'Un son long',
    broken: 'Des sons courts et brisés',
    shortMsg: 'Trop court. Une Tékia est longue et égale.',
    longMsg: 'La Téroua est faite de sons courts. Touchez vite.',
    orderMsg: 'L’ordre est Tékia, Téroua, Tékia.',
    done: 'Avec Tékia, Téroua et Tékia, l’eau entre par Chaar HaMayim.',
  },
  orchestra: {
    name: 'Formez le chœur',
    goal: 'Donnez un instrument à chaque Lévi. Quel est le plus petit chœur permis ?',
    kinnor: 'Kinor',
    nevel: 'Nével',
    cymbal: 'Cymbale',
    add: 'Ajouter : {0}',
    remove: 'En retirer un',
    begin: 'Commencer le chant',
    levi: 'Léviim : {0}',
    fewMsg: 'Il ne faut pas moins de douze Léviim debout pour chanter.',
    nevelFew: 'Pas moins de deux Névalim.',
    nevelMany: 'Pas plus de six Névalim.',
    kinnorFew: 'Pas moins de neuf Kinoroth.',
    cymbalMsg: 'La cymbale est toujours seule.',
    done: 'Le chœur peut chanter ! Le plus petit compte neuf Kinoroth, deux Névalim et une cymbale, douze en tout.',
  },
  signal: {
    name: 'Attendez la cymbale',
    goal: 'Le chant commence seulement quand tous les signes sont donnés.',
    e0: 'Tout est calme',
    e1: 'Les trompettes sonnent',
    e2: 'Le Kohen se penche pour verser le vin',
    e3: 'Le Ségan agite l’étoffe',
    e4: 'La cymbale résonne !',
    sing: 'Chanter !',
    wait: 'Attendre',
    early: 'Pas encore. D’abord les trompettes, puis le vin, l’étoffe et la cymbale.',
    late: 'La cymbale a résonné. Chantez maintenant !',
    round: 'Bien chanté ! Encore une fois, et le rythme change.',
    done: 'Trompettes, vin, étoffe, cymbale, puis le chant des Léviim.',
  },
  lechem: {
    name: 'Jamais de table vide',
    goal: 'Ils retirent les anciens pains d’une paume, et vous posez les nouveaux d’une paume.',
    draw: 'Retirer les anciens',
    set: 'Poser les nouveaux',
    gapMsg: 'La table ne doit pas rester vide. Posez les nouveaux pains !',
    fullMsg: 'Il n’y a pas encore de place. Attendez que les anciens pains avancent.',
    second: 'La première pile est changée. Maintenant la seconde.',
    goalAfter: 'Les nouveaux pains sont en place. Que fait-on d’abord ?',
    burn: 'Brûler l’encens des deux coupes',
    share: 'Partager les anciens pains',
    shareMsg: 'L’encens monte d’abord sur l’autel. Ensuite, les pains sont partagés entre les Kohanim.',
    done: '« Devant Moi, toujours. » Une main retirait, l’autre posait. Pour Rabbi Yossé, c’est « toujours » même avec une pause entre les deux.',
  },
  parah: {
    name: 'Sept fois vers le Sanctuaire',
    goal: 'Tournez-vous vers l’entrée du Sanctuaire. Trempez le doigt, puis aspergez.',
    left: 'Tourner à gauche',
    right: 'Tourner à droite',
    dip: 'Tremper',
    sprinkle: 'Asperger',
    dipMsg: 'Trempez le doigt avant chaque aspersion.',
    aimMsg: 'Tournez-vous d’abord jusqu’à faire face à l’entrée du Sanctuaire.',
    done: 'Sept aspersions, et le doigt trempé avant chacune.',
  },
};

/**
 * French (`fr`) overlay for Stories Part A
 * (39 stories, 156 scenes — Mishkan, Shiloh, Nov, Givon, First Temple,
 * Return to Zion, and Second Temple stories).
 * Translated directly from canonical English `TANACH_STORIES` (`src/data/stories*.ts`).
 * Formal *vous*, typographic apostrophe `’`, French guillemets `« … »`,
 * French punctuation spacing, consistent Torah terminology, reverent Divine names only.
 */
import type { LocaleStoryOverlay } from './types';

export const FR_STORIES_A: Readonly<Record<string, LocaleStoryOverlay>> = {
  mishkan_betzalel: {
    title: 'La construction du Michkan et le savoir-faire de Betsalel',
    sourceBadge: 'Chémoth 35:30–36:38 · 40:17–38 · Bérakhoth 55a',
    scenes: {
      betzalel_gifts: {
        title: '« Trop ! » — Les offrandes affluent sans cesse',
        narration:
          'Matin après matin, le peuple apporte de l’or, du tékhélet, de l’argaman, du tolaat chani, du lin fin et du bois d’acacia. Les artisans viennent dire à Moché : « Le peuple apporte bien plus qu’il n’en faut. » Moché fait alors proclamer dans tout le camp qu’il convient de cesser d’apporter des dons.',
      },
      betzalel_wisdom: {
        title: 'La sagesse de Betsalel — D’abord la Maison, puis les ustensiles',
        narration:
          'Moché demande à Betsalel de fabriquer un Aron, des ustensiles et un Michkan. Betsalel l’interroge : « On bâtit d’abord une maison, puis on y introduit les meubles. Où placerai-je les ustensiles que j’aurai fabriqués ? » Avec Oholiav, il présente à Moché les Yérioth, tissage élaboré (maassé ‘hochev) de tékhélet, d’argaman, de tolaat chani et de lin fin, sans aucun fil d’or.',
      },
      betzalel_kerashim: {
        title: 'Les quarante-huit Kérachim se dressent',
        narration:
          'Les bâtisseurs apportent à Moché les socles d’argent, les planches recouvertes d’or et leurs barres, mais personne ne parvient à ériger le Michkan. Hachem dit à Moché d’y prêter la main, et le Michkan se dresse comme de lui-même. Quarante-huit Kérachim se tiennent debout, chacun posé sur deux socles d’argent.',
      },
      betzalel_cloud: {
        title: 'La Nuée de Gloire remplit le Michkan',
        narration:
          'Moché achève l’ouvrage. La nuée couvre l’Ohel Moëd et la gloire d’Hachem remplit le Michkan, au point que même Moché ne peut y entrer. Le jour, la nuée d’Hachem repose sur le Michkan, et la nuit, un feu y brille aux yeux de tout Israël.',
      },
    },
  },
  mishkan_eighth_day: {
    title: 'Le huitième jour du Michkan',
    sourceBadge: 'Vayikra 9:1–24 · Chémoth 40:34–38',
    scenes: {
      eighth_tribes: {
        title: 'Toute l’assemblée se tient devant Hachem',
        narration:
          'Pendant sept jours, Moché a accompli le service du Michkan. Le huitième jour, le premier Nissan, il appelle Aharon, ses fils et les anciens d’Israël. Toute l’assemblée s’approche de l’Ohel Moëd, car il leur annonce : « Aujourd’hui, Hachem se révèle à vous. »',
      },
      eighth_avodah: {
        title: '« Approche-toi de l’Autel » — La première Avoda d’Aharon',
        narration:
          'Aharon est humble et redoute de s’avancer. Moché lui dit : « Pourquoi es-tu intimidé ? C’est pour cela que tu as été choisi ! » Aharon s’approche alors de l’autel de bronze. Il offre d’abord ses propres sacrifices, puis ceux du peuple, tandis que ses fils lui présentent le sang.',
      },
      eighth_blessing: {
        title: 'Aharon lève les mains et bénit le peuple',
        narration:
          'Lorsque les offrandes sont achevées, Aharon lève les mains vers le peuple et le bénit. Puis lui et Moché entrent dans l’Ohel Moëd. Ils en ressortent et bénissent ensemble le peuple : « Que la Chékhina repose sur l’œuvre de vos mains. »',
      },
      eighth_fire: {
        title: 'Un feu sort de devant Hachem',
        narration:
          'Un feu sort de devant Hachem et consume les offrandes sur l’autel. Tout le peuple le voit, pousse des cris de joie et tombe face contre terre. La nuée couvre l’Ohel Moëd, et la gloire d’Hachem remplit le Michkan.',
      },
    },
  },
  nadav_avihu_silence: {
    title: 'Nadav et Avihou et le silence d’Aharon',
    sourceBadge: 'Vayikra 10:1–11 · Zéva’him 115b',
    scenes: {
      nadav_pans: {
        title: 'Une offrande d’encens qui n’avait pas été ordonnée',
        narration:
          'C’est encore le huitième jour, et le feu venu de devant Hachem vient tout juste de consumer les offrandes. Nadav et Avihou, fils d’Aharon, prennent chacun un encensoir, y mettent du feu et de la Ketoret, puis s’approchent de l’Ohel Moëd. Ils présentent devant Hachem un feu étranger qu’Il ne leur avait pas ordonné.',
      },
      nadav_fire: {
        title: '« C’est par ceux qui Me sont proches que Je serai sanctifié »',
        narration:
          'Un feu sort de devant Hachem, et Nadav et Avihou meurent devant Hachem. Moché se tourne vers Aharon : « Voilà ce qu’Hachem a déclaré : C’est par ceux qui Me sont proches que Je serai sanctifié, et devant tout le peuple Je serai honoré. » Il dit ainsi à son frère que la Maison a été sanctifiée par les plus proches d’Hachem.',
      },
      nadav_aharon_still: {
        title: 'Vayidom Aharon — « Et Aharon garda le silence »',
        narration:
          'Aharon garde le silence et accepte le décret d’Hachem. ‘Hazal enseignent qu’il fut récompensé de son silence : Hachem s’adressa à lui seul et lui transmit le commandement interdisant aux Kohanim de servir après avoir bu du vin. Elazar et Itamar, ses fils survivants, se tiennent derrière lui.',
      },
      nadav_mishael: {
        title: 'Michaël et Eltsafan emportent leurs cousins',
        narration:
          'Moché appelle Michaël et Eltsafan, fils d’Ouziel, oncle d’Aharon. Ces Léviim emportent Nadav et Avihou hors du camp dans leurs tuniques de lin, que le feu n’avait pas brûlées. Moché déclare : « Vos frères, toute la maison d’Israël, pleureront l’embrasement qu’Hachem a allumé. »',
      },
    },
  },
  mishkan_nesiim: {
    title: 'Les douze Nessiim et les six chariots couverts',
    sourceBadge: 'Bamidbar 7:1–89',
    scenes: {
      nesiim_wagons: {
        title: 'Six chariots couverts arrivent au Michkan',
        narration:
          'En ce même premier jour de Nissan où le Michkan est érigé, inaugurant douze jours de dédicace jusqu’au 12 Nissan, les douze Nessiim apportent six chariots couverts et douze bœufs : un chariot pour deux Nessiim et un bœuf pour chacun. Comme ils avaient trop tardé à contribuer à la construction du Michkan, ils se hâtent désormais d’être les premiers.',
      },
      nesiim_leviyim: {
        title: 'Gershon, Merari et Kéhat reçoivent leur mission',
        narration:
          'Moché remet deux chariots à la famille de Gershon pour les tentures, et quatre à la famille de Merari pour les planches, les piliers et les socles. La famille de Kéhat n’en reçoit aucun : ses membres portent l’Aron et les autres ustensiles sacrés sur leurs épaules.',
      },
      nesiim_nachshon: {
        title: 'Na’hchon ben Aminadav apporte la première offrande',
        narration:
          'Un Nassi vient chaque jour pendant douze jours. Le premier jour, Na’hchon ben Aminadav, de Yéhouda, apporte un plat d’argent et un bassin d’argent, tous deux remplis de fleur de farine pétrie d’huile, ainsi qu’une cuillère d’or pleine de Ketoret. Chaque Nassi après lui apporte exactement le même présent.',
      },
      nesiim_voice: {
        title: 'La Voix qui s’élève d’entre les deux Kérouvim',
        narration:
          'Après les offrandes des Nessiim, la Torah relate comment Moché entrait dans l’Ohel Moëd, se tenant à l’extérieur de la Parokheth, pour parler avec Hachem. Il entendait la Voix lui parler du haut de la Kaporet recouvrant l’Aron, d’entre les deux Kérouvim.',
      },
    },
  },
  eldad_meidad_elders: {
    title: 'Eldad, Méidad et les soixante-dix anciens à l’Ohel Moëd',
    sourceBadge: 'Bamidbar 11:16–30 · Sanhédrin 17a',
    scenes: {
      eldad_seventy_gather: {
        title: 'Soixante-dix anciens autour de la Tente',
        narration:
          'Moché a confié à Hachem qu’il ne peut porter seul tout le peuple. Hachem lui demande de réunir soixante-dix anciens qui partageront le fardeau avec lui. Moché les amène à l’Ohel Moëd et les dispose autour de la Tente.',
      },
      eldad_cloud_prophecy: {
        title: 'Une lampe en allume une autre',
        narration:
          'Hachem descend dans la Nuée et parle à Moché. Il place une part de l’esprit qui repose sur Moché sur les soixante-dix anciens, et ils prophétisent (velo yassafou). Rachi compare Moché à une lampe à partir de laquelle on allume d’autres lampes : sa propre lumière n’en est nullement diminuée.',
      },
      eldad_camp_report: {
        title: 'Deux prophètes à l’intérieur du camp',
        narration:
          'Eldad et Méidad sont restés dans le camp. La Guémara enseigne qu’ils se jugeaient indignes d’une telle grandeur. Les voilà pourtant qui y prophétisent, et un jeune homme court l’annoncer à Moché. Yehochoua bin Noun, serviteur de Moché, s’écrie : « Mon seigneur Moché, empêche-les ! »',
      },
      eldad_moshe_humility: {
        title: '« Puisse tout le peuple être prophète »',
        narration:
          'Moché répond à Yehochoua : « Es-tu jaloux pour moi ? Puisse tout le peuple d’Hachem être composé de prophètes, et qu’Hachem pose Son esprit sur eux ! » Il se réjouit que d’autres aient reçu la prophétie. Puis Moché et les anciens retournent au camp.',
      },
    },
  },
  miriam_ohel_moed: {
    title: 'Miriam, Aharon et Moché convoqués à l’Ohel Moëd',
    sourceBadge: 'Bamidbar 12:1–15 · Sota 9b',
    scenes: {
      miriam_sudden_call: {
        title: '« Sortez tous les trois »',
        narration:
          'Miriam et Aharon ont parlé au sujet de Moché, et Hachem l’a entendu. La Torah témoigne que Moché était très humble, plus que tout homme sur la terre. Soudain, Hachem leur ordonne à tous les trois de sortir vers l’Ohel Moëd, et ils s’y rendent.',
      },
      miriam_pillar_cloud: {
        title: 'La colonne de nuée à l’entrée',
        narration:
          'Hachem descend dans une colonne de nuée à l’entrée de la Tente et appelle Aharon et Miriam à s’avancer. Les autres prophètes reçoivent une vision ou un songe. « Il n’en va pas ainsi de Mon serviteur Moché, déclare Hachem. Dans toute Ma maison il est digne de confiance. Je lui parle bouche à bouche. »',
      },
      miriam_keil_na: {
        title: '« De grâce, Kél, guéris-la maintenant »',
        narration:
          'La nuée quitte la Tente, et Miriam est frappée de tsaraat. Aharon supplie Moché en faveur de leur sœur. Moché crie alors vers Hachem en cinq mots brefs : « Kél na réfa na la » — de grâce, Kél, guéris-la maintenant ! La Guémara apprend de lui qu’une prière peut être très courte.',
      },
      miriam_seven_days: {
        title: 'Tout Israël attend Miriam',
        narration:
          'Miriam demeure hors du camp pendant sept jours, et tout le peuple ne lève pas le camp avant son retour. La Michna explique pourquoi elle reçoit cet honneur : elle avait jadis attendu au bord du fleuve pour veiller sur son petit frère Moché ; à présent, tout Israël l’attend.',
      },
    },
  },
  korach_censers: {
    title: 'Les 250 encensoirs de Kora’h et Aharon arrêtant l’épidémie',
    sourceBadge: 'Bamidbar 16–17 · Sanhédrin 110a',
    scenes: {
      korach_250_censers: {
        title: '« Chacun son encensoir » — 250 brûle-parfums à l’Ohel Moëd',
        narration:
          'Kora’h a rassemblé le peuple contre Moché et Aharon et conteste la Kéhouna. Au matin, deux cent cinquante hommes se tiennent à l’entrée de l’Ohel Moëd, chacun tenant du feu et de la Ketoret dans son encensoir de bronze, et Aharon se tient avec le sien. Hachem va montrer qui Il a choisi.',
      },
      korach_bronze_plating: {
        title: 'Les encensoirs deviennent le revêtement de l’Autel',
        narration:
          'Un feu venu d’Hachem a consumé les deux cent cinquante hommes, et leurs encensoirs sont devenus saints. Hachem ordonne à Elazar, fils d’Aharon, de les recueillir. Ils sont martelés en fines plaques pour recouvrir le Mizbéa’h de bronze, en signe que seuls les descendants d’Aharon peuvent offrir la Ketoret devant Hachem.',
      },
      korach_aharon_runs: {
        title: 'Aharon se dresse entre les vivants et les morts',
        narration:
          'Le peuple murmure de nouveau, et une épidémie éclate parmi eux. Moché dit à Aharon de prendre un encensoir garni de braises du Mizbéa’h, d’y déposer de la Ketoret et de courir vers la foule. Aharon s’élance au milieu de l’assemblée et se tient entre les morts et les vivants : le fléau s’arrête aussitôt.',
      },
      korach_peace_returns: {
        title: 'Aharon retourne auprès de Moché',
        narration:
          'L’épidémie a cessé, et Aharon revient vers Moché à l’entrée de l’Ohel Moëd. La Ketoret même que le peuple avait redoutée vient de le sauver. ‘Hazal enseignent que quiconque entretient une discorde transgresse l’injonction : « Il ne sera pas comme Kora’h et sa troupe. »',
      },
    },
  },
  mateh_aharon: {
    title: 'Le bâton d’amandier fleuri d’Aharon',
    sourceBadge: 'Bamidbar 17:16–26 · Yoma 52b',
    scenes: {
      mateh_twelve_staves: {
        title: 'Douze bâtons devant l’Aron',
        narration:
          'Hachem ordonne à Moché de prendre un bâton du prince de chaque tribu et d’y inscrire son nom, avec le nom d’Aharon sur celui de Lévi. Moché les dépose devant Hachem dans l’Ohel HaÉdouth. Il place le bâton d’Aharon au milieu, afin que personne ne prétende qu’il a fleuri parce qu’il se trouvait plus proche.',
      },
      mateh_blossoms: {
        title: 'Fleurs, bourgeons et amandes mûres',
        narration:
          'Le lendemain, Moché entre dans l’Ohel HaÉdouth : le bâton d’Aharon a fleuri. En une seule nuit, il a donné des fleurs, formé des bourgeons et porté des amandes mûres. Rachi explique pourquoi des amandes : l’amandier fleurit avant tous les autres arbres fruitiers, et Hachem répond promptement à qui conteste la Kéhouna.',
      },
      mateh_princes_behold: {
        title: 'Chaque prince reprend son propre bâton',
        narration:
          'Moché apporte tous les bâtons de devant Hachem au peuple d’Israël. Tous constatent que onze tribus n’ont que du bois nu tandis que le bâton d’Aharon est couvert de fleurs et d’amandes. Chaque prince reconnaît son propre bâton et le reprend.',
      },
      mateh_eternal_keepsake: {
        title: 'Conservé comme signe devant l’Aron',
        narration:
          'Hachem demande à Moché de replacer le bâton d’Aharon devant l’Aron (HaÉdouth), afin qu’il soit conservé comme signe. La Guémara énumère ce qui se trouvait auprès de l’Aron : la jarre de manne, la fiole de Chémen HaMich’ha, et le bâton d’Aharon avec ses amandes et ses fleurs. Plus tard, tous furent dissimulés ensemble avec l’Aron.',
      },
    },
  },
  tzelofchad_daughters: {
    title: 'Les filles de Tselof’had à l’Ohel Moëd',
    sourceBadge: 'Bamidbar 27:1–11 · Bava Batra 119a–b',
    scenes: {
      tzelofchad_five_sisters: {
        title: 'Cinq sœurs s’avancent',
        narration:
          'C’est la quarantième année dans le désert, et le Pays va bientôt être partagé. Ma’hla, Noa, ‘Hogla, Milka et Tirtsa, filles de Tselof’had, s’avancent. Elles se tiennent devant Moché, Elazar HaKohen, les Nessiim et toute l’assemblée.',
      },
      tzelofchad_plea: {
        title: '« Donnez-nous une part »',
        narration:
          'Les sœurs déclarent : « Pourquoi le nom de notre père disparaîtrait-il de sa famille parce qu’il n’a pas eu de fils ? Donnez-nous une part parmi les frères de notre père. » La Guémara les loue comme sages, érudites et justes. Rachi ajoute qu’elles chérissaient la Terre d’Israël, tout comme leur ancêtre Yossef.',
      },
      tzelofchad_before_hashem: {
        title: '« Les filles de Tselof’had parlent avec justesse »',
        narration:
          'Moché ne tranche pas la question lui-même. Il la porte devant Hachem à l’Ohel Moëd. Hachem répond : « Les filles de Tselof’had parlent avec justesse. Donnez-leur une possession parmi les frères de leur père et transmettez-leur l’héritage de leur père. »',
      },
      tzelofchad_eternal_law: {
        title: 'Une loi écrite par leur mérite',
        narration:
          'Moché enseigne au peuple la loi sur l’héritage : lorsqu’un homme ne laisse pas de fils, sa fille hérite. La Guémara souligne que ce passage aurait dû être écrit par l’intermédiaire de Moché. Les filles de Tselof’had ont mérité qu’il soit transmis grâce à elles.',
      },
    },
  },
  yehoshua_shiloh_lots: {
    title: 'Yehochoua et Elazar partagent Erets Israël à Chilo',
    sourceBadge: 'Yehochoua 18:1–10 · Bava Batra 122a',
    scenes: {
      yehoshua_erects_shiloh: {
        title: 'L’Ohel Moëd s’élève à Chilo',
        narration:
          'Tout Israël se rassemble à Chilo et y dresse l’Ohel Moëd. Sept tribus n’ont pas encore reçu leur part. Yehochoua leur demande combien de temps elles tarderont encore, et leur ordonne de choisir trois hommes par tribu pour parcourir le Pays et en dresser le relevé.',
      },
      yehoshua_survey_scrolls: {
        title: 'Le Pays consigné sur un rouleau',
        narration:
          'Les hommes parcourent le Pays et inscrivent ses villes sur un rouleau, réparties en sept lots. À raison de trois envoyés pour chacune des sept tribus, ils sont vingt et un. Ils reviennent vers Yehochoua au camp de Chilo et déposent le rouleau devant lui.',
      },
      yehoshua_urim_lots: {
        title: 'Les sorts et les Ourim VéToumim',
        narration:
          'Yehochoua tire les sorts pour les tribus devant Hachem. La Guémara décrit le partage du Pays : Elazar porte les Ourim VéToumim, et deux urnes se trouvent devant lui, l’une pour les tribus et l’autre pour les territoires. Il annonce par roua’h hakodech chaque tribu et son lot, puis les mêmes sorts montent exactement dans sa main.',
      },
      yehoshua_tribes_inherit: {
        title: 'Sept tribus reçoivent leur héritage',
        narration:
          'Binyamin, Chimon, Zévouloun, Yissakhar, Acher, Naftali et Dan reçoivent leurs parts. Elazar HaKohen, Yehochoua et les chefs des tribus achèvent le partage par tirage au sort à Chilo, devant Hachem, à l’entrée de l’Ohel Moëd.',
      },
    },
  },
  shmuel_shiloh_call: {
    title: 'Chmouel entend l’appel d’Hachem à Chilo',
    sourceBadge: 'Chmouel I 3:1–21 · Kiddouchin 78b',
    scenes: {
      shmuel_lamp: {
        title: 'Avant que la lampe de D.ieu ne s’éteigne',
        narration:
          'La nuit enveloppe Chilo, et la parole d’Hachem est rare en ces jours-là. Les lampes de la Ménora brûlent encore dans le Héikhal, où se trouve l’Aron. Le jeune Chmouel repose à sa place à l’extérieur, dans la cour des Léviim, car il est interdit de s’asseoir ou de s’allonger dans le Héikhal.',
      },
      shmuel_three_calls: {
        title: '« Me voici, car vous m’avez appelé »',
        narration:
          'Hachem appelle Chmouel. Pensant qu’il s’agit d’Éli, l’enfant court vers lui et dit : « Me voici, car vous m’avez appelé. » Éli répond : « Je n’ai pas appelé. Retourne te coucher. » Cela se produit trois fois, puis Éli comprend que c’est Hachem qui appelle le garçon.',
      },
      shmuel_hineni: {
        title: '« Parle, Hachem, car Ton serviteur écoute »',
        narration:
          'Éli apprend à Chmouel à répondre : « Parle, Hachem, car Ton serviteur écoute. » L’appel retentit de nouveau : « Chmouel, Chmouel ! » — répété avec tendresse, comme le note Rachi — et il répond : « Parle, car Ton serviteur écoute. » Il reçoit une prophétie sévère sur la maison d’Éli. Au matin, il rapporte tout à Éli, qui déclare : « C’est Hachem ; qu’Il fasse ce qui est bon à Ses yeux. »',
      },
      shmuel_prophet: {
        title: 'De Dan jusqu’à Béer-Chéva',
        narration:
          'Chmouel grandit, Hachem est avec lui, et aucune de ses paroles ne reste sans effet. Tout Israël, de Dan à Béer-Chéva, sait qu’il est un prophète fidèle d’Hachem. Hachem se révèle de nouveau à Chilo, et la parole de Chmouel parvient à tout Israël.',
      },
    },
  },
  shiloh_aron_capture: {
    title: 'La capture de l’Aron et la chute d’Éli à Chilo',
    sourceBadge: 'Chmouel I 4:1–18 · Zéva’him 118b',
    scenes: {
      shiloh_aron_taken: {
        title: 'L’Aron est emporté hors de Chilo',
        narration:
          'Après une défaite à Even HaÉzer, les anciens d’Israël disent : « Prenons l’Aron de l’alliance d’Hachem de Chilo, afin qu’il vienne parmi nous et nous sauve. » L’Aron recouvert est porté sur ses barres à travers la cour. ‘Hofni et Pin’has, les fils d’Éli, l’accompagnent.',
      },
      shiloh_eli_waits: {
        title: 'Éli attend au bord du chemin',
        narration:
          'Éli HaKohen est âgé de quatre-vingt-dix-huit ans et ses yeux ne voient plus. Il est assis sur son siège au bord de la route, près de la porte, attendant des nouvelles du combat, « car son cœur tremblait pour l’Aron d’Hachem ».',
      },
      shiloh_runner_news: {
        title: 'Le messager revenu du combat',
        narration:
          'Un homme de Binyamin accourt de la bataille et atteint Chilo le jour même, les vêtements déchirés et la tête couverte de terre. Il annonce à Éli qu’Israël a fui, que ‘Hofni et Pin’has sont morts et que l’Aron a été capturé. À la mention de l’Aron, Éli tombe de son siège et rend l’âme. Il avait jugé Israël pendant quarante ans.',
      },
      shiloh_quiet_stone: {
        title: 'Chilo retombe dans le silence',
        narration:
          'Le Michkan se dressa à Chilo pendant 369 ans, avec des murs de pierre surmontés des Yérioth tissées. Après la mort d’Éli, Chilo fut détruit et le Michkan fut transféré à Nov. Plus tard, Yirmiyahou invitera le peuple à regarder Chilo et à retenir cette leçon : un lieu saint ne protège pas ceux qui refusent de s’amender. « Amendez vos voies et vos actes. »',
      },
    },
  },
  david_nov_lechem: {
    title: 'David et le Lé’hem HaPanim d’A’himélekh à Nov',
    sourceBadge: 'Chmouel I 21:2–11 · Mena’hoth 95b–96a',
    scenes: {
      nov_david_arrives: {
        title: 'David arrive seul à Nov',
        narration:
          'Après Chilo, le Michkan demeura sous forme de sanctuaire de tente à Nov, ville des Kohanim. Fuyant le roi Chaoul, David y parvient seul et affamé. A’himélekh HaKohen sort tout tremblant à sa rencontre : « Pourquoi êtes-vous seul ? »',
      },
      nov_warm_loaves: {
        title: 'Un pain encore chaud après une semaine',
        narration:
          'Chaque Chabbath, les douze pains du Lé’hem HaPanim sont retirés du Choul’han d’or, et des pains frais les remplacent aussitôt. Par un miracle, les anciens pains sont encore aussi chauds qu’au jour où ils ont été disposés. C’est un pain saint, réservé aux seuls Kohanim.',
      },
      nov_pikuach_nefesh: {
        title: 'Cinq pains pour sauver une vie',
        narration:
          'David demande cinq pains, mais il n’y a pas d’autre pain que le Lé’hem HaPanim. La Guémara explique que la faim mettait la vie de David en danger. Le pikoua’h néfech — sauver une vie — l’emporte sur l’interdit : A’himélekh lui donne donc le pain sacré.',
      },
      nov_sword_ephod: {
        title: '« Il n’y en a pas de pareille ; donnez-la-moi »',
        narration:
          'David demande s’il se trouve là une lance ou une épée. A’himélekh répond que l’épée de Goliath, terrassé par David dans la vallée d’Éla, y est conservée, enveloppée d’un linge derrière l’Éphod. David s’écrie : « Il n’y en a pas de pareille ; donnez-la-moi. » Il la prend et poursuit sa fuite ce jour-là.',
      },
    },
  },
  shlomo_givon_dream: {
    title: 'Le songe de sagesse de Chélomo à Guivon',
    sourceBadge: 'Mélakhim I 3:4–15 · Divré HaYamim II 1:3–13',
    scenes: {
      givon_thousand_olos: {
        title: 'Mille Oloth sur la grande Bama',
        narration:
          'Le jeune roi Chélomo monte à la grande Bama de Guivon, dans les collines près de Jérusalem. L’Ohel Moëd fabriqué par Moché et l’autel de bronze œuvre de Betsalel s’y trouvent. Chélomo offre mille Oloth sur l’autel.',
      },
      givon_lev_shomea: {
        title: '« Demande ce que Je dois te donner »',
        narration:
          'Cette nuit-là, Hachem apparaît en songe à Chélomo et lui dit : « Demande ce que Je dois te donner. » Chélomo ne réclame ni une longue vie, ni la richesse, ni la victoire sur ses ennemis. Il demande un « lev choméa », un cœur qui comprend, pour juger le peuple et discerner le bien du mal.',
      },
      givon_wisdom_granted: {
        title: 'La sagesse, et aussi ce qu’il n’avait pas demandé',
        narration:
          'La requête de Chélomo plaît aux yeux d’Hachem. Hachem lui accorde un cœur sage et avisé, sans égal avant lui ni après lui. Il lui octroie en outre ce qu’il n’avait pas demandé : richesse et honneur. Une longue vie lui est également promise, s’il marche dans les voies d’Hachem comme David, son père.',
      },
      givon_dawn_builder: {
        title: 'Chélomo s’éveille, prêt à bâtir',
        narration:
          'Chélomo s’éveille et comprend que ce songe était véritable. Il retourne à Jérusalem et se tient devant l’Aron d’Hachem que David y avait fait monter. Il offre des Oloth et des Chélamim et donne un festin pour tous ses serviteurs. En la quatrième année de son règne, il entreprendra la construction de la Maison d’Hachem.',
      },
    },
  },
  david_aron_jerusalem: {
    title: 'Le roi David fait monter l’Aron à Jérusalem',
    sourceBadge: 'Chmouel II 6:12–19 · Divré HaYamim I 15–16 · Sota 35a–b',
    scenes: {
      david_levite_shoulders: {
        title: 'Sur leurs épaules, par les barres',
        narration:
          'La première fois, l’Aron avait été posé sur un chariot tiré par des bœufs, et Ouzza était mort pour l’avoir saisi. David rassemble à présent les Kohanim et les Léviim et leur demande de se préparer. Vêtus de lin blanc, les Léviim soulèvent l’Aron par ses Badim et le portent sur leurs épaules, comme Moché l’a ordonné.',
      },
      david_six_paces: {
        title: 'Une offrande tous les six pas',
        narration:
          'Lorsque les porteurs ont franchi six pas, David sacrifie un bœuf et un veau gras. Dans la Guémara, Rav ‘Hisda explique qu’il en fut ainsi tous les six pas tout au long du chemin. Les Kohanim sonnent des trompettes, tandis que les Léviim font retentir chofaroth et cymbales et jouent des harpes et des lyres.',
      },
      david_linen_dance: {
        title: 'David danse de toutes ses forces',
        narration:
          'Le roi David porte un simple éphod de lin. Il bondit et danse devant Hachem de toutes ses forces, sans se soucier de sa propre dignité royale. Tout Israël fait monter l’Aron au milieu des cris de joie et du son du chofar.',
      },
      david_tent_zion: {
        title: 'L’Aron repose dans la tente de David',
        narration:
          'L’Aron est déposé à sa place dans la tente que David a dressée pour lui dans la Cité de David. David présente des offrandes et bénit le peuple au Nom d’Hachem. Il distribue à chaque homme et chaque femme un pain, un echpar et une achicha — que la Guémara explique comme une portion de viande et un gâteau de fleur de farine.',
      },
    },
  },
  david_aravnah: {
    title: 'Le roi David achète le Goren Aravna',
    sourceBadge: 'Chmouel II 24:18–25 · Divré HaYamim I 21:18–22:1',
    scenes: {
      aravnah_floor: {
        title: 'Le roi David monte vers l’aire de battage',
        narration:
          'Une épidémie a frappé Israël après le recensement du peuple. Gad HaNavi enjoint au roi David de bâtir un autel sur l’aire de battage d’Aravna le Jébuséen. Aravna bat son blé sur le Har HaMoria lorsqu’il aperçoit le roi qui approche ; il se prosterne alors jusqu’à terre.',
      },
      aravnah_purchase: {
        title: '« Je n’offrirai pas de sacrifices qui ne m’aient rien coûté »',
        narration:
          'Aravna propose d’offrir l’aire, les bœufs et le bois en présent. David insiste pour en payer le plein prix. Chmouel mentionne cinquante chékels d’argent et Divré HaYamim six cents chékels d’or. La Guémara concilie les textes en expliquant qu’il recueillit cinquante chékels de chacune des douze tribus.',
      },
      aravnah_fire: {
        title: 'Un feu venu du Ciel répond à David',
        narration:
          'David érige un autel, présente des offrandes et invoque Hachem. Un feu descendu du Ciel lui répond sur l’autel, et la peste s’arrête. David proclame : « Voici la Maison d’Hachem, et voici l’autel pour les offrandes d’Israël. »',
      },
      aravnah_temple: {
        title: 'En ce lieu, Chélomo bâtit la Maison',
        narration:
          'Chélomo édifie le Premier Beith HaMikdach sur le Har HaMoria, à l’endroit préparé par son père David. L’emplacement de l’autel ne change jamais. C’est ici qu’Avraham lia Yits’hak, et ici que Noa’h, Kayin, Hevel et Adam présentèrent leurs offrandes.',
      },
    },
  },
  shmuel_david_blueprint: {
    title: 'Chmouel et David : le plan prophétique du Sanctuaire',
    sourceBadge: 'Zéva’him 54b · Divré HaYamim I 28:11–19 · Rachi Zéva’him 54b',
    scenes: {
      blueprint_ramah_survey: {
        title: 'Des années plus tôt, à Rama : à la recherche du Lieu',
        narration:
          'Des années avant d’être roi, David étudie avec Chmouel HaNavi à Rama, et tous deux recherchent l’emplacement du Beith HaMikdach. La Torah dit : « Tu monteras vers le lieu. » Dans le livre de Yehochoua, ils voient que la frontière dans la part de Binyamin ne fait que monter. « C’est donc là sa place. » Nous les représentons ici sur le sommet qu’ils découvrirent.',
      },
      blueprint_david_to_shlomo: {
        title: '« Tout par écrit, de la main d’Hachem »',
        narration:
          'Le roi David remet à son fils Chélomo le plan écrit de la Maison : l’Oulam, ses chambres et ses trésors, les salles intérieures et l’emplacement de la Kaporet. Le plan inclut les Kérouvim d’or, que le verset appelle la Merkava. Le Midrach évoque une Méguilat Beith HaMikdach transmise de Moché à Yehochoua, aux anciens et aux prophètes, puis à David qui la confia à Chélomo.',
      },
      blueprint_golden_outline: {
        title: 'Les mesures de la Maison s’élèvent en or',
        narration:
          'Des lignes d’or s’élèvent au-dessus de la pierre nue pour illustrer ce que décrit le plan. La Maison mesure soixante coudées de long sur vingt de large : quarante pour le Héikhal et vingt pour le Dévir. L’Oulam se dresse devant elle, et le Mizbéa’h dans la cour. David et Chélomo passent en revue chaque mesure. Ces tracés sont notre illustration : rien n’est encore bâti.',
      },
      blueprint_chazak_vematz: {
        title: '« Sois fort et courageux, et agis »',
        narration:
          'Devant les chefs d’Israël, le roi David bénit son jeune fils : « Sois fort et courageux, et agis. Ne crains pas et ne t’effraie pas, car Hachem est avec toi. » Hachem ne le quittera pas avant l’achèvement complet de l’œuvre de la Maison d’Hachem. Le soleil se lève sur le Har HaMoria, où Chélomo va bâtir.',
      },
    },
  },
  rishon_shamir_build: {
    title: 'La construction du Premier Temple grâce au Chamir',
    sourceBadge: 'Mélakhim I 6:1–38 · Guittin 68a · Sota 48b',
    scenes: {
      shamir_silence: {
        title: 'Aucun outil de fer ne se fait entendre dans la Maison',
        narration:
          'En la quatrième année de son règne, le roi Chélomo commence à bâtir la Maison d’Hachem. Des pierres entières arrivent déjà prêtes, et les bâtisseurs les mettent en place avec des cordes et des rouleaux de bois. Ni marteau, ni hache, ni aucun outil de fer n’est entendu dans la Maison pendant sa construction.',
      },
      shamir_cleave: {
        title: 'Le Chamir fend les grandes pierres',
        narration:
          'Chélomo demande aux Sages comment tailler la pierre sans fer. Ils lui parlent du Chamir, créature de la taille d’un grain d’orge que Moché utilisa pour les pierres de l’Éphod. On le conserve dans des touffes de laine à l’intérieur d’un tube de plomb garni de son d’orge. Rabbi Yehouda enseigne que les pierres de la Maison furent taillées grâce à lui. Rabbi Né’hemya estime qu’elles furent façonnées dehors avec des scies de fer puis introduites.',
      },
      shamir_gold_cedar: {
        title: 'Le cèdre revêtu d’or',
        narration:
          'À l’intérieur du Héikhal, les murs de pierre sont lambrissés de cèdre jusqu’à ce qu’aucune pierre n’apparaisse. Les artisans recouvrent ensuite le cèdre de feuilles d’or afin qu’il ne reste aucun bois nu. La salle dorée achevée illustre ici l’ouvrage, avec les dix Ménoroth d’or et les dix Choul’hanoth d’or placés aux côtés de ceux que fabriqua Moché.',
      },
      shamir_covenant: {
        title: '« Si tu marches dans Mes statuts »',
        narration:
          'Durant la construction, la parole d’Hachem est adressée à Chélomo : « Si tu marches dans Mes statuts… Je résiderai au milieu des enfants d’Israël. » Après sept ans, la Maison se dresse achevée : soixante coudées de long, vingt de large et trente de haut. Cette scène représente le roi rendant grâce devant Yakhin et Boaz au terme des travaux.',
      },
    },
  },
  parashas_hamelech_torah: {
    title: 'Parachat HaMélekh et le Séfer Torah du roi',
    sourceBadge: 'Dévarim 17:18–20 · Sanhédrin 21b–22a · Rambam, Mélakhim 3:1',
    scenes: {
      melech_copying_scroll: {
        title: 'Le roi écrit un Séfer Torah qui lui est propre',
        narration:
          '« Lorsqu’il s’assiéra sur le trône de son royaume, il écrira pour lui-même cette copie de la Torah. » Un nouveau roi écrit un Séfer Torah pour lui-même, même si ses pères lui en ont laissé un. Des scribes travaillent à ses côtés. Son rouleau est corrigé d’après le Séfer Torah de l’Azara, sous l’autorité du Beith Din des soixante et onze. La scène est représentée ici dans l’Ezrat Israël.',
      },
      melech_arm_torah: {
        title: 'Un petit rouleau au bras du roi',
        narration:
          'La Guémara déduit du verset que le roi possède deux Sifré Torah. L’un demeure dans son trésor. L’autre sort et entre avec lui. Il le dispose comme une amulette suspendue à son bras, conformément au verset : « Je place Hachem constamment devant moi. »',
      },
      melech_humble_reading: {
        title: '« Afin que son cœur ne s’enorgueillisse pas »',
        narration:
          'Face aux colonnes Yakhin et Boaz, le roi lit paisiblement son rouleau. Celui-ci l’accompagne lorsqu’il part en guerre, lorsqu’il siège en jugement et lorsqu’il prend ses repas ; il le lit tous les jours de sa vie. Il apprend ainsi à craindre Hachem et à observer Sa Torah, « afin que son cœur ne s’enorgueillisse pas au-dessus de ses frères ».',
      },
      melech_royal_pillar: {
        title: 'Le roi se tient près de la colonne',
        narration:
          'Dans le Beith HaMikdach, le roi dispose d’une place désignée près de la colonne. Les rois de Yéhouda s’y tiennent de génération en génération — Yoach lors de son couronnement, et Yochiyahou pour renouveler l’alliance. Ici, le roi se dresse avec son rouleau devant les anciens et le peuple. La Torah promet de longs jours au roi qui l’observe, « lui et ses fils, au milieu d’Israël ».',
      },
    },
  },
  yoshiyahu_sefer_torah: {
    title: 'Yochiyahou retrouve le Séfer Torah dans le Temple',
    sourceBadge: 'Mélakhim II 22–23 · Yoma 52b',
    scenes: {
      yoshiyahu_repairs: {
        title: 'Ils travaillent en toute fidélité',
        narration:
          'En la dix-huitième année du roi Yochiyahou, la Maison d’Hachem est restaurée. L’argent apporté par le peuple est remis aux charpentiers, aux bâtisseurs et aux maçons, qui achètent du bois et des pierres de taille. On ne leur demande aucun compte, car ils agissent en toute fidélité.',
      },
      yoshiyahu_scroll_found: {
        title: '« J’ai trouvé le Séfer Torah »',
        narration:
          'Pendant que l’on sort l’argent, ‘Hilkiahou le Kohen Gadol trouve dans la Maison le Séfer Torah transmis par Moché et l’apporte dans la cour. Il y figure l’avertissement : « Hachem vous mènera en exil, toi et ton roi. » ‘Hilkiahou déclare au scribe Chafan : « J’ai trouvé le Séfer Torah dans la Maison d’Hachem », et le lui remet.',
      },
      yoshiyahu_rends_garment: {
        title: 'Le roi déchire ses vêtements',
        narration:
          'Chafan lit le rouleau au roi Yochiyahou, représenté ici dans l’Ezrat Israël. En entendant les paroles de la Torah, le jeune roi pleure et déchire ses vêtements. Ensuite, il envoie ‘Hilkiahou, Chafan et d’autres consulter Hachem auprès de la prophétesse ‘Houlda. Elle répond que parce que son cœur s’est attendri et humilié, le malheur ne surviendra pas de son vivant.',
      },
      yoshiyahu_covenant_pillar: {
        title: 'Tout le peuple entre dans l’alliance',
        narration:
          'Le roi monte à la Maison d’Hachem avec les anciens, les Kohanim, les prophètes et tout le peuple, jeunes et vieux. Debout près de la colonne, il leur lit toutes les paroles du Livre de l’Alliance. Il promet de suivre Hachem de tout son cœur et de toute son âme, et tout le peuple s’engage dans l’alliance.',
      },
    },
  },
  yoshiyahu_aron: {
    title: 'Le roi Yochiyahou dissimule l’Aron HaBrith',
    sourceBadge: 'Divré HaYamim II 35:3 · Yoma 52b–53b',
    scenes: {
      yoshiyahu_decree: {
        title: '« Déposez le saint Aron dans la Maison que Chélomo a bâtie »',
        narration:
          'Le roi Yochiyahou lit dans la Torah qu’Israël et son roi seront emmenés en exil. Il craint que l’Aron ne soit lui aussi emporté à Bavel. Il ordonne aux Léviim : « Déposez le saint Aron dans la Maison que Chélomo a bâtie. Vous n’avez plus à le porter sur vos épaules. »',
      },
      yoshiyahu_lift: {
        title: 'L’Aron est soulevé de sous les ailes des Kérouvim',
        narration:
          'Dans le Dévir, sous les ailes des Kérouvim façonnés par Chélomo, des Kohanim purs entrent soulever l’Aron par ses barres (qui ne sont jamais retirées) et le portent jusqu’aux Léviim, selon l’ordre d’entrée au Kodesh HaKodachim. La jarre de manne, l’huile d’onction et le bâton fleuri d’Aharon sont dissimulés avec lui.',
      },
      yoshiyahu_descent: {
        title: 'Dans les galeries profondes et sinueuses',
        narration:
          'Lorsque Chélomo bâtit la Maison, il savait qu’elle serait un jour détruite. Loin sous ses fondations, il aménagea une cachette aux galeries sinueuses. Le Rambam écrit que Yochiyahou y fit cacher l’Aron. Un autre avis dans la Guémara soutient qu’il fut exilé à Bavel.',
      },
      yoshiyahu_stone: {
        title: 'L’Even HaChtiya au Second Temple',
        narration:
          'Au Second Temple, le Kodesh HaKodachim ne renferme plus d’Aron. Seule demeure l’Even HaChtiya depuis les jours des premiers prophètes, haute de trois largeurs de doigt au-dessus du sol. À Yom Kippour, le Kohen Gadol y dépose la pelle de Ketoret.',
      },
    },
  },
  yirmiyahu_gate_sermon: {
    title: 'Le sermon de Yirmiyahou à la porte du Temple (« Héikhal Hachem ! »)',
    sourceBadge: 'Yirmiyahou 7:1–15, 26:1–24',
    scenes: {
      yirmiyahu_gate_call: {
        title: '« Ne vous fiez pas à des paroles trompeuses »',
        narration:
          'Les gens franchissent la porte pour se prosterner devant Hachem. Yirmiyahou se tient au seuil et s’écrie : « Amendez vos voies et vos actes. Ne vous fiez pas à des paroles trompeuses en disant : le Temple d’Hachem, le Temple d’Hachem, le Temple d’Hachem que voici ! »',
      },
      yirmiyahu_shiloh_warning: {
        title: '« Allez donc vers Mon lieu qui était à Chilo »',
        narration:
          'Yirmiyahou plaide pour la justice entre chacun et son prochain, ainsi que pour l’étranger, l’orphelin et la veuve. Alors Hachem laissera le peuple demeurer en ce lieu. Il montre le nord : « Allez donc vers Mon lieu qui était à Chilo, où J’ai d’abord fait résider Mon Nom, et voyez ce que Je lui ai fait. »',
      },
      yirmiyahu_confronted: {
        title: 'Ils se saisissent du prophète',
        narration:
          'Au début du règne de Yéhoyakim, tandis que Yirmiyahou conclut cet avertissement dans la cour en disant que cette Maison pourrait devenir comme Chilo, les prêtres, les faux prophètes et la foule se saisissent de lui et réclament sa mort. Il répond : « Je suis entre vos mains. Mais sachez que c’est en vérité qu’Hachem m’a envoyé vers vous. »',
      },
      yirmiyahu_princes_shield: {
        title: 'A’hikam ben Chafan le protège',
        narration:
          'Les princes de Yéhouda montent jusqu’à l’entrée de la Porte Neuve, à l’extérieur du parvis intérieur, et siègent pour juger l’affaire. Ils déclarent : « Cet homme ne mérite pas la mort, car c’est au nom d’Hachem qu’il nous a parlé. » Des anciens rappellent que Mikha avait proféré un avertissement semblable et que le roi ‘Hizkiyahou ne lui fit aucun mal mais pria Hachem. A’hikam ben Chafan protège Yirmiyahou.',
      },
    },
  },
  yechezkel_shechinah_ten_stages: {
    title: 'La vision de Ye’hezkel : la Chékhina s’éloigne en dix étapes',
    sourceBadge: 'Roch Hachana 31a · Ye’hezkel 9–11 · Eikha Rabba',
    scenes: {
      shechinah_keruv_threshold: {
        title: 'De la Kaporet au seuil',
        narration:
          'À Bavel, Ye’hezkel contemple la Maison en vision prophétique, représentée ici avec ses Kérouvim. ‘Hazal enseignent que la Chékhina la quitta en dix étapes. La gloire d’Hachem s’élève d’au-dessus de la Kaporet vers le Kérouv, d’un Kérouv à l’autre, puis du Kérouv au seuil de la Maison. Elle est figurée ici uniquement par une lumière dorée.',
      },
      shechinah_altar_court: {
        title: 'Du seuil vers le parvis et l’Autel',
        narration:
          'Du seuil, la lumière gagne le parvis, « et le parvis fut rempli de l’éclat de la gloire d’Hachem ». Du parvis, elle se déplace vers l’Autel de pierre (appelé « l’autel de bronze » en Ye’hezkel 9:2, reprenant le nom de celui de Moché). À chaque étape elle s’attarde, comme dans l’attente du retour d’Israël.',
      },
      shechinah_east_gate_wall: {
        title: 'Le toit, la muraille et la Porte orientale',
        narration:
          'La Guémara poursuit : de l’Autel vers le toit, du toit vers la muraille, et de la muraille vers la ville. Ye’hezkel voit également la gloire s’arrêter à l’entrée de la porte orientale de la Maison. Étape après étape, elle s’éloigne lentement, comme quelqu’un qui répugne à partir.',
      },
      shechinah_har_hazeisim: {
        title: '« Revenez, enfants égarés ! »',
        narration:
          'La gloire d’Hachem se tient sur la montagne à l’est de la ville, le Har HaZéitim. Rabbi Yonatan enseigne que la Chékhina y attendit trois ans et demi, espérant le retour d’Israël, tandis qu’une voix céleste appelait : « Revenez, enfants égarés ! » La dixième étape se poursuit de la montagne au désert puis remonte à sa place. Plus tard, Ye’hezkel contemple la gloire revenant par l’orient vers la Troisième Maison. Puisse cela advenir bientôt, de nos jours !',
      },
    },
  },
  tzidkiyahu_escape: {
    title: 'La fuite nocturne du roi Tsidkiyahou et la Grotte de Tsidkiyahou',
    sourceBadge: 'Mélakhim II 25:3–5 · Yirmeyahou 39:2–5, 52:6–8 · Né’hémya 3:15 · Rachi 25:4',
    scenes: {
      tzidkiyahu_breach_night: {
        title: 'Nuit du neuf Tammouz — La muraille est ouverte',
        narration:
          'Le neuf Tammouz de la onzième année du roi Tsidkiyahou, la famine accable Jérusalem et la muraille extérieure est percée. Au-delà des remparts orientaux brûlent les feux de garde babyloniens sur la crête. Dans la cour du quartier royal de l’Ophel, hors du Mont du Temple, le roi Tsidkiyahou rassemble ses gardes à la tombée de la nuit pour s’échapper vers la Arava.',
      },
      tzidkiyahu_two_walls_gate: {
        title: 'La Porte entre les deux murailles, près du Jardin du Roi',
        narration:
          'À la faveur de l’obscurité, le roi Tsidkiyahou et sa suite se glissent par Chaar Bein Ha’Homotayim — la Porte entre les deux murailles, près du Gan HaMélekh, le jardin royal en terrasses à la pointe sud de la Cité de David et près du bassin de Siloé. Couvrant leurs lampes à huile en silence, ils quittent la ville assiégée.',
      },
      tzidkiyahu_cave_passage: {
        title: 'Méarat Tsidkiyahou — La grotte souterraine vers Jéricho',
        narration:
          'Rachi sur Mélakhim II 25:4 enseigne qu’une grotte souterraine s’étendait depuis la maison de Tsidkiyahou jusqu’aux plaines de Jéricho. Comme les versets ne décrivent pas son intérieur, ce passage calcaire sec éclairé aux torches est une reconstitution 3D illustrative — distincte du tunnel hydraulique de ‘Hizkiyahou (vers 701 av. n. è.) et, en contexte archéologique, de la carrière multi-époques située sous le nord de la Vieille Ville.',
      },
      tzidkiyahu_arvos_yericho: {
        title: 'Le cerf au-dessus de la grotte dans les plaines de Jéricho',
        narration:
          'Sur l’escarpement désertique des plaines de Jéricho, Rachi explique qu’Hachem fit courir un cerf à la surface, juste au-dessus de la grotte. Les soldats babyloniens le poursuivirent jusqu’à l’entrée de la grotte à l’instant même où le roi Tsidkiyahou émergeait au clair de lune, accomplissant la prophétie de Ye’hezkel — et rappelant le verset d’Eikha appliqué à Tsidkiyahou dans le second commentaire de R. Yossef Kara : « Le souffle de nos narines, l’oint d’Hachem, a été pris dans leurs fosses. »',
      },
    },
  },
  zechariah_azarah: {
    title: 'Zekharya ben Yehoyada dans l’Azara',
    sourceBadge: 'Divré HaYamim II 24:17–22 · Guittin 57b · Yerouchalmi Taanit 4:5',
    scenes: {
      zechariah_stands_high: {
        title: 'Un prophète se dresse au-dessus du peuple',
        narration:
          'Après la mort de Yehoyada HaKohen, les chefs de Yéhouda séduisent le roi Yoach, et ils délaissent la Maison d’Hachem pour des idoles. Un esprit de prophétie saisit Zekharya, fils de Yehoyada — Kohen, prophète et juge. Il se tient au-dessus du peuple et s’écrie : « Pourquoi transgressez-vous les commandements d’Hachem ? Vous ne réussirez pas ! »',
      },
      zechariah_tense_court: {
        title: 'La bonté de Yehoyada est oubliée',
        narration:
          'Le silence tombe sur le parvis. Les chefs conspirent contre Zekharya, et le roi leur donne son aval. Enfant, Yoach avait pourtant été caché dans cette Maison et couronné dans cette cour par Yehoyada, le père de Zekharya. Aujourd’hui, le roi oublie cette bonté.',
      },
      zechariah_solemn_dusk: {
        title: '« Qu’Hachem voie et demande compte »',
        narration:
          'Sur l’ordre du roi, un jour qui était à la fois Chabbath et Yom Kippour, Zekharya est tué dans le parvis de la Maison d’Hachem. Ses dernières paroles sont : « Qu’Hachem voie et demande compte. » Le soir descend sur les pierres silencieuses. Seuls une tunique sacerdotale blanche pliée et un avnet sont montrés ici.',
      },
      zechariah_teshuvah_lesson: {
        title: 'Le parvis n’oublie pas',
        narration:
          'La Guémara enseigne que le sang de Zekharya ne trouva pas le repos dans l’Azara avant la destruction du Premier Temple. Même Névouzaradan, qui le détruisit, fut bouleversé par le poids du sang innocent, ce qui l’éveilla à la téchouva : il s’enfuit et se convertit. Ce récit nous appelle à écouter la réprimande, à nous souvenir de la bonté et à revenir vers Hachem.',
      },
    },
  },
  uziyahu_ketores: {
    title: 'La Ketoret d’Ouziyahou et la tsaraat dans le Héikhal',
    sourceBadge: 'Divré HaYamim II 26:16–21 · Rachi Mélakhim II 15:5',
    scenes: {
      uziyahu_proud_approach: {
        title: 'Son cœur s’éleva d’orgueil',
        narration:
          'Le roi Ouziyahou de Yéhouda a remporté des guerres, bâti des tours et acquis une renommée lointaine. Devenu puissant, son cœur s’élève d’orgueil jusqu’à sa perte. Un encensoir à la main, il passe entre Yakhin et Boaz pour entrer dans le Héikhal brûler lui-même la Ketoret, un service réservé aux seuls Kohanim.',
      },
      uziyahu_eighty_kohanim: {
        title: 'Quatre-vingts Kohanim se dressent devant le roi',
        narration:
          'Azaryahou, le Kohen Gadol, entre à la suite du roi, accompagné de quatre-vingts vaillants Kohanim d’Hachem. Ils s’opposent à Ouziyahou et déclarent : « Ce n’est pas à vous, Ouziyahou, de brûler l’encens pour Hachem, mais aux Kohanim, fils d’Aharon, sanctifiés pour cela. Sortez du Mikdach, car vous avez commis une faute grave ! »',
      },
      uziyahu_forehead_sign: {
        title: 'La tsaraat sur le front du roi',
        narration:
          'Ouziyahou s’irrite contre les Kohanim, l’encensoir toujours à la main. Au même instant, dans la Maison d’Hachem, près de l’autel d’or de la Ketoret, la tsaraat éclate sur son front. Azaryahou et tous les Kohanim se tournent vers lui, et voici qu’il est frappé de tsaraat au front.',
      },
      uziyahu_hasty_exit: {
        title: 'Le roi se hâte de sortir',
        narration:
          'Les Kohanim pressent le roi de quitter le Mikdach, et lui-même se hâte de sortir parce qu’Hachem l’a frappé. Il demeure metsora jusqu’au jour de sa mort et vit dans une demeure isolée (Beith Ha’Hofchit), tandis que son fils Yotam dirige le peuple. Même un roi doit respecter les limites de la Kéhouna.',
      },
    },
  },
  yeshayahu_heichal_vision: {
    title: 'La vision de Yechayahou dans le Héikhal',
    sourceBadge: 'Yechayahou 6:1–8 · Yébamoth 49b',
    scenes: {
      yeshayahu_year_uziyahu: {
        title: 'En l’année de la mort du roi Ouziyahou',
        narration:
          'En l’année de la mort du roi Ouziyahou, le Héikhal apparaît à Yechayahou dans une vision prophétique. Rachi explique que c’était l’année où le roi fut frappé de tsaraat. La lumière emplit la salle dorée, et Son éclat remplit le Sanctuaire. Yechayahou se tient saisi de révérence, face à l’autel d’or et à la Parokheth.',
      },
      yeshayahu_kadosh_smoke: {
        title: '« Kadoch, Kadoch, Kadoch »',
        narration:
          'Yechayahou entend les Séraphim se proclamer l’un à l’autre : « Kadoch, Kadoch, Kadoch… toute la terre est pleine de Sa gloire. » « Les montants des seuils tremblèrent à la voix de celui qui appelait, et la Maison se remplit de fumée. » Nous évoquons cette scène uniquement par la lumière et la fumée.',
      },
      yeshayahu_glowing_coal: {
        title: 'La braise ardente prise sur l’Autel',
        narration:
          'Yechayahou s’écrie : « Je suis un homme aux lèvres impures, et je demeure parmi un peuple aux lèvres impures. » Dans la vision, une braise ardente saisie avec des pincettes sur l’autel extérieur de l’Azara (selon Rachi) s’approche et touche sa bouche, et l’on lui dit : « Ton iniquité est ôtée et ton péché est expié. » Le voilà prêt pour sa mission.',
      },
      yeshayahu_hineni: {
        title: '« Me voici ; envoyez-moi ! »',
        narration:
          'Yechayahou entend l’appel : « Qui enverrai-Je, et qui ira pour Nous ? » Il répond aussitôt : « Hinnéni, chla’héni ! » — « Me voici ; envoyez-moi ! » Autour de lui se dressent les dix Ménoroth d’or et les dix Choul’hanoth d’or réalisés par Chélomo, avec ceux de Moché entre eux.',
      },
    },
  },
  chizkiyahu_sancheriv: {
    title: '‘Hizkiyahou déploie la lettre de Sanchériv devant Hachem',
    sourceBadge: 'Mélakhim II 19 · Yechayahou 37 · Sanhédrin 94a–95b · Pessa’him 117a',
    scenes: {
      chizkiyahu_scroll: {
        title: 'Le roi ‘Hizkiyahou monte à la Maison d’Hachem',
        narration:
          'Sanchériv, roi d’Achour, s’est emparé des villes fortifiées de Yéhouda et menace maintenant Jérusalem. Ses messagers remettent au roi ‘Hizkiyahou une lettre moqueuse : « Que ton D.ieu en qui tu te confies ne te trompe pas. » ‘Hizkiyahou la lit, déchire ses vêtements, revêt un sac et monte à la Maison d’Hachem avec la lettre en main.',
      },
      chizkiyahu_spread_letter: {
        title: 'Il déploie la lettre devant Hachem',
        narration:
          '‘Hizkiyahou étend la lettre devant Hachem et prie : « Incline Ton oreille, Hachem, et écoute. Ouvre Tes yeux, Hachem, et vois. Et maintenant, Hachem notre D.ieu, sauve-nous de sa main, afin que tous les royaumes de la terre sachent que Toi seul es Hachem. »',
      },
      chizkiyahu_yeshayahu: {
        title: 'La réponse transmise par Yechayahou',
        narration:
          'La réponse d’Hachem parvient à ‘Hizkiyahou par le prophète Yechayahou ben Amots : le roi d’Achour « n’entrera pas dans cette ville et n’y décochera aucune flèche. Je protégerai cette ville pour la sauver, à cause de Moi et à cause de David Mon serviteur. »',
      },
      chizkiyahu_deliverance: {
        title: 'Jérusalem est sauvée en une seule nuit',
        narration:
          'La nuit de Pessa’h, « un ange d’Hachem sortit et frappa le camp d’Achour », et au matin le siège est levé. Sanchériv regagne Ninive. La Guémara compte ‘Hizkiyahou et ses compagnons parmi ceux qui récitèrent le Hallel lorsque Sanchériv se dressa contre eux. Le peuple se réunit dans l’Ezrat Israël et rend grâce.',
      },
    },
  },
  chizkiyahu_great_pesach: {
    title: 'Le grand Pessa’h de ‘Hizkiyahou et la purification du Temple',
    sourceBadge: 'Divré HaYamim II 29–30 · Sanhédrin 12a–b',
    scenes: {
      chizkiyahu_open_doors: {
        title: 'Les portes sont rouvertes',
        narration:
          'Le roi A’haz avait fermé les portes de la Maison d’Hachem. Dès le premier mois de la première année de son règne, son fils ‘Hizkiyahou les rouvre et les répare. Il rassemble les Kohanim et les Léviim et leur dit : « Sanctifiez-vous maintenant, et sanctifiez la Maison d’Hachem. »',
      },
      chizkiyahu_cleanse_house: {
        title: 'Seize jours de purification',
        narration:
          'Le travail dure seize jours. Les Kohanim pénètrent dans la Maison pour la purifier et sortent tout ce qui est impur dans la cour, puis les Léviim l’emportent jusqu’au Na’hal Kidron. Ils purifient l’Autel, le Choul’han et tous leurs ustensiles, et rétablissent ceux qu’A’haz avait délaissés. La scène se déroule près du Yam chel Chélomo.',
      },
      chizkiyahu_runners_iyar: {
        title: 'Des lettres envoyées à tout Israël',
        narration:
          'Un nombre insuffisant de Kohanim se sont sanctifiés, et le peuple ne s’est pas encore réuni. Le roi et l’assemblée décident alors de célébrer Pessa’h au deuxième mois. La Guémara débat de la manière dont ‘Hizkiyahou intercalait l’année cette fois-là. Des courriers portent ses lettres de Béer-Chéva à Dan : « Revenez à Hachem ! » Certains se moquent d’eux, mais d’autres s’humilient et montent à Jérusalem.',
      },
      chizkiyahu_fourteen_days: {
        title: 'Sept jours en deviennent quatorze',
        narration:
          'Pendant sept jours, le peuple célèbre la fête dans une grande allégresse. Les Léviim jouent de la harpe, de la lyre et des cymbales sur le Doukhan, et les Kohanim sonnent des trompettes. Puis toute l’assemblée décide de prolonger la fête de sept autres jours. « Il y eut une grande joie à Jérusalem, car depuis les jours de Chélomo rien de semblable n’avait eu lieu à Jérusalem. »',
      },
    },
  },
  ezra_foundation: {
    title: 'Pleurs et cris de joie aux fondations du Second Temple',
    sourceBadge: 'Ezra 3:1–13 · ‘Hagaï 2:1–9',
    scenes: {
      ezra_altar: {
        title: 'L’Autel est rebâti sur son emplacement',
        narration:
          'En Tichri, ceux qui reviennent de Bavel se rassemblent à Jérusalem comme un seul homme. Yehochoua ben Yehotsadak le Kohen Gadol, appelé Yéchoua dans Ezra, et Zeroubavel rebâtissent l’autel à son emplacement exact et reprennent les offrandes quotidiennes. Les fondations du Héikhal ne sont pas encore posées ; la Maison visible derrière l’autel annonce ce qui va s’élever.',
      },
      ezra_trumpets: {
        title: 'Trompettes et cymbales lors des fondations',
        narration:
          'Au deuxième mois de la deuxième année, les bâtisseurs posent les fondations du Héikhal. Les Kohanim se tiennent dans leurs vêtements sacerdotaux avec leurs trompettes, et les Léviim, fils d’Asaf, avec leurs cymbales. Ils chantent : « Car Il est bon, car Sa bonté envers Israël est éternelle. »',
      },
      ezra_tears_joy: {
        title: 'Pleurs et cris de joie mêlés en une seule clameur',
        narration:
          'Nombre d’anciens qui avaient contemplé la Première Maison pleurent à grands cris lorsqu’on fonde celle-ci. Beaucoup d’autres élèvent la voix en exclamations d’allégresse. La foule ne parvient plus à distinguer les cris de joie du bruit des pleurs, et cette rumeur porte au loin.',
      },
      ezra_chaggai: {
        title: '« Plus grande sera la gloire de cette dernière Maison »',
        narration:
          'Des années plus tard, lorsque les travaux reprennent, ‘Hagaï HaNavi interroge : « Qui parmi vous a vu cette Maison dans sa gloire première ? » Il fortifie le peuple et promet au nom d’Hachem : « Plus grande sera la gloire de cette dernière Maison que celle de la première, et en ce lieu Je donnerai la paix. »',
      },
    },
  },
  shimon_alexander: {
    title: 'Chimon HaTsadik et Alexandre le Grand',
    sourceBadge: 'Yoma 69a (25 Téveth) · Meguilat Taanit (21 Kislev)',
    scenes: {
      shimon_alex_march: {
        title: 'Des torches dans la nuit',
        narration:
          'Les Koutim ont demandé à Alexandre de Macédoine la permission de détruire la Maison d’Hachem. Chimon HaTsadik revêt les Bigdé Kéhouna et sort à sa rencontre avec des notables d’Israël, « des torches enflammées à la main », marchant toute la nuit jusqu’à l’aube. La Guémara situe ce trajet sur la route d’Antipatris ; ici il est représenté sur l’approche orientale du Har HaBayith.',
      },
      shimon_alex_bows: {
        title: 'Alexandre descend de son char',
        narration:
          'Le soleil se lève lorsque les deux cortèges se rencontrent. Dès qu’Alexandre aperçoit Chimon HaTsadik, il descend de son char et se prosterne devant lui. La Guémara situe cette entrevue à Antipatris ; elle est figurée ici sur l’esplanade orientale du Har HaBayith.',
      },
      shimon_alex_vision: {
        title: '« Son image remporte mes batailles devant moi »',
        narration:
          'Ses officiers s’étonnent : « Un grand roi comme vous se prosternerait-il devant ce Juif ? » Alexandre répond que l’image de cet homme marche devant lui et lui donne la victoire au combat. Il demande à Chimon HaTsadik la raison de sa venue et s’entend répondre : cette Maison qu’ils veulent détruire est le lieu où Israël prie pour vous et pour votre royaume afin qu’il ne soit pas détruit — vous laisseriez-vous tromper jusqu’à l’anéantir ?',
      },
      shimon_alex_peace: {
        title: 'La Maison demeure en paix',
        narration:
          'Le projet de détruire la Maison est annulé, et ce jour est inscrit dans la Meguilat Taanit comme jour de joie. Le Séfer Yossippon raconte qu’Alexandre vint voir la Maison et demanda d’y ériger une statue à son effigie. Le Kohen Gadol refusa et promit que les garçons nés aux Kohanim cette année-là porteraient le nom d’Alexandre.',
      },
    },
  },
  ezra_water_gate_torah: {
    title: 'La lecture publique de la Torah par Ezra HaSofer devant la Porte des Eaux',
    sourceBadge: 'Né’hemya 8:1–18 · Meguila 3a, 31b · Bava Kama 82a',
    scenes: {
      ezra_wooden_tower: {
        title: 'Ezra se dresse sur la tour de bois',
        narration:
          'C’est le premier Tichri, Roch Hachana. Tout le peuple se rassemble comme un seul homme sur la place devant la Porte des Eaux et demande à Ezra d’apporter la Torah de Moché. Il se tient sur une tour de bois dressée pour cette circonstance. Hommes, femmes et tous ceux qui sont capables de comprendre l’écoutent depuis l’aube jusqu’à midi.',
      },
      ezra_amen_translation: {
        title: '« Amen, Amen ! »',
        narration:
          'Ezra ouvre le Séfer Torah sous les yeux de tous, et tout le peuple se lève. Il bénit Hachem, et tous répondent « Amen, Amen ! » en levant les mains puis en se prosternant jusqu’à terre. Les Léviim aident la foule à comprendre. La Guémara explique que le terme « distinctement » dans ce verset désigne le Targoum, la traduction araméenne.',
      },
      ezra_chedvas_hashem: {
        title: '« La joie d’Hachem est votre force »',
        narration:
          'Le peuple pleure en entendant les paroles de la Torah. Né’hemya, Ezra et les Léviim les réconfortent : « Ce jour est saint pour Hachem. Ne menez pas le deuil et ne pleurez pas. » Ils les invitent à manger et boire généreusement et à envoyer des portions à quiconque n’a rien préparé, « car la joie d’Hachem est votre force ».',
      },
      ezra_sukkos_booths: {
        title: 'Des soukkoth dans chaque cour',
        narration:
          'Le deuxième jour, ils étudient la mitsva de Soukkoth dans la Torah. Le peuple part dans les collines cueillir des branches d’olivier, d’arbre à huile, de myrte, de palmier et d’arbres feuillus. À l’arrivée de Soukkoth, ils dressent des soukkoth sur leurs toits, dans leurs jardins, dans les cours de la Maison d’Hachem et sur la place de la Porte des Eaux. On n’avait rien vu de tel depuis Yehochoua bin Noun.',
      },
    },
  },
  chashmonaim_altar_stones: {
    title: 'Les ‘Hachmonaïm et les pierres entreposées de l’Autel',
    sourceBadge: 'Michna Midoth 1:6 · Avoda Zara 52b · Rambam, Beith HaBe’hira 1:14–16',
    scenes: {
      chashmonaim_stone_council: {
        title: 'Que faire de ces pierres ?',
        narration:
          'Les rois grecs ont profané les pierres du Mizbéa’h. Les ‘Hachmonaïm se demandent comment agir. S’ils brisent les pierres, elles ne seront plus entières comme l’exige la Torah pour le Mizbéa’h. S’ils les taillent, le fer aura été levé sur elles, ce que la Torah interdit. Et des pierres ayant servi Hachem ne sauraient être affectées à un usage profane.',
      },
      chashmonaim_moked_storage: {
        title: 'Entreposées dans la chambre nord-est',
        narration:
          'Le Beith HaMoked comporte quatre petites chambres. Dans la chambre nord-est, les ‘Hachmonaïm rangent avec respect et précaution les pierres du Mizbéa’h. La Meguilat Taanit évoque aussi des pierres mises de côté jusqu’à la venue d’Éliyahou, qui témoignera si elles sont pures ou impures. (Le modèle d’Ezra ne construit pas Beith HaMoked, car son emplacement à cette époque n’est pas consigné. La chambre montrée ici est un décor.)',
      },
      chashmonaim_new_whole_stones: {
        title: 'Des pierres entières, vierges de tout fer',
        narration:
          'De nouvelles pierres sont extraites d’un sol profond et vierge. Les Kohanim examinent chacune d’elles, car le moindre éclat ou le contact du fer la rend inapte. La Michna explique : le fer a été créé pour abréger la vie de l’homme, tandis que le Mizbéa’h a été créé pour la prolonger ; ce qui abrège ne doit pas être levé sur ce qui prolonge.',
      },
      chashmonaim_whitewash_tamid: {
        title: 'Blanchi à la chaux et prêt pour le Tamid',
        narration:
          'Les ‘Hachmonaïm entrent dans la cour du Sanctuaire, rebâtissent le Mizbéa’h et le blanchissent à la chaux. La Michna précise qu’aucune truelle de fer ne peut être employée, de peur que le fer ne touche une pierre et ne la disqualifie : on utilise plutôt un linge. Le Mizbéa’h est désormais pur, et le Tamid du matin y est offert de nouveau.',
      },
    },
  },
  nikanor_doors: {
    title: 'Le miracle des portes de bronze de Nikanor',
    sourceBadge: 'Yoma 38a · Midoth 2:3 · Beith HaBe’hira 5:5',
    scenes: {
      nikanor_harbor: {
        title: 'De la tempête d’Alexandrie au port d’Akko',
        narration:
          'Nikanor rapporte d’Alexandrie deux portes de bronze pour le Beth HaMikdach. Une tempête se lève, et les marins jettent une porte à la mer. Quand ils viennent prendre la seconde, il s’y agrippe : « Jetez-moi avec elle ! » Aussitôt la mer se calme. Au port d’Akko, la porte perdue remonte de dessous le navire.',
      },
      nikanor_hoist: {
        title: 'Hissage des doubles portes au sommet des quinze marches',
        narration:
          'Les deux portes sont montées à Jérusalem, portées à travers l’Ezrat Nachim et dressées au sommet des quinze marches arrondies. Elles y ferment la porte supérieure, large de dix amot et haute de vingt, entre l’Ezrat Nachim et l’Ezrat Israël.',
      },
      nikanor_sages: {
        title: 'Pourquoi ‘Hazal les laissèrent en bronze nu',
        narration:
          'Plus tard, toutes les portes de l’Azara sont remplacées par de l’or, sauf Cha’ar Nikanor. Ses portes restent telles quelles, car un miracle s’est produit pour elles. Certains disent que c’est parce que leur bronze brille comme l’or.',
      },
      nikanor_gleam: {
        title: '« Évoqué avec louange » — Un éclat de bronze pareil à l’or',
        narration:
          'Le soleil de l’après-midi tombe sur les portes de bronze. Deux petites portes flanquent l’entrée, et à travers elle on aperçoit l’Azara, le Mizbéa’h et le Héikhal. La Michna dit : « Des miracles furent faits pour les portes de Nikanor, et l’on rappelait son nom avec éloge. »',
      },
    },
  },
  yochanan_bas_kol: {
    title: 'Yo’hanan Kohen Gadol et la Bat Kol venue du Kodesh HaKodachim',
    sourceBadge: 'Sota 33a · Tossephta Sota 13:5',
    scenes: {
      yochanan_enters_kodesh: {
        title: 'En lin blanc à travers le Héikhal',
        narration:
          'Yo’hanan Kohen Gadol s’avance vers l’ouest à travers le Héikhal doré, revêtu de lin blanc tout simple. La pelle remplie de braises ardentes est dans sa main droite, et la louche de Ketoret dans sa main gauche. Les jeunes hommes d’Israël sont partis combattre à Antioche, et aucune nouvelle d’eux n’est encore parvenue.',
      },
      yochanan_traksin_hush: {
        title: 'La Ketoret dans le silence du Dévir',
        narration:
          'Il a franchi les deux rideaux. L’Aron a été mis à l’abri depuis longtemps, et seule l’Even HaChtiya demeure ici, s’élevant à trois doigts au-dessus du sol. Yo’hanan verse la Ketoret sur les braises, et la fumée parfumée emplit toute la salle. Personne d’autre ne se trouve dans la Maison.',
      },
      yochanan_bas_kol_voice: {
        title: '« Les jeunes gens ont vaincu ! »',
        narration:
          'Dans le silence du Kodesh HaKodachim, Yo’hanan entend une Bat Kol. Elle parle en araméen, la langue du peuple : « Nits’hou talia d’azlou l’aga’ha krava l’Antiochia » — les jeunes hommes partis livrer bataille à Antioche ont remporté la victoire ! La lumière dorée figurée ici n’est qu’un signe de la voix qu’il entendit.',
      },
      yochanan_records_hour: {
        title: 'À cette heure précise',
        narration:
          'De retour dans l’Azara, Yo’hanan confie aux Kohanim ce qu’il a entendu ; ils observent la position du soleil et retiennent le jour et l’heure sans rien écrire durant ce saint jeûne. À l’issue de Yom Kippour, l’événement est consigné par écrit. Lorsque la nouvelle arrive de la lointaine Antioche, ils comparent les deux : la victoire avait eu lieu à cette heure précise.',
      },
    },
  },
  terumas_hadeshen_payis: {
    title: 'La course de Téroumat HaDéchen et la naissance du tirage au sort (Payis)',
    sourceBadge: 'Michna Yoma 2:1–2 · Yoma 23a',
    scenes: {
      payis_predawn_race: {
        title: 'La course sur le Kévech',
        narration:
          'Il fait encore nuit avant l’aube. À l’origine, tout Kohen désirant retirer les cendres du Mizbéa’h peut s’en charger. Lorsqu’ils sont nombreux, ils courent sur le Kévech, la rampe longue de trente-deux coudées. Le premier à atteindre les quatre dernières coudées avant le sommet remporte la mitsva.',
      },
      payis_ramp_slip: {
        title: 'Une chute sur la rampe',
        narration:
          'Un matin, deux Kohanim courent côte à côte sur le Kévech. L’un bouscule l’autre, qui tombe et se brise la jambe. Les autres s’arrêtent et se précipitent pour lui porter secours. Le Beith Din constate que cette course met les gens en danger et décide que l’amour de la mitsva doit s’exercer dans l’ordre.',
      },
      payis_gazis_circle: {
        title: 'Un doigt chacun, en cercle',
        narration:
          'Désormais, seul le Payis désigne celui qui enlèvera les cendres. Les Kohanim forment un cercle à Lichkat HaGazit (représentée juste devant sa porte sur l’Ezrat Israël pour plus de lisibilité), et chacun tend un doigt. Le Mémouné soulève le turban d’un Kohen pour marquer le départ. Il compte les doigts, car on ne dénombre pas directement des Juifs, et celui sur lequel tombe le nombre convenu l’emporte.',
      },
      payis_peaceful_service: {
        title: 'Un seul Kohen monte en paix',
        narration:
          'Désormais, un seul Kohen gravit le Kévech, sans précipitation. Avec la Ma’hta d’argent, il puise parmi les braises intérieures entièrement consumées au sommet du Mizbéa’h. Il redescend, contourne vers l’est de la rampe et dépose les braises sur le sol, à trois téfa’him de celle-ci.',
      },
    },
  },
  helene_golden_nivreshes: {
    title: 'La Nivrécheth d’or et la tablette de Sota de la reine Hélène',
    sourceBadge: 'Michna Yoma 3:10 · Yoma 37a–b · Tossephta Sota 2:1',
    scenes: {
      helene_hoist_disc: {
        title: 'Un présent d’or de la reine Hélène',
        narration:
          'La reine Hélène d’Adiabène et son fils le roi Monbaz font de généreuses offrandes au Beith HaMikdach. Aujourd’hui, les artisans hissent à l’aide de cordes et de chaînes d’or son présent : une Nivrécheth d’or destinée à être suspendue au-dessus de l’entrée du Héikhal. Elle est figurée ici haut sur la façade orientale, face au soleil levant.',
      },
      helene_sunrise_flash: {
        title: 'Les éclats qui annoncent l’heure du Chéma',
        narration:
          'Le soleil se lève à l’est et ses rayons frappent la Nivrécheth d’or. Des étincelles de lumière en jaillissent, et chacun sait alors que l’heure de Kriat Chéma est arrivée. Abayé explique que ce signal servait à l’ensemble des habitants de Jérusalem.',
      },
      helene_sotah_tablet: {
        title: 'La tablette d’or de Parachat Sota',
        narration:
          'Le second présent d’Hélène est une tablette d’or portant gravée Parachat Sota. Reich Lakich enseigne qu’elle était rédigée en alef-beth, ce que Rachi explique comme les initiales des mots. Un Kohen peut y jeter un regard pour écrire le rouleau, sans avoir à apporter un Séfer Torah chaque fois.',
      },
      helene_remembered_good: {
        title: 'Évoqués avec louange',
        narration:
          'La reine Hélène apparaît ici dans l’Ezrat Nachim. Elle regarde vers l’ouest, au-delà de la Porte de Nikanor, en direction de l’Azara et de la Nivrécheth d’or ornant la façade de la Maison. La Michna cite Hélène et Monbaz aux côtés de Ben Katin et de Nikanor : tous enrichirent le Beith HaMikdach et restent évoqués avec louange.',
      },
    },
  },
  ben_katin_kiyor_wheel: {
    title: 'Le Kiyor à douze robinets et la roue d’immersion de Ben Katin',
    sourceBadge: 'Michna Yoma 3:10 · Yoma 37a · Zéva’him 20a',
    scenes: {
      katin_twelve_spigots: {
        title: 'Douze robinets au lieu de deux',
        narration:
          'Le Kiyor de bronze ne possédait jadis que deux robinets. Ben Katin en fit installer douze. Désormais, les douze Kohanim chargés du Tamid du matin peuvent sanctifier leurs mains et leurs pieds simultanément, main droite sur pied droit et main gauche sur pied gauche.',
      },
      katin_linah_problem: {
        title: 'Une eau qui ne peut passer la nuit dans le bassin',
        narration:
          'Le Kiyor est un ustensile sacré, et l’eau qu’il contient se sanctifie en lui. Si cette eau y demeure toute la nuit, elle devient inapte par lina. Les Kohanim s’en entretiennent près du Kiyor, et Ben Katin leur expose son projet de roue en bois : le Moukhni.',
      },
      katin_muchni_dusk: {
        title: 'La roue abaisse le Kiyor',
        narration:
          'Au crépuscule, les Kohanim actionnent la roue, et le Kiyor descend doucement dans sa citerne. Cela suit l’explication d’Abayé, selon laquelle le Moukhni était une roue qui immergeait le Kiyor. Son eau se mêle ainsi à celle d’en bas et ne devient pas inapte au cours de la nuit.',
      },
      katin_dawn_raise: {
        title: 'Un bruit entendu jusqu’à Jéricho',
        narration:
          'Avant l’Avoda du matin, la roue tourne de nouveau et remonte le Kiyor à sa place. En entendant le grincement du bois, les Kohanim savent que l’heure est venue. La Michna rapporte que ce son s’entendait jusqu’à Jéricho.',
      },
    },
  },
  yehoshua_ben_gamla_kalpi: {
    title: 'Les sorts d’or de la Kalpi de Yehochoua ben Gamla',
    sourceBadge: 'Michna Yoma 3:9 · Yoma 37a · Bava Batra 21a',
    scenes: {
      gamla_boxwood_lots: {
        title: 'Deux sorts en bois de buis',
        narration:
          'À l’est de l’Azara, au nord du Mizbéa’h, se dresse une urne en bois, la Kalpi. Elle contient les deux sorts de Yom Kippour. Du temps de Chimon HaTsadik, et même après la reconstruction du Temple par Hérode, ils étaient en simple bois de buis, appelé echkéroa.',
      },
      gamla_golden_lots: {
        title: 'Ben Gamla les fait exécuter en or',
        narration:
          'Lorsque Yehochoua ben Gamla devient Kohen Gadol, il fait fabriquer deux nouveaux sorts en or pour honorer l’Avoda de Yom Kippour. Sur l’un est gravé « LaHachem » et sur l’autre « LaAzazel ». La Michna atteste qu’il fut évoqué avec louange.',
      },
      gamla_yom_kippur_draw: {
        title: 'Les deux mains dans la Kalpi',
        narration:
          'À Yom Kippour, le Kohen Gadol, vêtu des Bigdé Lavan, se tient devant les deux boucs. Le Ségan se trouve à sa droite et le Roch Beith Av à sa gauche. Il remue les sorts dans la Kalpi afin de ne pas choisir délibérément, puis remonte prestement les deux sorts ensemble, un dans chaque main.',
      },
      gamla_torah_schools: {
        title: 'Un maître pour chaque enfant',
        narration:
          'La Guémara loue davantage encore Yehochoua ben Gamla pour ce qu’il fit en faveur des enfants. Il fit nommer des maîtres dans chaque province et chaque ville, dès l’âge de six ou sept ans. Sans lui, la Torah aurait été oubliée en Israël. Les maîtres et les enfants sont représentés ici dans l’Ezrat Nachim.',
      },
    },
  },
  beis_garmu_avtinas: {
    title: 'Beith Garmou et Beith Avtinas : l’art sacré',
    sourceBadge: 'Michna Yoma 3:11 · Yoma 38a',
    scenes: {
      garmu_lechem_bakery: {
        title: 'Le pain de Beith Garmou',
        narration:
          'Beith Garmou cuisent le Lé’hem HaPanim, représenté ici du côté sud de l’Azara. Chaque pain affecte la forme d’un coffre ouvert aux parois relevées. D’autres savent le cuire, mais seuls Beith Garmou savent le défourner sans le briser, et leur pain ne moisit jamais.',
      },
      avtinas_ketores_chamber: {
        title: 'Une fumée qui monte droite comme un bâton',
        narration:
          'Dans leur chambre haute au-dessus de la Porte des Eaux, Beith Avtinas broient et mélangent les onze aromates de la Ketoret. Ils connaissent aussi l’herbe appelée ma’alé achan, qui fait s’élever la fumée. Grâce à elle, la fumée monte droite comme un bâton et ne se disperse pas sur les côtés.',
      },
      artisans_return_humility: {
        title: 'Pourquoi refusaient-ils d’enseigner ?',
        narration:
          '‘Hazal font venir des artisans d’Alexandrie, mais ceux-ci ne parviennent pas à égaler leur maîtrise. Les Sages doublent alors le salaire, et les deux familles reviennent. Lorsqu’on leur demande pourquoi elles refusent de transmettre leur secret, un ancien de Beith Avtinas répond : « Nos pères savaient que cette Maison serait détruite. Une personne indigne risquerait d’apprendre cet art et de l’employer pour l’avoda zara. »',
      },
      artisans_pure_children: {
        title: 'Irréprochables devant Hachem et devant Israël',
        narration:
          'Pour cette droiture, les deux familles sont louées. On ne trouva jamais de pain raffiné entre les mains des enfants de Beith Garmou, afin que nul ne dise qu’ils mangeaient du Lé’hem HaPanim. Aucune fiancée de Beith Avtinas ne portait de parfum, afin que personne ne la soupçonne d’utiliser la Ketoret.',
      },
    },
  },
};

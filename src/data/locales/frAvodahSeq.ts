import type { LocaleSeqOverlay } from './types';

/**
 * Pack de localisation français pour les trois séquences d’Avoda :
 * `tamid` (11 étapes), `yom_kippur` (13 étapes, avec variantes `rashiAlt` sur
 * `morning_tamid` et `torah_musaf`) et `korbanos` (10 étapes).
 * Traduit directement des sources anglaises canoniques (`sequences.ts`, `korbanos.ts`).
 */
export const FR_AVODAH_SEQUENCES: Readonly<Record<string, LocaleSeqOverlay>> = {
  tamid: {
    title: 'L’Avoda quotidienne · vingt-quatre heures',
    subtitle: 'De la veille nocturne à la fermeture des portes',
    overview: 'Suivez une journée entière au Beith HaMikdach en onze scènes. Les sources indiquent l’ordre du service et quelques-unes de ses heures. Les autres heures résultent d’un choix de ce modèle.',
    stages: {
      daily_night_watch: {
        title: 'La veille nocturne',
        subtitle: 'Chémirath HaMikdach en vingt-quatre postes',
        narration: 'Les Kohanim montent la garde en trois postes à l’intérieur et les Léviim en vingt et un postes à l’extérieur de l’Azara. Un feu chauffe le Beith HaMokéd, où les anciens du Beith Av dorment avec les clés de l’Azara sous leur garde. Avant l’aube, deux groupes inspectent l’Azara. En semaine, ils portent deux torches. Le Chabbat, ils utilisent des lampes allumées sur place avant l’entrée du Chabbat. À la chambre des ‘Havitin, ils disent : « Chalom, hakol chalom. » Tout est en paix. L’Ich Har HaBayith inspecte les vingt-quatre postes précédé de torches ; si un Lévi posté hors des portes de l’Azara s’endort pendant sa garde, il le frappe de son bâton et peut roussir son manteau, et l’on demande : « Quel est ce bruit dans le parvis ? La voix d’un Lévi que l’on frappe et dont on brûle le vêtement parce qu’il s’est endormi pendant sa garde ! » (Le Chabbat, le modèle montre les gardes sans torches, sans coups et sans brûlure. La Michna ne dit pas comment se faisait alors la ronde.)',
      },
      daily_terumas_hadeshen: {
        title: 'Le premier tirage au sort et Téroumath HaDéchen',
        subtitle: 'Avant l’aube, à la lueur du feu de l’autel',
        narration: 'Les Kohanim qui se sont immergés tirent au sort. Celui qui est désigné se lave au Kiyor et monte le Kévech pieds nus et seul, avec la Ma’hta en argent. Il prélève des braises consumées au cœur du feu, descend et les dépose en tas sur le sol, à l’est du Kévech.',
      },
      daily_maarachah_kiyor: {
        title: 'La Ma’arakha et les ablutions au Kiyor',
        subtitle: 'Trois feux, deux bûches et douze becs',
        narration: 'La roue de Ben Katin remonte le Kiyor de sa citerne. Les autres Kohanim se hâtent de se laver, chaque main sur le pied qui lui correspond. Ils amassent les cendres et disposent trois feux : le grand bûcher, celui des braises de la Kétoreth et celui qui entretient le feu perpétuel. Un Kohen ajoute deux bûches.',
      },
      daily_morning_tamid_slaughter: {
        title: '« Barkaï ! » et le Tamid du matin',
        subtitle: 'Le grand portail du Héikhal s’ouvre',
        narration: 'Le guetteur s’écrie : « Barkaï ! » Selon la version de Matya ben Chmouel, on demande si tout l’est est éclairé jusqu’à ‘Hévron. Le deuxième Payis répartit les tâches entre treize Kohanim : abattage, recueil du sang, nettoyage de l’autel, préparation de la Ménora et transport des membres. L’agneau — déjà inspecté pendant quatre jours dans la Lichkath HaTélaïm — est examiné de nouveau et boit dans une coupe en or. Dès qu’on entend le grand portail s’ouvrir, on l’égorge près des anneaux du nord-ouest, et un Kohen projette son sang sur l’autel.',
      },
      daily_menorah_dishun: {
        title: 'Hatavath HaNéroth et l’autel d’or',
        subtitle: 'Cinq lampes, puis deux',
        narration: 'Un Kohen recueille les cendres de l’autel d’or dans le Téni en or. Un autre vide les vieilles mèches et l’huile restante des lampes de la Ménora dans le Kouz en or, et met de l’huile et des mèches neuves. Il apprête cinq lampes avant que le sang du Tamid ne soit projeté, puis les deux autres ensuite — laissant le Ner HaMa’aravi allumé afin d’y rallumer les autres. C’est la deuxième lampe depuis l’est si la Ménora est orientée est-ouest (Rabbi, et le Raavad), ou la lampe centrale si elle est orientée nord-sud (R’ Elazar b’R’ Shimon, et le Rambam).',
      },
      daily_shema_ketores_payis: {
        title: 'Chéma et le tirage au sort de la Kétoreth',
        subtitle: 'Tenu dans la Lichkath HaGazith, présenté ici dans le parvis',
        narration: 'Les Kohanim récitent une bénédiction, les Dix Commandements et le Chéma. Pour le tirage au sort, ils se disposent en cercle. Le préposé soulève la coiffe (mitsnéfeth) d’un Kohen, et le décompte commence à partir de lui. Chacun tend un ou deux doigts à compter. Le troisième tirage porte sur la Kétoreth et le quatrième sur les membres.',
      },
      daily_morning_ketores_eivarim: {
        title: 'La Kétoreth du matin et les Évarim',
        subtitle: 'La Magréfa retentit et l’assemblée se retire',
        narration: 'On jette la Magréfa entre l’Oulam et l’autel, et les Kohanim ainsi que les Léviim courent à leurs postes. Dans le Héikhal, un Kohen étale les braises. L’assemblée se retire, et un autre offre la Kétoreth. Les membres, salés sur le Kévech, et les ‘Havitin montent ensuite sur le feu de l’autel.',
      },
      daily_birkas_kohanim_shir: {
        title: 'Birkath Kohanim, le vin et le Chir Chel Yom',
        subtitle: 'Des marches de l’Oulam à l’angle sud-ouest',
        narration: 'Les Kohanim élèvent les mains au-dessus de leurs têtes et prononcent une unique bénédiction. La Michna décrit le Nom tel qu’il est écrit. Après Chimon HaTsadik, les Kohanim ne le prononçaient plus (Yoma 39b). Les ‘Hatsotsroth d’argent retentissent. Lorsque le vin est versé sur l’autel, le Ségan agite ses linges (soudarim), Ben Arza frappe la cymbale et les Léviim chantent le psaume du jour. Ils sont présentés ici côte à côte.',
      },
      daily_midday_korbanos: {
        title: 'Les offrandes du peuple',
        subtitle: 'Nédarim et Nédavoth entre les deux offrandes du Tamid',
        narration: 'Les pèlerins apportent leurs vœux et leurs dons sous forme de ‘Oloth et de Chélamim, et d’autres présentent des offrandes d’expiation. Le propriétaire n’entre dans l’Ezrath Kohanim que pour sa Sémikha, sa Ché’hita et sa Ténoufa. Il appuie les deux mains sur la tête de son animal, et le Kohen se tient prêt avec un Mizrak. Les autres fidèles qui apportent des offrandes attendent dans l’Ezrath Israël. Les Kohanim portent le sang dans des Mizrakim, et les tables de marbre servent au rinçage. Le Grand Sanhédrin siège dans la Lichkath HaGazith.',
      },
      daily_afternoon_tamid_menorah: {
        title: 'Le Tamid de l’après-midi et l’allumage de la Ménora',
        subtitle: 'Tamid Chel Bein HaArbayim et Hadlakath HaNéroth',
        narration: 'Le deuxième agneau est égorgé à huit heures et demie du jour, près des anneaux du nord-est, et offert à neuf heures et demie. La Kétoreth est de nouveau offerte, et les sept lampes de la Ménora sont toutes allumées pour brûler jusqu’au matin. L’autre moitié des ‘Havitin et le vin montent au son des trompettes et des chants.',
      },
      daily_evening_neilah: {
        title: 'Les Évarim du soir et la fermeture des portes',
        subtitle: 'Né’ilath HaChé’arim',
        narration: 'Les membres et les graisses de la journée peuvent se consumer sur l’autel toute la nuit. Dans le Beith HaMokéd, un Kohen soulève la dalle de marbre par son anneau et détache les clés de leur chaîne. Il verrouille les portes de l’intérieur et suspend de nouveau les clés à leur place, sous la garde des anciens du Beith Av.',
      },
    },
  },
  yom_kippur: {
    title: 'Yom Kippour · Séder HaAvoda',
    subtitle: 'Cinq immersions, dix sanctifications et quatre entrées intérieures',
    overview: 'Suivez le Kohen Gadol tandis qu’il alterne entre vêtements d’or et vêtements blancs. Treize scènes retracent l’ordre rapporté dans Yoma et chez le Rambam — en commençant par le serment de la veille de Yom Kippour devant les anciens et le Michmar, et en incluant les quatre entrées dans le Kodesh HaKodachim ainsi que la brève prière hors du rideau — avec l’Aron représenté tel qu’au Premier Temple.',
    stages: {
      oath_of_kohen_gadol: {
        title: 'Le serment des anciens et du Michmar',
        subtitle: 'Veille de Yom Kippour · Réclusion de 7 jours à Palhédrin et serment',
        garmentBadge: 'Bigdei Zahav',
        narration: 'Pendant sept jours avant Yom Kippour, le Kohen Gadol est isolé dans la Lichkath Palhédrin, aspergé de l’eau mêlée aux cendres de la Para Adouma les troisième et septième jours, et maintenu éveillé toute la nuit par la lecture d’Iyov, d’Ezra, des Divrei HaYamim et de Daniel. La veille de Yom Kippour, les anciens du Beith Din le remettent aux anciens de la Kéhouna (le Michmar), qui le font monter à la chambre haute de Beith Avtinas et l’adjurent : « Mon maître le Kohen Gadol, nous sommes les émissaires du Beith Din et vous êtes notre émissaire ainsi que celui du Beith Din ; nous vous adjurons par Celui qui a fait résider Son Nom dans cette Maison de ne rien modifier de tout ce que nous vous avons prescrit. » Il se détourne et pleure, et eux se détournent et pleurent. (Le modèle place cette scène d’intérieur au-dehors, près de l’Oulam, pour qu’on puisse la voir.)',
      },
      morning_tamid: {
        title: 'Le Tamid du matin',
        subtitle: 'Première immersion',
        garmentBadge: 'Bigdei Zahav',
        narration: 'Après s’être immergé, le Kohen Gadol revêt les huit vêtements et sanctifie ses mains et ses pieds. Il commence l’offrande quotidienne, fait brûler la Kétoreth et entretient les lampes.',
        rashiAlt: {
          title: 'Le Tamid du matin',
          subtitle: 'Première immersion · Rachi / Rabbi Akiva : taureau du Moussaf et 7 agneaux le matin',
          narration: 'Après s’être immergé, le Kohen Gadol revêt les huit vêtements et sanctifie ses mains et ses pieds. Il commence l’offrande quotidienne, fait brûler la Kétoreth et entretient les lampes. Selon Rabbi Akiva (Yoma 70a) et Rachi, le taureau et les sept agneaux du Moussaf sont offerts en même temps que le Tamid du matin.',
        },
      },
      white_linen: {
        title: 'Quatre vêtements de lin blanc',
        subtitle: 'Deuxième immersion',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Il sanctifie ses mains et ses pieds, retire les vêtements d’or et s’immerge. Désormais vêtu d’une tunique, d’un pantalon, d’une ceinture et d’un turban de lin, il se sanctifie de nouveau.',
      },
      first_viduy: {
        title: 'Le premier Vidouï',
        subtitle: 'Entre l’Oulam et l’autel',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Le Kohen Gadol pose les deux mains sur son taureau et se confesse pour lui-même et pour sa maison. L’assemblée répond par une bénédiction.',
      },
      goat_lottery: {
        title: 'Les deux tirages au sort',
        subtitle: 'À l’est de l’autel, vers le nord',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Il tire deux lots en or du Kalpi, l’un pour Hachem et l’un pour Azazel. Un ruban écarlate (lachon chel zéhorith) est noué à la tête du bouc destiné à être envoyé au loin, et un autre à la gorge du bouc pour Hachem, face au lieu de son abattage. Il retourne auprès du taureau pour son deuxième Vidouï — se confessant pour lui-même, sa maison et tous les Kohanim — puis l’égorge tandis qu’un Kohen remue son sang (mémarès) afin qu’il ne coagule pas. Sur l’autel, il ramasse des braises dans une Ma’hta en or de trois kav et puise une double poignée (‘Hofina) de Kétoreth finement moulue.',
      },
      inner_ketores: {
        title: 'Entrée 1 sur 4 · La Kétoreth derrière la Parokheth',
        subtitle: 'Première entrée dans le Kodesh HaKodachim',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Réfutant les Tsédoukim (qui prétendaient que la Kétoreth devait être allumée à l’extérieur), il porte les braises et sa double poignée de Kétoreth finement moulue dans le Kodesh HaKodachim sans l’avoir allumée. Ce n’est qu’une fois à l’intérieur qu’il pose la Ma’hta entre les barres de l’Aron et verse la Kétoreth sur les braises, emplissant la pièce de fumée.',
      },
      short_prayer: {
        title: 'Téfila Kétsara · La brève prière',
        subtitle: 'Dans le Héikhal extérieur, à l’est de la Parokheth',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Sortant à reculons du Kodesh HaKodachim, le Kohen Gadol s’arrête dans le Héikhal extérieur, juste à l’est de la Parokheth, pour adresser une brève prière — demandant une année de rosée, de pluie et de paix, et que les prières des voyageurs réclamant des routes sèches ne l’emportent pas. Il l’abrège de crainte que le peuple qui attend ne redoute qu’il soit mort à l’intérieur.',
      },
      hazaos_par: {
        title: 'Entrée 2 sur 4 · Aspersion du sang du taureau',
        subtitle: 'Deuxième entrée · 1 vers le haut et 7 vers le bas devant la Kaporèth',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Recevant la coupe contenant le sang de son taureau des mains du Kohen qui le remuait dehors, le Kohen Gadol entre dans le Kodesh HaKodachim une deuxième fois. Debout entre les barres de l’Aron, il asperge d’un mouvement semblable à un coup de fouet (kématzlif) une fois vers le haut et sept fois vers le bas en direction de la Kaporèth, en comptant à voix haute : « Un ; un et un ; un et deux… » jusqu’à « un et sept. »',
      },
      hazaos_sair: {
        title: 'Entrée 3 sur 4 · Sang du bouc et autel d’or',
        subtitle: 'Troisième entrée · Dans le Dvir, devant la Parokheth et sur l’autel d’or',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Après avoir égorgé le bouc pour Hachem, il entre une troisième fois dans le Kodesh HaKodachim pour asperger son sang une fois vers le haut et sept fois vers le bas. En sortant dans le Héikhal, il répète les deux séries d’aspersions devant la Parokheth, mêle le sang du taureau et celui du bouc, applique le mélange sur les quatre cornes de l’autel d’or, dégage sa surface supérieure (téharo chel mizbéa’h) pour asperger sept fois directement sur l’or, et verse le reste sur le Yessod occidental de l’autel extérieur.',
      },
      azazel: {
        title: 'Le bouc envoyé vers Azazel',
        subtitle: 'Le ruban écarlate devient blanc',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Après s’être confessé pour Israël, il confie le bouc à son escorte (ich iti). Simultanément, les Émourim (graisses sacrificielles) du taureau et du bouc sont placés dans un récipient pour l’autel extérieur, tandis que leur chair est emportée hors des trois camps pour être brûlée au Beith HaDéchen. Rabbi Yichmaël rapporte qu’un ruban écarlate attaché à l’entrée du Sanctuaire devenait blanc lorsque le bouc atteignait le désert. Yoma 67a donne l’ordre : on l’attachait d’abord à l’extérieur de la porte de l’Oulam, puis à l’intérieur, et enfin une moitié au rocher et l’autre entre les cornes du bouc.',
      },
      torah_musaf: {
        title: 'Lecture de la Torah et Moussaf',
        subtitle: 'Troisième immersion',
        garmentBadge: 'Bigdei Zahav',
        narration: 'Tenant un rouleau de la Torah, le Kohen Gadol lit A’haréi Moth et Akh BéAssor à voix haute, récite BéAssor (Bamidbar 29:7–11) par cœur et prononce huit bénédictions. Il s’immerge ensuite et revêt les huit vêtements d’or. Selon l’ordre du Rambam, il offre le bouc extérieur du Moussaf, son bélier, le bélier du peuple, les Émourim et le Tamid de l’après-midi.',
        rashiAlt: {
          title: 'Lecture de la Torah et Moussaf',
          subtitle: 'Troisième immersion · Rachi / Rabbi Akiva : restent le bouc extérieur et les deux béliers',
          narration: 'Tenant un rouleau de la Torah, le Kohen Gadol lit A’haréi Moth et Akh BéAssor à voix haute, récite BéAssor (Bamidbar 29:7–11) par cœur et prononce huit bénédictions. Il s’immerge ensuite et revêt les huit vêtements d’or. Selon l’ordre de Rabbi Akiva et de Rachi (Yoma 70a), puisque le taureau et les sept agneaux du Moussaf ont été offerts le matin, il présente maintenant son bélier, le bélier du peuple, le bouc extérieur du Moussaf, les Émourim et le Tamid de l’après-midi.',
        },
      },
      retrieve_vessels: {
        title: 'Entrée 4 sur 4 · Retrait de la Kaf et de la Ma’hta',
        subtitle: 'Quatrième immersion · Dernière entrée dans le Kodesh HaKodachim',
        garmentBadge: 'Bigdei Lavan',
        narration: 'Vêtu d’un nouveau lin blanc pour l’après-midi (lin hindi d’une valeur de 800 zouz selon Rabbi Méïr, ou de 12 mané selon les Sages — plus léger que le lin péloussin du matin valant 12 ou 18 mané), le Kohen Gadol entre dans la salle la plus intérieure une quatrième et dernière fois. Il en rapporte la cuillère à encens (Kaf) et la pelle d’or (Ma’hta) qui contenait les braises ardentes.',
      },
      evening_lamps: {
        title: 'Kétoreth du soir et lampes',
        subtitle: 'Cinquième immersion et cortège joyeux',
        garmentBadge: 'Bigdei Zahav',
        narration: 'De retour en vêtements d’or, il brûle la Kétoreth du soir et allume la Ménora. Il sanctifie ses mains et ses pieds, remet ses propres habits et est raccompagné chez lui dans la joie.',
      },
    },
  },
  korbanos: {
    title: 'Ordre des offrandes (Séder HaKorbanoth)',
    subtitle: '‘Ola, ‘Hatath, Chélamim, Ména’hoth, oiseaux, Acham, Békhor et Ma’asser',
    overview: 'Dix scènes suivent les offrandes telles que la Torah et la Michna les enseignent : où chacune est abattue, comment son sang est appliqué et qui la consomme. Choisissez la vue pédagogique ou la vue réaliste de ces mêmes halakhoth.',
    stages: {
      korban_olah_semichah: {
        title: '‘Ola · Sémikha et abattage au nord',
        subtitle: 'Près des vingt-quatre anneaux, au nord de l’autel',
        narration: 'Le propriétaire appuie les deux mains sur la tête de sa ‘Ola et se confesse. L’abattage suit aussitôt, au nord de l’autel, comme la Torah l’exige pour les Kodchei Kodachim, à côté des anneaux scellés dans le sol. Un Kohen recueille le sang dans un Mizrak sacré et le porte lui-même à l’autel.',
      },
      korban_olah_zerikah: {
        title: '‘Ola et Chélamim · deux dons qui en font quatre',
        subtitle: 'Angles nord-est et sud-ouest, sous le fil rouge',
        narration: 'Depuis le Mizrak, le Kohen projette le sang sur l’angle nord-est puis sur l’angle sud-ouest, au-dessous du fil rouge (‘Hout HaSikra) qui ceint le milieu de l’autel. Chaque jet atteint les deux parois qui se rejoignent à l’angle, de sorte que le sang touche les quatre côtés. Le reste est versé sur le Yessod méridional, à l’angle sud-ouest, s’écoule par deux orifices dans le canal (Ama) et rejoint le Na’hal Kidron.',
      },
      korban_chatas_karnos: {
        title: '‘Hatath extérieure · quatre cornes au-dessus du fil rouge',
        subtitle: 'Depuis le Sovev, en tournant vers la droite',
        narration: 'Pour la ‘Hatath d’un particulier, le Kohen monte le Kévech et tourne sur le Sovev. Il trempe son index droit dans le sang et l’applique sur chaque corne de l’autel, au-dessus du fil rouge : sud-est, nord-est, nord-ouest et sud-ouest, en tournant toujours vers sa droite. Il verse le reste sur le Yessod méridional. La chair est consommée par les Kohanim mâles à l’intérieur des tentures de l’Azara.',
      },
      korban_chatas_pnimis: {
        title: '‘Hatath intérieure · à l’intérieur du Héikhal',
        subtitle: 'Par Kohen Machia’h, Par Hé’élem Davar et Sé’iréi Avoda Zara',
        narration: 'Le taureau du Kohen oint, le taureau pour une décision erronée du Sanhédrin et les boucs communautaires d’idolâtrie (Sé’iréi Avoda Zara) sont des offrandes intérieures. Le Kohen Gadol porte le sang dans le Héikhal, l’asperge sept fois en direction de la Parokheth et l’applique sur les quatre cornes de l’autel d’or. Il verse le reste sur le Yessod occidental de l’autel extérieur. Leur chair est emportée hors des trois camps et brûlée au Beith HaDéchen.',
      },
      korban_hefsheit_tables: {
        title: 'Écorchage, découpe et salage',
        subtitle: 'Beith HaMitba’hayim et les tables de marbre',
        narration: 'La ‘Ola est suspendue aux crochets de fer fixés dans les poutres de cèdre posées sur les piliers bas au nord de l’autel. Les Kohanim l’écorchent et la découpent en ses membres. Les entrailles sont rincées sur les huit tables de marbre situées entre les piliers, et les pattes sont lavées. Les membres sont déposés sur la table de marbre à l’ouest du Kévech, salés sur la moitié inférieure du Kévech, puis portés sur le grand feu (Ma’arakha Guédola).',
      },
      korban_shelamim_todah: {
        title: 'Chélamim et Toda · balancement et quarante pains',
        subtitle: 'Kodachim Kalim, abattus n’importe où dans l’Azara',
        narration: 'Les Chélamim et la Toda sont des Kodachim Kalim. Ils peuvent être abattus n’importe où dans l’Azara, et leur sang est projeté en deux dons qui en font quatre. Le propriétaire tient les graisses avec la poitrine (‘Hazé) et la cuisse droite (Chok), le Kohen place ses mains dessous, et ensemble ils les balancent. Les graisses brûlent sur l’autel, et la poitrine ainsi que la cuisse reviennent aux Kohanim. Une Toda s’accompagne de quarante pains de quatre sortes, dix de chaque : trois sortes de matsa et une de ‘hamets. Le Kohen prélève un pain de chaque sorte. Le propriétaire et sa maison consomment le reste partout à l’intérieur des murailles de Jérusalem : une Toda pendant un jour et une nuit jusqu’à minuit, et des Chélamim pendant deux jours et la nuit intermédiaire. La Torah autorise la Toda jusqu’à l’aube. ‘Hazal ont fixé la limite à minuit pour éviter qu’on ne la consomme trop tard. Notez l’unique exception : les deux agneaux de Chavouoth (Ziv’héi Chalméi Tsibour) sont les seuls Chélamim communautaires et, contrairement aux Chélamim privés, ce sont des Kodchei Kodachim — abattus au nord et consommés par les Kohanim mâles à l’intérieur de l’Azara.',
      },
      korban_menachos: {
        title: 'Ména’hoth · présentation et poignée',
        subtitle: 'Hagacha à l’angle sud-ouest',
        narration: 'Une Min’ha de fine farine de blé est mêlée à de l’huile d’olive dans un ustensile sacré, et l’on place dessus de l’encens (Lévona). Le Kohen approche l’ustensile (Hagacha) de l’angle sud-ouest de l’autel, face à l’arête de la corne. Puis il prélève une poignée (Komèts) avec ses trois doigts du milieu, la met dans un ustensile sacré et la consume sur le feu avec toute la Lévona ; les Kohanim mangent le reste à l’intérieur de l’Azara. Les cinq Ména’hoth volontaires sont : Solèth (farine crue), Ma’havath (plaque plate), Mar’hécheth (poêle profonde) et Ma’afé Tanour (‘Halloth ou Rékikin cuits au four). Les offrandes de farine obligatoires distinctes comprennent la Min’hath ‘Hoté (sans huile ni encens), la Min’hath Kohanim (entièrement consumée) et la Min’hath Néssa’him accompagnant les offrandes animales.',
      },
      korban_haof: {
        title: 'Offrandes d’oiseaux · Mélika et pression du sang',
        subtitle: '‘Ola au sud-est en haut, ‘Hatath au sud-ouest en bas',
        narration: 'Les offrandes d’oiseaux ne sont pas égorgées au couteau : le Kohen pince la nuque avec l’ongle de son pouce (Mélika). Une ‘Olath HaOf est offerte en haut, à l’angle sud-est. Il sépare la tête, presse le sang sur la paroi de l’autel au-dessus du fil rouge et jette le jabot avec ses plumes vers l’est, au lieu des cendres. Une ‘Hatath HaOf est offerte en bas, à l’angle sud-ouest. Il ne détache pas la tête, asperge de son sang sur la paroi sous le fil rouge et presse le reste sur le Yessod. Sa chair est consommée par les Kohanim.',
      },
      korban_asham: {
        title: 'Acham : offrande de culpabilité',
        subtitle: 'Kodchei Kodachim · Abattage au nord',
        narration: 'Le bélier ici est un Acham Guézéloth. Le propriétaire restitue ce qu’il a pris et ajoute un cinquième (‘houmech). Les six Achamoth sont : Guézéloth, Mé’iloth, Chif’ha ‘Haroufa, Nazir, Métsora et Talouï. L’abattage et le recueil du sang ont lieu au nord. Deux dons atteignent quatre faces, sous le ‘Hout HaSikra dans le Second Temple. Les Kohanim mâles consomment la chair dans l’Azara ce jour-là et la nuit suivante, jusqu’à minuit. Le Kohen verse le reste du sang au Yessod sud-ouest.',
      },
      korban_bechor_maaser: {
        title: 'Békhor et Ma’asser Béhéma : Matana A’hath',
        subtitle: 'Kodachim Kalim · Un seul versement face au Yessod',
        narration: '« Ha’assiri yihyé kodech » — le dixième sera saint. Le Békhor, le Ma’asser Béhéma et le Pessa’h requièrent chacun un seul versement contre la paroi au-dessus du Yessod. L’angle sud-est du Second Temple n’avait pas de Yessod. À l’enclos, le propriétaire marque chaque dixième bête avec un bâton trempé dans l’ocre rouge et la déclare sainte. L’abattage peut avoir lieu n’importe où dans l’Azara. Les Kohanim mangent le Békhor, le propriétaire mange le Ma’asser, et seul le groupe inscrit mange le Pessa’h.',
      },
    },
  },
};

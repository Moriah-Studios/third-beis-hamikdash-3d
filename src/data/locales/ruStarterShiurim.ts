/**
 * Russian text of the three built-in Shiurim in `data/curricula.ts`, keyed by the exact English text.
 *
 * A lesson holds English and Hebrew only, so that a lesson in a link stays short. This table lets the built-in
 * lessons, and any part of them that a teacher keeps in a copy, read in Russian. A string that is not here shows
 * in English. `scripts/test.mjs` checks that no string of a built-in Shiur is missing.
 *
 * Pure data module — zero runtime imports, polite Russian register («Вы»), reverent Divine names only.
 */
export const RU_STARTER_SHIURIM: Readonly<Record<string, string>> = {
  // ---- Introduction to Maseches Middos ----
  'Introduction to Maseches Middos': 'Введение в трактат Мидот',
  'Walk through Bayis Sheni from the Soreg to the Heichal, following the measurements that Mishnah Middos teaches.':
    'Пройдите по Бейт Шени от Сорега до Эйхала по размерам, которым учит Мишна Мидот.',

  'Har HaBayis and the Soreg': 'Храмовая гора и Сорег',
  'Har HaBayis is a square of five hundred by five hundred amos (Middos 2:1). Inside the wall stood the Soreg, a lattice ten tefachim high. Beyond it lay the Chel, ten amos wide, with twelve steps. The nearer one came to the Heichal, the greater the sanctity (Bartenura on Keilim 1:6–9; Sefer HaChinuch #388; Aruch HaShulchan Ha’Asid, Siman 10–11, 14).':
    'Храмовая гора — это квадрат пятьсот на пятьсот амот (Мидот 2:1). Внутри стены стоял Сорег — решётка высотой десять тфахим. За ним находился Хейль шириной десять амот с двенадцатью ступенями. Чем ближе к Эйхалу, тем выше святость места (Бартенура к Келим 1:6–9; Сефер а-Хинух №388; Арух а-Шульхан а-Атид, симан 10–11, 14).',
  'How high was the Soreg that surrounded the Chel?': 'Какой высоты был Сорег, окружавший Хейль?',
  'Ten amos': 'Десять амот',
  'Ten tefachim': 'Десять тфахим',
  'Three amos': 'Три амы',
  'Forty tefachim': 'Сорок тфахим',
  'Middos 2:3 teaches that the Soreg was ten tefachim high. It marked the edge of the Chel, whose sanctity is greater than that of Har HaBayis.':
    'Мидот 2:3 учит, что Сорег был высотой десять тфахим. Он обозначал границу Хейля, святость которого выше святости Храмовой горы.',

  'Shaar Nikanor and the Fifteen Steps': 'Ворота Никанора и пятнадцать ступеней',
  'Fifteen steps, shaped like half of a round threshing floor, rise from Ezras Nashim to the bronze Shaar Nikanor. They match the fifteen Shir HaMa’alos in Tehillim. The Levi’im stood on them with their instruments at Simchas Beis HaShoevah (Middos 2:5, Sukkah 51b).':
    'Пятнадцать ступеней в форме половины круглого гумна поднимаются от Эзрат Нашим к медным воротам Никанора. Они соответствуют пятнадцати псалмам «Шир а-Маалот» в Теилим. На них стояли левиим с музыкальными инструментами во время Симхат Бейт а-Шоэва (Мидот 2:5, Сукка 51б).',
  'Click the fifteen curved steps that lead up to Shaar Nikanor.':
    'Нажмите на пятнадцать полукруглых ступеней, ведущих к воротам Никанора.',
  'They rise from Ezras Nashim, on the eastern side of the Azarah.':
    'Они поднимаются от Эзрат Нашим, с восточной стороны Азары.',
  'These are the fifteen steps of Middos 2:5. The Levi’im sang one Shir HaMa’alos on each of them.':
    'Это пятнадцать ступеней из Мидот 2:5. На каждой из них левиим пели один псалом «Шир а-Маалот».',

  'The Mizbeach HaOlah and the Kevesh': 'Мизбеах а-Ола и Кевеш',
  'The Mizbeach was thirty-two amos square at its base and narrowed by setbacks to the Sovev and then to the place of the Ma’arachah (Middos 3:1). The Kevesh, the ramp on the south side, was thirty-two amos long and sixteen wide (Middos 3:3). West of the Kevesh stood the marble and silver tables (Shekalim 6:4), and Yechezkel 43:13–17 maps the prophetic tiers up to the 24×24 Ariel hearth.':
    'Основание Мизбеаха было квадратом тридцать две на тридцать две амы. Уступами он сужался к Совеву, а затем к месту Маарахи (Мидот 3:1). Кевеш, пандус с южной стороны, был длиной тридцать две амы и шириной шестнадцать амот (Мидот 3:3). К западу от Кевеша стояли мраморный и серебряный столы (Шкалим 6:4), а Йехезкель 43:13–17 описывает ярусы жертвенника из пророчества вплоть до очага Ариэль размером 24×24.',
  'How long was the Kevesh, the ramp to the Mizbeach?': 'Какой длины был Кевеш — пандус, ведущий на Мизбеах?',
  'Sixteen amos': 'Шестнадцать амот',
  'Fifty amos': 'Пятьдесят амот',
  'Thirty-two amos': 'Тридцать две амы',
  'Twelve amos': 'Двенадцать амот',
  'Middos 3:3: the Kevesh stood on the south of the Mizbeach, thirty-two amos long and sixteen wide. It had no steps, as the Torah says, “Do not go up by steps to My altar” (Shmos 20:23).':
    'Мидот 3:3: Кевеш стоял к югу от Мизбеаха, длиной тридцать две амы и шириной шестнадцать амот. Ступеней на нём не было, как сказано в Торе: «Не поднимайся по ступеням к жертвеннику Моему» (Шмот 20:23).',

  'The Heichal and the Ulam': 'Эйхал и Улам',
  'Herod’s sanctuary was a hundred amos high, a hundred wide at the front and seventy at the rear. The Ulam projected fifteen amos beyond the House on each side (Middos 4:6–7). Inside the Heichal, forty amos long and twenty wide, stood the Menorah, the Shulchan and the golden Mizbeach.':
    'Святилище Ирода было высотой сто амот, шириной сто амот спереди и семьдесят сзади. Улам выступал за пределы Дома на пятнадцать амот с каждой стороны (Мидот 4:6–7). Внутри Эйхала, длиной сорок амот и шириной двадцать, стояли Менора, Шульхан и золотой Мизбеах.',
  'Click the House itself, the Heichal with the Ulam before it.':
    'Нажмите на сам Дом — Эйхал и Улам перед ним.',
  'Look west, beyond the Mizbeach and the Kiyor.': 'Посмотрите на запад, за Мизбеах и Кийор.',
  'The House stands at the western end of the Azarah. It is broad at the front, where the Ulam projects, and narrow at the rear.':
    'Дом стоит в западном конце Азары. Он широкий спереди, где выступает Улам, и узкий сзади.',

  // ---- Sacred Vessels and Their Halachos ----
  'Sacred Vessels and Their Halachos': 'Священные сосуды и их законы',
  'Inspect the Aron, the Menorah, the Shulchan and the Kiyor in the Keilim Studio, and learn the measures and rules behind each.':
    'Рассмотрите Арон, Менору, Шульхан и Кийор в студии кейлим и узнайте размеры и законы каждого из них.',

  'Aron HaBris': 'Арон а-Брит',
  'Betzalel made the Aron two and a half amos long, one and a half wide and one and a half high (Shmos 25:10). It was three chests nested one inside another: two of gold around one of wood (Yoma 72b). Rishonim (Rashi & Ramban, Menachos 98b; Ba’al HaTurim; Sefer HaChinuch #95–109; Semag Positive #163–175) expound its golden crown (Zer Zahav) and permanent carrying poles (Badim). Open it in the Keilim Studio to see each layer.':
    'Бецалель сделал Арон длиной две с половиной амы, шириной полторы и высотой полторы амы (Шмот 25:10). Это были три ковчега, вложенные один в другой: два золотых и деревянный между ними (Йома 72б). Ришоним (Раши и Рамбан, Менахот 98б; Бааль а-Турим; Сефер а-Хинух №95–109; Сефер Мицвот Гадоль, повеления №163–175) разъясняют его золотой венец (Зер Заав) и постоянные шесты для переноски (Бадим). Откройте Арон в студии кейлим, чтобы увидеть каждый слой.',
  'How many chests made up the Aron HaBris?': 'Сколько ковчегов составляли Арон а-Брит?',
  'One': 'Один',
  'Two': 'Два',
  'Three': 'Три',
  'Four': 'Четыре',
  'Yoma 72b teaches that Betzalel made three: gold outside, wood in the middle and gold inside. So the wood was covered with gold within and without, as the Torah says (Shmos 25:11).':
    'Йома 72б учит, что Бецалель сделал три ковчега: золотой снаружи, деревянный посередине и золотой внутри. Так дерево было покрыто золотом изнутри и снаружи, как сказано в Торе (Шмот 25:11).',

  'The Menorah': 'Менора',
  'The Menorah was one piece of hammered gold with seven lamps (Shmos 25:31–37). It stood on the south side of the Heichal and the Shulchan on the north (Bava Basra 25b). In the Rambam’s view its branches are straight, as in this model.':
    'Менора была выкована из цельного куска золота и имела семь светильников (Шмот 25:31–37). Она стояла в южной части Эйхала, а Шульхан — в северной (Бава Батра 25б). По мнению Рамбама, её ветви прямые, как в этой модели.',
  'Find the Menorah in the Heichal and click it.': 'Найдите Менору в Эйхале и нажмите на неё.',
  'It stands by the south wall, on your left as you face west.':
    'Она стоит у южной стены, слева от Вас, если смотреть на запад.',
  'The Menorah stood on the south side, opposite the Shulchan on the north (Bava Basra 25b).':
    'Менора стояла с южной стороны, напротив Шульхана с северной (Бава Батра 25б).',

  'The Shulchan and the Lechem HaPanim': 'Шульхан и Лехем а-Паним',
  'The Shulchan was two amos long, one wide and one and a half high (Shmos 25:23). On it lay twelve loaves of Lechem HaPanim in two stacks of six. They were replaced every Shabbos (Vayikra 24:5–8).':
    'Шульхан был длиной две амы, шириной одну и высотой полторы амы (Шмот 25:23). На нём лежали двенадцать хлебов Лехем а-Паним двумя стопками по шесть. Их заменяли каждый Шабат (Ваикра 24:5–8).',
  'How many loaves of Lechem HaPanim lay on the Shulchan?': 'Сколько хлебов Лехем а-Паним лежало на Шульхане?',
  'Seven': 'Семь',
  'Ten': 'Десять',
  'Twelve': 'Двенадцать',
  'Twenty-four': 'Двадцать четыре',
  'The Torah commands twelve loaves, in two stacks of six (Vayikra 24:5–6). They match the twelve tribes.':
    'Тора предписывает двенадцать хлебов двумя стопками по шесть (Ваикра 24:5–6). Они соответствуют двенадцати коленам.',

  'The Kiyor': 'Кийор',
  'The Kiyor stood between the Ulam and the Mizbeach, a little to the south (Middos 3:6). The Kohanim sanctified their hands and feet from it before each service (Shmos 30:18–21). Ben Katin gave it twelve spouts where it had two, so that many Kohanim could wash at once (Yoma 3:10).':
    'Кийор стоял между Уламом и Мизбеахом, немного южнее (Мидот 3:6). Из него коэны освящали руки и ноги перед каждым служением (Шмот 30:18–21). Сначала у него было два крана, а Бен Катин сделал двенадцать, чтобы много коэнов могли омывать руки и ноги одновременно (Йома 3:10).',
  'Click the Kiyor, the copper basin between the Ulam and the Mizbeach.':
    'Нажмите на Кийор — медный умывальник между Уламом и Мизбеахом.',
  'Look just south of the line from the Mizbeach to the Ulam.':
    'Посмотрите чуть южнее линии от Мизбеаха к Уламу.',
  'The Kiyor stood between the Ulam and the Mizbeach, shifted a little to the south, so that the Kohanim could wash on their way to the service (Middos 3:6).':
    'Кийор стоял между Уламом и Мизбеахом, немного сдвинутый к югу, чтобы коэны могли омыть руки и ноги по пути на служение (Мидот 3:6).',

  // ---- Three Sanctuaries Compared ----
  'Three Sanctuaries Compared': 'Сравнение трёх святилищ',
  'Travel from the Mishkan in the desert to the House of Shlomo, the House of Herod and the House of Yechezkel’s vision, and compare what changed.':
    'Пройдите путь от Мишкана в пустыне к Дому Шломо, Дому Ирода и Дому из видения Йехезкеля и сравните, что изменилось.',

  'The Mishkan in the Desert': 'Мишкан в пустыне',
  'The Mishkan was thirty amos long and ten wide and high. It was built of forty-eight gold-covered boards on silver sockets (Shmos 26:15–30), and four coverings were spread over it. Compare the boards of R’ Nechemyah and Rashi (an even amah thick) with those of R’ Yehudah (narrowing upward), and the goat hair lying on the linen (Rashi) with the goat hair a tefach above it (Netziv). It stood in a courtyard of a hundred by fifty amos and could be carried through the desert.':
    'Мишкан был длиной тридцать амот, шириной и высотой по десять амот. Его построили из сорока восьми позолоченных брусьев на серебряных подножиях (Шмот 26:15–30) и накрыли четырьмя покровами. Сравните брусья по мнению рабби Нехемьи и Раши (толщиной в аму по всей высоте) и по мнению рабби Йеуды (сужаются кверху), а также покров из козьей шерсти, лежащий на льняном (Раши), и поднятый на тефах над ним (Нецив). Мишкан стоял во дворе сто на пятьдесят амот, и его можно было переносить по пустыне.',
  'How many coverings were spread over the boards of the Mishkan?': 'Сколько покровов лежало на брусьях Мишкана?',
  'Five': 'Пять',
  'There were four: the woven Yeri’os with Cheruvim, the Yeri’os Izim of goat hair, the covering of red-dyed ram skins and the covering of Tachash skins (Shmos 26:1–14).':
    'Их было четыре: тканые Йериот с крувим, Йериот Изим из козьей шерсти, покров из бараньих кож, окрашенных в красный цвет, и покров из кож тахаша (Шмот 26:1–14).',

  'The House of Shlomo': 'Дом Шломо',
  'Shlomo’s House was sixty amos long, twenty wide and thirty high (Melachim I 6:2), with side chambers around it. In the court stood the Yam Shel Shlomo, a bronze basin ten amos across and five high that rested on twelve oxen (Melachim I 7:23–25).':
    'Дом Шломо был длиной шестьдесят амот, шириной двадцать и высотой тридцать (Мелахим I 6:2), а вокруг него шли боковые помещения. Во дворе стоял Ям шель Шломо — медный бассейн десять амот в поперечнике и пять в высоту, который держался на двенадцати быках (Мелахим I 7:23–25).',
  'Click the Yam Shel Shlomo, the great bronze basin on twelve oxen.':
    'Нажмите на Ям шель Шломо — большой медный бассейн на двенадцати быках.',
  'Look south of the Heichal, in the court.': 'Посмотрите во дворе, к югу от Эйхала.',
  'The Yam stood on the southeast of the House, on twelve bronze oxen that faced the four directions in groups of three (Melachim I 7:25, 7:39).':
    'Ям стоял к юго-востоку от Дома на двенадцати медных быках, обращённых по трое к четырём сторонам света (Мелахим I 7:25, 7:39).',

  'The House of Herod': 'Дом Ирода',
  'Herod rebuilt the Heichal a hundred amos high, a hundred wide at the front and seventy at the rear (Middos 4:6–7). In Bayis Sheni the Kodesh HaKodashim held no Aron. The Kohen Gadol set the pan of incense on the Even HaShtiyah (Yoma 5:2).':
    'Ирод перестроил Эйхал: высота сто амот, ширина сто амот спереди и семьдесят сзади (Мидот 4:6–7). В Бейт Шени в Кодеш а-Кодашим не было Арона. Коэн Гадоль ставил совок с воскурением на Эвен а-Штия (Йома 5:2).',
  'The sanctuary of Bayis Sheni was broad in front and narrow behind. Which animal did the Sages compare it to?':
    'Святилище Бейт Шени было широким спереди и узким сзади. С каким животным сравнили его мудрецы?',
  'An ox': 'С быком',
  'A lion': 'Со львом',
  'An eagle': 'С орлом',
  'A dove': 'С голубем',
  'Middos 4:7 compares it to a lion: the Ulam projected fifteen amos on each side, so the House was broad in front and narrow behind, as a lion is.':
    'Мидот 4:7 сравнивает его со львом: Улам выступал на пятнадцать амот с каждой стороны, поэтому Дом был широким спереди и узким сзади, как лев.',

  'The House of Yechezkel’s Vision': 'Дом из видения Йехезкеля',
  'Yechezkel saw the future House in his vision (Yechezkel 40–48), including the prophetic altar tiers up to the 24×24 Ariel hearth (Yechezkel 43:13–17). The Rambam teaches that Melech HaMoshiach will build the Beis HaMikdash in its place (Hilchos Melachim 11:1; Sefer HaChinuch #95). In the vision, water flows out from beneath the threshold of the House toward the east (Yechezkel 47:1).':
    'Йехезкель увидел в видении будущий Дом (Йехезкель 40–48), в том числе ярусы жертвенника вплоть до очага Ариэль размером 24×24 (Йехезкель 43:13–17). Рамбам учит, что Мелех а-Машиах построит Бейт а-Микдаш на его месте (Законы о царях 11:1; Сефер а-Хинух №95). В видении из-под порога Дома на восток вытекает вода (Йехезкель 47:1).',
  'Click the water that flows out from beneath the threshold of the House.':
    'Нажмите на воду, вытекающую из-под порога Дома.',
  'Look beneath the threshold on the south side of the House, near the Mizbeach.':
    'Посмотрите под порогом с южной стороны Дома, рядом с Мизбеахом.',
  'The water flows eastward from beneath the threshold, on the south side of the Mizbeach, and grows into a river that heals the waters it reaches (Yechezkel 47:1–9).':
    'Вода течёт на восток из-под порога, с южной стороны Мизбеаха, и становится рекой, которая исцеляет воды, до которых доходит (Йехезкель 47:1–9).',
};

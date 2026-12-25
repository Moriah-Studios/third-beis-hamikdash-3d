#!/usr/bin/env node
/**
 * Halacha audit check: every text, citation and staging fix from the Cycle 1 audit of stories and sources, in all six languages.
 *
 * It loads the data the app shows and reads each corrected text in English, Hebrew, Spanish, French, Russian and Yiddish.
 * `has` lists what a text must say and `not` lists the old mistake. The numbers (1.1, 2.5, 3.10 …) are the numbers of the audit.
 *
 * Usage: node scripts/test-halacha-audit-fixes.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const ROOT = resolve(import.meta.dirname, '..');
const LANGS = ['en', 'he', 'es', 'fr', 'ru', 'yi'];
const PACKS = ['es', 'fr', 'ru', 'yi'];
const vite = await createServer({
  root: ROOT, configFile: false, appType: 'custom', logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] },
});

const failures = [];
let checks = 0;
const check = (ok, message) => { checks += 1; if (!ok) failures.push(message); };
const flat = (value) => (typeof value === 'string' ? value : value && typeof value === 'object' ? Object.values(value).map(flat).join('\n') : '');
const list = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

/** Every text that was read, so that the checks on letters and on barred names cover all of them. */
const read = [];
/** Reads one fix in the languages of `texts`. `has` and `not` map a language to a pattern or to several. */
function fix(id, texts, has, not = {}) {
  for (const [lang, value] of Object.entries(texts)) {
    const text = flat(value);
    check(text.length > 0, `${id} [${lang}]: the text is missing`);
    read.push({ id, lang, text });
    for (const want of list(has[lang])) check(want.test(text), `${id} [${lang}]: does not say ${want} in “${text.slice(0, 160)}…”`);
    for (const bar of list(not[lang])) check(!bar.test(text), `${id} [${lang}]: still says ${bar} in “${text.slice(0, 160)}…”`);
  }
  for (const lang of [...Object.keys(has), ...Object.keys(not)]) check(lang in texts, `${id} [${lang}]: is not read`);
}

try {
  const load = (path) => vite.ssrLoadModule(`/src/data/${path}.ts`);
  const { SHITTAH_CONTROLS } = await load('shittos');
  const { DEFAULT_SHITTAH } = await load('shittahDefaults');
  const { SHITTAH_GHOST_ERAS, diffShittahOptions } = await load('shittahDiff');
  const { SOURCE_ENTRIES, SOURCE_LIBRARY, SOURCE_MAP } = await load('sources');
  const { SOURCE_ENTRIES_HE } = await load('sourcesHe');
  const { AVODAH_SEQUENCES } = await load('sequences');
  const { getAvodahStageGuide } = await load('avodahGuide');
  const { FESTIVAL_EVENTS, getEventForEra } = await load('events');
  const { PLAYTHROUGHS } = await load('playthroughs');
  const { TANACH_STORIES, STORY_ID_ALIASES, resolveStoryId, getTanachStory } = await load('stories');
  const { EARLY_EXTRA_STORIES } = await load('storiesExtraEarly');
  const { LATER_EXTRA_STORIES } = await load('storiesExtraLater');
  const { STORY_COMMENTARIES } = await load('storyCommentaries');
  const { STORY_MENU } = await load('grandeur');
  const { STORY_COUNT } = await load('openingCounts');
  const { AMAH } = await load('dimensions');
  const { createStoryStage } = await vite.ssrLoadModule('/src/builders/storyStage.ts');
  const { WalkGround } = await vite.ssrLoadModule('/src/cinematic/flythrough.ts');
  const packs = {};
  for (const lang of PACKS) {
    const up = lang.toUpperCase();
    packs[lang] = {
      controls: (await load(`locales/${lang}`)).default.shittahControls,
      summaries: (await load(`locales/${lang}ContentData`))[`${up}_SHITTAH_SUMMARIES`],
      sources: (await load(`locales/${lang}SourcesB`))[`${up}_SOURCES_B`],
      sequences: (await load(`locales/${lang}AvodahSeq`))[`${up}_AVODAH_SEQUENCES`],
      playthroughs: (await load(`locales/${lang}Playthroughs`))[`${up}_PLAYTHROUGHS`],
      storiesA: (await load(`locales/${lang}StoriesA`))[`${up}_STORIES_A`],
      stories: (await load(`locales/${lang}StoriesB`))[`${up}_STORIES_B`],
      avodahGuideA: (await load(`locales/${lang}AvodahGuideA`))[`${up}_AVODAH_GUIDES_A`],
      eventsA: (await load(`locales/${lang}EventsA`))[`${up}_EVENTS_A`],
      eventsB: (await load(`locales/${lang}EventsB`))[`${up}_EVENTS_B`],
    };
  }
  const six = (en, he, pack) => ({ en, he, ...Object.fromEntries(PACKS.map((lang) => [lang, pack(packs[lang])])) });

  /** One reading of a Shittah control: its label, its description and its citation, and in the packs its label and summary. */
  const control = (key) => { const found = SHITTAH_CONTROLS.find((c) => c.key === key); assert.ok(found, `no control ${key}`); return found; };
  const reading = (key, value) => {
    const c = control(key);
    const at = c.values.indexOf(value);
    assert.ok(at >= 0, `${key} has no reading ${value}`);
    const option = `option${'ABCDEFGH'[at]}`;
    return six(c.en[option], c.he[option], (pack) => {
      const { options } = pack.controls[key];
      return [Array.isArray(options) ? options[at] : options[value], pack.summaries[key][at]];
    });
  };
  /** The short line of a reading in the table that compares two sets of choices. */
  const diffLine = (key, value) => {
    const other = control(key).values.find((v) => v !== value);
    const row = diffShittahOptions({ ...DEFAULT_SHITTAH, [key]: other }, { ...DEFAULT_SHITTAH, [key]: value });
    const text = JSON.stringify(row);
    return { text, key };
  };
  const source = (id) => {
    assert.ok(SOURCE_MAP[id] && SOURCE_ENTRIES_HE[id], `no source ${id}`);
    return six(SOURCE_MAP[id], SOURCE_ENTRIES_HE[id], (pack) => pack.sources[id]);
  };
  const stage = (sequence, id) => {
    const found = AVODAH_SEQUENCES[sequence].stages.find((s) => s.id === id);
    assert.ok(found, `no stage ${id} in ${sequence}`);
    return six(found.en, found.he, (pack) => pack.sequences[sequence].stages[id]);
  };
  const eventStage = (event, id) => {
    const found = FESTIVAL_EVENTS.find((e) => e.id === event)?.stages.find((s) => s.id === id);
    assert.ok(found, `no stage ${id} in ${event}`);
    return { en: found.en, he: found.he };
  };
  const walk = (value, lang) => {
    if (!value || typeof value !== 'object') return [];
    if (typeof value[lang] === 'string') return [value[lang]];
    return Object.values(value).flatMap((v) => walk(v, lang));
  };
  /** The English and the Hebrew of a structure that holds `{ en, he }` pairs. */
  const pairs = (value) => ({ en: walk(value, 'en'), he: walk(value, 'he') });
  const step = (journey, id) => { const found = PLAYTHROUGHS[journey].steps.find((s) => s.id === id); assert.ok(found, `no step ${id}`); return found; };
  const choiceOf = (journey, stepId, id) => {
    const found = step(journey, stepId).choices?.find((c) => c.id === id);
    if (!found) { check(false, `${journey}/${stepId} has no choice ${id}`); return {}; }
    const { en, he } = pairs(found);
    return six(en, he, (pack) => pack.playthroughs[journey].steps[stepId].choices[id]);
  };
  const narrative = (journey, id) => {
    const { en, he } = step(journey, id).narrative;
    return six(en, he, (pack) => pack.playthroughs[journey].steps[id].narrative);
  };
  const scene = (story, id) => {
    const found = LATER_EXTRA_STORIES[story].scenes.find((s) => s.id === id);
    assert.ok(found, `no scene ${id}`);
    return six([found.narration.en, found.citation.en], [found.narration.he, found.citation.he], (pack) => pack.stories[story].scenes[id].narration);
  };

  // --- Tier 1 -------------------------------------------------------------------------------------------------------
  fix('1.1 R’ Yose: one Paroches, fastened on the north', reading('sheniParochesCount', 'r_yose_single'), {
    en: [/fastened on the north \(Yoma 51b, Rashi\)/], he: [/פרופה מן הצפון \(יומא נא ע״ב, רש״י\)/],
    es: [/sujeta al norte \(Yomá 51b, Rashi\)/], fr: [/attachée au nord \(Yoma 51b, Rachi\)/],
    ru: [/закреплена с севера \(Йома 51б, Раши\)/], yi: [/צוגעבונדן אויף צפון \(יומא נ״א ע״ב, רש״י\)/],
  });

  const NO_RAMBAM_AISLE = { en: /Rambam/, he: /רמב״ם/, es: /Rambam/, fr: /Rambam/, ru: /Рамбам/, yi: /רמב״ם/ };
  fix('1.2 A, the south aisle', reading('yomKippurHeichalRoute', control('yomKippurHeichalRoute').values[0]), {
    en: [/Yoma 51b–52a/, /Rabbeinu Chananel/], he: [/יומא נא ע״ב–נב ע״א/, /רבנו חננאל/], es: [/Yomá 51b–52a/, /Rabenu Jananel/],
    fr: [/Yoma 51b–52a/, /Rabbénou ‘Hananel/], ru: [/Йома 51б–52а/, /Хананел/], yi: [/יומא נ״א ע״ב–נ״ב ע״א/, /רבנו חננאל/],
  }, NO_RAMBAM_AISLE);
  fix('1.2 B, R’ Meir turns north', reading('yomKippurHeichalRoute', 'center_altar_shulchan'), {
    en: [/then turns north to the opening on the north side/, /R’ Yose’s single Paroches/], he: [/ופונה צפונה אל הפתח שבצד צפון/, /הפרוכת האחת של רבי יוסי/],
    es: [/giraba al norte hacia la abertura del lado norte/, /única Parojet de R\. Yosé/], fr: [/tournait au nord vers l’ouverture du côté nord/, /Parokheth unique de R’ Yossé/],
    ru: [/поворачивал на север к проёму с северной стороны/, /одной Парохет р\. Йосе/], yi: [/זיך געקערט אויף צפון צום פתח אויף דער צפון־זייט/, /ר׳ יוסי׳ס איין פרוכת/],
  }, { ...NO_RAMBAM_AISLE, en: [/south/i, /Rambam/], he: [/דרום/, /רמב״ם/], es: [/\bsur\b/, /Rambam/], fr: [/\bsud\b/, /Rambam/], ru: [/южн|на юг/, /Рамбам/], yi: [/דרום/, /רמב״ם/] });
  fix('1.2 C, R’ Yose goes straight', reading('yomKippurHeichalRoute', 'north_shulchan_wall'), {
    en: [/straight along the north wall to the opening on the north side, with no turn/], he: [/ישר לאורך הכותל אל הפתח שבצד צפון, בלי לפנות/],
    es: [/recto a lo largo del muro norte hasta la abertura del lado norte, sin ningún giro/], fr: [/tout droit le long du mur nord jusqu’à l’ouverture du côté nord, sans aucun détour/],
    ru: [/прямо вдоль северной стены к проёму с северной стороны, без поворота/], yi: [/גלייך לענג־אויס דער צפון־וואַנט צום פתח אויף דער צפון־זייט, אָן זיך צו קערן/],
  }, { en: [/breadth/, /south/i, /Rambam/], he: [/דרום/, /רמב״ם/], es: [/\bsur\b/, /ancho/], fr: [/\bsud\b/, /largeur/], ru: [/южн/, /ширин/], yi: [/דרום/] });
  for (const [key, value, en, he] of [
    ['yomKippurHeichalRoute', 'center_altar_shulchan', 'then a turn north to the opening on the north side', 'ופנייה צפונה אל הפתח שבצד צפון'],
    ['yomKippurHeichalRoute', 'north_shulchan_wall', 'straight to the opening on the north side with no turn', 'ישר אל הפתח שבצד צפון בלי לפנות'],
    ['sheniParochesCount', 'r_yose_single', 'fastened on the north', 'פרופה מן הצפון'],
    ['menorahHeight', 'toras_haolah_17', 'per Toras HaOlah', 'כתורת העולה'],
    ['terumasHaDeshenGarments', 'four_bigdei_kehunah', 'lesser than those of other Avodah', 'פחותים מבגדי שאר העבודות'],
    ['pesachDoorsClosing', 'rava_manual_noalin', 'shut by hand', 'סגרו בידי אדם'],
    ['bigdeiLavanGrade', 'chachamim_18_maneh', 'afternoon Bigdei Lavan (Chachamim) — 30 maneh total', '12 מנה בערב (חכמים) — 30 מנה סך הכול'],
    ['nerMaaraviWicks', 'second_east', 'Rashi on Megillah 21b', 'רש״י על מגילה כא ע״ב'],
  ]) {
    const { text } = diffLine(key, value);
    check(text.includes(en), `comparison of ${key}: ${value} does not say “${en}”`);
    check(text.includes(he), `comparison of ${key}: ${value} does not say “${he}”`);
  }
  check(Object.keys(SHITTAH_GHOST_ERAS).length > 0, 'the comparison table did not load');

  fix('1.3 the molds of the Lechem HaPanim', source('sacred_craftsmen_avtinas_garmu'), {
    en: [/Menachos 94a, which names no materials/, /Rashi on Shmos 25:29 describes an iron baking mold and a gold cooling mold/, /5:8, holds that all three molds were gold/],
    he: [/רש״י/, /ברזל/, /ה, ח|ה׳, ח׳/, /זהב/],
    es: [/no nombra materiales/, /Rashi sobre Shemot 25:29 describe un molde de hierro para hornear y uno de oro para enfriar/, /5:8\) sostiene que los tres moldes eran de oro/],
    fr: [/ne nomme aucun matériau/, /Rachi sur Chémoth 25:29 décrit un moule de fer pour la cuisson/, /5:8\), les trois moules étaient en or/],
    ru: [/материал не назван/, /Раши к Шмот 25:29 описывает железную форму для выпечки/, /5:8\), все три формы были золотыми/],
    yi: [/שמות כ״ה, כ״ט באַשרייבט אַן אייזערנעם דפוס צום באַקן/, /ה׳, ח׳\) זיינען אַלע דריי דפוסים געווען פון גאָלד/],
  }, { en: /iron (kneading|shaping|dough)|kneading \(iron\)/i, es: /hierro para (dar forma|amasar)/, fr: /fer pour (façonner|pétrir)/, ru: /железн[а-я]+ (форм[а-я]+ )?для теста/ });

  const heUtensils = Object.values(SOURCE_ENTRIES_HE).filter((e) => /הכוז|כוז ·/.test(JSON.stringify(e.subDetails ?? '')) && /טני/.test(JSON.stringify(e.subDetails ?? '')));
  const enUtensils = SOURCE_ENTRIES.filter((e) => JSON.stringify(e).includes('Kuz · gold')).map((e) => e.subDetails);
  check(enUtensils.length === 1 && heUtensils.length >= 1, 'the source of the four vessels of the morning is not found once');
  fix('1.4 and 1.5 the Teni and the Kuz in the sources', { en: enUtensils, he: heUtensils }, {
    en: [/The Teni is for the ashes of the inner incense altar/, /Only the Kuz goes on the second step of the Even HaMa’alos/, /The Kuz receives the burnt wicks and the leftover oil/],
    he: [/הטני[^\n]*דשן|דשן[^\n]*הטני|הטני[^\n]*מזבח/, /הכוז[^\n]*הפתילות/],
  }, { en: [/Teni[^\n]*(ash|lamp)[^\n]*Menorah/, /Kuz[^\n]*fresh oil/] });

  fix('1.5 the Kuz takes the old wicks and oil', stage('tamid', 'daily_menorah_dishun'), {
    en: [/clears the old wicks and oil from the lamps of the Menorah into the golden Kuz, and puts in fresh oil and wicks/, /3:17/],
    he: [/מוציא מנרות המנורה את הפתילות והשמן הישנים אל הכוז/, /ג, יז/], es: [/pasa las mechas y el aceite viejos .* al Kuz de oro, y pone aceite y mechas nuevos/],
    fr: [/vide les vieilles mèches et l’huile restante .* dans le Kouz en or/], ru: [/убирает старые фитили и масло .* в золотой куз/],
    yi: [/די אַלטע קנויטן און דעם אַלטן אויל .* אינעם גאָלדענעם כוז/],
  });
  const guide = (id) => { const s = AVODAH_SEQUENCES.tamid.stages.find((x) => x.id === id); return pairs(getAvodahStageGuide('tamid', id, s, 'bayis_sheni', DEFAULT_SHITTAH)); };
  fix('1.5 the Kuz in the guide', guide('daily_menorah_dishun'), {
    en: [/Clear the old wicks and oil into the golden Kuz, and put in fresh oil and wicks/], he: [/הפתילות והשמן הישנים אל הכוז/],
  });

  /** The fifteen officers of the Rambam, Klei HaMikdash 7:1, in his order. */
  const OFFICERS = {
    en: ['times', 'locking the gates', 'guards', 'singers', 'cymbal', 'lotteries', 'bird offerings', 'seals', 'libations', 'sick', 'water', 'Beis Garmu', 'Beis Avtinas', 'Paroches', 'garments'],
    he: ['הזמנים', 'נעילת השערים', 'השומרים', 'המשוררים', 'הצלצל', 'הפייסות', 'הקינים', 'החותמות', 'הנסכים', 'החולים', 'המים', 'בית גרמו', 'בית אבטינס', 'הפרוכת', 'הבגדים'],
    es: ['tiempos', 'cierre de las puertas', 'guardias', 'cantores', 'címbalo', 'sorteos', 'ofrendas de aves', 'sellos', 'libaciones', 'enfermos', 'agua', 'Beit Garmu', 'Beit Avtinas', 'Parojet', 'vestiduras'],
    fr: ['temps', 'fermeture des portes', 'gardes', 'chanteurs', 'cymbale', 'tirages au sort', 'offrandes d’oiseaux', 'sceaux', 'libations', 'malades', 'eau', 'Beith Garmou', 'Beith Avtinas', 'Parokheth', 'vêtements'],
    ru: ['временами', 'запиранием ворот', 'стражей', 'певцами', 'кимвалом', 'жребиями', 'птичьими', 'печатями', 'возлияниями', 'больными', 'водой', 'Бейт Гарму', 'Бейт Автинас', 'Парохет', 'облачениями'],
    yi: ['זמנים', 'טויערן', 'שומרים', 'משוררים', 'צלצל', 'פייסות', 'קינים', 'חותמות', 'נסכים', 'קראַנקע', 'וואַסער', 'בית גרמו', 'בית אבטינס', 'פרוכת', 'בגדים'],
  };
  const officers = source('fifteen_memunim');
  fix('1.6 the officers', officers, {
    en: [/7:3/, /7:5/, /Yerushalmi Shekalim 5:1/, /Yoma 23a/], he: [/ירושלמי/, /יומא כ״?ג ע״א/, /בן בבי/], es: [/7:3/, /7:5/, /Yerushalmi/, /Yomá 23a/],
    fr: [/7:3/, /7:5/, /Yérouchalmi/, /Yoma 23a/], ru: [/7:3/, /7:5/, /Йерушалми/, /Йома 23а/], yi: [/ז׳, ג׳/, /ז׳, ה׳/, /ירושלמי/, /יומא כ״ג ע״א/],
  }, { en: /over the trumpets|trumpet officer|Chavit/i, he: /חבית/, es: /Javit/, fr: /‘Havit/, ru: /хавит/i, yi: /חבית/ });
  for (const [lang, names] of Object.entries(OFFICERS)) {
    const { summary } = lang === 'en' ? SOURCE_MAP.fifteen_memunim : lang === 'he' ? SOURCE_ENTRIES_HE.fifteen_memunim : packs[lang].sources.fifteen_memunim;
    const parts = summary.split(/\(\d+\) /).slice(1);
    check(parts.length === 15, `1.6 [${lang}]: ${parts.length} officers are numbered, not 15`);
    names.forEach((name, i) => check(parts[i]?.includes(name), `1.6 [${lang}]: officer ${i + 1} is not “${name}” but “${parts[i]?.slice(0, 60)}”`));
  }
  fix('1.7 used garments', source('bigdei_kehunah_maintenance'), {
    en: [/\(1\) soiled garments are never laundered/, /\(2\) worn trousers and sashes become wicks for Simchas Beis HaSho’evah/, /\(3\) worn tunics become wicks for the Menorah/, /Gives the total for the two sets/],
    he: [/\(1\) בגדים שנתלכלכו אין מכבסים אותם לעולם/, /\(2\) מכנסיים ואבנטים שבלו נעשים פתילות לשמחת בית השואבה/, /\(3\) כתנות שבלו נעשות פתילות למנורה/],
    es: [/\(1\) las prendas manchadas nunca se lavan/, /\(2\) los pantalones y los cinturones .* Simjat Beit HaSho’evá/, /\(3\) las túnicas .* Menorah/],
    fr: [/\(1\) les vêtements souillés ne sont jamais lavés/, /\(2\) les pantalons et les ceintures .* Sim’hath Beith HaChoéva/, /\(3\) les tuniques .* Ménora/],
    ru: [/\(1\) загрязнённые одежды никогда не стирают/, /\(2\) изношенные штаны и пояса .* Симхат Бейт а-Шоэва/, /\(3\) изношенные туники .* Меноры/],
    yi: [/\(1\) פאַרשמוצטע בגדים וואַשט מען קיינמאָל ניט/, /\(2\) .*מכנסיים און אבנטים .*שמחת בית השואבה/, /\(3\) .*כתנות .*מנורה/],
  });

  fix('1.8 the people escort him home', choiceOf('yom_kippur_kohen_gadol', 'yk_crimson_wool', 'yeshayahu_white'), {
    en: [/In your own clothes you leave in peace, and the people escort you home/], he: [/בבגדי עצמך אתה יוצא בשלום, והעם מלווים אותך עד ביתך/], es: [/Con su propia ropa sale usted en paz, y el pueblo lo acompaña a su casa/],
    fr: [/Dans vos propres vêtements vous sortez en paix, et le peuple vous raccompagne/], ru: [/В собственной одежде Вы выходите с миром, и народ провожает Вас/], yi: [/אין אייערע אייגענע קליידער .* דאָס פאָלק באַגלייט אייך אַהיים/],
  }, { en: /Bigdei Zahav|you escort/i, he: /בגדי זהב|אתה מלווה/, es: /Bigdéi? Zahav/i, fr: /Bigdé[iï]? Zahav/i, ru: /Бигдей Заав/i, yi: /בגדי זהב/ });

  fix('1.9 the flute plays until Har HaBayis', narrative('bikkurim_shavuos', 'bikkurim_shoulder'), {
    en: [/until you reached Har HaBayis\. Here it stops \(Bikkurim 3:4\)/], he: [/עד שהגעת להר הבית\. כאן הוא פוסק \(ביכורים ג׳, ד׳\)/], es: [/hasta llegar a Har HaBayit\. Aquí se detiene \(Bikurim 3:4\)/],
    fr: [/jusqu’au Har HaBayith\. Ici elle s’arrête \(Bikourim 3:4\)/], ru: [/пока Вы не дошли до Ар а-Байт\. Здесь она умолкает \(Бикурим 3:4\)/], yi: [/ביז איר זענט אָנגעקומען צום הר הבית\. דאָ הערט ער אויף \(ביכורים ג׳, ד׳\)/],
  });

  fix('1.10 the children of the Parah', source('parah_beis_haeven'), {
    en: [/sat on doors laid across oxen, with cups of stone in their hands/], he: [/דלתות/, /שוורים/, /כוסות של אבן/], es: [/puertas colocadas sobre bueyes, con copas de piedra/],
    fr: [/portes posées sur des bœufs, des coupes de pierre/], ru: [/дверях, положенных на быков, с каменными чашами/], yi: [/טירן וואָס זיינען געלעגן אויף אָקסן, מיט שטיינערנע בעכערס/],
  }, { en: /water jars|stone jars/i, he: /כדי אבן|כדים/, es: /tinaja|cántaro/, fr: /jarre/, ru: /кувшин/, yi: /קרוג|קריג/ });
  {
    const parah = FESTIVAL_EVENTS.find((e) => e.id === 'parah_adumah');
    const texts = parah.stages.map((s) => getAvodahStageGuide('parah_adumah', s.id, s, 'bayis_sheni', DEFAULT_SHITTAH));
    fix('1.10 the children in the guide', pairs(texts), { en: [/Children sit on doors laid across oxen, with cups of stone/], he: [/תינוקות יושבים על דלתות שעל גבי שוורים, וכוסות של אבן/] }, { en: /stone jars|water jars/i });
  }

  fix('1.11 the 82 ribo', source('thirteen_parochos'), {
    en: [/82 ribo \(820,000\)/, /or, in some texts, 82 maidens \(rivos, Bartenura\)/], he: [/ריבוא \(820,000\)/, /ויש גורסים שמונים ושתיים ריבות/, /רע״ב/], es: [/82 ribó \(820\.000\)/, /en algunos textos, 82 muchachas/],
    fr: [/82 ribo \(820 000\)/, /dans certains textes, 82 jeunes filles/], ru: [/82 рибо \(820 000\)/, /в некоторых текстах — 82 девушки/], yi: [/82 ריבוא \(820,000\)/, /אין טייל נוסחאות, 82 מיידלעך/],
  });
  for (const [lang, first, then] of [['en', 'ribo', 'maidens'], ['es', 'ribó', 'muchachas'], ['fr', 'ribo', 'jeunes filles'], ['ru', 'рибо', 'девушки'], ['yi', 'ריבוא', 'מיידלעך']]) {
    const { summary, dimension } = lang === 'en' ? SOURCE_MAP.thirteen_parochos : packs[lang].sources.thirteen_parochos;
    check(summary.indexOf(first) >= 0 && summary.indexOf(first) < summary.indexOf(then), `1.11 [${lang}]: the 82 ribo do not come first`);
    check(dimension.includes(first) && !dimension.includes(then), `1.11 [${lang}]: the measure still counts maidens: ${dimension}`);
  }
  {
    const { summary } = SOURCE_ENTRIES_HE.thirteen_parochos;
    check(summary.search(/ריבוא|רבוא/) < summary.search(/ריבות/), '1.11 [he]: the 82 ribo do not come first');
  }

  // 1.12: a trumpet is in the hands of a Kohen, in this row and in every other scene of this file.
  {
    const code = readFileSync(resolve(ROOT, 'src/builders/festivalStaging.ts'), 'utf8');
    /** The whole call that opens at `at`, brackets matched, with strings and comments skipped. */
    const callAt = (at) => {
      let depth = 0;
      for (let i = code.indexOf('(', at); i < code.length; i += 1) {
        const c = code[i];
        if (c === '/' && code[i + 1] === '/') { i = code.indexOf('\n', i); continue; }
        if (c === '/' && code[i + 1] === '*') { i = code.indexOf('*/', i) + 1; continue; }
        if (c === '\'' || c === '"') { do { i += code[i] === '\\' ? 2 : 1; } while (code[i] !== c); continue; }
        if (c === '(') depth += 1;
        if (c === ')' && (depth -= 1) === 0) return code.slice(at, i + 1);
      }
      return '';
    };
    const calls = [...code.matchAll(/kit\.figure\(/g)].map((m) => callAt(m.index));
    const horns = calls.filter((call) => call.includes('drawTrumpet('));
    const uses = [...code.matchAll(/(?<!function )drawTrumpet\(/g)].length;
    check(horns.length === uses && uses >= 8, `1.12: ${horns.length} figures blow trumpets, but drawTrumpet is used ${uses} times`);
    for (const call of horns) check(/^kit\.figure\('[^']*', [^,]+, (KOHEN|WHITE_KOHEN|\{ \.\.\.KOHEN)\b/.test(call), `1.12: a trumpet is not in the hands of a Kohen: ${call.slice(0, 90)}`);
    const row = code.slice(code.indexOf('const players: readonly THREE.BufferGeometry[]'), code.indexOf('kit.still(\'Leviim at night\''));
    check(row.length > 0 && !row.includes('drawTrumpet('), '1.12: the row of Leviim at night still holds a trumpet');
    const players = [...row.matchAll(/kit\.figure\('(\w+)', '\w+', (\w+)/g)].map((m) => [m[1], m[2]]);
    check(players.length === 4 && players.every(([, garb]) => garb === 'LEVI'), `1.12: the row is not four Levi’im with instruments: ${JSON.stringify(players)}`);
    const order = JSON.parse(row.match(/const order = (\[[\d, ]+\])/)?.[1] ?? '[]');
    check(order.length === 12 && order.every((i) => i < players.length) && players.every((_, i) => order.includes(i)), `1.12: the order of the players does not fit the row: ${order}`);
    check(/still\('two Kohanim with trumpets'/.test(code), '1.12: the two Kohanim at the eastern gate are gone');
  }

  fix('1.13 the cords of the Tzitz', scene('tzitz_choshen_vestments', 'vestments_tzitz_forehead'), {
    en: [/Three cords of techeiles .* \(Rashi\)/, /The Rambam describes a single cord through its two ends/, /Rashi on Shemos 28:37/, /Klei HaMikdash 9:1–2/], he: [/לפי רש״י .*שלושה פתילי תכלת/, /הרמב״ם מתאר פתיל אחד/, /רש״י על שמות כ״ח, ל״ז/],
    es: [/Tres cordones .* \(Rashi\)\. El Rambam describe un solo cordón/], fr: [/Trois cordons .* \(Rachi\)\. Le Rambam décrit un seul cordon/], ru: [/Три шнура .* \(Раши\)\. Рамбам описывает один шнур/], yi: [/דריי תכלת־שנורן .* \(רש״י\)\. דער רמב״ם באַשרייבט איין שנור/],
  });

  fix('1.14 the stone Soreg', reading('soregMaterial', 'limestone_lattice'), {
    en: [/The Mishnah \(Middos 2:3; Beis HaBechirah 5:3\) specifies only the 10-tefach height; stone follows Josephus and Second Temple archaeology \(while Bartenura & Tiferes Yisrael describe wooden lattice\)\./],
    he: [/רק את הגובה/, /יוספוס/, /ברטנורא ותפארת ישראל/], es: [/solo la altura/, /Josefo/, /Bartenura y Tiféret Israel/], fr: [/que la hauteur/, /Josèphe/, /Bartenoura/], ru: [/только высоту/, /Иосифу Флавию/, /Бартенура/], yi: [/נאָר די הייך/, /יוספוס/, /ברטנורא/],
  });
  check(DEFAULT_SHITTAH.soregMaterial === 'limestone_lattice', '1.14: the default of the Soreg has changed');

  // --- Tier 2 -------------------------------------------------------------------------------------------------------
  const NAME = {
    en: [/The Mishnah describes the Name as written/, /After Shimon HaTzaddik the Kohanim no longer said it \(Yoma 39b\)/], he: [/ככתבו/, /לאחר שמעון הצדיק שוב לא אמרוהו הכהנים/], es: [/Después de Shimón HaTzaddik los Kohanim ya no lo pronunciaban \(Yomá 39b\)/],
    fr: [/Après Chimon HaTsadik, les Kohanim ne le prononçaient plus \(Yoma 39b\)/], ru: [/После Шимона а-Цадика коэны его больше не произносили \(Йома 39б\)/], yi: [/נאָך שמעון הצדיק האָבן די כהנים אים מער ניט אַרויסגעזאָגט \(יומא ל״ט ע״ב\)/],
  };
  const ANSWERS = { en: [/Baruch Shem/, /Rashi[^\n]*40b|40b[^\n]*Rashi/, /Baruch Hashem Elokim/, /14:9/], he: [/ברוך שם/, /רש״י/, /ברוך ה׳ אלוקים אלוקי ישראל/, /רמב״ם/] };
  const both = { en: [...NAME.en, ...ANSWERS.en], he: [...NAME.he, ...ANSWERS.he] };
  fix('2.1 the Name in the daily Avodah', stage('tamid', 'daily_birkas_kohanim_shir'), { ...NAME, en: [...NAME.en, /Baruch Shem/, /Baruch Hashem Elokim/, /Rashi on Sotah/, /14:9–10/], he: both.he });
  fix('2.1 the Name in the guide', guide('daily_birkas_kohanim_shir'), both);
  fix('2.1 the Name on Rosh Chodesh', eventStage('rosh_chodesh', 'rc_birkas_kohanim'), { en: [...NAME.en, /40b/, /Baruch Shem/, /Baruch Hashem Elokim/, /14:9–10/], he: both.he });
  const PEOPLE = {
    es: [/Rashi, Sotá 40b/, /Rambam, Tefilá 14:9/], fr: [/Rachi, Sota 40b/, /Rambam, Téfila 14:9/], ru: [/Раши, Сота 40б/, /Рамбам, Тфила 14:9/], yi: [/רש״י, סוטה מ׳ ע״ב/, /רמב״ם, תפילה י״ד, ט׳/],
  };
  fix('2.1 the Name in the morning of a Kohen', choiceOf('kohen_morning_payis', 'kohen_birkas', 'shem_meforash_one'), {
    ...both, ...Object.fromEntries(PACKS.map((lang) => [lang, [...NAME[lang], ...PEOPLE[lang]]])),
  });
  fix('2.1 the answer in the commentaries', pairs(STORY_COMMENTARIES.kibbutz_galuyos_birkas_kohanim), ANSWERS);

  fix('2.5 a singer is not a gatekeeper', choiceOf('levi_duchan_watch', 'levi_segan_sudar', 'help_gatekeepers'), {
    en: [/Yehoshua ben Chananya/, /Yochanan ben Gudgeda/, /of the singers and not of the gatekeepers/, /Arachin 11b/], he: [/יהושע בן חנניה/, /יוחנן בן גודגדא/, /מן המשוררים ולא מן השוערים/, /ערכין י״א ע״ב/],
    es: [/Yehoshúa ben Jananiá/, /de los cantores y no de los porteros/, /Arajín 11b/], fr: [/Yéhochoua ben ‘Hananya/, /des chanteurs et non des portiers/, /Arakhin 11b/],
    ru: [/Йеошуа бен Хананья/, /из певцов, а не из привратников/, /Арахин 11б/], yi: [/יהושע בן חנניה/, /פון די משוררים און ניט פון די שוערים/, /ערכין י״א ע״ב/],
  });
  check(PLAYTHROUGHS.levi_duchan_watch.steps.length === 4, '2.5: the watch of the Levi no longer has four steps');
  {
    const { choices } = step('levi_duchan_watch', 'levi_segan_sudar');
    check(choices.filter((c) => c.correct).length === 1, '2.5: the step does not have one right answer');
    check(choices.find((c) => c.id === 'help_gatekeepers')?.correct === false, '2.5: leaving the singers is not marked as wrong');
    for (const lang of PACKS) {
      const own = Object.keys(packs[lang].playthroughs.levi_duchan_watch.steps.levi_segan_sudar.choices).sort();
      check(own.join() === choices.map((c) => c.id).sort().join(), `2.5 [${lang}]: the choices are ${own}`);
    }
  }

  {
    const stages = AVODAH_SEQUENCES.yom_kippur.stages.filter((s) => /Kimchis/.test(flat(s.en)));
    check(stages.length === 1, '2.8: the sons of Kimchis are not told once');
    fix('2.8 the sons of Kimchis', { en: stages[0]?.en, he: stages[0]?.he }, { en: [/Yoma[^\n]*\n47a/, /Yishmael ben Kimchis became tamei and his brother served/, /two Kohanim Gedolim in one day/], he: [/מז ע״א/, /ישמעאל בן קמחית/, /שני כהנים גדולים ביום אחד/] });
  }
  fix('2.9 the tunic of R’ Elazar ben Charsom', pairs(STORY_COMMENTARIES.ben_kamtzar_yishmael_pabi), { en: [/Elazar ben Charsom/, /twenty thousand/, /like wine in a glass/], he: [/אלעזר בן חרסום/, /שתי ריבוא/, /כיין בכוס של זכוכית/] });
  fix('2.10 Titus and the Paroches', pairs(STORY_COMMENTARIES.tishah_beav), { en: [/Gittin 56b/, /Titus cut the Paroches with a sword/], he: [/גיטין נ״ו ע״ב/, /טיטוס חתך את הפרוכת בסייף/] });
  for (const id of ['ben_kamtzar_yishmael_pabi', 'tishah_beav']) check(STORY_COMMENTARIES[id].length <= 4, `${id} has more than four commentaries`);

  // --- Tier 3 -------------------------------------------------------------------------------------------------------
  fix('3.1 the Musaf after R’ Akiva', reading('yomKippurMusafOrder', control('yomKippurMusafOrder').values[0]), {
    en: [/Tosefta quoted in the Gemara \(Yoma 70a–b\)/, /In the Mishnah \(Yoma 7:3\) R’ Akiva puts the bull with the afternoon Tamid/], he: [/תוספתא/, /במשנה \(יומא ז, ג\)/], es: [/Akiva/, /Tosefta/, /Yomá 7:3/, /Tamid matutino/],
    fr: [/Akiva/, /Tossefta/, /Yoma 7:3/, /Tamid du matin/], ru: [/Акив/, /Тосефте/, /Йома 7:3/, /утренним Тамидом/], yi: [/עקיבא/, /תוספתא/, /יומא ז, ג/, /תמיד של שחר/],
  });
  fix('3.1 the Musaf after R’ Eliezer', reading('yomKippurMusafOrder', control('yomKippurMusafOrder').values[1]), { es: [/Eliézer/], fr: [/Éliézer/], ru: [/Элиэзер/], yi: [/אליעזר/], en: [/Eliezer/], he: [/אליעזר/] });
  fix('3.2 from a third of the Heichal', reading('heichalVesselDepth', 'rambam_third'), {
    en: [/from a third of the Heichal inward/i, /Beis HaBechirah 3:17/], he: [/משליש ההיכל ולפנים/], es: [/desde un tercio del Heijal hacia dentro/], fr: [/à partir du tiers du Héikhal vers l’intérieur/], ru: [/от трети Эйхала и внутрь/], yi: [/משליש ההיכל ולפנים/],
  });
  fix('3.3 the second lamp from the east', reading('nerMaaraviWicks', 'second_east'), {
    en: [/Rashi on Megillah 21b/, /The Gemara itself praises the middle lamp/], he: [/רש״י על מגילה כא ע״ב/, /הנר האמצעי/], es: [/Rashi sobre Meguilá 21b/, /lámpara central/], fr: [/Rachi sur Méguila 21b/, /lampe centrale/],
    ru: [/Раши к Мегиле 21б/, /средний светильник/], yi: [/רש״י אויף מגילה כ״א ע״ב/, /מיטעלסטן נר/],
  });
  fix('3.4 the Menorah of Toras HaOlah', reading('menorahHeight', 'toras_haolah_17'), {
    en: [/Toras HaOlah 1:17/], he: [/תורת העולה א, יז/], es: [/Torat HaOlá 1:17/], fr: [/Torat HaOla 1:17/], ru: [/Торат ха-Ола 1:17/], yi: [/תורת העולה \(א, יז\)/],
  }, { en: /Arizal|Vilna|Gra\b/, he: /אריז|האר״י|גר״א/, es: /Arizal|Vilna/, fr: /Arizal|Vilna/, ru: /Аризал|Виленск/, yi: /אריז|האר״י|גר״א|ווילנ/ });
  fix('3.5 where the crimson strip was tied', reading('yomKippurUlamCrimsonStrip', control('yomKippurUlamCrimsonStrip').values[0]), {
    en: [/67a gives the order: at first it was tied outside the Ulam doorway, then inside it, and finally half was tied to the rock/], he: [/סז ע״א/, /מבחוץ.*מבפנים.*בסלע/], es: [/67a.*por fuera.*por dentro.*roca/], fr: [/67a.*l’extérieur.*l’intérieur.*rocher/], ru: [/67а.*снаружи.*внутри.*скале/], yi: [/ס״ז ע״א.*דרויסן.*אינעווייניג.*פעלז/],
  });
  fix('3.5 the strip in the Avodah of Yom Kippur', stage('yom_kippur', 'azazel'), {
    en: [/67a/, /outside the Ulam doorway, then inside it, and finally half was tied to the rock/], he: [/סז ע״א/, /מבחוץ.*מבפנים.*בסלע/], es: [/67a.*por fuera.*por dentro.*roca/], fr: [/67a.*l’extérieur.*l’intérieur.*rocher/], ru: [/67а.*снаружи.*внутри.*скале/], yi: [/ס״ז ע״א.*דרויסן.*אינעווייניג.*פעלז/],
  });
  fix('3.6 the gallery on three sides', reading('ezrasNashimGallery', 'three_sides'), {
    en: [/Tosefta Sukkah 4:1/, /5:9\) says only that the court was surrounded by a gallery/], he: [/תוספתא סוכה ד, א/, /כותב רק/], es: [/Tosefta Sucá 4:1/, /dice solo/], fr: [/Tossefta Soukka 4:1/, /dit seulement/], ru: [/Тосефте Сукка 4:1/, /говорит лишь/], yi: [/תוספתא סוכה ד, א/, /זאָגט נאָר/],
  });
  fix('3.7 four bowls and ladders to each lampstand', narrative('sukkos_simchas_beis_hashoevah', 'sukkos_torchlight'), {
    en: [/four golden bowls and four ladders to each lampstand/, /does not give the number of lampstands/], he: [/ארבעה ספלים של זהב וארבעה סולמות לכל מנורה/, /אינו מפורש/], es: [/cuatro cuencos de oro y cuatro escaleras/, /No dice cuántos/],
    fr: [/quatre coupes d’or et quatre échelles/, /ne dit pas combien/], ru: [/четырёх золотых чашах и четырёх лестницах/, /не названо/], yi: [/פיר גאָלדענע ספלים און פיר לייטערס/, /שטייט ניט/],
  });
  fix('3.7 the lampstands of the night', scene('hillel_simchas_hashoevah', 'hillel_lamps_glow'), { en: [/Golden lampstands/], he: [/מנורות של זהב/], es: [/Candelabros de oro/], fr: [/candélabres d’or/], ru: [/Золотые светильники/], yi: [/גאָלדענע מנורות/] },
    { en: /\bfour\b/i, he: /ארבע/, es: /cuatro/i, fr: /quatre/i, ru: /четыр/i, yi: /פיר(?![\u0590-\u05FF])/ });
  fix('3.7 the lampstands in the commentaries', pairs(STORY_COMMENTARIES.hillel_simchas_hashoevah), { en: [/each with four golden oil bowls and four ladders/, /does not give the number of candelabra/], he: [/ארבעה סולמות/, /אינו מפורש במשנה/] });
  fix('3.8 the doors of the Azarah on Erev Pesach', reading('pesachDoorsClosing', 'rava_manual_noalin'), { en: [/shut by hand/], he: [/בידי אדם|בידיים/], es: [/a mano/], fr: [/à la main/], ru: [/вручную/], yi: [/מיט די הענט/] }, { en: /Kohanim & Levi/, he: /כהנים ולויים/, es: /encargados/, fr: /préposés/, ru: /служители/, yi: /שמשים|ממונים/ });
  fix('3.9 the flight of Tzidkiyahu', source('tzidkiyahu_escape_cave'), {
    en: [/academic dating: ~586 BCE/, /academic dating: ~701 BCE/], he: [/התיארוך האקדמי/], es: [/datación académica: hacia 586/, /datación académica: hacia 701/], fr: [/datation académique : vers 586/, /datation académique : vers 701/],
    ru: [/академическая датировка: около 586/, /академическая датировка: около 701/], yi: [/אַקאַדעמישע דאַטירונג: סביב 586/, /אַקאַדעמישע דאַטירונג: סביב 701/],
  });
  fix('3.9 the dates in the commentaries', pairs(STORY_COMMENTARIES.tzidkiyahu_escape), { en: [/Academic dating: ~586 BCE/], he: [/התיארוך האקדמי: סביב 586/] });
  {
    const card = STORY_COMMENTARIES.yechezkel_measuring_reed.filter((c) => /573/.test(JSON.stringify(c)));
    check(card.length === 1, '3.9: the date of the vision is not told once');
    fix('3.9 the date of the vision is not from Rashi', pairs(card), { en: [/\(Academic dating of the vision: 573 BCE\. This date is not from Rashi\.\)/], he: [/תאריך זה אינו מדברי רש״י/] });
    check(!/573/.test(JSON.stringify(card[0]?.work ?? '')), '3.9: the date still stands in the heading of Rashi');
  }
  fix('3.10 the trumpets of the Mishnah and of the Rambam', eventStage('sukkos', 'sukkos_torch_dance'), {
    en: [/The printed text lists trumpets among the instruments/, /The Rambam’s version does not mention trumpets, which are for Kohanim/, /8:13/], he: [/בנוסח הנדפס נמנות החצוצרות/, /בנוסח הרמב״ם לא נזכרות חצוצרות, שהן לכהנים/],
  });
  fix('3.11 the thirty maneh', reading('bigdeiLavanGrade', control('bigdeiLavanGrade').values[1]), { en: [/Rambam \(8:3\) gives only the total, thirty maneh/], he: [/ח, ג\) כותב רק את הסך הכול/],
    es: [/El Rambam \(Klei HaMikdash 8:3\) da solo el total/], fr: [/Le Rambam \(Kléi HaMikdach 8:3\) ne donne que le total/], ru: [/Рамбам \(Клей а-Микдаш 8:3\) приводит только общую сумму/], yi: [/רמב״ם \(כלי המקדש ח, ג\) שרייבט נאָר דעם סך־הכל/],
  });
  fix('3.12 the garments of Terumas HaDeshen', reading('terumasHaDeshenGarments', 'four_bigdei_kehunah'), {
    en: [/lesser than those worn for the rest of the Avodah/, /embroidered with wool/, /2:10/], he: [/פחותים מן הבגדים/, /רקום בצמר/], es: [/inferiores/, /bordado de lana/], fr: [/inférieurs/, /brodé de laine/], ru: [/скромнее/, /вышит шерстью/], yi: [/פּשוטער/, /אויסגענייט מיט וואָל/],
  });
  {
    const event = FESTIVAL_EVENTS.find((e) => e.id === 'nesachim_chosamos');
    fix('3.13 the chamber of the seals', { en: event.en.overview, he: event.he.overview }, { en: [/from Yochanan, and Achiyah supplies/, /Tamid 3:3 names a chamber of the seals, Lishkas HaChosamos, in Beis HaMoked/], he: [/מיוחנן, ואחיה/, /לשכת החותמות שבבית המוקד/] });
  }

  // --- Cycle 2: Chanukah Merge (Option A), Early-Era Staging Fixes & 6-Language Halacha Syncs -----------------------
  {
    // 4.1 Merged 7-scene chanukah_menorah + alias chashmonaim_altar_stones -> chanukah_menorah
    const expectedChanukahScenes = [
      'chashmonaim_stone_council',
      'chashmonaim_moked_storage',
      'chashmonaim_new_whole_stones',
      'chashmonaim_whitewash_tamid',
      'chanukah_cruse',
      'chanukah_kindling',
      'chanukah_hallel',
    ];
    check(STORY_MENU.length === 77, `4.1: STORY_MENU must have 77 stories, got ${STORY_MENU.length}`);
    check(STORY_COUNT === 77, `4.1: STORY_COUNT must be 77, got ${STORY_COUNT}`);
    check(Object.keys(TANACH_STORIES).length === 77, `4.1: TANACH_STORIES must have 77 stories, got ${Object.keys(TANACH_STORIES).length}`);
    check(Object.keys(STORY_COMMENTARIES).length === 77, `4.1: STORY_COMMENTARIES must have 77 entries, got ${Object.keys(STORY_COMMENTARIES).length}`);
    check(!STORY_MENU.some((s) => s.id === 'chashmonaim_altar_stones'), '4.1: chashmonaim_altar_stones must be removed from STORY_MENU');
    check(!Object.hasOwn(TANACH_STORIES, 'chashmonaim_altar_stones'), '4.1: chashmonaim_altar_stones must not be a duplicate key in TANACH_STORIES');
    check(!Object.hasOwn(LATER_EXTRA_STORIES, 'chashmonaim_altar_stones'), '4.1: chashmonaim_altar_stones must be removed from LATER_EXTRA_STORIES');
    check(!Object.hasOwn(STORY_COMMENTARIES, 'chashmonaim_altar_stones'), '4.1: chashmonaim_altar_stones must be removed from STORY_COMMENTARIES');
    check(STORY_ID_ALIASES.chashmonaim_altar_stones === 'chanukah_menorah', '4.1: STORY_ID_ALIASES must map chashmonaim_altar_stones -> chanukah_menorah');
    check(resolveStoryId('chashmonaim_altar_stones') === 'chanukah_menorah', '4.1: resolveStoryId must alias chashmonaim_altar_stones -> chanukah_menorah');
    check(getTanachStory('chashmonaim_altar_stones')?.id === 'chanukah_menorah', '4.1: getTanachStory must resolve chashmonaim_altar_stones -> chanukah_menorah');
    const actualChanukahScenes = TANACH_STORIES.chanukah_menorah.scenes.map((s) => s.id);
    check(
      JSON.stringify(actualChanukahScenes) === JSON.stringify(expectedChanukahScenes),
      `4.1: chanukah_menorah scenes mismatch: ${JSON.stringify(actualChanukahScenes)}`,
    );
    check(
      TANACH_STORIES.chanukah_menorah.scenes.every((s) => s.era === 'bayis_sheni_ezra'),
      '4.1: all 7 chanukah_menorah scenes must use era bayis_sheni_ezra',
    );
    for (const lang of PACKS) {
      check(!Object.hasOwn(packs[lang].storiesA, 'chashmonaim_altar_stones'), `4.1 [${lang}]: StoriesA still has duplicate chashmonaim_altar_stones`);
      const locScenes = Object.keys(packs[lang].stories.chanukah_menorah?.scenes ?? {});
      check(
        JSON.stringify(locScenes) === JSON.stringify(expectedChanukahScenes),
        `4.1 [${lang}]: StoriesB.chanukah_menorah scenes mismatch: ${JSON.stringify(locScenes)}`,
      );
      read.push({ id: '4.1 chanukah_menorah locale', lang, text: flat(packs[lang].stories.chanukah_menorah) });
    }
    read.push({ id: '4.1 chanukah_menorah', lang: 'he', text: flat(walk(TANACH_STORIES.chanukah_menorah, 'he')) });
    read.push({ id: '4.1 chanukah_menorah commentaries', lang: 'he', text: flat(walk(STORY_COMMENTARIES.chanukah_menorah, 'he')) });

    // 4.1 staging: regular Kohanim (NOT elder_kohen_gadol) in 25 Kislev rededication scenes + Ezra ambient staff suppressed in all 4 altar-stone scenes
    const laterStageSrc = readFileSync(resolve(ROOT, 'src/builders/storyStageExtraLater.ts'), 'utf8');
    for (const fnName of ['stoneCouncil', 'stoneStorage', 'wholeStones', 'whitewashTamid']) {
      const m = laterStageSrc.match(new RegExp(`function ${fnName}\\(stage: Staging\\) \\{[\\s\\S]{0,220}replaceFixed\\?\\.\\('Bayis Sheni before Herod', \\.\\.\\.EZRA_ALTAR_STAFF\\b`));
      check(Boolean(m), `4.1: ${fnName} must suppress ambient Ezra altar/ramp staff`);
      if (fnName !== 'whitewashTamid') {
        const fire = laterStageSrc.match(new RegExp(`function ${fnName}\\(stage: Staging\\) \\{[\\s\\S]{0,220}\\.\\.\\.EZRA_DEFILED_ALTAR_FIRE\\b`));
        check(Boolean(fire), `4.1: ${fnName} must suppress ambient altar fire/smoke on defiled/dismantled altar`);
      }
    }

    // 4.2 Early-era staging: david_nov_lechem in givon, yoash_hidden in Aliyas Kodesh HaKodashim, choniThanks Ezra era
    const novScenes = EARLY_EXTRA_STORIES.david_nov_lechem.scenes;
    check(novScenes.length === 4 && novScenes.every((s) => s.era === 'givon'), '4.2: all 4 david_nov_lechem scenes must use era givon');
    const earlyStageSrc = readFileSync(resolve(ROOT, 'src/builders/storyStageExtraEarly.ts'), 'utf8');
    check(
      /function nov\(s: Stage, id: string\) \{[\s\S]{0,360}s\.replaceFixed\('Bamah Gedolah · Givon'[\s\S]{0,320}'givon-pilgrim'/.test(earlyStageSrc),
      '4.2: nov() in storyStageExtraEarly.ts must suppress Bamah Gedolah · Givon ambient staff',
    );
    check(
      /function choniThanks\(stage: Staging\) \{[\s\S]{0,220}replaceFixed\?\.\('Bayis Sheni before Herod'/.test(laterStageSrc),
      '4.2: choniThanks must suppress Bayis Sheni before Herod (not Bayis Sheni)',
    );

    const stage = createStoryStage();
    try {
      // Verify 25 Kislev rededication uses regular Kohanim (no elder_kohen_gadol / kohen_gadol_zahav)
      for (const scId of ['chanukah_cruse', 'chanukah_kindling', 'chanukah_hallel']) {
        stage.setScene(scId, (x, z, y = 0) => [x, y, z]);
        const roles = [];
        stage.group.traverse((o) => { if (o.userData.storyActor) roles.push(o.userData.storyActor.role); });
        check(roles.includes('kohen_white'), `4.1: ${scId} must stage regular kohen_white Kohanim`);
        check(!roles.some((r) => r === 'elder_kohen_gadol' || r === 'kohen_gadol_zahav'), `4.1: ${scId} must not stage Kohen Gadol in Bigdei Zahav (${roles})`);
      }

      // Verify david_nov_lechem camera glides & actor footing on WalkGround('givon')
      const givonWalk = new WalkGround();
      givonWalk.setEra('givon');
      const inWall = (ground, x, y, z) => ground.blocked(x, z, y) && ground.blocked(x, z, y - 3.6);
      for (const sc of novScenes) {
        stage.setScene(sc.id, (x, z, y = 0) => givonWalk.stand(x, z, y) ?? [x, 0.04, z]);
        stage.update(0, 0);
        stage.group.updateMatrixWorld(true);
        stage.group.traverse((o) => {
          if (!o.userData.storyActor) return;
          const x = o.position.x / AMAH, y = o.position.y / AMAH, z = o.position.z / AMAH;
          check(!givonWalk.blocked(x, z, y), `4.2: ${sc.id} actor at (${x.toFixed(1)}, ${y.toFixed(2)}, ${z.toFixed(1)}) blocked in givon`);
        });
        for (let s = 1; s < sc.glide.length; s++) {
          const [from, to] = [sc.glide[s - 1], sc.glide[s]];
          for (let i = 0; i <= 16; i++) {
            const u = (i / 16) ** 2 * (3 - i / 8);
            const [x, y, z] = from.pos.map((v, k) => v + (to.pos[k] - v) * u);
            check(!inWall(givonWalk, x, y, z), `4.2: ${sc.id} camera enters wall in givon at (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`);
          }
        }
        const last = sc.glide.at(-1);
        check(givonWalk.rayWallClearFraction(...last.pos, ...last.target) === 1, `4.2: ${sc.id} camera target blocked in givon`);
      }

      // Verify yoash_hidden is staged in Aliyas Kodesh HaKodashim (y >= 20, inside Devir footprint) with clear camera
      const rishonWalk = new WalkGround();
      rishonWalk.setEra('bayis_rishon');
      const yoashScene = TANACH_STORIES.yehoyada_yoash.scenes.find((s) => s.id === 'yoash_hidden');
      stage.setScene('yoash_hidden', (x, z, y = 0) => rishonWalk.stand(x, z, y) ?? [x, 0.06, z]);
      stage.update(0, 0);
      stage.group.updateMatrixWorld(true);
      const yoashActors = [];
      stage.group.traverse((o) => {
        if (!o.userData.storyActor) return;
        yoashActors.push({
          role: o.userData.storyActor.role,
          x: o.position.x / AMAH,
          y: o.position.y / AMAH,
          z: o.position.z / AMAH,
        });
      });
      check(yoashActors.length === 3, `4.2: yoash_hidden must stage Yehoyada, Yehosheva & young Yoash (got ${yoashActors.length})`);
      for (const a of yoashActors) {
        check(a.y >= 20.2 && a.x > -134 && a.x < -114.5 && Math.abs(a.z) < 10, `4.2: yoash_hidden ${a.role} must stand in Aliyas Kodesh HaKodashim (got ${JSON.stringify(a)})`);
        check(!rishonWalk.blocked(a.x, a.z, a.y), `4.2: yoash_hidden ${a.role} blocked in Aliyas Kodesh HaKodashim`);
      }
      for (const kf of yoashScene.glide) {
        check(kf.pos[1] > 21 && kf.pos[1] < 29.5 && kf.pos[0] > -134 && kf.pos[0] < -114.5 && Math.abs(kf.pos[2]) < 10, `4.2: yoash_hidden camera keyframe must sit inside Aliyas Kodesh HaKodashim`);
        check(!inWall(rishonWalk, ...kf.pos), `4.2: yoash_hidden camera keyframe hits wall`);
      }
      const yoashLast = yoashScene.glide.at(-1);
      check(rishonWalk.rayWallClearFraction(...yoashLast.pos, ...yoashLast.target) === 1, '4.2: yoash_hidden camera sightline must be clear');
    } finally {
      stage.dispose();
    }
  }

  // 4.3 Bikkurim packing order across all 6 languages (Rambam Bikkurim 3:7)
  fix('4.3 Bikkurim packing order (Rambam Bikkurim 3:7)', choiceOf('bikkurim_shavuos', 'bikkurim_species', 'seven_species'), {
    en: [/basket of its own/, /barley.*wheat.*olives.*dates.*pomegranates.*figs on top/, /grapes.*outside/],
    he: [/בכלי בפני עצמו/, /שעורים.*חיטים.*זיתים.*תמרים.*רימונים.*תאנים למעלה/, /ענבים מבחוץ/],
    es: [/recipiente separado/, /cebada.*trigo.*aceitunas.*dátiles.*granadas.*higos arriba/, /uvas por fuera/],
    fr: [/récipient séparé/, /orge.*blé.*olives.*dattes.*grenades.*figues au sommet/, /raisin à l’extérieur/],
    ru: [/отдельном сосуде/, /ячмень.*пшеница.*маслины.*финики.*гранаты.*инжир сверху/, /снаружи.*винограда/],
    yi: [/באַזונדערער כלי/, /גערשטן.*ווייץ.*איילבערטן.*טייטלען.*מילגרוימען.*פייגן אויבן/, /טרויבן.*פון דרויסן/],
  }, {
    es: /uvas coronando/, fr: /raisin couronnant/, ru: /виноград венчает/, yi: /טרויבן מיט פייגן באַקרוינען/,
  });

  // 4.4 Paroches 72 nimin x 24 threads & tamei (not "soiled") across all 6 languages
  fix('4.4 Paroches 72 nimin x 24 threads', source('thirteen_parochos'), {
    en: [/72 nimin/, /24 threads/, /tamei/],
    he: [/עובי טפח · 72 נימין · 24 חוטים בכל נימה/, /שבעים ושניים נימין/, /עשרים וארבעה חוטים/, /נטמאת/],
    es: [/72 nimín/, /24 hilos/, /tamé/],
    fr: [/72 nimin/, /24 fils/, /tamé/],
    ru: [/72 нимин/, /24 нити/, /таме/],
    yi: [/72 נימין/, /24 פֿעדעם/, /נטמא/],
  }, {
    en: [/72-strand/, /\bsoiled\b/i],
    he: [/72 חוטים/, /לשבעים ושניים חוטים/],
  });

  // 4.5 Menachos 94b (senifim), Rambam BHB 1:18 (metal-only), Radak/Rashi Yechezkel 43
  fix('4.5a Shulchan Senifim Menachos 94b', {
    en: SOURCE_MAP.shulchan.subDetails.find((d) => d.label === 'Four Senifim'),
    he: SOURCE_ENTRIES_HE.shulchan.subDetails,
  }, {
    en: [/Menachos\n94b/],
    he: [/ארבעה סניפים/, /94 ע״ב|צד ע״ב|צ״ד ע״ב/],
  }, { en: /97a/, he: /97 ע״א|צז ע״א|צ״ז ע״א/ });
  fix('4.5b Rambam BHB 1:18 metal-only sacred vessels', { en: SOURCE_MAP.mizbeach_hazahav, he: SOURCE_ENTRIES_HE.mizbeach_hazahav }, {
    en: [/only of metal.*wood, bone, stone, or glass/],
    he: [/ממתכת בלבד.*מעץ, מעצם, מאבן או מזכוכית/],
  });
  fix('4.5c Radak/Rashi Yechezkel 43 altar tiers', source('yechezkel_altar_tiers'), {
    en: [/2 \+ 4 \+ 4/, /single 12×12-amah square/, /4-amah-high Harel/, /eastern (?:steps\/ramp|ramp\/steps)/],
    he: [/2 \+ 4 \+ 4/, /ריבוע אחד בן שנים עשר על שנים עשר/, /ההראל.*ארבע אמות/, /מזרחה/],
    es: [/2 \+ 4 \+ 4/, /único cuadrado de 12×12/, /Harel de 4 amot/, /este/],
    fr: [/2 \+ 4 \+ 4/, /unique carré de 12 × 12/, /Harel haut de 4/, /est/],
    ru: [/2 \+ 4 \+ 4/, /один квадрат 12×12/, /Ареля высотой 4/, /восток/],
    yi: [/2 \+ 4 \+ 4/, /איין ריבוע פון 12×12/, /הראל.*4 אמות/, /מזרח/],
  }, {
    en: [/four-quadrant symmetry/, /Cheik HaAretz base \(one amah tall/],
    he: [/סימטריית ארבעת הרבעים/],
  });

  // 4.6 Parah 3:2 doors laid across oxen & cups of stone across events, avodahGuide, commentaries & 6-lang packs
  {
    const parahStage = FESTIVAL_EVENTS.find((e) => e.id === 'parah_adumah').stages.find((s) => s.id === 'parah_causeway');
    fix('4.6a Parah 3:2 in events (6 langs)', six(parahStage.en, parahStage.he, (pack) => pack.eventsA.parah_adumah.stages.parah_causeway), {
      en: [/doors laid across oxen/, /cups of stone/],
      he: [/דלתות שעל גבי שוורים/, /כוסות של אבן/],
      es: [/puertas colocadas sobre bueyes/, /copas de piedra/],
      fr: [/portes posées sur des bœufs/, /coupes de pierre/],
      ru: [/дверях, положенных на быков/, /каменных чашах/],
      yi: [/טירן וואָס ליגן אויף אָקסן/, /שטיינערנע בעכערס/],
    }, {
      en: /riding oxen|stone jars/i,
      he: /רכובים על גבי שוורים|כדי אבן/,
      es: /montados en bueyes|tinaja|cántaro/i,
      fr: /montés sur des bœufs|jarre/i,
      ru: /верхом на быках|кувшин/i,
      yi: /רייטנדיג אויף אָקסן|קרוג|קריג/,
    });
    const parahGuide = getAvodahStageGuide('parah_adumah', 'parah_causeway', parahStage, 'bayis_sheni', DEFAULT_SHITTAH);
    fix('4.6b Parah 3:2 in avodahGuide (6 langs)', six(walk(parahGuide, 'en'), walk(parahGuide, 'he'), (pack) => pack.avodahGuideA.parah_adumah.parah_causeway.steps), {
      en: [/doors laid across oxen.*cups of stone/],
      he: [/דלתות שעל גבי שוורים.*כוסות של אבן/],
      es: [/puertas colocadas sobre bueyes.*copas de piedra/],
      fr: [/portes posées sur des bœufs.*coupes de pierre/],
      ru: [/дверях, положенных на быков.*каменн[а-я]+ чаш/],
      yi: [/טירן וואָס ליגן אויף אָקסן.*שטיינערנע בעכערס/],
    });
    check(/doors laid across oxen/.test(parahGuide.facts.who.en) && /דלתות שעל גבי שוורים/.test(parahGuide.facts.who.he), '4.6b: avodahGuide parah_causeway.facts.who must mention doors on oxen');
    fix('4.6c Parah 3:2 in storyCommentaries', pairs(STORY_COMMENTARIES.parah_adumah), {
      en: [/sat on doors laid across oxen, holding cups of stone/],
      he: [/ישבו על דלתות שעל גבי שוורים, וכוסות של אבן בידיהם/],
    }, { en: /rode upon oxen/i, he: /רכבו על שוורים/ });
  }

  // 4.7 sukkos_torch_dance trumpets qualification across all 6 languages & all staged eras
  {
    const danceFor = (era) => getEventForEra('sukkos', era).stages.find((s) => s.id === 'sukkos_torch_dance');
    const sukkosSheni = danceFor('bayis_sheni');
    const sukkosRishon = danceFor('bayis_rishon');
    const sukkosShlishi = danceFor('bayis_shlishi');
    fix('4.7 sukkos_torch_dance trumpets qualification (6 langs)', six(
      [sukkosSheni.en.narration, sukkosRishon.en.narration, sukkosShlishi.en.narration],
      [sukkosSheni.he.narration, sukkosRishon.he.narration, sukkosShlishi.he.narration],
      (pack) => pack.eventsA.sukkos.stages.sukkos_torch_dance.narration,
    ), {
      en: [/Rambam, Lulav 8:13, omits/, /Bamidbar 10:8/],
      he: [/הרמב״ם, לולב ח, יג/, /במדבר י, ח/],
      es: [/Rambam, Lulav 8:13/, /Bamidbar 10:8/],
      fr: [/Rambam, Loulav 8:13/, /Bamidbar 10:8/],
      ru: [/Рамбам, Лулав 8:13/, /Бемидбар 10:8/],
      yi: [/רמב״ם, לולב ח׳, י״ג/, /במדבר י׳, ח׳/],
    });
    for (const [eraKey, st] of [['bayis_sheni', sukkosSheni], ['bayis_rishon', sukkosRishon], ['bayis_shlishi', sukkosShlishi]]) {
      check(/Lulav 8:13/.test(st.en.narration), `4.7: sukkos_torch_dance.${eraKey} EN missing Rambam Lulav 8:13 qualification`);
      check(/לולב ח, יג/.test(st.he.narration), `4.7: sukkos_torch_dance.${eraKey} HE missing Rambam Lulav 8:13 qualification`);
    }
    // Verify EventsB loaded cleanly in all packs
    for (const lang of PACKS) check(Object.keys(packs[lang].eventsB ?? {}).length > 0, `4.7 [${lang}]: EventsB failed to load`);
  }

  // 4.8 three_blessings_amen wrong-choice feedback qualified with Yoma 39b across all 6 languages
  fix('4.8 three_blessings_amen Yoma 39b qualification', choiceOf('kohen_morning_payis', 'kohen_birkas', 'three_blessings_amen'), {
    en: [/after Shimon HaTzaddik the Kohanim no longer pronounced it \(Yoma 39b\)/],
    he: [/לאחר שמעון הצדיק שוב לא אמרוהו הכהנים \(יומא ל״ט ע״ב\)/],
    es: [/después de Shimón HaTzaddik los Kohanim ya no lo pronunciaban \(Yomá 39b\)/],
    fr: [/après Chimon HaTsadik les Kohanim ne le prononçaient plus \(Yoma 39b\)/],
    ru: [/после Шимона а-Цадика коэны его больше не произносили \(Йома 39б\)/],
    yi: [/נאָך שמעון הצדיק האָבן די כהנים אים מער ניט אַרויסגעזאָגט \(יומא ל״ט ע״ב\)/],
  });

  // 4.9 Russian "три лога" (zero "три луга") & Yiddish threefold trumpet signal
  fix('4.9a Russian three luggin (три лога)', {
    ru: [
      packs.ru.playthroughs.sukkos_simchas_beis_hashoevah.completionSummary,
      packs.ru.playthroughs.sukkos_simchas_beis_hashoevah.steps.sukkos_shiloach.choices.three_luggin,
    ],
  }, { ru: [/три лога/i, /Три лога/] }, { ru: /луга/i });
  fix('4.9b Yiddish threefold trumpet signal', {
    yi: packs.yi.playthroughs.sukkos_simchas_beis_hashoevah.completionSummary,
  }, { yi: [/דרייפאַכע חצוצרות־תקיעות/, /תקיעה, תרועה, תקיעה/] });

  // --- Rules that hold for every text above -------------------------------------------------------------------------
  for (const lang of LANGS) check(read.filter((r) => r.lang === lang).length >= 25, `only ${read.filter((r) => r.lang === lang).length} texts were read in ${lang}`);
  for (const { id, lang, text } of read) {
    if (lang === 'he' || lang === 'yi') {
      const latin = text.match(/[A-Za-z]+/);
      check(!latin, `${id} [${lang}]: Latin letters “${latin?.[0]}”`);
      // The spelling of the Name that this project keeps in Hebrew letters. Yiddish has common words that hold אלק.
      check(!/אלוה|אלהים|מיהוה/.test(text), `${id} [${lang}]: writes the Name in full`);
    }
    check(!/sefaria|septuagint|septuaginta|septante|септуагинт|תרגום השבעים/i.test(text), `${id} [${lang}]: names a barred work`);
  }
  const ids = (value) => (value && typeof value === 'object' ? Object.entries(value).flatMap(([k, v]) => (k === 'sourceId' && typeof v === 'string' ? [v] : ids(v))) : []);
  const known = new Set(SOURCE_LIBRARY.map((e) => e.id));
  for (const id of new Set([...ids(PLAYTHROUGHS), ...ids(LATER_EXTRA_STORIES)])) check(known.has(id), `the source ${id} is not in SOURCE_LIBRARY`);
  for (const [id, entry] of Object.entries(SOURCE_ENTRIES_HE)) {
    if (known.has(id)) check((entry.citations?.length ?? 0) === (SOURCE_MAP[id].citations?.length ?? 0), `${id}: the Hebrew has ${entry.citations?.length} citations and the English ${SOURCE_MAP[id].citations?.length}`);
  }
} finally {
  await vite.close();
}

if (failures.length) {
  console.error(`HALACHA AUDIT CHECK FAILED: ${failures.length} of ${checks}`);
  for (const failure of failures) console.error(` - ${failure}`);
  process.exit(1);
}
console.log(`HALACHA AUDIT CHECK PASSED (${checks} checks in ${LANGS.length} languages)`);

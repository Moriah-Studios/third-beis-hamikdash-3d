/**
 * The home pages in five languages, and the words around every landing page. `seoPages.ts` draws them.
 *
 * Names and spellings follow `src/data/locales/`. Hebrew and Yiddish hold no Latin letter, and `scripts/test-seo-routes.mjs` checks it.
 */
import { CATALOG_COUNTS, type PageLang, type PageLink, type SeoPage } from './seoTopics';

/** The words that stand on every page of a language. */
export interface PageWords {
  readonly dir: 'ltr' | 'rtl';
  readonly locale: string;
  /** The name of the site in the page head. */
  readonly site: string;
  readonly skip: string;
  readonly languages: string;
  readonly otherPages: string;
  readonly questions: string;
  readonly imageAlt: string;
  readonly imageCaption: string;
  readonly free: string;
  readonly privacy: string;
  readonly terms: string;
  readonly license: string;
  /** How this page names the six languages. Hebrew and Yiddish write them in Hebrew letters. */
  readonly names: Readonly<Record<PageLang, string>>;
}

const LATIN_PAGE_NAMES: Readonly<Record<PageLang, string>> = { en: 'English', he: 'עברית', yi: 'אידיש', fr: 'Français', ru: 'Русский', es: 'Español' };

export const PAGE_WORDS: Readonly<Record<PageLang, PageWords>> = {
  en: {
    dir: 'ltr', locale: 'en_US', site: 'Beis HaMikdash 3D', skip: 'Skip to the text', languages: 'Languages', otherPages: 'Other pages', questions: 'Questions',
    imageAlt: 'The front of the Heichal and the altar before it, in the 3D model of the Third Beis HaMikdash',
    imageCaption: 'The altar and the Heichal of the Third Beis HaMikdash, rendered from the model.',
    free: 'Free and open source. No account needed.',
    privacy: 'Privacy Policy', terms: 'Terms of Service', license: 'GNU GPL v3.0 license', names: LATIN_PAGE_NAMES,
  },
  he: {
    dir: 'rtl', locale: 'he_IL', site: 'בית המקדש בתלת-מימד', skip: 'דילוג אל הכתוב', languages: 'שפות', otherPages: 'דפים נוספים', questions: 'שאלות ותשובות',
    imageAlt: 'חזית ההיכל והמזבח שלפניה, מתוך דגם בית המקדש השלישי בתלת-מימד',
    imageCaption: 'המזבח וההיכל של בית המקדש השלישי, כפי שהם נראים בדגם.',
    free: 'חינם, בקוד פתוח וללא הרשמה.',
    privacy: 'מדיניות פרטיות', terms: 'תנאי שימוש', license: 'רישיון ציבורי כללי גנו גירסה 3',
    names: { en: 'אנגלית', he: 'עברית', yi: 'יידיש', fr: 'צרפתית', ru: 'רוסית', es: 'ספרדית' },
  },
  yi: {
    dir: 'rtl', locale: 'yi_001', site: 'בית המקדש אין 3־די', skip: 'גייט צום טעקסט', languages: 'שפּראַכן', otherPages: 'אַנדערע בלעטער', questions: 'שאלות און תשובות',
    imageAlt: 'דער פאָרנט פונעם היכל מיטן מזבח פאַר אים, אינעם 3־די מאָדעל פונעם דריטן בית המקדש',
    imageCaption: 'דער מזבח און דער היכל פונעם דריטן בית המקדש, ווי מען זעט זיי אינעם מאָדעל.',
    free: 'אומזיסט, מיט אַן אָפענעם קאָד. מען דאַרף זיך ניט איינשרייבן.',
    privacy: 'פּריוואַטקייט־פּאָליסי', terms: 'באַדינגונגען פון באַניץ', license: 'גנו 3 ליצענץ',
    names: { en: 'ענגליש', he: 'העברעאיש', yi: 'אידיש', fr: 'פראַנצויזיש', ru: 'רוסיש', es: 'שפּאַניש' },
  },
  fr: {
    dir: 'ltr', locale: 'fr_FR', site: 'Beit HaMikdach 3D', skip: 'Aller au texte', languages: 'Langues', otherPages: 'Autres pages', questions: 'Questions',
    imageAlt: 'La façade du Héikhal et l’autel qui la précède, dans le modèle 3D du Troisième Temple',
    imageCaption: 'L’autel et le Héikhal du Troisième Temple, image tirée du modèle.',
    free: 'Gratuit, en code ouvert et sans inscription.',
    privacy: 'Politique de confidentialité', terms: 'Conditions d’utilisation', license: 'Licence GNU GPL v3.0', names: LATIN_PAGE_NAMES,
  },
  ru: {
    dir: 'ltr', locale: 'ru_RU', site: 'Бейт а-Микдаш 3D', skip: 'Перейти к тексту', languages: 'Языки', otherPages: 'Другие страницы', questions: 'Вопросы и ответы',
    imageAlt: 'Фасад Эйхала и жертвенник перед ним в 3D-модели Третьего Храма',
    imageCaption: 'Жертвенник и Эйхал Третьего Храма, изображение из модели.',
    free: 'Бесплатно, с открытым кодом и без регистрации.',
    privacy: 'Политика конфиденциальности', terms: 'Условия использования', license: 'Лицензия GNU GPL v3.0', names: LATIN_PAGE_NAMES,
  },
  es: {
    dir: 'ltr', locale: 'es_ES', site: 'Beit HaMikdash 3D', skip: 'Ir al texto', languages: 'Idiomas', otherPages: 'Otras páginas', questions: 'Preguntas',
    imageAlt: 'La fachada del Heijal y el altar delante de ella, en el modelo 3D del Tercer Templo',
    imageCaption: 'El altar y el Heijal del Tercer Templo, imagen tomada del modelo.',
    free: 'Gratis, de código abierto y sin registro.',
    privacy: 'Política de privacidad', terms: 'Términos de servicio', license: 'Licencia GNU GPL v3.0', names: LATIN_PAGE_NAMES,
  },
};

const ERA_ORDER = ['bayis_shlishi', 'bayis_sheni', 'bayis_sheni_ezra', 'bayis_rishon', 'givon', 'shiloh', 'mishkan'] as const;
type EraId = (typeof ERA_ORDER)[number];

const eraLinks = (lang: PageLang, text: Readonly<Record<EraId, readonly [label: string, note: string]>>): readonly PageLink[] =>
  ERA_ORDER.map((era) => ({ href: `/?era=${era}&lang=${lang}`, label: text[era][0], note: text[era][1] }));

const { sources, opinions, vessels } = CATALOG_COUNTS;

export const LANGUAGE_PAGES: readonly SeoPage[] = [
  {
    path: '/he',
    lang: 'he',
    name: 'בית המקדש בעברית',
    title: 'בית המקדש השלישי בתלת-מימד: סיור וירטואלי בבית המקדש',
    description: 'סיור וירטואלי בבית המקדש השלישי בתלת-מימד, וגם בבית המקדש השני, בבית המקדש הראשון, במשכן ובכלי המקדש, לפי ספר יחזקאל, מסכת מידות והרמב״ם.',
    heading: 'בית המקדש השלישי בתלת-מימד',
    lede: 'דגם של בית המקדש השלישי, של בית שני ובית ראשון ושל המשכן, בקנה מידה מלא. הוא נפתח בדפדפן, ולכל חלק בו מצורפים המקורות מן התורה ומדברי חז״ל.',
    action: { href: '/?era=bayis_shlishi&lang=he', label: 'כניסה לדגם' },
    about: ['בית המקדש השלישי', 'בית המקדש השני', 'בית המקדש הראשון', 'המשכן', 'כלי המקדש', 'מסכת מידות'],
    sections: [
      { kind: 'text', heading: 'על הדגם', paragraphs: [
        'בפרקים מ׳–מ״ח בספרו מתאר יחזקאל הנביא את הבית העתיד, שער אחר שער וחצר אחר חצר. הרמב״ם כותב שבניין העתיד להיבנות, אף על פי שהוא כתוב ביחזקאל, אינו מפורש ומבואר (הלכות בית הבחירה א׳:ד׳). לכן הדגם מציג קריאה אחת שיש לה מקורות, ואין בו פסק הלכה.',
        'בית המקדש השני בנוי לפי מסכת מידות: הסורג והחיל, עזרת נשים וחמש עשרה המעלות, העזרה, המזבח וההיכל. בית המקדש הראשון הולך אחר ספר מלכים ודברי הימים. המשכן הולך אחר פרשיות תרומה, תצווה, ויקהל ופקודי.',
        'אפשר להלך בעזרות בגובה העין, לעקוב אחר עבודת התמיד ועבודת יום הכיפורים, ולפתוח כל אחד מכלי המקדש. במקום שנחלקו המפרשים אפשר לבחור שיטה, והדגם משתנה לפיה.',
      ] },
      { kind: 'links', heading: 'שבע תקופות', links: eraLinks('he', {
        bayis_shlishi: ['בית המקדש השלישי', 'לפי יחזקאל מ׳–מ״ח, עם המשנה והרמב״ם.'],
        bayis_sheni: ['בית המקדש השני · בנין הורדוס', 'המקדש של המשנה, מן הסורג ועד קודש הקדשים.'],
        bayis_sheni_ezra: ['בית המקדש השני · בנין עולי בבל', 'זרובבל, עזרא ושיבת ציון, עד ימי החשמונאים.'],
        bayis_rishon: ['בית המקדש הראשון', 'בית המקדש של שלמה המלך, ובו יכין ובעז והים.'],
        givon: ['הבמה הגדולה בגבעון', 'אוהל משה ומזבח בצלאל בהרי בנימין.'],
        shiloh: ['משכן שילה', 'בית אבנים ויריעות המשכן מעליו, 369 שנה.'],
        mishkan: ['המשכן', 'משכן העדות במדבר, קרשים, יריעות וקלעים.'],
      }) },
      { kind: 'facts', heading: 'מידות', facts: [
        { label: 'הר הבית', value: '500 על 500 אמה', source: 'יחזקאל מ״ב:ט״ו–כ׳; מידות ב׳:א׳' },
        { label: 'ההיכל בבית השלישי', value: '40 על 20 אמה', source: 'יחזקאל מ״א:ב׳' },
        { label: 'קודש הקדשים', value: '20 על 20 אמה', source: 'יחזקאל מ״א:ד׳' },
        { label: 'העזרה בבית שני', value: '187 על 135 אמה', source: 'מידות ה׳:א׳' },
        { label: 'הבית שבנה שלמה', value: '60 על 20 על 30 אמה', source: 'מלכים א׳ ו׳:ב׳' },
        { label: 'חצר המשכן', value: '100 על 50 אמה', source: 'שמות כ״ז:ט׳–י״ח' },
      ] },
      { kind: 'links', heading: 'כלים, עבודה ולימוד', links: [
        { href: '/?inspect=aron_habris&lang=he', label: 'כלי המקדש', note: `הארון, המנורה, השולחן, המזבחות ובגדי הכהונה. בסך הכול ${vessels} פריטים.` },
        { href: '/?seq=tamid&lang=he', label: 'קרבן התמיד', note: 'סדר עבודת היום, שלב אחר שלב.' },
        { href: '/?era=bayis_sheni&tab=play&lang=he', label: 'סיורים מודרכים', note: 'בלוח שנפתח יש לבחור ״סיור מודרך״. אחד הסיורים הולך אחר מסכת מידות.' },
        { href: '/?tab=shittos&lang=he', label: 'השיטות', note: `${opinions} מחלוקות, ולכל אחת מקורותיה.` },
      ] },
    ],
    questions: [
      { question: 'האם השימוש בדגם עולה כסף?', answer: 'לא. הדגם חינם, הקוד שלו פתוח, ואפשר להיכנס בלי להירשם. הוא מתאים גם לכיתה, ויש בו מצב כיתה עם כתב גדול והדפסת מראי מקומות.' },
      { question: 'לפי אילו מקורות נבנה הדגם?', answer: `לפי התורה והנביאים, המשנה והגמרא, הרמב״ם, רש״י, הרד״ק והמלבי״ם. יש בו ${sources} כרטיסי מקור. ממצאים מחפירות מסומנים בנפרד כרקע ארכאולוגי.` },
      { question: 'מה אורך האמה בדגם?', answer: '48 סנטימטר, לשיטת הרב חיים נאה. אפשר לבחור גם 54 סנטימטר לשיטת הרב משה פיינשטיין, או 57.6 סנטימטר לשיטת החזון איש.' },
    ],
  },
  {
    path: '/yi',
    lang: 'yi',
    name: 'בית המקדש אויף אידיש',
    title: 'דער דריטער בית המקדש אין 3־די: אַ טור דורכן בית המקדש',
    description: 'זעט דעם דריטן בית המקדש אין 3־די, מיטן צווייטן בית המקדש, דעם ערשטן בית המקדש, דעם משכן און די כלים, לויט ספר יחזקאל, מסכת מידות און רמב״ם.',
    heading: 'דער דריטער בית המקדש אין 3־די',
    lede: 'אַ מאָדעל אין פולער גרייס פונעם דריטן בית המקדש, פון בית שני און בית ראשון, און פונעם משכן. ער עפנט זיך אינעם בראַוזער, און ביי יעדן חלק שטייען די מקורות פון תורה און חז״ל.',
    action: { href: '/?era=bayis_shlishi&lang=yi', label: 'עפנט דעם מאָדעל' },
    about: ['דער דריטער בית המקדש', 'בית שני', 'בית ראשון', 'דער משכן', 'כלי המקדש'],
    sections: [
      { kind: 'text', heading: 'וועגן דעם מאָדעל', paragraphs: [
        'אין די קאַפּיטלען מ׳–מ״ח באַשרייבט יחזקאל הנביא דעם קומענדיגן בית המקדש, איין טויער נאָכן אַנדערן און איין חצר נאָך דער אַנדערער. דער רמב״ם שרייבט אַז כאָטש דער בנין שטייט אין יחזקאל, איז ער דאָרט ניט קלאָר אויסגעטייטשט (הלכות בית הבחירה א׳:ד׳). דערפאַר ווייזט דער מאָדעל איין וועג צו לערנען די פּסוקים, מיט מקורות, און ער איז ניט קיין פּסק הלכה.',
        'בית שני איז געבויט לויט מסכת מידות: דער סורג און דער חיל, די עזרת נשים מיט די פופצן טרעפּ, די עזרה, דער מזבח און דער היכל. בית ראשון גייט לויט ספר מלכים און דברי הימים. דער משכן גייט לויט די פּרשיות תרומה, תצווה, ויקהל און פּקודי.',
        'מען קען גיין אין די חצרות אויף אויגן־הויך, נאָכגיין די עבודה פונעם תמיד און פון יום כיפור, און עפענען יעדע כלי. וואו די מפרשים קריגן זיך, קלייבט מען אויס אַ שיטה, און דער מאָדעל בייט זיך לויט איר.',
      ] },
      { kind: 'links', heading: 'זיבן תקופות', links: eraLinks('yi', {
        bayis_shlishi: ['דער דריטער בית המקדש', 'לויט יחזקאל מ׳–מ״ח, מיט דער משנה און רמב״ם.'],
        bayis_sheni: ['בית שני · נאָך הורדוס', 'דער בית המקדש פון דער משנה.'],
        bayis_sheni_ezra: ['בית שני · פאַר הורדוס', 'זרובבל, עזרא און שיבת ציון, ביז די חשמונאים.'],
        bayis_rishon: ['בית ראשון', 'דער בית המקדש וואָס שלמה המלך האָט געבויט.'],
        givon: ['די גרויסע במה אין גבעון', 'משה רבינוס געצעלט אין די בערג פון בנימין.'],
        shiloh: ['משכן שילה', 'אַ שטיינערנער בית אונטער די יריעות, 369 יאָר.'],
        mishkan: ['דער משכן', 'דער אוהל מועד אין מדבר.'],
      }) },
      { kind: 'facts', heading: 'מאָסן', facts: [
        { label: 'הר הבית', value: '500 אויף 500 אמות', source: 'יחזקאל מ״ב:ט״ו–כ׳; מידות ב׳:א׳' },
        { label: 'דער היכל אין בית שלישי', value: '40 אויף 20 אמות', source: 'יחזקאל מ״א:ב׳' },
        { label: 'קודש הקדשים', value: '20 אויף 20 אמות', source: 'יחזקאל מ״א:ד׳' },
        { label: 'די עזרה אין בית שני', value: '187 אויף 135 אמות', source: 'מידות ה׳:א׳' },
        { label: 'דער בית פון שלמה המלך', value: '60 אויף 20 אויף 30 אמות', source: 'מלכים א׳ ו׳:ב׳' },
        { label: 'די חצר פונעם משכן', value: '100 אויף 50 אמות', source: 'שמות כ״ז:ט׳–י״ח' },
      ] },
      { kind: 'links', heading: 'כלים, עבודה און לערנען', links: [
        { href: '/?inspect=aron_habris&lang=yi', label: 'כלי המקדש', note: `דער ארון, די מנורה, דער שולחן, די מזבחות און די בגדי כהונה. אין גאַנצן ${vessels} זאַכן.` },
        { href: '/?seq=tamid&lang=yi', label: 'דער קרבן תמיד', note: 'די טעגליכע עבודה, טריט ביי טריט.' },
        { href: '/?era=bayis_sheni&tab=play&lang=yi', label: 'געפירטע טורן', note: 'קלייבט אויס ״געפירטער טור״. איינער פון זיי גייט לויט מסכת מידות.' },
        { href: '/?tab=shittos&lang=yi', label: 'די שיטות', note: `${opinions} מחלוקות, יעדע מיט אירע מקורות.` },
      ] },
    ],
    questions: [
      { question: 'קאָסט עס געלט?', answer: 'ניין. דער מאָדעל איז אומזיסט, און מען דאַרף זיך ניט איינשרייבן. ער איז גוט אויך פאַר אַ כיתה: עס איז דאָ אַ קלאַס־מאָדע מיט גרויסע אותיות, און מען קען דרוקן די מראי מקומות.' },
      { question: 'לויט וועלכע מקורות איז דער מאָדעל געבויט?', answer: `לויט תורה און נביאים, משנה און גמרא, רמב״ם, רש״י, רד״ק און מלבי״ם. עס זיינען דאָ ${sources} מקורות. וואָס מען האָט געפונען אין אויסגראָבונגען איז באַזונדער באַצייכנט.` },
      { question: 'ווי לאַנג איז אַן אמה אינעם מאָדעל?', answer: '48 סענטימעטער, לויט הרב חיים נאה. מען קען אויך אויסקלייבן 54 סענטימעטער לויט הרב משה פיינשטיין, אָדער 57.6 סענטימעטער לויטן חזון איש.' },
    ],
  },
  {
    path: '/fr',
    lang: 'fr',
    name: 'Le Temple en français',
    title: 'Le Troisième Temple de Jérusalem en 3D | Beit HaMikdach',
    description: 'Visitez le Troisième Temple de Jérusalem en 3D, ainsi que le Second Temple, le Temple de Salomon, le Tabernacle et l’Arche d’Alliance, d’après la Torah et les Sages.',
    heading: 'Le Troisième Temple de Jérusalem en 3D',
    lede: 'Un modèle à l’échelle réelle du Beit HaMikdach\u00a0: le Troisième Temple, le Second Temple, le Temple de Salomon et le Tabernacle. Il s’ouvre dans le navigateur, et chaque élément est accompagné de ses sources dans la Torah et chez nos Sages.',
    action: { href: '/?era=bayis_shlishi&lang=fr', label: 'Ouvrir le modèle' },
    about: ['Troisième Temple', 'Second Temple', 'Temple de Salomon', 'Tabernacle', 'Arche d’Alliance', 'Beit HaMikdach'],
    sections: [
      { kind: 'text', heading: 'À propos du modèle', paragraphs: [
        'Aux chapitres 40 à 48 de son livre, le prophète Ézéchiel (Yé’hezkel) décrit le Temple à venir, porte après porte et cour après cour. Le Rambam écrit que cet édifice, bien qu’il figure dans Ézéchiel, n’y est pas entièrement expliqué (Hilkhot Beit HaBe’hira 1:4). Le modèle présente donc une lecture fondée sur des sources. Il ne tranche pas la halakha.',
        'Le Second Temple suit le traité Midoth de la Michna\u00a0: le Soreg et le ‘Hel, la cour des femmes et ses quinze marches, l’Azara, l’autel et le Héikhal. Le Temple de Salomon suit les livres des Rois et des Chroniques. Le Tabernacle (Michkan) suit la description de l’Exode.',
        'On peut marcher dans les parvis à hauteur des yeux, suivre l’offrande quotidienne et le service de Yom Kippour, et ouvrir chacun des ustensiles sacrés. Là où les commentateurs divergent, on choisit un avis et le modèle change en conséquence.',
      ] },
      { kind: 'links', heading: 'Sept époques', links: eraLinks('fr', {
        bayis_shlishi: ['Le Troisième Temple', 'D’après Ézéchiel 40–48, la Michna et le Rambam.'],
        bayis_sheni: ['Le Second Temple après Hérode', 'Le Temple de la Michna, du Soreg au Saint des Saints.'],
        bayis_sheni_ezra: ['Le Second Temple avant Hérode', 'Zéroubavel, Ezra et le retour de Babylone.'],
        bayis_rishon: ['Le Temple de Salomon', 'Le Premier Temple, construit par le roi Chélomo.'],
        givon: ['La grande Bama de Guivon', 'La tente de Moché dans les collines de Binyamin.'],
        shiloh: ['Le Michkan de Chilo', 'Une demeure de pierre sous les tentures, pendant 369 ans.'],
        mishkan: ['Le Tabernacle', 'Le Michkan dans le désert.'],
      }) },
      { kind: 'facts', heading: 'Mesures', facts: [
        { label: 'Mont du Temple', value: '500 × 500 coudées', source: 'Ézéchiel 42:15–20\u00a0; Midoth 2:1' },
        { label: 'Héikhal du Troisième Temple', value: '40 × 20 coudées', source: 'Ézéchiel 41:2' },
        { label: 'Saint des Saints', value: '20 × 20 coudées', source: 'Ézéchiel 41:4' },
        { label: 'Azara du Second Temple', value: '187 × 135 coudées', source: 'Midoth 5:1' },
        { label: 'Maison de Salomon', value: '60 × 20 × 30 coudées', source: 'I Rois 6:2' },
        { label: 'Parvis du Tabernacle', value: '100 × 50 coudées', source: 'Exode 27:9–18' },
      ] },
      { kind: 'links', heading: 'Ustensiles, service et étude', links: [
        { href: '/?inspect=aron_habris&lang=fr', label: 'L’Arche d’Alliance et les ustensiles', note: `La Ménora, la table, les autels et les vêtements des Cohanim\u00a0: ${vessels} objets en tout.` },
        { href: '/?seq=tamid&lang=fr', label: 'Le service quotidien', note: 'Le Korban Tamid, étape par étape.' },
        { href: '/?era=bayis_sheni&tab=play&lang=fr', label: 'Visites guidées', note: 'Choisissez «\u00a0Visite guidée\u00a0» dans le panneau. L’une d’elles suit le traité Midoth.' },
        { href: '/?tab=shittos&lang=fr', label: 'Comparer les avis', note: `${opinions} points débattus, chacun avec ses sources.` },
      ] },
    ],
    questions: [
      { question: 'Le modèle est-il gratuit\u00a0?', answer: 'Oui. Il est gratuit, son code est ouvert et aucun compte n’est nécessaire. Un mode classe agrandit le texte pour la projection, et une fiche de sources peut être imprimée.' },
      { question: 'Sur quelles sources repose-t-il\u00a0?', answer: `Sur la Torah et les Prophètes, la Michna et la Guémara, le Rambam, Rachi, le Radak et le Malbim. Le modèle contient ${sources} fiches de sources. Les découvertes des fouilles sont signalées à part, comme contexte archéologique.` },
      { question: 'Quelle est la longueur d’une coudée\u00a0?', answer: 'Dans le modèle, 48 cm selon Rav ‘Haïm Naé. On peut aussi choisir 54 cm selon Rav Moché Feinstein ou 57,6 cm selon le ‘Hazon Ich.' },
    ],
  },
  {
    path: '/ru',
    lang: 'ru',
    name: 'Храм на русском',
    title: 'Третий Храм Иерусалима в 3D | Бейт а-Микдаш',
    description: 'Третий Храм Иерусалима в 3D, а также Второй Храм, Храм Соломона, Скиния и Ковчег Завета. Модель построена по книге Йехезкеля, трактату Мидот и Рамбаму.',
    heading: 'Третий Храм Иерусалима в 3D',
    lede: 'Модель Бейт а-Микдаша в натуральную величину: Третий Храм, Второй Храм, Храм Соломона и Скиния. Она открывается в браузере, и у каждой части указаны источники из Торы и слов мудрецов.',
    action: { href: '/?era=bayis_shlishi&lang=ru', label: 'Открыть модель' },
    about: ['Третий Храм', 'Второй Храм', 'Храм Соломона', 'Скиния', 'Ковчег Завета', 'Бейт а-Микдаш'],
    sections: [
      { kind: 'text', heading: 'О модели', paragraphs: [
        'В главах 40–48 своей книги пророк Йехезкель (Иезекииль) описывает будущий Храм, ворота за воротами и двор за двором. Рамбам пишет, что это здание, хотя о нём и сказано у Йехезкеля, там до конца не разъяснено (Законы о Храме 1:4). Поэтому модель показывает одно из прочтений, опирающееся на источники, и не выносит галахического решения.',
        'Второй Храм построен по трактату Мишны Мидот: Сорег и Хель, женский двор и пятнадцать ступеней, Азара, жертвенник и Эйхал. Храм Соломона следует книгам Царей и Хроник, а Скиния (Мишкан) — книге Шмот.',
        'По дворам можно пройти на уровне глаз, проследить за ежедневным служением и службой Йом-Кипура, открыть любой предмет храмовой утвари. Там, где комментаторы расходятся, можно выбрать мнение, и модель изменится.',
      ] },
      { kind: 'links', heading: 'Семь эпох', links: eraLinks('ru', {
        bayis_shlishi: ['Третий Храм', 'По книге Йехезкеля 40–48, Мишне и Рамбаму.'],
        bayis_sheni: ['Второй Храм после Ирода', 'Храм эпохи Мишны, от Сорега до Святая Святых.'],
        bayis_sheni_ezra: ['Второй Храм до Ирода', 'Зерубавель, Эзра и возвращение из Вавилона.'],
        bayis_rishon: ['Храм Соломона', 'Первый Храм, построенный царём Шломо.'],
        givon: ['Большая Бама в Гивоне', 'Шатёр Моше на холмах Биньямина.'],
        shiloh: ['Мишкан в Шило', 'Каменный дом под пологами, 369 лет.'],
        mishkan: ['Скиния', 'Мишкан в пустыне.'],
      }) },
      { kind: 'facts', heading: 'Размеры', facts: [
        { label: 'Храмовая гора', value: '500 × 500 амот', source: 'Йехезкель 42:15–20; Мидот 2:1' },
        { label: 'Эйхал Третьего Храма', value: '40 × 20 амот', source: 'Йехезкель 41:2' },
        { label: 'Святая Святых', value: '20 × 20 амот', source: 'Йехезкель 41:4' },
        { label: 'Азара Второго Храма', value: '187 × 135 амот', source: 'Мидот 5:1' },
        { label: 'Дом, построенный Соломоном', value: '60 × 20 × 30 амот', source: 'I Царей 6:2' },
        { label: 'Двор Скинии', value: '100 × 50 амот', source: 'Шмот 27:9–18' },
      ] },
      { kind: 'links', heading: 'Утварь, служение и учёба', links: [
        { href: '/?inspect=aron_habris&lang=ru', label: 'Ковчег Завета и храмовая утварь', note: `Менора, стол, жертвенники и одежды коэнов, всего предметов: ${vessels}.` },
        { href: '/?seq=tamid&lang=ru', label: 'Ежедневное служение', note: 'Корбан Тамид, шаг за шагом.' },
        { href: '/?era=bayis_sheni&tab=play&lang=ru', label: 'Экскурсии', note: 'Выберите «Экскурсия с озвучкой» в панели. Одна из экскурсий идёт по трактату Мидот.' },
        { href: '/?tab=shittos&lang=ru', label: 'Сравнить мнения', note: `Предметов спора: ${opinions}, у каждого указаны источники.` },
      ] },
    ],
    questions: [
      { question: 'Модель бесплатна?', answer: 'Да. Она бесплатна, её код открыт, и регистрация не нужна. Для урока есть режим класса с крупным текстом и печать листа источников.' },
      { question: 'На каких источниках она основана?', answer: `На Торе и Пророках, Мишне и Гемаре, Рамбаме, Раши, Радаке и Мальбиме. Карточек с источниками в модели: ${sources}. Находки раскопок отмечены отдельно как археологический контекст.` },
      { question: 'Чему равна ама?', answer: 'В модели 48 см, по мнению рава Хаима Наэ. Можно выбрать и 54 см по мнению рава Моше Файнштейна или 57,6 см по мнению Хазон Иша.' },
    ],
  },
  {
    path: '/es',
    lang: 'es',
    name: 'El Templo en español',
    title: 'El Tercer Templo de Jerusalén en 3D | Beit HaMikdash',
    description: 'Recorra el Tercer Templo de Jerusalén en 3D, y también el Segundo Templo, el Templo de Salomón, el Tabernáculo y el Arca de la Alianza, según la Torá y los Sabios.',
    heading: 'El Tercer Templo de Jerusalén en 3D',
    lede: 'Un modelo a escala real del Beit HaMikdash: el Tercer Templo, el Segundo Templo, el Templo de Salomón y el Tabernáculo. Se abre en el navegador, y cada parte indica sus fuentes en la Torá y en las palabras de los Sabios.',
    action: { href: '/?era=bayis_shlishi&lang=es', label: 'Abrir el modelo' },
    about: ['Tercer Templo', 'Segundo Templo', 'Templo de Salomón', 'Tabernáculo', 'Arca de la Alianza', 'Beit HaMikdash'],
    sections: [
      { kind: 'text', heading: 'Sobre el modelo', paragraphs: [
        'En los capítulos 40 a 48 de su libro, el profeta Yejezkel (Ezequiel) describe el Templo futuro, puerta por puerta y patio por patio. El Rambam escribe que ese edificio, aunque figura en Yejezkel, no está explicado allí por completo (Hiljot Beit HaBejirá 1:4). Por eso el modelo muestra una lectura que tiene fuentes, y no un fallo halájico.',
        'El Segundo Templo sigue el tratado Midot de la Mishná: el Soreg y el Jel, el patio de las mujeres y sus quince gradas, la Azará, el altar y el Heijal. El Templo de Salomón sigue los libros de Reyes y Crónicas. El Tabernáculo (Mishkán) sigue la descripción del Éxodo.',
        'Se puede caminar por los patios a la altura de los ojos, seguir la ofrenda diaria y el servicio de Yom Kipur, y abrir cada uno de los utensilios sagrados. Donde los comentaristas difieren, se elige una opinión y el modelo cambia.',
      ] },
      { kind: 'links', heading: 'Siete épocas', links: eraLinks('es', {
        bayis_shlishi: ['El Tercer Templo', 'Según Yejezkel 40–48, la Mishná y el Rambam.'],
        bayis_sheni: ['El Segundo Templo después de Herodes', 'El Templo de la Mishná, del Soreg al Santo de los Santos.'],
        bayis_sheni_ezra: ['El Segundo Templo antes de Herodes', 'Zerubavel, Ezra y el retorno de Bavel.'],
        bayis_rishon: ['El Templo de Salomón', 'El Primer Templo, construido por el rey Shlomó.'],
        givon: ['La gran Bamá de Guivón', 'La tienda de Moshé en las colinas de Biniamín.'],
        shiloh: ['El Mishkán de Shiló', 'Una casa de piedra bajo las cortinas, durante 369 años.'],
        mishkan: ['El Tabernáculo', 'El Mishkán en el desierto.'],
      }) },
      { kind: 'facts', heading: 'Medidas', facts: [
        { label: 'Monte del Templo', value: '500 × 500 codos', source: 'Yejezkel 42:15–20; Midot 2:1' },
        { label: 'Heijal del Tercer Templo', value: '40 × 20 codos', source: 'Yejezkel 41:2' },
        { label: 'Santo de los Santos', value: '20 × 20 codos', source: 'Yejezkel 41:4' },
        { label: 'Azará del Segundo Templo', value: '187 × 135 codos', source: 'Midot 5:1' },
        { label: 'Casa de Salomón', value: '60 × 20 × 30 codos', source: 'I Reyes 6:2' },
        { label: 'Patio del Tabernáculo', value: '100 × 50 codos', source: 'Éxodo 27:9–18' },
      ] },
      { kind: 'links', heading: 'Utensilios, servicio y estudio', links: [
        { href: '/?inspect=aron_habris&lang=es', label: 'El Arca de la Alianza y los utensilios', note: `La Menorah, la mesa, los altares y las vestiduras de los Kohanim: ${vessels} objetos en total.` },
        { href: '/?seq=tamid&lang=es', label: 'El servicio diario', note: 'El Korbán Tamid, paso a paso.' },
        { href: '/?era=bayis_sheni&tab=play&lang=es', label: 'Recorridos guiados', note: 'Elija «Recorrido guiado» en el panel. Uno de ellos sigue el tratado Midot.' },
        { href: '/?tab=shittos&lang=es', label: 'Comparar las opiniones', note: `${opinions} puntos debatidos, cada uno con sus fuentes.` },
      ] },
    ],
    questions: [
      { question: '¿El modelo es gratuito?', answer: 'Sí. Es gratuito, su código es abierto y no hace falta una cuenta. Un modo aula agranda el texto para proyectarlo, y se puede imprimir una hoja de fuentes.' },
      { question: '¿En qué fuentes se basa?', answer: `En la Torá y los Profetas, la Mishná y la Guemará, el Rambam, Rashi, el Radak y el Malbim. El modelo contiene ${sources} fichas de fuentes. Los hallazgos de las excavaciones se señalan aparte, como contexto arqueológico.` },
      { question: '¿Cuánto mide un codo?', answer: 'En el modelo, 48 cm según Rav Jaim Naé. También se pueden elegir 54 cm según Rav Moshé Feinstein o 57.6 cm según el Jazón Ish.' },
    ],
  },
];

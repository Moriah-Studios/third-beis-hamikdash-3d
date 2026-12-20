/**
 * What each version added, newest first, in English and Hebrew.
 *
 * The window behind "What's New" in the settings imports this file when it is first opened. Import only its types
 * elsewhere, so that the words stay out of the first download.
 */

type Pair = Readonly<Record<'en' | 'he', string>>;

export interface ChangelogEntry {
  /** Digits and dots alone. The window writes the word for "version" in its own language. */
  readonly version: string;
  /** The day of the release, as YYYY-MM-DD. */
  readonly released: string;
  readonly date: Pair;
  readonly title: Pair;
  /** The highlights. Both languages give the same ones in the same order. */
  readonly en: readonly string[];
  readonly he: readonly string[];
}

export const CHANGELOG_ENTRIES: readonly ChangelogEntry[] = [
  {
    version: '1.8.0',
    released: '2026-12-19',
    date: { en: 'December 19, 2026', he: '19 בדצמבר 2026' },
    title: {
      en: 'Classic Commentators Across Every Era, First Temple Fire Lion, Lifelike People & Deeper Study Controls',
      he: 'שיטות הראשונים ומפרשי המשנה בכל הדורות, ארי רבוץ מן האש, דמויות חיות והעמקת בקרי הלימוד',
    },
    en: [
      'The First Temple copper altar now crowns its wood pyre with a living crouching fire lion sculpted from layered glowing flames, alongside deeper carved striding-lion reliefs across the ten bronze laver stands.',
      'Across every era, Kohanim, Levi’im, and courtyard visitors now show warm natural skin tones under Jerusalem sunlight, subtle highlights in the eyes, realistic sheen across woven linen, silk, and velvet garments, and soft shadows anchoring every foot cleanly to the stone floor.',
      'Seven new cross-era opinion controls let you switch between uniform and tapered Tabernacle planks, flat and pitched tent roofs, long-side and short-end Ark poles, tripod and box-shaped Menorah bases, low and raised Showbread table rims, the 30- or 120-cubit First Temple front hall, and seven or thirteen Second Temple courtyard gates, joined by five new nested commentator profiles including Tiferes Yisrael, Rosh & R’ Shemayah, Ramban, Gra, and Abarbanel.',
      'The Second Temple gains the two master cubit measuring rods above the Shushan Gate, the silver service-vessel table west of the altar ramp, and labeled elevation guides for the prophetic altar tiers described by Yechezkel.',
      'The Sources library expands with eleven new bilingual primary entries and full Hebrew references spanning all fifty-one chapters of Aruch HaShulchan Ha’Asid, plus richer classic commentaries on five stories synced across the Unreal and Unity editions.',
    ],
    he: [
      'על מזבח הנחושת בבית ראשון נחה כעת דמות חיה של ארי רבוץ עשוי שכבות להבה מוארות בתוך המערכה, לצד תבליטי אריות מחוטבים ועמוקים יותר בעשר המכונות.',
      'בכל הדורות מציגים הכהנים, הלוויים ועולי הרגל גווני עור טבעיים וחמימים באור ירושלים, ברק עדין בעיניים, מרקם אריג עשיר בבד הפשתן, המשי והקטיפה, והצללה רכה המצמידה כל רגל אל אבני הרצפה.',
      'שבעה בקרי לימוד חדשים מאפשרים לעבור בין קרשי משכן שווים או הולכים ודקים, גג אוהל שטוח או משופע, בדי ארון באורכו או ברוחבו, בסיס מנורה בן שלוש רגליים או תיבה מדורגת, מסגרת שולחן נמוכה או מוגבהת, אולם בית ראשון בגובה שלושים או מאה ועשרים אמה ושבעה או שלושה עשר שערי עזרה בבית שני, לצד חמש שיטות משנה חדשות של תפארת ישראל, הרא״ש ור׳ שמעיה, הרמב״ן, הגר״א ואברבנאל.',
      'בבית השני נוספו שתי אמות המידה בעליית שער שושן, שולחן הכסף לכלי השרת במערב הכבש וסימוני מדרגות מזבח העולה לפי חזון יחזקאל.',
      'ספריית המקורות מתרחבת באחד עשר ערכי מקור דו־לשוניים חדשים ובציונים עבריים מלאים לכל חמישים ואחד הסימנים של ערוך השולחן העתיד, לצד פירושי ראשונים נוספים לחמישה סיפורים המסונכרנים גם בגרסאות הנוספות.',
    ],
  },
  {
    version: '1.7.0',
    released: '2026-12-19',
    date: { en: 'December 19, 2026', he: '19 בדצמבר 2026' },
    title: {
      en: 'Second Temple Curtains, Priestly Garment Views, Anointing Oil Exhibit & Two New Stories',
      he: 'שלוש עשרה הפרוכות, דקויות בגדי הכהונה, תצוגת שמן המשחה ושני סיפורים חדשים',
    },
    en: [
      'The Second Temple now displays all thirteen woven curtains including the two upper-chamber curtains, along with the ninety-six labeled garment niches of Pinchas’s Chamber for the twenty-four priestly watches.',
      'The High Priest now wears his Tefillin shel Rosh seated cleanly between the golden forehead plate and the lifted turban, with toggleable opinions for the side-split robe, single- or two-line inscription, crimson or purple dye, sash weave, and glowing or raised breastplate letters.',
      'The Vessels Studio gains a dedicated Anointing Oil display with its cauldron, flask, spices, and plaques, plus the anointing oil flask and Philistine chest beside the Ark of the Covenant.',
      'The Opinions panel adds nine new halachic study controls and a new Ra’avad sub-opinion nested beneath Rambam, paired with eighteen new bilingual primary source entries, the complete ten-level holiness ladder, the ten special laws of Jerusalem, and the daily schedule of twenty-one to forty-eight silver trumpet blasts.',
      'Two new animated First Temple stories join the library — Ceremonial Expansion of Jerusalem & the Azarah and Consulting the Urim veTumim — alongside deeper corner and archway shading across the Huldah passages, Herodian stonework, and Third Temple architecture, plus a scrollable desktop menu.',
    ],
    he: [
      'בבית השני מוצגות כעת כל שלוש עשרה הפרוכות ובכללן שתי פרוכות העלייה, לצד תשעים ושישה חלונות בגדי הכהונה בלשכת פנחס עם שמות עשרים וארבעה המשמרות.',
      'הכהן הגדול עונד כעת תפילין של ראש היושבות בבירור בין הציץ למצנפת המוגבהת, עם אפשרות להחליף בין מעיל חתוך מהצדדים למעיל שלם, כתובת בשורה אחת או בשתיים, גוון ארגמן ארגמני או סגול, אריגת האבנט ואותיות חושן בולטות או מאירות.',
      'בחדר הכלים נוספה תצוגה מיוחדת לשמן המשחה עם הסיר, הצפחת, קערות הבשמים והלוחות, וכן צפחת שמן המשחה וארגז הפלישתים לצד ארון הברית.',
      'חלונית השיטות מתרחבת בתשעה בקרי לימוד חדשים ובשיטת משנה של הראב״ד מתחת לרמב״ם, לצד שמונה עשר ערכי מקור דו־לשוניים חדשים, עשר מעלות הקדושה, עשרת הדינים המיוחדים לירושלים וסדר התקיעות היומי של עשרים ואחת עד ארבעים ושמונה תקיעות חצוצרה.',
      'שני סיפורים מונפשים חדשים מימי בית ראשון מצטרפים לספרייה — הוספה על ירושלים ועל העזרות והשאלה באורים ותומים — לצד הצללת עומק טבעית בקמרונות חולדה, באבני הבמה ההרודיאנית ובמבנה בית שלישי, ותפריט גלילה נוח במחשבים.',
    ],
  },
  {
    version: '1.6.4',
    released: '2026-12-19',
    date: { en: 'December 19, 2026', he: '19 בדצמבר 2026' },
    title: {
      en: 'Collapsible Sound Settings, Jerusalem Sky Atmosphere & Bevelled Stonework',
      he: 'הגדרות שמע מתקפלות, אטמוספירת שמי ירושלים ועידון קצות האבן והזהב',
    },
    en: [
      'The sound mixer and spatial audio controls now sit cleanly inside a collapsible Sound Settings dropdown that stays closed by default when sound is turned on and hides completely when sound is off.',
      'The sky now reflects Jerusalem’s clear high-altitude light with a deeper cobalt zenith, a warm golden-hour solar halo, and a subtle rose-violet twilight horizon glow that seamlessly meets the distant haze and reflects across gold and marble surfaces.',
      'Bevelled stone and gold edges now catch crisp angled highlights across the Sanctuary facade, courtyard gates, entry pillars, and front steps, paired with matching sky, reflection, and lighting refinements in the Unreal and Unity editions.',
    ],
    he: [
      'בקרי העוצמה והשמע המרחבי מסודרים כעת בתפריט הגדרות שמע מתקפל שנשאר סגור כברירת מחדל בעת הפעלת השמע ומוסתר לחלוטין כשהשמע כבוי.',
      'השמים מדמים כעת את אור ההר הצלול של ירושלים עם כיפת שמים כחולה ועמוקה יותר, הילה זהובה וחמה סביב השמש בשעות הזהב וזוהר דמדומים עדין בגוון ורדרד־סגלגל באופק הנגדי, המשתלב ברציפות עם האובך ומשתקף בזהב ובשיש.',
      'קצוות האבן והזהב המשויפים תופסים כעת הבזקי אור חדים וטבעיים לאורך חזית ההיכל, שערי העזרה, אילי השערים ומדרגות האולם, לצד שדרוגי שמים, השתקפויות ותאורה תואמים בגרסאות האנריל והיוניטי.',
    ],
  },
  {
    version: '1.6.3',
    released: '2026-12-19',
    date: { en: 'December 19, 2026', he: '19 בדצמבר 2026' },
    title: {
      en: 'Local Time Schedule, Nested Opinions Tree & Refined Stonework',
      he: 'לוח זמנים בשעון מקומי, עץ שיטות מקונן ועידון עבודת האבן',
    },
    en: [
      'The live clock and daily Temple schedule now follow your local timezone by default, so the sky and services match your own day wherever you open the app.',
      'The Opinions panel is now organized as a clear two-level tree of primary authorities and sub-opinions: Rambam expands to Rambam & the Rebbe and the Study of Measures, Rashi expands to Tosefos Yom Tov, Radak, Metzudos, and Malbim, and Ramchal stands as its own root.',
      'Stonework, masonry seams, and outer wall weathering are noticeably sharper up close, distant gold and marble show far less shimmer, and matching lighting and material refinements appear across the web viewer and the Unreal and Unity builds.',
    ],
    he: [
      'השעון החי וסדר העבודה היומי במקדש פועלים כעת כברירת מחדל לפי אזור הזמן המקומי שלכם, כך שהשמים והעבודות מתואמים לשעה שבה אתם פותחים את התצוגה.',
      'חלונית השיטות מאורגנת כעת כעץ ברור בן שתי רמות של שיטות ראשיות ושיטות משנה: מתחת לרמב״ם מופיעים הרמב״ם והרבי ועיון המידות, מתחת לרש״י מופיעים תוספות יום טוב, רד״ק, מצודות ומלבי״ם, ורמח״ל עומד כשיטה ראשית נפרדת.',
      'פרטי האבן, חריצי המלט והבליה העדינה של החומות החיצוניות חדים יותר מקרוב, הנצנוץ הרחוק על זהב ושיש פחת משמעותית, ושדרוגי תאורה וחומרים תואמים נוספו לתצוגת הדפדפן וכן לגרסאות האנריל והיוניטי.',
    ],
  },
  {
    version: '1.6.2',
    released: '2026-12-19',
    date: { en: 'December 19, 2026', he: '19 בדצמבר 2026' },
    title: {
      en: 'Warm Night Watch Lighting, Tel Shiloh Mound & Era Accuracy Refinements',
      he: 'תאורת לילה חמה לשומרים, תל שילה ודיוקי תקופה בכל ששת המקדשים',
    },
    en: [
      'Night Kohanim, watchmen, and torch-bearers now carry warm torchlight and soft moonlight across their robes, faces, and props so figures read clearly in the dark without looking like silhouettes.',
      'The Tabernacle of Shiloh now stands atop the actual archaeological Tel Shiloh mound (Khirbet Seilun), surrounded by its cyclopean perimeter wall, southern approach road, western Area C pillared storage rooms with collared-rim jars, Wadi Seilun to the east, and Emek Shiloh vineyards to the south.',
      'Across all six eras, historical details are more faithful: period-authentic clothing appears in the Mishkan, Shiloh, Ezra, and Chanukah scenes; the Hasmonean Esrogim of Sukkos story takes place in the pre-Herod Second Temple; the First Temple shows its own Shiloach reservoir without the later northern viaduct; Temple Mount stations align to the eras that had them; and Jerusalem doves appear only in the Jerusalem eras.',
    ],
    he: [
      'הכוהנים, השומרים ונושאי הלפידים בלילה מוארים כעת באור לפידים חם ובאור ירח רך על בגדיהם, פניהם וחפציהם, כך שהדמויות נראות בבירור בחשכה ואינן מופיעות כצלליות כהות.',
      'משכן שילה ניצב כעת על גבי תל שילה הארכיאולוגי (חירבת סילון), מוקף בחומת התמך הציקלופית, בדרך הגישה הדרומית, במחסני העמודים המערביים בשטח ג עם קנקני אגירה בעלי שפת צווארון, בוואדי סילון במזרח ובכרמי עמק שילה בדרום.',
      'לאורך כל שש התקופות הדיוק ההיסטורי חודד: לבוש מותאם לתקופה מופיע בסצנות המשכן, שילה, בית עזרא וחנוכה; סיפור האתרוגים בסוכות מתרחש בבית שני לפני הרחבת הורדוס; בבית ראשון מוצגת בריכת השילוח הראשונה ללא הגשר הצפוני המאוחר; תחנות החיים בהר הבית תואמות רק לתקופות שבהן התקיימו; ויוני ירושלים מופיעות אך ורק בתקופות ירושלים.',
    ],
  },
  {
    version: '1.6.1',
    released: '2026-12-19',
    date: { en: 'December 19, 2026', he: '19 בדצמבר 2026' },
    title: {
      en: 'Real-Jerusalem Four-Side Terrain & Aligned Gate Approaches',
      he: 'תוואי ירושלים האמיתי בארבעת עברי ההר ויישור מבואות השערים',
    },
    en: [
      'The landscape surrounding all four sides of the Temple Mount now follows Jerusalem’s true elevations — including the northern Via Dolorosa and Antonia ridge, the narrow Tyropoeon valley rising steeply into the Jewish Quarter and Upper City on the west, the raised Ophel saddle on the south, and the deep Kidron valley leading up to the Mount of Olives on the east.',
      'Every surrounding gate staircase, arched bridge, and street — including the Chuldah Southern Steps across eras, Wilson’s Arch viaduct, the western wall bridges, and the northern Tadi Gate descent — adapts smoothly to the updated terrain so steps meet the ground cleanly without buried arches or gaps.',
      'Surrounding buildings across every neighborhood around the Mount settle cleanly onto the refined slopes.',
    ],
    he: [
      'תוואי השטח המקיף את הר הבית מארבעת צדדיו עוקב כעת אחר גבהי ירושלים האמיתיים — ובהם רכס צפון העיר והאנטוניה, גיא הטרופאיון הצר העולה בתלילות אל הרובע היהודי והעיר העליונה במערב, אוכף העופל המוגבה בדרום, ועמק קדרון העמוק המטפס אל הר הזיתים במזרח.',
      'כל מדרגות השערים, הגשרים המקושתים והרחובות הסמוכים — ובהם מעלות חולדה הדרומיות בין התקופות, גשר קשת וילסון, גשרי הכותל המערבי ומדרגות שער טדי בצפון — מותאמים כעת באופן חלק אל תוואי השטח המעודכן כך שכל מדרגה נושקת לקרקע ללא קשתות קבורות או פערים.',
      'המבנים המקיפים את ההר בכל השכונות שסביב ירושלים מתייצבים כעת בהתאמה מדויקת אל המדרונות המעודכנים.',
    ],
  },
  {
    version: '1.6.0',
    released: '2026-12-19',
    date: { en: 'December 19, 2026', he: '19 בדצמבר 2026' },
    title: {
      en: 'Five Languages, Fast-Load Mode, Subterranean Vaults & Western Wall Approaches',
      he: 'חמש שפות, מצב טעינה מהירה, חללים תת־קרקעיים ומבואות הכותל המערבי',
    },
    en: [
      'Explore in five languages — English, Hebrew, French, Russian, and Spanish — with automatic browser language detection and a compact language switcher beside the title.',
      'A new Ultra-Low fast-load quality mode skips loading people by default for quick startup on slower devices, joined by a helpful slow-connection prompt during loading.',
      'The Opinions tab now organizes scholar views by Era and six collapsible architectural zones, and the header displays a localized Beta badge (switching automatically to Staging on preview environments).',
      'Four new primary-sourced subterranean chambers join the library and cutaway view: the Shitin vault beneath the altar, the Kipin double-vaulted foundations, Bor HaGolah and Bor HaGadol cisterns, and the Beis HaMoked underground tunnel to the Tadi Gate.',
      'In the Second Temple era, the paved Great Street runs continuously beneath Wilson’s Arch past the Western Stone and Warren’s Gate steps to Antonia Plaza, while every Western Mount entrance gains grounded physical approaches, viaducts, and stairs.',
      'Across all six eras, the Sanctuary stands completely empty during the Night Watch, morning ash clearing, wood-arrangement and washing preparations, evening lockup, and nighttime free exploration.',
    ],
    he: [
      'אפשר לחקור כעת בחמש שפות — אנגלית, עברית, צרפתית, רוסית וספרדית — עם זיהוי אוטומטי של שפת הדפדפן ובורר שפה קומפקטי לצד הכותרת.',
      'מצב איכות חדש לטעינה מהירה מדלג כברירת מחדל על טעינת דמויות להפעלה זריזה במכשירים איטיים, לצד הודעת עזר במקרה של חיבור איטי בעת הטעינה.',
      'לשונית השיטות מארגנת כעת את דעות החכמים לפי תקופה ושישה אזורים אדריכליים הניתנים לפתיחה וסגירה, והכותרת מציגה תגית בטא מתורגמת (המתחלפת אוטומטית לתגית בדיקות בסביבת תצוגה מקדימה).',
      'ארבעה חללים תת־קרקעיים חדשים עם מקורות ראשוניים נוספו לספרייה ולתצוגת החתך: חלל השיתין מתחת למזבח, הכיפין והיסודות הכפולים, בור הגולה ובור הגדול, והמחילה מבית המוקד אל שער טדי.',
      'בתקופת בית שני הרחוב הגדול המרוצף נמשך ברציפות מתחת לקשת וילסון, מעבר לאבן המערבית ומדרגות שער וורן ועד רחבת האנטוניה, וכל כניסות ההר המערביות מקבלות מבואות, גשרים ומדרגות מעוגנים לקרקע.',
      'בכל שש התקופות ההיכל עומד ריק לחלוטין במהלך שמירת הלילה, תרומת הדשן, סידור המערכה וקידוש ידיים ורגליים, נעילת הערב וסיור חופשי בשעות הלילה.',
    ],
  },
  {
    version: '1.5.0',
    released: '2026-12-18',
    date: { en: 'December 18, 2026', he: '18 בדצמבר 2026' },
    title: {
      en: 'The Rambam’s Mikdash and Second Temple Jerusalem',
      he: 'המקדש לפי הרמב״ם וירושלים בימי בית שני',
    },
    en: [
      'Simchas Beis HaSho’evah’s towering golden lampstands now draw far more smoothly with sculpted flames and soft amber courtyard pools; Chanukah’s oil-cruse discovery gleams warmly beside solid terracotta shards without overlapping blessing figures; Mishkan elders wear varied desert-wool tones alongside more natural Yom Kippur Kohanim spacing and varied ivory linen; Yoash, Chanah, the Esrogim of Sukkos, Asarah BeTeves, and Nikanor’s sages gain clearer sightlines, grounding, and titles; Film Mode captions read crisply across both English and Hebrew; and Scale Reference overview labels appear larger and sharper.',
      'Distant Pesach pilgrims carry lambs snugly tucked over the shoulders, Omer barley roasting adds grounded flour bowl shading and staggered flames with clearer altar steps, Shavuos keepers step aside, Birkas Kohanim aligns cleanly on the Ulam landing, and the dedication procession goat separates smoothly. The altar horn salt scene clears the silver vessel with shards tucked onto the stone, King Yoash’s guards hold upright grounded spears, Nikanor’s harbor doors rest flush on their bearers’ forearms, Sanhedrin scribes and desks stay fully visible above the story card, water carriers’ labels rise clear, and mourners wear varied ash and umber garments amid more natural rubble. Distant modern Jerusalem towers soften into twilight haze with calmer landmark stone tones, Kidron stair risers and Shiloh terraces blend smoothly, portrait phones gain a scrollable settings menu with 44-pixel controls across the menu, search bar, and minimap, and landscape phones open full-height side drawers for Sources and Opinions with roomy 36-pixel controls.',
      'Compact landscape Story Theater framing keeps the courtyard steps and Levi’im in view while mobile Story Theater, Festival Bar, and Avodah drawer controls expand to full 44-pixel portrait and 36-pixel landscape touch targets; the Commentaries panel gains a dedicated close button that returns keyboard focus, and the Minimap shows a crisp framed collapse badge. Festival crowds gain fuller Hakhel and Rosh Hashanah detail, Pesach pilgrims carry lambs with naturally bent elbows and jacket-matched sleeves, Bikkurim baskets clear the marble tables, and wood-chamber logs add growth rings with grounded shadows. Historical story scenes hide duplicate Nikanor door leaves and siege-era watch torches, seat the Sefer Torah cleanly in young King Yoash’s hands beside a bronze-collared royal pillar, keep Moshe alone inside the Ohel Moed, quiet the Tammuz mourners beside visible basket beams, and softly refine incense cloud transparency and tall gate plinths.',
      'Simchas Beis HaSho’evah torches now stand upright with warm lighting across both graphics engines, silver trumpet players hold instruments naturally with both hands at the lips, Yovel and Rosh Hashanah soundwave rings radiate cleanly outward, festival worshippers and Pesach pilgrim rows display clearer garments and pillar clearance, historical story scenes—including the Princes’ wagons, Esrog pelting, Nikanor’s doors, Asarah BeTeves siege fires, Tammuz’s breached merlons, and Gedalyah’s mourners—read with sharper detail and spacing, and the story narration pane gains comfortable extra height.',
      'Sukkos torch dances now cast balanced warm amber floor pools without white glare alongside softer dancer and rooftop beacon lighting; layered biblical, royal, and civilian garments fit cleanly without fabric bleed, Moshe wears Mishkan-era attire, and the Kohen Gadol’s hem cites all 72 bells and pomegranates; Rabbi Akiva’s ruin scene brightens into morning light with all four sages clearly framed above a compact scrollable Hebrew story card, King Shlomo’s altar clears cleanly, and Rosh Chodesh Kohanim step apart cleanly; the Scale Reference now updates live to the Chazon Ish (57.6 cm) amah standard, the Measure tool draws lines and markers immediately, mobile Holiness Map controls expand to full 44-pixel touch targets, and Chazon Ish retaining-wall foundations root deeper into the Kidron slope.',
      'Third Temple guided playthroughs gain clear auto-walk routes and unobstructed framing across Pesach, the morning lottery, Bikkurim, Yom Kippur, and Sukkos; key story finales—including Shimon HaTzaddik’s fire and curved golden Menorah pouring stream, Ezra’s foundation, Chanukah’s Hallel, Chanah’s dedication, and the returning Shechinah’s Nasi—open cleanly without overlapping figures or clipped props; warm bounce lighting matches across WebGL and WebGPU; the four earlier sanctuaries render faster with lighter exterior lighting and shadow work; and keyboard users gain a skip-to-controls link, crisp focus outlines, and synced sharing descriptions.',
      'Switching eras inside Guided Tours, Playthroughs, Awe moments, Stories, the Learning Passport, and Lessons now opens straight onto the requested era and lighting on the first frame; the minimap stays live during Story cameras; Hebrew form placeholders align cleanly right-to-left; climax story scenes—including Chanukah, Shimon HaTzaddik, Chanah, Shlomo’s fire, Yoshiyahu’s descent, Ezra’s foundation, and the Kotel—show cleaner staging, upright oil cruse handling, and carved Herodian stone rubble; landscape phones gain compact single-row bars and smooth scroll fades; and Second Temple exteriors render faster.',
      'Second Temple playthroughs offer clearer staging and framing across Sukkos, Bikkurim, Pesach, Yom Kippur, and the morning lottery, with tread-snapped Southern Steps, a pleated white linen screen between cedar poles, elevated carried lambs, and unobstructed temple sightlines; Guided Tours update measurement notes live to the Chazon Ish (57.6 cm) amah standard with right-to-left transport controls and sharper portrait framing; and Guided Tours alongside the Learning Passport, Apps, Feedback, and Keyboard Shortcuts dialogs expand mobile touch targets to full 44-pixel squares with a gold-bordered Feedback close button.',
      'Third Temple scenes render more smoothly with lighter ornament, vessel, and shadow drawing; the Rambam’s women’s courtyard splits its north and south balconies clear of the side gates with an open path to the thirteen Shofaros; Bikkurim opens with a clear stand beside the eastern approach and the Shiloach golden flask sits upright in hand; Korbanos staging clears overlapping stations with firmer altar-ledge footing; Second Temple chamber cutaways show cleanly capped marble corners; and Classroom mode expands its compact toolbar buttons to full 44-pixel touch targets.',
      'Third Temple graphics render more smoothly with lighter ornament and shadow drawing, balanced display sharpness, faster era switching without leftover memory, and framed Chuldah stairheads; Second Temple chambers gain a recessed Beis HaMoked key pit with a hinged marble cover and embedded eastern wicket, grounded Beis HaAvtinas brackets with clearer spice-table framing, marble trim across Nitzotz, Gazis, and HaGolah, and open clearance around Ezras Nashim’s balconies and thirteen donation chests; story audio now stays quietly muted until you turn sound on with immediate first-frame era painting; and tablets gain full 44-pixel touch targets with an inline Lesson share link.',
      'The Lesson player now docks neatly to the lower corner on desktop so 3D quiz targets stay open and clickable alongside larger 44-pixel touch controls on phones, Mishkan boards and First Temple vessels sit more cleanly with sealed floor seams and soft contact shadows beneath a seamless Devir upper wall, courtyard watch posts space out more naturally, and the Yom Kippur crimson wool crossbar rests cleanly inside the stone Ulam doorway.',
      'Mishkan boards now show cleanly sealed gold tops in Cutaway views, 3D stories feature softer heavenly fire, a draped crimson wool ribbon from the Ulam crossbar, a larger gleaming oil cruse, Aharon’s raised blessing hands, and clearer Agrippas, Yoshiyahu, and Tisha B’Av framing, Hebrew source search matches hyphenated and maqaf words automatically even from the English view, Mishkan and Shiloh cutaway notes display your active amah scale, and shared links keep your chosen amah scale, Classroom mode, and graphics preference.',
      'Ezekiel’s River steps smoothly down the Ulam stairs without display glitches, Sanhedrin elders sit more naturally with grounded stools beneath the scribes alongside a unified Hakhel perimeter crowd, the Shechinah’s Eastern Gate stands sealed from the opening frame, and Tammuz siege smoke and wicker baskets read more clearly; Sanctuary Cutaways now show era-accurate plans for the First Temple, Mishkan, and Shiloh; the Vessel Studio delivers instant cross-section updates with a clean altar slice and visible water depth in Shlomo’s Sea; and a quick exit pill makes leaving the Present-Day overlay effortless alongside roomier landscape touch controls.',
      'Story scenes switch seamlessly across eras with settled staging, calmer Sanhedrin posture over grounded stone benches, lifted Tisha B’Av keys immediately visible at the opening frame, and a fuller Hakhel crowd with populated galleries; Ezekiel’s River flows smoothly down the Ulam steps into a stone-anchored eastern wall outlet alongside refined palm pillars; the minimap distinguishes the Sanctuary roof and pre-Temple threshing floor; and dialogs restore keyboard focus cleanly with sharper field placeholder contrast and a compact single-row story header.',
      'Story scenes feature sculpted goats with curved horns and crimson ribbons, curved golden Cheruvim wings, strung harps, flared trumpets, an immediately visible Red Heifer procession, organic pyre stones with smoothly tapered flames on a flagstone terrace, and elevated views of Yoshiyahu’s descent and Nikanor’s steps; moonlit night skies brighten every era with softer torch pools and an era-neutral night banner; and the mobile Keilim Studio gains 44-pixel touch targets, a live amah badge, lifted framing above the expanded dock, cleaner exploded Shulchan and Bigdei Kehunah layouts, and leaner graphics memory cleanup.',
      'The Chazon Ish (57.6 cm) amah standard now updates metric figures live across Torah sources, eras, tour notes, and the compass alongside a compact indicator badge while preserving actual archaeological sizes; distant city skylines blend smoothly into the directional sky horizon with refined story scenes; and mobile screens gain larger touch targets plus a one-tap Exit Walk button.',
      'Story soundscapes now stay synchronized with right-to-left Hebrew controls, 3D clicking stays accurate under the Chazon Ish (57.6 cm) amah scale, Ophel steps and mikva’os rest firmly on the hillside, Classroom mode closes open overlays cleanly with smooth live resizing, and mobile Passport counters align crisply.',
      'Surrounding Jerusalem hillsides and the Huldah ramp now sit firmly on sloped terrain with flush Double Gate pilasters, Yom Kippur and Sukkos visits open to clear unobstructed views around the Shiloach basin, and the Learning Passport adds local backup import with cleaner desktop and mobile layout, sharper button contrast, and proper Hebrew counts.',
      'Cold-start Pesach and Sukkos visits now rest squarely on the Ophel stairs and plaza with softer pilgrim shoulders, northern and western retaining walls anchor cleanly into the hillside, modern city facades keep parapets and roofs free of clipped windows, Ezekiel’s River clears Yad Avshalom, Shlomo’s Ark poles rest evenly on their carriers’ shoulders, Escape closes open drawers before exiting active tours or stories, portrait phones show full Story Theater captions and citations, the Holiness Map adds the Nochri / Ben Noach level at the Soreg, and the Measure tool uses bold high-contrast lines over sunlit stone.',
      'Ezekiel’s River stays smoothly above the eastern valley road with brighter turquoise water emerging from the Ulam, the Double and Triple Chuldah steps and northern East Wall rest firmly on the hillside, the Mughrabi Gate fanlight rail meets its stone arch flush, the east altar ramp shares warm evening firelight, shared links now open directly to any vessel, drawer tab, or source filter, printable source sheets align Hebrew and English cleanly without awkward line breaks, and Divine wording stays consistent across study notes.',
      'Ezekiel’s River flows cleanly eastward down into the Kidron bend with a foaming plunge pool, the southeastern retaining wall meets the hillside on a stepped stone footing with crisp masonry seams, late afternoon warms into true golden hour before nightfall without a premature night prompt, evening altar firelight glows across the Mizbeach and upper ramp alongside warm distant residential windows, returning to the Third Temple releases unused tiled surface clones from graphics memory, and the Keyboard Shortcuts list aligns descriptions cleanly in both English and Hebrew.',
      'Returning to the Third Temple releases earlier-era graphics memory completely; First Temple Sanctuary walls display smooth satin gold with uniform golden-wheat loaves across all eleven Shulchanos, cast-bronze base collars under Yachin and Boaz, subtle grounding beneath the Cheruvim and Aron, wall-anchored Devir chains, and visible west carved relief; the Second Temple’s Yom Kippur evening lamps scene drops a stray incense basket; the Play tab adds a Weekly Parsha preview card with an Israel and Diaspora toggle; windows close cleanly without stacking; and Feedback, Sources, and Shortcuts layout feels sharper on desktop and mobile.',
      'During Yom Kippur’s goat dispatch and first confession, distant blessing Kohanim and the eastern washing figure step aside cleanly with extra space beside the goat, and the morning incense lottery frames clearly past nearby walls and jambs.',
      'Across the Mishkan, Ezra’s Sanctuary, and both later Houses, the four-color striped Avnet sash reads crisply on close-up and leaning Kohanim, evening Paroches tapestries reveal woven lion patterns more clearly, and Ezra’s golden frieze glows warmly above a calm, glare-free Devir floor.',
      'Along the eastern retaining wall, the Kidron stair gains continuous sloped stone balustrades with a finished lower landing and a carved vertical-bar drainage grate; Ezra’s Ezras Nashim spaces its study and Sanhedrin courts clear of the colonnade and fifteen steps, adding window trim and a top landing threshold.',
      'Switching among all six eras stays lighter on graphics memory across both desktop and mobile devices, while festival crowds and Pesach pole bearers look more natural and evenly aligned.',
      'In the Sources and Play panels, search shows a single empty-result notice, Archaeological Context sits cleanly apart with a one-tap return to Torah sources and automatic active-tab scrolling, a clear scroll arrow marks overflowing filter rows, stacked mobile source rows read cleanly, and the Play grid stretches any odd button edge to edge.',
      'Reverent Hebrew and English wording across the library now standardizes Divine names consistently (preserving personal names like Elkanah), while daily and Yom Kippur staging removes duplicate figures, grounds the Tamid offering bowl and lottery plates clearly, feathers the pre-dawn soot disc, and improves camera framing past on-screen labels.',
      'Wilson’s Arch gains grounded ashlar street paving beneath its bay, Shushan Gate adds finished bridgehead coping and stepped corbels, Mishkan vessels and curtains rest flush at floor height, and the excavated Kotel prayer court outline aligns neatly to its plaza boundary.',
      'In the Keilim Studio, Shlomo’s Cheruvim gold overlay glides cleanly aside without touching the floor, the double Paroches and Yachin & Boaz pillars feature smoother surfaces, the Upper City Menorah sketch plaque switches to pure Hebrew, the golden bell gains breathing room, and the Avtinas spice tray rests inside its turntable.',
      'Guided visits bring the Royal Stoa camera inside its 162-column nave, widen the Devir view so both Cheruvim heads clear the top bar, and pause the incense plume during morning Menorah tending; the Hebrew Lesson Builder adds a solid bottom action bar, crisp stop separators, and smooth Hebrew-only saving.',
      'Film captions sit over a deeper soft backing for clear reading against sunlit steps, Hebrew dimension lines keep numbers and units neatly grouped right-to-left, and six Keilim Studio exhibits—Trumpeting Stone, Tzitz, silver trumpets, lottery Kalpi, Shiloach Inscription, and Ketef Hinnom silver scrolls—shine with refined craft.',
      'Third Temple roof cutaways clear the cedar tie-beam cleanly, Lishkas HaMevashlim corner hearths tuck neatly into stone walls, the Ark’s X-Ray clearly reveals the Tablets and Sefer Torah inside nested shells, and the Present-Day minimap focuses on the Herodian retaining wall and sacred square.',
      'Compact phone and landscape screens gain smooth Lesson Studio scrolling, top-bar clearance for the lesson player and Kedushah panel, pinned Story Theater controls, a wider era picker in Walkthroughs, auto-folded minimap during Sanctuary Cutaway, and clean scroll fades across Shortcuts and drawers.',
      'Daily Tamid stages keep duplicate Kohanim out of active ceremonies so the Ketores Kohen serves alone and Birkas Kohanim shows exactly six Kohanim on the Ulam steps; subterranean cutaways seal lower edges and risers against stray sky gaps.',
      'The Measure tool tucks neatly beside the open Study Drawer in English and right-to-left Hebrew without overlapping the minimap, and walking between the Second Temple’s double Paroches curtains offers comfortable steering room with every curtain face sealed.',
      'Every entry in the 183-source library carries a clear bilingual certainty label, with archaeological finds framed as historical context and printable source sheets showing the active amah standard with embedded Hebrew typography.',
      'A new Keyboard Shortcuts reference window opens with ?, menus close cleanly alongside drawers, and guided visits to Bikkurim, Yom Kippur, and Sukkos feature clearer sightlines and a daytime Water Gate scene.',
      'Studying a vessel alongside a live lesson frames the 3D object above the lesson bar and links clicks directly to lesson prompts, with synchronized mute controls across tours and stories.',
      'All 28 mitzvah badges in the Learning Passport have era-adapted Hebrew labels, and the Shiloach Pool gains a carved stone curb alongside softer glow and grounded lamp stands in Ezra’s Ezras Nashim.',
      'Shared links jump directly to specific cutaway tabs, scholar opinions, stories, and vessels, while soft twilight firelight warms courtyard altars across the Mishkan, Shiloh, First Temple, and Ezra eras.',
      'Chanukah’s Menorah scene centers on a lit cedar stand with a clay-and-gold oil jug, contemporary Yom Tov clothing enriches Third Temple processions, and switching to the Chazon Ish amah standard updates cutaway measurements and vessel sizes live while keeping archaeological artifacts at actual size.',
      'Hebrew Lesson Studio screens read in natural Hebrew with clear validation messages, right-to-left arrows, and color-coded Kedushah legends; First Temple Sanctuary walls glow with warm antique gold; and Double Chuldah, Barclay’s Gate, Warren’s Gate, and Robinson’s Arch feature recessed coffered wooden doors and sealed limestone arches.',
      'The House follows the Rambam’s Mishneh Torah and Peirush HaMishnah more closely: R’ Yehudah’s folding Artzmita doors, the Rambam’s lion-shaped plan, bands on the Ulam walls, a 100-amah cutaway with Beis Dilfa and Koleh Orev, Lishkas HaGazis in the eastern Azarah, and all 24 guard posts.',
      'Second Temple Jerusalem surrounds the Mount based on verified archaeology, with a toggle for Chizkiyahu’s Broad Wall in Bayis Rishon, the full ~600 m Stepped Pilgrimage Road and Shiloach Pool, open-sky Struthion Pool, and all seven Western Wall gates rendered on both sides.',
      'The optional Ramchal (Mishkanei Elyon) preset adds sixty-amah gate pillars and pillared three-storey chambers beside the House in Bayis Shlishi, and the Shittos tab puts opinions affecting the active era first (26 Shittah controls total across Web, Unity, and Unreal).',
      'New Keilim Studio exhibits add the Upper City Menorah plaster sketch, rolled Ketef Hinnom silver amulets, all eleven Ketores spices (368 maneh) with four supporting ingredients, reed Chalil flutes, and the thread-ply board.',
      'Exact 5-tefach altar setbacks (32 → 30⅓ → 28⅔ → 24⅔ amos), the Azarah blood drainage channel, the hollow Beis HaMoked dome with a walkable tunnel to Beis HaTevilah, walkable Levi’im instrument vaults, and Rambam’s nested thirty-eight chambers and balconies in Bayis Sheni.',
      'Asarah BeTeves expands into a 6-scene 3D story (adding Yirmiyahu’s call at Shaar Beis Hashem and Chizkiyahu’s Broad Wall watch), joined by seasonal calendar promotion and twelve upgraded story scenes with softer pillars of cloud, royal pillars, and teardrop torches.',
      'A one-click Switch to Day button with a “Night in Jerusalem” indicator joins the live row, deep indigo-navy night skies frame warm lit skyline windows, and switching eras preserves your active solar hour or lighting preset.',
      'Crosshair picking skips sunbeams and light halos for accurate identification across retaining walls, arches, and landmarks, while pre-Temple and ruin stories rest on natural continuous hillsides without later retaining walls.',
      'Extensive graphics optimization—merging repeated stone, courtyard, crowd, and light elements while capping distant detail—delivers smoother frame rates, sharper masonry and water motion, cleaner Safari memory use, and smaller font downloads with full English and Hebrew clarity.',
    ],
    he: [
      'המנורות הגבוהות של שמחת בית השואבה מוצגות כעת בצורה חלקה הרבה יותר עם להבות מפוסלות ושלוליות אור ענבר רכות בחצר; גילוי פך השמן בחנוכה זוהר בחום לצד שברי חרס מוצקים וללא דמויות ברכה חופפות; זקני המשכן לובשים גווני צמר מדברי מגוונים לצד ריווח טבעי יותר ובדי פשתן שנהב מגוונים בקהל הכהנים ביום הכיפורים; סיפורי יואש, חנה, אתרוגי הסוכות, עשרה בטבת וחכמי ניקנור זוכים לקווי ראייה פתוחים יותר, להצללת קרקע נקייה ולכותרות בהירות; כתוביות מצב הסרט נקראות בחדות בעברית ובאנגלית; ותוויות המבט הכללי של השוואת קנה המידה מופיעות גדולות וחדות יותר.',
      'עולי הרגל בפסח ברקע נושאים כעת את הטלאים כשהם מקופלים בנוחות על הכתפיים, קליית שעורי העומר מוסיפה הצללה מעוגנת לקערת הקמח ולהבות מגוונות עם מדרגות אולם פנויות, מלוויי כבשי שבועות מתרחקים מעט, ברכת כהנים מתיישרת במרכז רחבת מעלות האולם, ושעיר חנוכת הבית מרווח בנחת. בסצנת בול המלח הכהן מתרחק מהספל ושברי האבן נחים בתוך גבולות הקרן, שומרי יואש אוחזים בחניתות זקופות המעוגנות ברצפה, דלתות ניקנור בנמל נחות ביושר על זרועות הנושאים, סופרי הסנהדרין ושולחנותיהם נשארים גלויים מעל כרטיס הסיפור, תוויות נושאי המים מורמות מעט והאבלים לובשים גוונים מגוונים של אפר וחום בין אבני מפולת טבעיות יותר. מגדלי ירושלים המודרנית באופק מתרככים בעדינות באור הדמדומים עם גווני אבן מאוזנים במבני הציון, מדרגות קדרון וטרסות שילה משתלבות ברכות במדרון, טלפונים בתצוגה אנכית זוכים לתפריט הגדרות נגלל עם כפתורים בגודל 44 פיקסלים בתפריט, בחיפוש ובמפה הקטנה, וטלפונים בתצוגה לרוחב פותחים מגירות צד בגובה מלא למקורות ולשיטות עם כפתורים מרווחים בגודל 36 פיקסלים.',
      'תיאטרון הסיפור בתצוגת טלפון לרוחב מציג כעת מסגור קומפקטי המשאיר את מדרגות העזרה ואת הלוויים גלויים במלואם, וכפתורי המגע בתיאטרון הסיפור, בסרגל המועדים ובמגירת סדר העבודה הוגדלו לגודל מלא של 44 פיקסלים בתצוגה אנכית ו־36 פיקסלים בתצוגה לרוחב; לחלון המפרשים נוסף כפתור סגירה ייעודי המחזיר את מיקוד המקלדת, והמפה הקטנה מציגה תג קיפול ממוסגר ונקי. קהלי המועדים זוכים לפירוט עשיר יותר בהקהל ובראש השנה, עולי הרגל בפסח נושאים את הטלאים במרפקים כפופים ושרוולים תואמים, סלי הביכורים מרוחקים משולחנות השיש, וגזרי לשכת העצים מציגים טבעות גיל והצללה מעוגנת. סצנות הסיפור ההיסטוריים מסתירות כנפי ניקנור סטטיות ולפידי שמירה בזמן המצור, מניחות את ספר התורה בידיו של יואש הצעיר לצד עמוד מלכות בעיטור ארד, מותירות את משה לבדו באוהל מועד, משקיטות את האבלים בתמוז לצד קורות וסלים גלויים, ומעדנות את שקיפות ענן הקטורת ואת בסיסי עמודי השערים הגבוהים.',
      'לפידי שמחת בית השואבה עומדים כעת זקופים בתאורה חמה האחידה בשני מנועי התצוגה, התוקעים בחצוצרות הכסף אוחזים בהן באופן טבעי בשתי ידיים אל השפתיים, גלי הקול של היובל וראש השנה מתפשטים בבהירות כלפי חוץ, קהל המשתחווים ועולי הרגל בפסח מציגים לבוש ברור ומרווח נקי מעמודי השיש, סצנות הסיפורים ההיסטוריים — ובהן עגלות הנשיאים, רגימת האתרוגים, דלתות ניקנור, מדורות המצור בעשרה בטבת, שיני החומה הפרוצה בתמוז ומבקרי גדליה — נראות בחדות ובמרווח משופר, ותיבת קריינות הסיפור זוכה לגובה נוח יותר.',
      'ריקודי הלפידים בסוכות מטילים כעת אלומות ענבר חמות ומאוזנות על הרצפה ללא בוהק לבן לצד תאורה רכה יותר על הרוקדים ועל נושאי המשואות; בגדי המקרא, המלוכה והעולי־רגל יושבים בניקיון ללא חדירת בדים, משה רבנו לבוש בבגדי תקופת המשכן, ושולי מעיל הכהן הגדול משלבים שבעים ושניים פעמונים ורימונים; סצנת חורבן רבי עקיבא מוארת באור בוקר עם ארבעת התנאים גלויים בבירור מעל כרטיס סיפור עברי נגלל ותמציתי, מזבח שלמה מפונה מכהנים חופפים וכהני ראש חודש מרווחים בנוחות; השוואת קנה המידה מתעדכנת כעת בזמן אמת לשיעור חזון איש (57.6 ס״מ), כלי המדידה מציג קווים וסמנים מיד עם הלחיצה, פקדי מפת הקדושה בנייד הוגדלו למטרה מלאה של 44 פיקסלים, ויסודות החומה בשיטת חזון איש מעוגנים עמוק יותר במדרון נחל קדרון.',
      'הסיורים האינטראקטיביים בבית שלישי מקבלים מסלולי הליכה אוטומטיים נקיים ומסגור פתוח בפסח, בפייס הבוקר, בביכורים, ביום הכיפורים ובסוכות; סצנות שיא בסיפורים — ובהן אש המערכה וקילוח השמן המוזהב המעוקל של שמעון הצדיק, יסוד עזרא, הלל של חנוכה, הקדשת חנה ונשיא שיבת השכינה — נפתחות בבהירות ללא דמויות חופפות או אביזרים חתוכים; תאורת ההחזר החמה תואמת כעת בין מנועי התצוגה; ארבעת המשכנות והבניינים המוקדמים מוצגים במהירות גבוהה יותר עם עבודת תאורה והצללה חיצונית קלה יותר; ומשתמשי מקלדת מקבלים קישור דילוג אל הבקרות, מסגרת מיקוד חדה ותיאורי שיתוף מסונכרנים.',
      'מעבר בין תקופות בתוך סיורים מודרכים, חוויות אינטראקטיביות, רגעי הוד, סיפורים, דרכון הלמידה ושיעורים נפתח כעת מיד על התקופה והתאורה המבוקשות כבר בפריים הראשון; המפה הקטנה מתעדכנת בזמן אמת במצלמות הסיפור; שדות הקלט הריקים בעברית מיושרים בניקיון מימין לשמאל; סצנות שיא בסיפורים — ובהן חנוכה, שמעון הצדיק, חנה, אש שלמה, ירידת יאשיהו, יסוד עזרא והכותל — מציגות העמדה נקייה יותר, אחיזה זקופה של פך השמן ומפולת אבנים הרודיאנית מסותתת; מסכי טלפון לרוחב מקבלים סרגלים מרוכזים בשורה אחת ודעיכת גלילה עדינה; וחוץ בית שני מוצג במהירות גבוהה יותר.',
      'הסיורים האינטראקטיביים בבית שני מציגים העמדה ומסגור ברורים יותר בסוכות, ביכורים, פסח, יום הכיפורים ופייס הבוקר, עם עמידה מדויקת על מדרגות העופל הדרומיות, סדין בוץ מקופל בין עמודי ארז, טלאים מורמים מעל הכתפיים וקווי ראייה פתוחים אל ההיכל; הסיורים המודרכים מעדכנים בזמן אמת מידות לשיעור חזון איש (57.6 ס״מ) עם בקרות ניווט מימין לשמאל ומסגור ברור יותר בנייד אנכי; ובסיורים המודרכים וכן בחלונות דרכון הלמידה, היישומים, המשוב וקיצורי המקלדת הוגדלו כפתורי המגע בנייד לגודל מלא של 44 פיקסלים עם מסגרת זהובה לכפתור הסגירה במשוב.',
      'סצנות בית שלישי מוצגות בצורה חלקה יותר עם ציור קל יותר של עיטורים, כלים והצללות; בעזרת הנשים לפי הרמב״ם היציעים הצפוני והדרומי מפוצלים הרחק משערי הצד עם מעבר פתוח לשלושה עשר השופרות; סיור הביכורים נפתח בדוכן נקי לצד המעלה המזרחי ופך הזהב מהשילוח נישא זקוף ביד; מעמדי הקורבנות מפנים דמויות חופפות ומייצבים את העמידה על סובב המזבח; חתכי לשכות בית שני מציגים פינות שיש חתומות ונקיות; ובמצב כיתה הוגדלו כפתורי הסרגל הקומפקטי למגע נוח בגובה 44 פיקסלים.',
      'גרפיקת בית שלישי פועלת בצורה חלקה יותר עם איחוד עיטורים והצללה קלה יותר, חדות תצוגה מאוזנת, מעבר מהיר בין תקופות ללא שאריות זיכרון ומסגור אבן למדרגות שערי חולדה; בלשכות בית שני נוספו גומחת מפתחות עמוקה בבית המוקד עם מכסה שיש על ציר ופשפש משוקע בדלת המזרחית, תושבות אבן מעוגנות בבית אבטינס ומסגור ברור לשולחן הקטורת, חיפוי שיש בניצוץ, בגזית ובגולה, ומרווח נקי סביב יציעי עזרת הנשים ושלושה עשר השופרות; שמע הסיפורים נשאר מושתק כברירת מחדל עד להפעלה יזומה עם הצגה מיידית של התקופה כבר בפריים הראשון; ומסכי טאבלט מקבלים כפתורי מגע בגודל 44 פיקסלים ושורת קישור שיתוף אחידה לשיעור.',
      'נגן השיעור מתמקם כעת בנוחות בפינה התחתונה במחשב כך שיעדי השאלות בתלת־ממד נשארים פתוחים וזמינים ללחיצה לצד כפתורי מגע גדולים בגובה 44 פיקסלים בנייד, קרשי המשכן וכלי בית ראשון יושבים בניקיון עם תפרי רצפה אטומים והצללה רכה מתחת לקיר עליון חלק בקודש הקודשים, משמרות החצר מרווחות באופן טבעי יותר, וקורת לשון של זהורית ביום הכיפורים משוקעת כעת בתוך פתח האבן של האולם.',
      'קרשי המשכן מציגים כעת ראשי זהב אטומים ונקיים בחתך ההיכל, סיפורי התלת־ממד מציגים אש מן השמיים רכה יותר, לשון של זהורית משתלשלת מקורת האולם, פך שמן מוגדל ונוצץ, ידיו המורמות של אהרן בברכת כהנים ומסגור ברור יותר לאגריפס, יאשיהו ותשעה באב, חיפוש המקורות בעברית מוצא אוטומטית מילים עם מקף עברי או רגיל גם מתצוגת האנגלית, הסברי החתך למשכן ולשילה מציגים את שיעור האמה הפעיל, וקישורים משותפים שומרים על שיעור האמה, מצב כיתה והעדפת הגרפיקה.',
      'נהר יחזקאל זורם ברצף חלק במעלות האולם ללא תקלות תצוגה, זקני הסנהדרין יושבים באופן טבעי יותר עם שרפרפים מיוצבים מתחת לסופרים וקהל הקהל אחיד ומפורט עד שולי החצר, שער המזרח של השכינה נותר חתום כבר בפתיחת הסצנה ועשן המצור והסלים הקלועים בתמוז נראים בבהירות; חתך ההיכל מציג כעת תרשימים מדויקים לפי התקופה עבור בית ראשון, המשכן ומשכן שילה; סטודיו הכלים מעדכן חתכים מיידית עם חיתוך נקי של המזבח ונפח מים גלוי בים של שלמה; ונוסף כפתור יציאה מהיר משכבת ימינו לצד כפתורי מגע מרווחים יותר בתצוגה רחבה בנייד.',
      'סצנות הסיפור עוברות בין התקופות ברצף חלק וללא הבהוב, עם ישיבה רגועה של הסנהדרין על גבי ספסלי אבן מיוצבים, מפתחות מוזהבים מונפים וגלויים כבר בפתיחת סצנת תשעה באב וקהל הקהל עשיר ומפורט עם יציעים מלאים; נהר יחזקאל זורם במדורג במעלות האולם ומתחבר למוצא אבן מעוגן בכותל המזרחי לצד עמודי תמרים מעודנים; המפה הקטנה מזהה את גג ההיכל ואת גורן ארוונה; וחלונות הדיאלוג משיבים מיקוד מקלדת בצורה נקייה עם ניגודיות חדה יותר לשדות הטקסט וסרגל סיפור בשורה אחת.',
      'סצנות הסיפור מציגות שעירים מפוסלים עם קרניים מעוקלות ולשונות של זהורית, כנפי כרובים מעוגלות מוזהבות, כינורות עם מיתרים, חצוצרות מתרחבות, תהלוכת פרה אדומה גלויה מן הרגע הראשון, אבני מערכה מגוונות עם להבות מחודדות ברכות על מרצפות חצר, ומבט מוגבה על הורדת הארון בימי יאשיהו ועל העלאת דלתות ניקנור; שמי הלילה לאור הירח בהירים יותר בכל התקופות עם אלומות לפידים רכות והודעת לילה אחידה לכל תקופה; וסטודיו הכלים בנייד מקבל כפתורי מגע גדולים בגובה 44 פיקסלים, תגית מידת אמה פעילה, הגבהת התצוגה מעל המגירה הפתוחה, פריסה נקייה של חלקי השולחן ובגדי הכהונה ושחרור מלא של זיכרון הגרפיקה.',
      'מידת האמה של חזון איש (57.6 ס״מ) מעדכנת כעת בזמן אמת מידות מטריות במקורות התורה, בתקופות, בכרטיסיות הסיור ובמצפן לצד תגית מצב קומפקטית תוך שמירת הממצאים הארכאולוגיים בגודלם המציאותי; קו האופק של העיר משתלב בעדינות בצבע השמיים לצד סצנות סיפור מעודנות; ומסכים ניידים מקבלים כפתורי מגע גדולים יותר וכפתור יציאה מהליכה.',
      'צלילי האווירה בסיפורים מסונכרנים כעת במלואם עם בקרות בעברית מימין לשמאל, לחיצה בתלת־ממד נשארת מדויקת גם במידת האמה של חזון איש (57.6 ס״מ), מדרגות העופל והמקוואות נחים ביציבות על המדרון, מצב כיתה סוגר חלונות פתוחים בצורה נקייה עם התאמת גודל חלקה, ומוני דרכון הלמידה בנייד מיושרים בחדות.',
      'מדרונות ירושלים שסביב ההר והגישה אל שערי חולדה יושבים כעת ביציבות על הקרקע עם אומנות צמודות בשער הכפול, ביקורי יום הכיפורים וסוכות נפתחים בזווית ברורה וללא חסימה סביב בריכת השילוח, ודרכון הלמידה מוסיף ייבוא גיבוי מקומי עם פריסה נקייה יותר במחשב ובנייד, ניגודיות כפתורים חדה וספירת מקורות מיושרת בעברית.',
      'ביקורי פסח וסוכות נשענים כעת ביציבות על מדרגות העופל והרחבה עם כתפי עולים מעודנות, הכותל הצפוני והמערבי מעוגנים היטב במדרון, חזיתות העיר שומרות על גגות ומעקות נקיים ללא חלונות חתוכים, נהר יחזקאל עוקף במרווח נאה את יד אבשלום, בדי ארון שלמה נחים במדויק על כתפי הנושאים, מקש הביטול סוגר מגירות פתוחות לפני יציאה מסיורים או סיפורים, מסכי טלפון אנכיים מציגים את מלוא הקריינות והמקור בסיפורים, מפת הקדושה מוסיפה את דרגת נכרי / בן נח עד הסורג, וכלי המדידה מציג קווים מודגשים וברורים על גבי אבן מוארת.',
      'נהר יחזקאל זורם מעל דרך העמק המזרחית במי טורקיז צלולים כבר ממוצאו באולם, מדרגות שערי חולדה והכותל המזרחי הצפוני נשענים ביציבות על המדרון, מסגרת שער המוגרבים פוגשת במדויק את קשת האבן, כבש המזרח מקבל אור אש חם בשעות הערב, קישורים משותפים פותחים ישירות כל כלי, לשונית או מסנן מקורות, דפי המקורות להדפסה מיישרים עברית ואנגלית ללא שבירות שורה משובשות, ונוסחי הקודש נשמרים בעקביות בכל הערות הלימוד.',
      'נהר יחזקאל זורם מזרחה בבהירות אל עיקול נחל קדרון עם בריכת קצף מבעבעת, חומת התמך הדרום־מזרחית יושבת על גבי בסיס אבן מדורג המשתלב במדרון ללא תפרים, שעות אחר הצהריים המאוחרות מתחממות לאור זהוב לפני רדת הלילה ללא הודעת לילה מוקדמת, אור אש המערכות מחמם בלילה את המזבח ואת ראש הכבש לצד חלונות מוארים בשכונות הסמוכות, החזרה לבית שלישי משחררת חומרי אבן מיותרים מזיכרון הגרפיקה, ורשימת קיצורי המקלדת מיושרת בצורה נקייה בעברית ובאנגלית.',
      'החזרה לבית שלישי משחררת כעת את זיכרון הגרפיקה של התקופות הקודמות במלואו; קירות היכל בית ראשון מציגים זהב סאטן חלק עם לחם הפנים זהוב ואחיד על פני כל אחד עשר השולחנות, טבעות בסיס מיציקת ארד לעמודי יכין ובועז, הצללה רכה מתחת לכרובים ולארון, שרשראות קודש הקודשים מעוגנות בקיר ותבליט מערבי גלוי; משלב הדלקת הנרות של מוצאי יום הכיפורים בבית שני הוסר סל קטורת מיותר; לשונית המשחק מציגה כרטיסיית פרשת השבוע עם מעבר בין ארץ ישראל לחו״ל; חלונות נסגרים זה אחר זה ללא חפיפה; ותצוגת המשוב, המקורות והקיצורים חדה יותר במחשב ובנייד.',
      'בזמן שילוח השעיר לעזאזל והווידוי הראשון ביום הכיפורים, כהני ברכת כהנים והכהן הרוחץ במזרח מפנים את הבמה בניקיון עם מרווח נוח לצד השעיר, ומעמד פייס הקטורת של הבוקר מוצג במסגור פתוח ונקי ללא חסימת קירות או מזוזות.',
      'במשכן, בבית עזרא ובבתי המקדש המאוחרים, פסי האבנט מארבעה צבעים בולטים בבהירות בקרב כהנים קרובים ואצל הרוחצים ליד הכיור, הפרוכת בשעות הערב מציגה בבירור את אריגת האריות, ואפריז הזהב בבית עזרא מאיר בחום מעל רצפת קודש קודשים רגועה וללא בוהק.',
      'לאורך הכותל המזרחי, מדרגות נחל קדרון מקבלות מעקה אבן משופע ורציף עם משטח נחיתה תחתון וסורג ניקוז מגולף עם פסים אנכיים; בעזרת הנשים שבבית עזרא מורחקים בתי המדרש והסנהדרין מן האכסדרה ומחמש עשרה המעלות, ונוספים מזוזות לחלונות וסף לנחיתה העליונה.',
      'מעבר בין שש התקופות שומר על שימוש חסכוני יותר בזיכרון הגרפי במחשב ובנייד, וקהלי המועדים ונושאי המוטות בפסח נראים טבעיים ומיושרים יותר.',
      'בלשוניות המקורות והמשחק מופיעה הודעת ריקנות יחידה בחיפוש, מסנן ההקשר הארכאולוגי מופרד בבירור עם חזרה בלחיצה אחת לכל מקורות התורה וגלילה אוטומטית אל המסנן הפעיל, חץ גלילה מסמן שורות סינון רחבות, שורות המקורות בנייד נערמות בנוחות, ובכרטיסיית המשחק הכפתור היחיד נמתח לרוחב מלא.',
      'נוסחי הקודש בעברית ובאנגלית בכל הספרייה מאוחדים לשמירה על כבוד השם (תוך שמירת שמות פרטיים כמו אלקנה), ובמעמדות היומיים וביום הכיפורים הוסרו דמויות כפולות, קערת התמיד ולוחיות הגורל מוצגות בבירור, כתם הפיח מתמזג בעדינות, וזוויות הצילום ממוסגרות הרחק מן התוויות.',
      'מתחת לקשת וילסון נוסף ריצוף אבן גזית מיוצב, בשער שושן נוספו חיפוי ראש גשר וכרכובים מדורגים, כלי המשכן והפרוכת נחים במדויק בגובה הרצפה, וקווי המתאר של רחבת הכותל מותאמים לגבול הרחבה החפורה.',
      'בסטודיו הכלים ציפוי הזהב של כרובי שלמה נפתח הצדה ללא חדירה לרצפה, הפרוכת הכפולה ועמודי יכין ובועז מציגים מרקמים חלקים יותר, לוחית שרטוט המנורה מן הרובע היהודי מופיעה בעברית נקייה, פעמון הזהב זוכה למרווח נשימה, ומגש סממני אבטינס נח בתוך שולחן התצוגה.',
      'הסיורים המודרכים מכניסים את המצלמה אל תוך אולם הסטיו המלכותי בן 162 העמודים, מרחיבים את מבט קודש הקודשים כך ששני ראשי הכרובים גלויים מתחת לסרגל העליון, ומשהים את תמרת הקטורת בדישון המנורה; בבונה השיעורים בעברית נוספו סרגל פעולות אטום בתחתית, מפריד ברור בין תחנות ושמירה נוחה בעברית בלבד.',
      'כתוביות מצב הסרט מופיעות על רקע כהה ורך לקריאה נוחה מול מדרגות מוארות, מידות בעברית שומרות על סדר המספרים והיחידות מימין לשמאל, ושישה מוצגים בסטודיו הכלים — אבן התקיעה, הציץ, חצוצרות הכסף, קלפי הגורלות, כתובת השילוח ומגילות כתף הינום — שודרגו בעיבוד מדויק.',
      'חתך גג בית שלישי נעצר נקי מתחת לקורת הארז, גומחות האש בלשכת המבשלים מתמקמות בתוך כתלי האבן, תצוגת הרנטגן של ארון הברית חושפת את הלוחות ואת ספר התורה בתוך השכבות, והמפה הקטנה במצב היום מציגה את חומת הר הבית ההרודיאנית ותחום המקדש.',
      'במסכים קטנים ורחבים־נמוכים שופרו גלילת חלון השיעורים, המרווח העליון לנגן השיעור וללוח הקדושה, שורת הפקדים של תיאטרון הסיפור, בחירת התקופה בסיור האינטראקטיבי, קיפול אוטומטי של המפה הקטנה בחתך ההיכל, ודעיכת גלילה עדינה בחלון הקיצורים ובמגירות.',
      'במעמדי התמיד הפעילים נמנעת כפילות של כהנים כך שכהן הקטורת משרת לבדו ובברכת כהנים ניצבים שישה כהנים על מעלות האולם, וחתכי התת־קרקע אוטמים שוליים תחתונים ומדרגות ללא פתחי שמים זולגים.',
      'כלי המדידה מתמקם בצורה נקייה לצד מגירת הלימוד הפתוחה באנגלית ובעברית ללא חפיפה למפה הקטנה, והמעבר בין שתי הפרוכות שבבית שני מאפשר היגוי נוח תוך חסימה מלאה של פני הפרוכת.',
      'כל 183 המקורות בספרייה כוללים תווית ודאות דו־לשונית ברורה, כאשר ממצאים ארכאולוגיים מוצגים כהקשר היסטורי, ודפי המקורות להדפסה מציגים את שיעור האמה הפעיל בגופנים עבריים מוטמעים.',
      'חלון חדש לקיצורי מקלדת נפתח במקש סימן השאלה, תפריטים נסגרים בהדדיות מול המגירות, והסיורים בביכורים, ביום הכיפורים ובסוכות זוכים לזוויות צפייה פתוחות יותר ולשלב יום בשער המים.',
      'לימוד כלי במקביל לשיעור פעיל מציב את הכלי התלת־ממדי מעל סרגל השיעור ומקשר לחיצות ישירות למשימות הלימוד, תוך סנכרון מלא של השתקת השמע בסיורים ובסיפורים.',
      'לכל 28 תגי המצווה בדרכון הלמידה יש תוויות עבריות מותאמות לתקופה, ובריכת השילוח מקבלת שפת אבן מגולפת לצד זוהר מרוכך ופמוטים מיוצבים בעזרת הנשים בבית עזרא.',
      'קישורים משותפים פותחים ישירות לשוניות חתך, שיטות פירוש, סיפורים וכלים, ואור מדורות עדין ורך מחמם את סביבת המזבח בין הערביים במשכן, בשילה, בבית ראשון ובבית עזרא.',
      'סצנת נס המנורה בחנוכה מתמקדת במעמד ארז מואר ובפך שמן מחרס וזהב, לבוש יום טוב עכשווי מחייה את תהלוכות בית שלישי, ומעבר למידת האמה של חזון איש מעדכן מיד את נתוני חתך המקדש וממדי הכלים תוך שמירת הממצאים הארכאולוגיים בגודלם המציאותי.',
      'מסכי סטודיו השיעורים מופיעים בעברית טבעית עם הודעות ברורות, חיצים מותאמים מימין לשמאל ומקרא צבעים לקדושה; קירות ההיכל בבית ראשון מוארים בזהב עתיק וחמים; ובשער חולדה הכפול, שער ברקלי, שער וורן וקשת רובינסון נוספו דלתות עץ משוקעות וקשתות אבן אטומות.',
      'הבית נבנה ביתר דיוק לפי משנה תורה ופירוש המשנה לרמב״ם: דלתות מתקפלות כמין איצטרמיטה כדעת רבי יהודה, צורת הארי, הרובדים שבכותלי האולם, חתך בן מאה אמה הכולל בית דילפא וכלה עורב, לשכת הגזית במזרח העזרה וכל עשרים וארבעה מקומות השמירה.',
      'ירושלים של ימי בית שני מקיפה את ההר על יסוד ממצאים ארכאולוגיים מאומתים, עם מתג להצגת החומה הרחבה של חזקיהו בבית ראשון, מלוא דרך עולי הרגל ובריכת השילוח (כ־600 מטר), בריכת סטרותיון הפתוחה וכל שבעת שערי הכותל המערבי משני צדדיהם.',
      'שיטת רמח״ל (משכני עליון) נוספה כאפשרות בחירה בבית שלישי עם עמודי שער בני שישים אמה ולשכות בנות שלוש קומות, ולשונית השיטות מציגה תחילה את השיטות המשפיעות על התקופה הפעילה (סה״כ 26 שיטות ברשת, ביוניטי ובאנריאל).',
      'בסטודיו הכלים נוספו חריטת המנורה מן הרובע היהודי, גלילי הכסף המגולגלים מכתף הינום, אחד עשר סממני הקטורת (368 מנה) וארבעת חומרי העזר, חלילי קנה ולוח שזירת החוטים.',
      'נוספו נסיגות מדויקות של חמישה טפחים במזבח (32 עד 24⅔ אמות), אמת המים בעזרה, כיפה חלולה בבית המוקד עם מסיבה תת־קרקעית לבית הטבילה, לשכות כלי השיר הפתוחות לסיור ומבנה שלושים ושמונה התאים והיציעים לרמב״ם בבית שני.',
      'סיפור עשרה בטבת התרחב לשש סצנות בתלת־ממד (בתוספת קריאת ירמיהו בשער בית ה׳ ושמירת החומה הרחבה של חזקיהו), לצד קידום עונתי לפי הלוח העברי ושדרוג שתים עשרה סצנות נוספות עם עמודי ענן רכים, עמודי מלכות ולהבות בצורת טיפה.',
      'נוסף כפתור מעבר לאור יום בלחיצה אחת עם חיווי ״לילה בירושלים״ בשורת השידור החי, שמי לילה בכחול עמוק מאירים חלונות ענבר באופק העיר, והחלפה בין תקופות שומרת על שעת השמש או הגדרת התאורה הפעילה.',
      'זיהוי הכוונת מדלג על קרני השמש והילות האור לזיהוי מדויק של חומות, קשתות ומוקדי ירושלים, ובסיפורים שלפני בניין הבית ובימי החורבן מוצגת גבעה טבעית רציפה ללא קירות תמך מאוחרים.',
      'ייעול גרפי מקיף — איחוד רכיבי אבן, חצר, קהל ותאורה וסינון חכם של פרטים מרוחקים — מספק תנועה חלקה יותר, בנייה ומים חדים יותר, שמירה טובה יותר על הזיכרון בספארי והורדת גופנים קלה יותר תוך שמירה מלאה על חדות העברית והאנגלית.',
    ],
  },
  {
    version: '1.4.0',
    released: '2026-12-18',
    date: { en: 'December 18, 2026', he: '18 בדצמבר 2026' },
    title: { en: 'Seder HaKorbanos and the levels of Kedushah', he: 'סדר הקרבנות ומעלות הקדושה' },
    en: [
      'Follow Seder HaKorbanos in eight interactive stages, and switch between the Classroom and Realistic views at any time.',
      'The ten levels of Kedushah show, as you move, where each offering may be slaughtered and eaten.',
      'New 3D stories tell of the four fast days, the Arba Tzomos.',
      'Pilgrims, shops and mikva’os bring the streets of Jerusalem to life.',
      'Stone, marble, cedar and linen have sharper, seamless textures, and phones download smaller copies.',
      'Apps for Android, Meta Quest and Linux work without a network.',
    ],
    he: [
      'סדר הקרבנות מוצג בשמונה שלבים אינטראקטיביים, ובכל רגע אפשר לעבור בין תצוגת כיתה לתצוגה מציאותית.',
      'עשר מעלות הקדושה מראות, תוך כדי תנועה, היכן כל קרבן נשחט והיכן הוא נאכל.',
      'סיפורי תלת־ממד חדשים מספרים על ארבעת הצומות.',
      'עולי רגל, חנויות ומקוואות מחיים את רחובות ירושלים.',
      'מרקמי האבן, השיש, הארז והפשתן חדים ורציפים יותר, וטלפונים מורידים עותקים קטנים יותר.',
      'יישומים לאנדרואיד, למשקפי מטא קווסט וללינוקס פועלים ללא רשת.',
    ],
  },
  {
    version: '1.3.0',
    released: '2026-12-17',
    date: { en: 'December 17, 2026', he: '17 בדצמבר 2026' },
    title: { en: 'Six eras and the living Avodah', he: 'שש תקופות ועבודה חיה במקדש' },
    en: [
      'Visit all six eras: the Mishkan, Shiloh, Bayis Rishon, Bayis Sheni in the days of Ezra and of Herod, and Bayis Shlishi.',
      'Turn, open and look inside each vessel in the 3D Keilim Studio.',
      'The daily Avodah follows a 24-hour clock, and 14 festivals and ceremonies are staged step by step.',
      'Archaeological Context has its own list, apart from the Torah and Chazal sources.',
      'See the Mikdash within today’s Jerusalem, or lay the present-day Mount over it.',
    ],
    he: [
      'אפשר לבקר בכל שש התקופות: המשכן, שילה, בית ראשון, בית שני בימי עזרא ובימי הורדוס ובית שלישי.',
      'בסטודיו הכלים בתלת־ממד אפשר לסובב כל כלי, לפתוח אותו ולהביט אל תוכו.',
      'העבודה היומית מתנהלת לפי שעון של 24 שעות, וארבעה עשר מועדים ומעמדות מוצגים שלב אחר שלב.',
      'לרקע הארכאולוגי רשימה משלו, בנפרד ממקורות התורה וחז״ל.',
      'אפשר לראות את המקדש בתוך ירושלים של ימינו, או להציג מעליו את הר הבית כיום.',
    ],
  },
];

for (const { version, date, title, en, he } of CHANGELOG_ENTRIES) {
  if (/\p{Script=Latin}/u.test([date.he, title.he, ...he].join(' '))) throw new Error(`Latin letters in the Hebrew text of version ${version}`);
  if (en.length !== he.length) throw new Error(`Version ${version} does not say the same in both languages`);
}

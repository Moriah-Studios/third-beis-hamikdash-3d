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
    version: '1.5.0',
    released: '2026-12-18',
    date: { en: 'December 18, 2026', he: '18 בדצמבר 2026' },
    title: {
      en: 'The Rambam’s Mikdash and Second Temple Jerusalem',
      he: 'המקדש לפי הרמב״ם וירושלים בימי בית שני',
    },
    en: [
      'The House follows the Rambam’s Mishneh Torah and Peirush HaMishnah more closely: R’ Yehudah’s folding Artzmita doors, the Rambam’s lion-shaped plan and his bands on the walls of the Ulam.',
      'A new cutaway shows the full 100 amos of the House, with the hollow Beis Dilfa between its ceilings and the iron Koleh Orev on its parapet.',
      'Lishkas HaGazis stands in the east of the Azarah, with an outer door on its Chol side and stairs of its own.',
      'All 24 guard posts are in place, and on Shabbos the Kohanim inspect the Azarah by lamps lit before Shabbos.',
      'Second Temple Jerusalem surrounds the Mount, based on verified archaeology. In Bayis Rishon you can show or hide Chizkiyahu’s Broad Wall.',
      'The site opens ready to explore, and a short walkthrough guides your first visit.',
      'The Shittos tab puts the opinions that change the era in view first, and marks the others with their eras.',
      'An optional Ramchal (Mishkanei Elyon) preset adds sixty-amah gate pillars and pillared three-storey chambers beside the House in Bayis Shlishi.',
      'The Stepped Pilgrimage Road and open-air Shiloach Pool now span their full 1-to-1 ~600 m scale, with visible Western Wall entrances (Barclay’s Gate, Warren’s Gate, seven-arch Robinson’s Arch) and the open-sky Struthion Pool.',
      'New Keilim Studio exhibits add the Upper City Menorah plaster sketch, strictly rolled Ketef Hinnom silver amulets, all eleven Ketores spices (368 maneh) with four supporting ingredients, reed Chalil flutes, and the thread-ply board.',
      'Exact 5-tefach altar setbacks (32 → 30⅓ → 28⅔ → 24⅔ amos), the Azarah Amah blood drainage channel, the hollow Beis HaMoked dome with a walkable underground tunnel to Beis HaTevilah, walkable Levi’im instrument vaults, and Rambam’s nested thirty-eight Ta’im and Yetzi’im in Bayis Sheni.',
      'Two new Shittah controls bring the total to 26 across Web, Unity, and Unreal: Even HaShtiyah western placement (Rambam) and the nested Bayis Sheni Ta’im plan, plus automatic clearing of Mishneh cypress trees under the Broad Wall in Bayis Rishon.',
      'The Unity and Unreal Engine apps gain matching study and navigation tools, with moving fire and water.',
      'Higher-tier visual polish unlocks 512 normal and ORM maps, WebGPU water caustics parity, animated Shiloach Pool, Azarah Amah channel, and Beis HaMoked Mikveh water, zero-cost baked contact AO, architectural micro-LOD (quoins, dentils, step nosings, chamfered merlons, Mughrabi Gate corbels), and a faster ContactShadePass.',
      'Rendering and visual upgrade: over 30% fewer draw calls via merged Azarah sunbeams, lamp glows, and coalesced Jerusalem landmarks; automatic culling of unseen subterranean tunnels and the closed Devir; crisp Kotel Plaza masonry; richer five-tone Judean limestone and terraced hillsides; sculpted Yisrael mantle and woven tashbetz linen with soft ground contact shadows; warm vaulted oil-lamp interiors; and preserved Safari GPU memory hygiene.',
      'Pass #23 polish & performance: cross-section, crowd, distant-figure, and altar-fire batching cut draw calls by over 40% in Bayis Shlishi and streamline Bayis Sheni; tri-planar limestone and earth micro-detail sharpens close-up slopes in WebGL2 & WebGPU with zero extra textures; calibrated interior gold and Keilim marble veining enrich the Sanctuary & Studio; Western Wall gates gain recessed timber/iron doors, Beis HaTevilah gains a coursed stone Medurah and door jambs, and Unity & Unreal gain the 9-preset Shittos bar.',
      'Pass #24 night sky, visual polish & draw-call trim: deep indigo-navy Jerusalem night sky replaces the dusk wash while keeping twilight intact; distant low-rise city culling and a leaner 288×128 terrain grid trim ~290k triangles with warmer limestone skyline tinting; Devir Cheruvim & Aron gain soft contact AO pads; the Kotel NW arcade gains recessed cedar doors, iron fanlights & a backing parapet; Ramchal pillars and three-storey Lishkos gain pier collars and mullioned windows; Ezra posts and distant batched era figures are accurately grounded; Bayis Rishon Yam washers clear the marble plinth cleanly; and Bayis Sheni stays under 190 draw calls.',
      'Pass #25 natural poses, WebGPU parity & GPU lifecycle: natural Bayis Rishon Yam washing lean and seamless cast-bronze oxen with non-clipping horns; soft Fresnel heavenly fire columns, grounded Sanhedrin bench risers, sculpted matte reddish-chestnut Parah Adumah heifer, seamless sleeve shoulders, and grounded Shavuos/festival feet and carried lambs; smoothed night valley mist in WebGL2 & WebGPU; full TSL shader parity and WGSL safety guards; Keilim Studio alias resolution; and clean repeated-open GPU disposal.',
      'Pass #26 gates, Night Watch halachah & golden glow: all 7 Western Wall esplanade gates (Mughrabi, Chain, Ablution, Cotton Merchants’, Iron, Inspector’s, Ghawanima) rendered on both sides with J3DB gate lanes and Kotel Plaza western entrance stairs; halachically accurate Night Watch timing (Tamid 1:1–3, no open Azarah campfire or freestanding bronze pedestals, winter-sunset Levi’im gating); radiant Simchas Beis HaShoevah golden pools and lampstands; zero-clip wrapAvnet sashes; sculpted story oxen; seamless Devir gold floor; teardrop Chuldah oil sconces; and Unreal Engine plain-string citation safety.',
      'Pass #27 walkability, Shiloach basin, Keilim batching & visual polish: extended southern Pilgrimage Road bounds (~936 m) with Jewish Quarter stair and Dung Gate colliders; widened Shiloach NW basin excavation; Keilim Studio batching for the Kiyor basin and Tapuach, clean effect VAO disposal, lifted iron Lechem Defusim molds, grounded Ketef Hinnom conservation mount, and pure-English Place of Trumpeting measure; full-height Sukkos lampstand framing; zero-clip HERO/NEAR Avnet blouse continuity; tangent-aligned Yam shel Shlomo spout collars with smoother 12-segment oxen legs; and three-stepped marble Nikanor corbels with merged door trim.',
      'Pass #28 Asarah BeTeves flagship story & seasonal promotion: expanded Asarah BeTeves into a 6-scene 3D story (adding Yirmiyahu’s call to teshuvah at Shaar Beis Hashem and Chizkiyahu’s Broad Wall watch with automatic 3D wall toggle), upgraded siegeworks, in-scene Gichon cistern & canopy, non-overlapping Kevesh Kohanim, and Third Temple silver trumpeters & 6-lyre orchestra; plus calendar-driven 1-click promotion across the loader, Live Now pill, and Play tab (excluding 1–2 Tishrei).',
      'Pass #29 night-to-daylight switch, era time preservation & Tamid 1:3 inspection circuit: added a 1-click Switch to Day button with a “Night in Jerusalem” cue inside the live row (responsive pure-Hebrew RTL mobile layout); preserved the active solar hour, live-night follow, or lighting preset when switching eras; and widened the pre-dawn Night Watch Kohanim inspection loops into obstacle-checked Azarah perimeter circuits clear of the Altar, Beis HaMitbachayim, Solomon’s lavers, Nikanor leaves, and flanking chambers.',
      'Pass #30 Ophel roofs, 10.08 gilded floors, Yom Kippur/Pesach/Lechem staging & Unity StudyNotes parity: replaced white First Temple Ophel roof slabs with recessed compacted-earth roofs and weathered limestone terrace/cheek walls; cut ~200k distant olive and outcrop triangles while keeping Safari memory guards intact; aligned gilded Sanctuary rite positions, Shulchan Lechem HaPanim stacks, and Devir/azazel cameras to 10.08; fixed the single built-in Lishkas HaParvah bath, smoldering coals, bull blood Mizrak stand, crimson strip clearance, full Pesach waiting pilgrims, sculpted carried lambs, and trumpeter alignment; and synced all six Asarah BeTeves commentaries into Unity StudyNotes.json with automated validation.',
      'Pass #31 <1M triangle rendering, First Temple Devir gold & staging polish: synthesized outer Har HaBayis LOD levels and culled distant trim, shadow-proxy, interior, and far-crowd triangles to push Bayis Shlishi under 1,000,000 triangles with Safari memory guards intact; brightened Shlomo’s Devir gold and bronze altar bounce with zero extra dynamic lights; opened the Bikkurim Shavuos plaza spawn; added sculpted lower legs/ankles, contemporary Bayis Shlishi Yom Tov owner attire, and crisp border-only wall frames in Seder HaKorbanos; upgraded Pesach lamb bearers, raised Lechem HaPanim Kanim cradle, front-row Sanhedrin judges, and two right-handed Sukkos libation Kohanim; and refined white_linen and 4-era Menorah cameras.',
      'Pass #32 zero-NaN skinning, closed Mishkan/Shiloh Paroches, perf round 6 & playthrough/craft polish: fixed normalized Uint8Array skin-weight truncation and zero-weight matrices across all 6 eras with indexed .toNonIndexed() guards; closed the Mishkan and Shiloh Paroches continuously (open = 0) and tinted copied Shulchan loaves golden-baked; raised turquoise Ulam STAIR_SLOT water, simplified shadow outlines, occluded interior Sanctuary vessels from outside, culled far head props/house micro-trim/tabernae past 220 m, and clipped detached altar fire-slices while preserving Safari memory guards; resolved 7 playthrough walk/camera collisions; sculpted Pesach carried lambs and Yovel near scribes; refined Korban HaOf Sovev placement, Sanhedrin callout anchor, and Sukkos step 3 routing; and added TB_NO_POINT_LIGHTS on playthrough glow/water materials.',
      'Pass #33 night lighting, WebGPU dove parity, perf round 7, era polish & Cutaway/Escape/Focus UX: switched circling Jerusalem doves to scene-lit MeshStandardMaterial with TB_NO_POINT_LIGHTS and full WebGPU TSL parity; dampened distant skyline towers and smoke plumes at night while lifting DEEP_NIGHT ambience with Safari memory guards intact; softened veiled today-overlay opacity; coalesced outer/inner Har HaBayis pools, static sibling era solids, and tiny far-crowd bodies; upgraded Mishkan Kohanim with discrete 7-band Avnet geometry and woven linen roughness; sealed Sheni coping light leaks and Shiloh Paroches hem sockets; added satin hammered gold floor grain; scaled the Yovel Nasi backing; and added Cutaway stack default in Bayis Shlishi, hud=hidden hiding, Escape step-back, and focus/camera restoration.',
      'Pass #34 Sanctuary Kohanim hydration, critical story fixes, iOS Web Audio, dark night skyline & perf round 8: hydrated all four interior Sanctuary Kohanim before building eras so Mishkan, Shiloh, Rishon, and Ezra render crisp woven linen and striped Avnet; upgraded the gilded Aron HaBris with Zer crown, corner rings, and Torah-faithful Keruvim, added a clean subterranean crypt hatch, soft Ner HaMa’aravi glow halo, coursed ashlar causeway, Mishneh compacted-earth roofs, clamped Hakhel galleries with low-poly rear crowds, and hid duplicate Sanhedrin & Aravnah deck planes; hardened iOS Safari Web Audio with pre-await unlock listeners, suspended-state deferral, and fading-festival cleanup; darkened distant night skyline towers with warm hashed window dots; sealed Ezra’s horizontal floor seam and split the East balcony around the gate; and coalesced city stone, exterior sanctuary masonry, prop layers, mikvaos, shared hearths, and cloned shader programs.',
      'Pass #35 spatial-bucket coalescing, dark night skyline, HUD overlap guard & split N/S balconies: added spatial-zone bucketing in coalesceStaticSolids and Shade.finish, 3-zone herodian-stone-south/west/east city batches, lean secondary altar hearths, batched glow halos, coalesced static sacred vessels, and simplified Beis Shemaniya jars; darkened distant night skyline walls and roofs with a fogColor * 0.10 post-fog clamp and richer warm amber window dots; measured the live/promo/night row dynamically with ResizeObserver and --hud-live-row-h to prevent .hud-help overlap across EN & HE RTL; split north and south Hakhel galleries and crowds cleanly around their gates; applied coursed ashlar limestone to the Har HaMishchah terrace, smoothed the Mount Moriah hillside shading, and aligned docs/TORAH_SPEC.md to the 10.08 floor datum.',
      'Pass #36 story upgrades, Chanukah Menorah lock, Film/Walk/era-sync polish, Perf Round 9 & font trim: upgraded the remaining 3D story scenes with soft Fresnel Anan HaKavod, sculpted Yoash royal pillar and Sefer Torah, single tin-coated iron-spit Chanukah Menorah with storyHidden locking, teardrop Simchas Beis HaShoevah torches, readable moonlit Akiva fox and framed healing river, Tammuz northern rampart defenders, scaled Av golden keys, upgraded Gedalyah ruins, and upright Aravnah attendants; hid striped platform-riser deck slabs during stories, cleared the East Gate Film keyframe, snapped far Walk Mode entry directly to eye level, and deferred era-switch UI to avoid stale-frame flashes; added Perf Round 9 distance/shadow/overview culling, boulder LOD, and behind-wall crowd culling; and trimmed unused Cyrillic, Greek, and Vietnamese font subsets (~138 KB) while preserving English and Hebrew typography.',
    ],
    he: [
      'הבית נבנה ביתר דיוק לפי משנה תורה ופירוש המשנה לרמב״ם: דלתות מתקפלות כמין איצטרמיטה כדעת רבי יהודה, צורת הארי לפי הרמב״ם והרובדים שבכותלי האולם.',
      'חתך חדש מציג את מלוא מאה האמות של גובה הבית, ובו חלל בית דילפא שבין התקרות וכלה עורב מברזל שעל המעקה.',
      'לשכת הגזית עומדת במזרח העזרה, ולה פתח חיצון בצד החול ומדרגות משלה.',
      'כל עשרים וארבעה מקומות השמירה מוצגים, ובשבת הכהנים בודקים את העזרה לאור נרות שהודלקו מערב שבת.',
      'ירושלים של ימי בית שני מקיפה את ההר, על יסוד ממצאים ארכיאולוגיים מאומתים. בבית ראשון אפשר להציג או להסתיר את החומה הרחבה של חזקיהו.',
      'האתר נפתח מוכן לסיור חופשי, והדרכה קצרה מלווה את הביקור הראשון.',
      'בלשונית השיטות מופיעות תחילה השיטות המשנות את התקופה המוצגת, ולצד האחרות רשומות תקופותיהן.',
      'שיטת רמח״ל (משכני עליון) נוספה כאפשרות בחירה בבית שלישי, ובה עמודי שער בני שישים אמה ולשכות בנות שלוש קומות הנסמכות על עמודים.',
      'דרך עולי הרגל המדורגת ובריכת השילוח הפתוחה מוצגות כעת ביחס מלא של כ־600 מטר, עם שערי הכותל המערבי (שער ברקלי, שער וורן וקשת רובינסון בת שבע קשתות) ובריכת סטרותיון הפתוחה לשמים.',
      'בסטודיו הכלים נוספו חריטת המנורה מן הרובע היהודי, גלילי הכסף המגולגלים מכתף הינום, אחד עשר סממני הקטורת (368 מנה) וארבעת חומרי העזר, חלילי קנה ולוח שזירת החוטים.',
      'נוספו נסיגות מדויקות של חמישה טפחים במזבח (32 עד 24⅔ אמות), אמת המים בעזרה, כיפה חלולה בבית המוקד עם מסיבה תת־קרקעית לבית הטבילה, לשכות כלי השיר הפתוחות לסיור, ומבנה שלושים ושמונה התאים המקבילים והיציעים לרמב״ם בבית שני.',
      'נוספו שתי שיטות חדשות (סה״כ 26) ברשת, ביוניטי ובאנריאל: הצבת אבן השתייה במערב קודש הקודשים לרמב״ם ותוכנית התאים המקבילים בבית שני, וכן פינוי הברושים והזיתים מתחת לחומה הרחבה ובמשנה בבית ראשון.',
      'ביישומים במנועי יוניטי ואנריאל נוספו כלי לימוד וניווט תואמים, עם אש ומים בתנועה.',
      'שדרוג חזותי ברמות האיכות הגבוהות פותח מפות עומק וחומר ברזולוציה של 512 פיקסלים, תאימות שובלי אור במים במנוע החדש, מים נעים בבריכת השילוח, באמת המים שבעזרה ובמקווה שבבית המוקד, הצללת מגע אפויה ללא עלות עיבוד נוספת, פרטי אבן ועיטור מדויקים (אבני פינה, שיני כרכוב, שפות מדרגות מעוגלות, שיני חומה קטומות ותומכות שער המוגרבים), ומעבר הצללה מהיר יותר.',
      'שדרוג ביצועים וחזותיות: הפחתה של למעלה מ־30% בקריאות הציור באמצעות איחוד קרני השמש בעזרה, הילות המנורות ומונומנטים בירושלים; הסתרה אוטומטית של מנהרות תת־קרקעיות ושל קודש הקודשים כשהם סגורים; ריצוף חד יותר ברחבת הכותל; מגוון אבן ירושלמית בחמישה גוונים וטרסות מדורגות במדרונות; גלימת ישראל מפוסלת ואריג תשבץ עם צללי מגע רכים על הקרקע; חללים מקומרים מוארים במנורות שמן חמימות; ושמירה מלאה על חיסכון הזיכרון במעבד הגרפי של ספארי.',
      'ליטוש וביצועים: איחוד חתכי הבניין, הקהל, הדמויות המרוחקות ואש המזבח מפחית את קריאות הציור בלמעלה מ־40% בבית שלישי ומייעל את בית שני; פירוט אבן ועפר מקרוב ללא מרקמים נוספים בשני מנועי התצוגה; כיול זהב ההיכל ועורקי שיש בסטודיו הכלים; דלתות עץ וברזל שקועות בשערי הכותל המערבי, מדורת אבן מסותתת ומזוזות שער בבית הטבילה; וסרגל תשע מערכות השיטות גם ביוניטי ובאנריאל.',
      'שמי לילה, ליטוש חזותי וייעול ביצועים: שמי לילה ירושלמיים בכחול עמוק מחליפים את זוהר השקיעה תוך שמירת שעת בין הערביים; סינון מבנים נמוכים מרוחקים ורשת קרקע מצומצמת מפחיתים כ־290 אלף משולשים עם גוון אבן חמים לאופק העיר; צללי מגע רכים נוספו מתחת לכרובים ולארון בקודש הקודשים; לקשתות הצפון־מערביות בכותל נוספו דלתות ארז שקועות, סורגי קשת ומעקה גב; עמודי רמח״ל והלשכות בנות שלוש הקומות קיבלו חגורות אבן וחלונות מסורגים; עמדות השמירה ודמויות העידן המרוחקות בימי עזרא מיושרות במדויק לקרקע; הכוהנים ליד ים של שלמה מתרחקים מבסיס השיש ללא חפיפה; ובית שני יורד מתחת ל־190 קריאות ציור.',
      'תנוחות טבעיות, תאימות מנוע התצוגה ושחרור זיכרון גרפי: הטיית גב טבעית לכוהנים הרוחצים ליד ים של שלמה ושנים עשר בקר יצוקי נחושת ברצף חלק וללא חיתוך קרניים; עמוד אש רך וזורם היורד מן השמיים, מדרונות אבן תומכים תחת מושבי הסנהדרין בלשכת הגזית, פרה אדומה מפוסלת בגוון חום־אדמדם טבעי, כתפיים חלקות ללא תפרי חיבור, ורגליים מיושרות לקרקע וכבש מונח טבעית במועדים; החלקת ערפל העמק בשעות הלילה בשני מנועי התצוגה; תאימות מלאה של ההצללות והגנות חישוב; מיפוי שמות מקוצרים בסטודיו הכלים; ושחרור מלא של זיכרון גרפי בפתיחה וסגירה חוזרת.',
      'שערי הכותל, הלכות שמירת המקדש וזוהר שמחת בית השואבה: כל שבעת שערי הכותל המערבי (המוגרבים, השלשלת, המטהרה, הכותנה, הברזל, הנזיר וגוואנימה) נראים משני צדדיהם עם סמטאות פתוחות בבנייה העירונית ומדרגות כניסה מערביות מהרובע היהודי לרחבת הכותל; דיוק הלכתי בשמירת המקדש (תמיד א׳, א׳–ג׳ — ללא מדורה פתוחה בעזרה וללא עמודי נחושת מומצאים, ותיאום שקיעת החורף למשמרות הלויים); בריכות אור וזהב מרהיבות ומנורות מוארות בשמחת בית השואבה; אבנטים מותאמים ללא חדירה בבגדי הכהנים; שוורים מפוסלים בסיפורים; רצפת זהב רציפה בקודש הקודשים; פמוטי שמן מפורטים במנהרות חולדה; וקריאה בטוחה של מראי מקומות בטעינת הנתונים.',
      'הליכה רציפה, בריכת השילוח, ייעול סטודיו הכלים וליטוש חזותי: הרחבת גבול ההליכה הדרומי לאורך דרך עולי הרגל עם מדרגות הרובע היהודי ופתח שער האשפות; העמקה ויישור הפינה הצפון־מערבית בבריכת השילוח; איחוד חלקי הכיור ותפוח המזבח בסטודיו הכלים, שחרור מלא של זיכרון האפקטים, ברזל מחושל בדפוסי לחם הפנים, מעמד שימור מעוגן לגלילי כתף הינום וניסוח נקי באנגלית ובעברית לאבן לבית התקיעה; מסגור מלא של מנורות שמחת בית השואבה; רציפות ללא חפיפה בין האבנט לחלק התפוח בכותונת הכהנים; טבעות חיבור מותאמות לזרבוביות ים של שלמה ורגלי בקר חלקות יותר; ותומכות שיש מדורגות בשלוש מדרגות בשער ניקנור עם איחוד עיטורי הדלתות.',
      'סיפור דגל מורחב לעשרה בטבת וקידום עונתי אוטומטי: הרחבת סיפור עשרה בטבת לשש סצנות בתלת־ממד (בתוספת קריאת ירמיהו לתשובה בשער בית ה׳ ושמירת החומה הרחבה של חזקיהו עם הפעלה אוטומטית של החומה בתלת־ממד), שדרוג מערכי המצור, בור מי הגיחון והסוככה, הפרדת הכוהנים על הכבש, וחצוצרות כסף ושישה נגני כינור בבית שלישי; וכן קידום עונתי בלחיצה אחת במסך הפתיחה, בשורת השידור החי ובלשונית הסיפורים לפי הלוח העברי (למעט א׳–ב׳ תשרי).',
      'כפתור מעבר לאור יום, שמירת שעת היום בין תקופות והרחבת מסלול שמירת השחר: נוסף כפתור בלחיצה אחת למעבר לאור יום עם חיווי לילה בירושלים בשורת השידור החי (עם התאמה נקייה למסכים קטנים בעברית מלאה מימין לשמאל); שמירת שעת השמש, המעקב החי או הגדרת התאורה בעת החלפה בין תקופות המקדש; והרחבת סיור הכוהנים שלפני עלות השחר למסלולי היקף רחבים ומאומתים בעזרה, הרחוקים מהמזבח, מבית המטבחיים, ממכונות שלמה, מדלתות ניקנור ומהלשכות.',
      'גגות העופל בבית ראשון, רצפת זהב בגובה 10.08, ליטוש מעמדות יום הכיפורים/פסח/לחם הפנים וסנכרון הערות יוניטי: הוחלפו גגות העופל הלבנים בבית ראשון בגגות עפר כבוש משוקעים עם טרסות אבן בלויה ודפנות מדורגות למדרגות השערים; קוצצו כ־200 אלף משולשי עצים וסלעים מרוחקים תוך שמירת הגנות הזיכרון לספארי; יושרו עמדות העבודה והשולחן לרצפת הזהב בגובה 10.08 והותאמו מצלמות קודש הקודשים והשעיר לעזאזל; תוקנו בית הטבילה המובנה בלשכת הפרווה, הגחלים הלוחשות, מזרק דם הפר על כן הזהב, מיקום לשון הזהורית, מלוא קהל הממתינים בפסח, כבשים מפוסלים ויישור החצוצרנים; וסונכרנו ששת פירושי עשרה בטבת לקובץ ההערות של יוניטי עם בדיקת תקינות אוטומטית.',
      'ירידה מתחת למיליון משולשים, זהב קודש הקודשים בבית ראשון וליטוש המעמדות: אוחדו רמות פירוט חיצוניות להר הבית וסוננו משולשי עיטור, צל, חללים פנימיים וקהל מרוחק כדי להוריד את בית שלישי מתחת למיליון משולשים תוך שמירת הגנות הזיכרון לספארי; הוארו זהב קודש הקודשים ומזבח הנחושת בבית ראשון ללא תוספת תאורה דינמית; נפתחה נקודת הפתיחה של הביכורים בשבועות לרחבה הפתוחה; נוספו שוקיים וקרסוליים, לבוש חג עכשווי למביא הקרבן בבית שלישי ומסגרות קיר דקות בסדר הקרבנות; שודרגו נושאי כבש הפסח, עריסת קני לחם הפנים המורמת, השורה הראשונה של דייני הסנהדרין ושני כוהנים המנסכים בימינם מים ויין בסוכות; ושופרו מצלמות טבילת הפרווה והמנורה בארבע התקופות.',
      'ליטוש ביצועים, תיקון שלדי דמויות, סגירת הפרוכת והתאמת מעמדות: תוקנו משקלי עצמות בדמויות מרוחקות ואזהרות בניית רשת בכל שש התקופות; נסגרה הפרוכת במשכן ובשילה ונאפה לחם הפנים בגוון זהב; הוגבה זרם המים באולם והוסתר ריהוט ההיכל מבחוץ; קוצצו משולשי עיר, שוק ואש המזבח בבית שני ובבית שלישי תוך שמירת הגנות הזיכרון לספארי; תוקנו שבע התנגשויות הליכה ומצלמה במשחקי התפקידים; פוסלו כבשי הפסח וסופרי הסנהדרין ויושרו הכהנים במליקת העוף ובשמחת בית השואבה.',
      'תאורת לילה, ייעול ביצועים, שדרוג הכהנים ושיפור המקלדת והמיקוד: היונים החגות בירושלים מגיבות כעת לתאורת הסצנה בשני מנועי התצוגה; אופק העיר המרוחק ועשן המזבח מרוככים בלילה תוך הרמה עדינה של התאורה ושמירת הגנות הזיכרון לספארי; שכבת ההר של ימינו עמוקה ורכה יותר; אוחדו רכיבי הר הבית, גופים סטטיים וקהל מרוחק להפחתת קריאות ציור ומשולשים; כוהני המשכן קיבלו אבנט מובחן בן שבעה פסים ומרקם פשתן ארוג; נאטמו תפרי המעקה בבית שני ושולי הפרוכת בשילה; נוספה תבנית זהב מט עדינה לרצפה; כויל גב כסא הנשיא ביובל; ושופרו ברירת המחדל של חתך בית שלישי, הסתרת הכרטיס, יציאה הדרגתית והחזרת המיקוד והמצלמה.',
      'חדות כוהני ההיכל, תיקוני סיפורים, שמע במכשירי אפל, אופק לילה וייעול ביצועים: כוהני ההיכל הפנימי נטענים בחדות מלאה בכל התקופות עם פשתן ארוג ואבנט מפוספס; שודרג ארון הברית המוזהב עם זר זהב, טבעות וכרובים כפירושי חז״ל, נוספו פתח תת־קרקעי מסותת, הילה רכה לנר המערבי, גשר אבן גזית, גגות עפר כבוש במשנה וקהל מרוחק קל־משקל ללא ריחוף ביציעי מעמד הקהל, והוסתרו כפילויות בסנהדרין ובגורן ארוונה; שופרה אמינות השמע בדפדפנים ניידים עם מאזיני שחרור מוקדמים, השהיה עד הפעלה מלאה וניקוי צלילי מועד דועכים; אופק הלילה כהה וטבעי יותר עם נקודות חלון חמימות; נאטם תפר הרצפה בבית עזרא ופוצל יציע המזרח סביב השער; ואוחדו אבני העיר, חוץ ההיכל, אביזרים, מקוואות, מדורות ותוכניות הצללה להפחתת קריאות ציור ומשולשים.',
      'חלוקה מרחבית, אופק לילה כהה, מניעת חפיפת סרגלים ופיצול יציעים: נוספה חלוקה לאזורים מרחביים באיחוד הגופים והצללים, פוצלו חומות העיר לשלושה אזורים, יועלו מדורות המזבח המשניות, ההילות, כלי המקדש וכדי בית שמניה; הוחשכו מגדלי וגגות הלילה המרוחקים עם נקודות חלון בצבע ענבר חמים; נוספה מדידה דינמית של שורת השידור החי והתאמת גובה רמז המקשים למניעת חפיפה באנגלית ובעברית; פוצלו יציעי הצפון והדרום וקהל מעמד הקהל סביב השערים; יושמה אבן גזית ברמת הר המשחה, הוחלק מדרון הר המוריה ועוגן גובה הרצפה הפנימית 10.08 במסמך המידות.',
      'שדרוג סיפורי התלת־ממד, נעילת מנורת חנוכה, ייעול רינדור וקיצוץ גופנים: שודרגו שתים עשרה הסצנות הנותרות עם ענן הכבוד רך וזורם, עמוד המלכות וספר תורה אצל יואש, מנורת שיפודי ברזל מצופי בדיל יחידה בחנוכה ללא כפילות, להבות בצורת טיפה בשמחת בית השואבה, שועל ברור לאור הירח ומעיין מרפא ממוסגר אצל רבי עקיבא, מגיני החומה הצפונית בי״ז בתמוז, מפתחות זהב מדורגים בט׳ באב, חורבות מפורטות אצל גדליה ומלווים זקופים בגורן ארוונה; הוסתר בסיס המדרגות המפוספס במהלך הסיפורים, שופר מעבר המצלמה בשער המזרח, הוסדר דילוג מיידי לגובה העין במצב הליכה ונדחתה החלפת ממשק התקופה למניעת הבהוב; נוספו סינוני מרחק, צל ומבט על, רמות פירוט לסלעים והסתרת קהל מאחורי חומה; והוסרו קובצי גופנים שאינם בשימוש (כ־138 קילו־בייט) תוך שמירה מלאה על הגופנים באנגלית ובעברית.',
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
      'לרקע הארכיאולוגי רשימה משלו, בנפרד ממקורות התורה וחז״ל.',
      'אפשר לראות את המקדש בתוך ירושלים של ימינו, או להציג מעליו את הר הבית כיום.',
    ],
  },
];

for (const { version, date, title, en, he } of CHANGELOG_ENTRIES) {
  if (/\p{Script=Latin}/u.test([date.he, title.he, ...he].join(' '))) throw new Error(`Latin letters in the Hebrew text of version ${version}`);
  if (en.length !== he.length) throw new Error(`Version ${version} does not say the same in both languages`);
}

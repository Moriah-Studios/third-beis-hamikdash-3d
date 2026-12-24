# Beis HaMikdash & Mishkan 3D Stories Roadmap

> **Source policy:** Every story in this roadmap is grounded strictly in primary *Tanach*, *Mishnah*, *Talmud Bavli*, *Talmud Yerushalmi*, *Tosefta*, *Midrash*, *Rambam*, and classic *Meforshim* (per [`CONSTITUTION.md`](../CONSTITUTION.md)). Zero third-party aggregator platforms, zero non-traditional translations, and zero *Avodah Zarah* iconography. All references use reverent `G-d` / `Hashem`.

> **Workflow & Mandatory Review Gate:** Before building or modifying any story below, follow the 9-Gate Pipeline and **Mandatory Story Accuracy & Pre-Ship Review Protocol** in [`.agents/skills/add-shittah-or-feature/SKILL.md`](../.agents/skills/add-shittah-or-feature/SKILL.md) and [`docs/ADDING_SHITTOS_AND_FEATURES.md`](ADDING_SHITTOS_AND_FEATURES.md) — including chronological/Hasmonean placement, person-by-person `kedushahZoneAt()` checks, ambient cast suppression, *Sukkah* 37b handedness, *Bamidbar* 10:8 trumpets, and **1 fresh independent read-only review agent per story** before commit.

---

## Already Implemented Stories (78 Stories — Chronological `STORY_MENU` Order `[14, 20, 9, 25, 6] + 4 Fast = 78`)

Verified directly against [`src/data/grandeur.ts`](../src/data/grandeur.ts), [`src/data/stories.ts`](../src/data/stories.ts), [`src/data/storiesExtraEarly.ts`](../src/data/storiesExtraEarly.ts), and [`src/data/storiesExtraLater.ts`](../src/data/storiesExtraLater.ts):

| # | `StoryId` | Title | Group / Era(s) | Source File |
| ---: | --- | --- | --- | --- |
| 1 | `mishkan_betzalel` | Building the Mishkan & Betzalel’s Craftsmanship | `mishkan` | `storiesExtraEarly.ts` |
| 2 | `mishkan_eighth_day` | The Eighth Day of the Mishkan — Aharon’s Blessing & Fire From Heaven | `mishkan` | `storiesExtraEarly.ts` |
| 3 | `nadav_avihu_silence` | Nadav & Avihu and the Silence of Aharon | `mishkan` | `storiesExtraEarly.ts` |
| 4 | `mishkan_nesiim` | The Twelve Nesi’im & Six Covered Wagons | `mishkan` | `storiesExtraEarly.ts` |
| 5 | `eldad_meidad_elders` | Eldad, Meidad & the Seventy Elders at *Ohel Moed* | `mishkan` | `storiesExtraEarly.ts` |
| 6 | `miriam_ohel_moed` | Miriam, Aharon & Moshe Summoned to *Ohel Moed* | `mishkan` | `storiesExtraEarly.ts` |
| 7 | `korach_censers` | Korach’s 250 Censers & Aharon Stopping the Plague | `mishkan` | `storiesExtraEarly.ts` |
| 8 | `mateh_aharon` | Aharon’s Blossoming Almond Staff (*Mateh Aharon*) | `mishkan` | `storiesExtraEarly.ts` |
| 9 | `tzelofchad_daughters` | Tzelofchad’s Daughters at the Entrance of *Ohel Moed* | `mishkan` | `storiesExtraEarly.ts` |
| 10 | `yehoshua_shiloh_lots` | Yehoshua & Elazar Dividing the Land at Shiloh | `shiloh` | `storiesExtraEarly.ts` |
| 11 | `chanah_shiloh` | Chanah’s Silent Prayer at Shiloh | `shiloh` | `stories.ts` |
| 12 | `shmuel_shiloh_call` | Shmuel Hears the Call of Hashem at Shiloh | `shiloh` | `storiesExtraEarly.ts` |
| 13 | `shiloh_aron_capture` | Capture of the *Aron* & Eli’s Fall at Shiloh | `shiloh` | `storiesExtraEarly.ts` |
| 14 | `david_nov_lechem` | David & Achimelech’s *Lechem HaPanim* at Nov | `mishkan` (Nov) | `storiesExtraEarly.ts` |
| 15 | `david_aron_jerusalem` | King David Bringing the *Aron* to Jerusalem | `bayis_rishon` | `storiesExtraEarly.ts` |
| 16 | `david_aravnah` | King David Purchases Goren Aravnah | `bayis_rishon` | `storiesExtraEarly.ts` |
| 17 | `shmuel_david_blueprint` | *Shmuel* & *David* Surveying the Foundations of the Sanctuary (*Beis HaMikdash* Blueprint) | `shiloh` → `bayis_rishon` | `storiesExtraEarly.ts` |
| 18 | `shlomo_givon_dream` | Shlomo’s Dream of Wisdom at Givon | `shiloh` → `bayis_rishon` (Givon) | `storiesExtraEarly.ts` |
| 19 | `rishon_shamir_build` | Building the First Temple With the Shamir | `bayis_rishon` | `storiesExtraEarly.ts` |
| 20 | `shlomo_dedication` | King Shlomo’s Dedication of the First Temple | `bayis_rishon` | `stories.ts` |
| 21 | `parashas_hamelech_torah` | *Parashas HaMelech* — The King’s Two *Sifrei Torah* | `bayis_rishon` | `storiesExtraEarly.ts` |
| 22 | `jerusalem_expansion` | Ceremonial Expansion of Jerusalem & the Azarah | `bayis_rishon` | `storiesExtraLater.ts` |
| 23 | `urim_vetumim_inquiry` | Consulting the Urim veTumim | `bayis_rishon` | `storiesExtraLater.ts` |
| 24 | `yehoyada_yoash` | Crowning Seven-Year-Old King Yoash in the Azarah | `bayis_rishon` | `stories.ts` |
| 25 | `zechariah_azarah` | Zechariah ben Yehoyada in the Azarah | `bayis_rishon` | `storiesExtraEarly.ts` |
| 26 | `uziyahu_ketores` | Uziyahu’s *Ketores* & *Tzara’as* in the *Heichal* | `bayis_rishon` | `storiesExtraEarly.ts` |
| 27 | `yeshayahu_heichal_vision` | Yeshayahu’s Vision in the *Heichal* | `bayis_rishon` | `storiesExtraEarly.ts` |
| 28 | `chizkiyahu_great_pesach` | Chizkiyahu’s Great Pesach & Cleansing the Temple | `bayis_rishon` | `storiesExtraEarly.ts` |
| 29 | `chizkiyahu_sancheriv` | Chizkiyahu Spreading Sancheriv’s Letter Before Hashem | `bayis_rishon` | `storiesExtraEarly.ts` |
| 30 | `yoshiyahu_sefer_torah` | Yoshiyahu Finding the *Sefer Torah* in the Temple | `bayis_rishon` | `storiesExtraEarly.ts` |
| 31 | `yoshiyahu_aron` | King Yoshiyahu Conceals the Aron HaBris | `bayis_rishon` → `bayis_sheni_ezra` | `storiesExtraEarly.ts` |
| 32 | `yirmiyahu_gate_sermon` | Yirmiyahu’s Temple Gate Sermon (*“Heichal Hashem!”*) | `bayis_rishon` | `storiesExtraEarly.ts` |
| 33 | `yechezkel_shechinah_ten_stages` | *Yechezkel*’s Vision of the *Shechinah* Departing in 10 Stages | `bayis_rishon` | `storiesExtraEarly.ts` |
| 34 | `tzidkiyahu_escape` | King Tzidkiyahu’s Night Escape & *Me’aras Tzidkiyahu* | `bayis_rishon` | `storiesExtraLater.ts` |
| 35 | `ezra_foundation` | Weeping & Shouting at the Second Temple Foundation | `bayis_sheni_ezra` | `storiesExtraEarly.ts` |
| 36 | `ezra_water_gate_torah` | *Ezra HaSofer*’s Public Torah Reading at the Water Gate | `bayis_sheni_ezra` | `storiesExtraLater.ts` |
| 37 | `shimon_alexander` | Shimon HaTzaddik & Alexander the Great | `bayis_sheni_ezra` | `storiesExtraEarly.ts` |
| 38 | `shimon_hatzaddik` | Shimon HaTzaddik’s Forty Years of Miracles | `bayis_sheni_ezra` | `stories.ts` |
| 39 | `chashmonaim_altar_stones` | The *Chashmonaim* & the *Beis HaMoked* Altar Stones | `bayis_sheni_ezra` | `storiesExtraLater.ts` |
| 40 | `chanukah_menorah` | Chashmonaim Purify the Temple & Oil Miracle | `bayis_sheni_ezra` | `stories.ts` |
| 41 | `yochanan_bas_kol` | Yochanan Kohen Gadol & the *Bas Kol* From *Kodesh HaKodashim* | `bayis_sheni_ezra` | `storiesExtraLater.ts` |
| 42 | `esrog_nisuch` | The Esrogim of Sukkos — Nisuch HaMayim | `bayis_sheni_ezra` | `stories.ts` |
| 43 | `choni_hameagel_rain` | Choni HaMe’agel & the *Mishnah Ta’anis* Rain Prayer | `bayis_sheni_ezra` | `storiesExtraLater.ts` |
| 44 | `nikanor_doors` | The Miracle of Nikanor’s Bronze Doors | `bayis_sheni` | `storiesExtraLater.ts` |
| 45 | `ben_katin_kiyor_wheel` | Ben Katin’s Twelve-Spigot *Kiyor* & Immersion Wheel | `bayis_sheni` | `storiesExtraLater.ts` |
| 46 | `terumas_hadeshen_payis` | The *Terumas HaDeshen* Race & the *Payis* in Lishkas HaGazis | `bayis_sheni` | `storiesExtraLater.ts` |
| 47 | `beis_garmu_avtinas` | Beis Garmu & Beis Avtinas — Artisans Who Guarded Sacred Craft | `bayis_sheni` | `storiesExtraLater.ts` |
| 48 | `omer_night_harvest` | The *Omer* Night Harvest & *Shtei HaLechem* Miracle | `bayis_sheni` | `storiesExtraLater.ts` |
| 49 | `ten_miracles_mikdash` | The Ten Open Miracles of the Beis HaMikdash | `bayis_sheni` | `storiesExtraLater.ts` |
| 50 | `nikanor_metzora_threshold` | *Sha’ar Nikanor* & the *Metzora* / *Sotah* Threshold | `bayis_sheni` | `storiesExtraLater.ts` |
| 51 | `tzitz_choshen_vestments` | The *Tzitz* & *Choshen* — Kohen Gadol’s Eight Vestments | `bayis_sheni` | `storiesExtraLater.ts` |
| 52 | `sefiras_hashekel_vault` | *Sefiras HaShekel* — Half-Shekel Vault & *Terumas HaLishkah* | `bayis_sheni` | `storiesExtraLater.ts` |
| 53 | `dir_haeitzim_aron` | The Broken Floor Tile in *Lishkas Dir HaEitzim* | `bayis_sheni` | `storiesExtraLater.ts` |
| 54 | `sanhedrin_gazis` | The Sanhedrin of Seventy-One in Lishkas HaGazis | `bayis_sheni` | `storiesExtraLater.ts` |
| 55 | `parah_adumah` | The Parah Adumah Procession Across the Eastern Causeway | `bayis_sheni` | `storiesExtraLater.ts` |
| 56 | `hillel_pesach_shabbos` | Hillel & the *Pesach* on Shabbos | `bayis_sheni` | `storiesExtraLater.ts` |
| 57 | `hillel_simchas_hashoevah` | Hillel’s *Simchas Beis HaSho’evah*: “If I Am Here, All Are Here!” | `bayis_sheni` | `storiesExtraLater.ts` |
| 58 | `bava_ben_buta_semichah` | Bava ben Buta’s 3,000 Sheep & Goats & *Semichah* on Yom Tov | `bayis_sheni` | `storiesExtraLater.ts` |
| 59 | `hakhel_king` | Hakhel — The King Reads the Torah in Ezras Nashim | `bayis_sheni` | `storiesExtraLater.ts` |
| 60 | `agrippas_bikkurim` | King Agrippas Carrying His Bikkurim Basket | `bayis_sheni` | `stories.ts` |
| 61 | `helene_golden_nivreshes` | Helene HaMalkah’s Golden *Nivreshes* & *Sotah* Tablet | `bayis_sheni` | `storiesExtraLater.ts` |
| 62 | `ben_kamtzar_yishmael_pabi` | Ben Kamtzar & Yishmael ben Pabi (Four-Letter Writing & High Priesthood) | `bayis_sheni` | `storiesExtraLater.ts` |
| 63 | `rabbi_yishmael_lifnai` | Rabbi Yishmael ben Elisha Entering *Lifnai VeLifnim* | `bayis_sheni` | `storiesExtraLater.ts` |
| 64 | `yehoshua_ben_gamla_kalpi` | Yehoshua ben Gamla’s Golden *Kalpi* Lots | `bayis_sheni` | `storiesExtraLater.ts` |
| 65 | `nakdimon_twelve_cisterns` | Nakdimon ben Gurion & the Twelve Water Cisterns | `bayis_sheni` | `storiesExtraLater.ts` |
| 66 | `rabban_gamliel_shohevah` | Rabban Shimon ben Gamliel & The Eight Torches | `bayis_sheni` | `stories.ts` |
| 67 | `kamtza_bar_kamtza` | Kamtza & Bar Kamtza’s Blemished Offering | `bayis_sheni` | `storiesExtraLater.ts` |
| 68 | `yochanan_ben_zakkai_doors` | Rabban Yochanan ben Zakkai & the Doors Opening Themselves | `bayis_sheni` | `storiesExtraLater.ts` |
| 69 | `rabbi_akiva_promise` | Rabbi Akiva’s Laughter & The Third Temple Promise | `bayis_sheni` → `bayis_shlishi` | `stories.ts` |
| 70 | `yechezkel_measuring_reed` | *Yechezkel*’s Vision of the Measuring Guide & Six-Amah Reed | `bayis_shlishi` | `storiesExtraLater.ts` |
| 71 | `shechinah_return` | The Return of the Shechinah & The Sealed Eastern Gate | `bayis_shlishi` | `storiesExtraLater.ts` |
| 72 | `nasi_shabbos_gate_yechezkel` | The *Nasi*’s Shabbos & Rosh Chodesh Gate Offering (*Yechezkel* 46) | `bayis_shlishi` | `storiesExtraLater.ts` |
| 73 | `yechezkel_healing_river` | The River of Healing Flowing to the Dead Sea | `bayis_shlishi` | `storiesExtraLater.ts` |
| 74 | `kibbutz_galuyos_birkas_kohanim` | *Kibbutz Galuyos* & The Eternal *Birkas Kohanim* | `bayis_shlishi` | `storiesExtraLater.ts` |
| 75 | `asarah_beteves` | Tenth of Teves: The Siege of Jerusalem | `bayis_rishon` → `bayis_shlishi` | `storiesExtraLater.ts` |
| 76 | `shivah_asar_betammuz` | Seventeenth of Tammuz: The Walls Are Breached | `mishkan` → `bayis_sheni` → `bayis_shlishi` | `storiesExtraLater.ts` |
| 77 | `tishah_beav` | Tishah BeAv: Two Destructions and an Unbroken Promise | `bayis_rishon` → `bayis_sheni` → `bayis_shlishi` | `storiesExtraLater.ts` |
| 78 | `tzom_gedalyah` | Tzom Gedalyah: The Last Ember and the Return to Zion | `bayis_rishon` → `bayis_sheni_ezra` → `bayis_shlishi` | `storiesExtraLater.ts` |

> **Note on Chanukah:** `chanukah_menorah` is **already implemented** in `src/data/stories.ts:700` (defiled stones in *Beis HaMoked*, seven iron spits overlaid with tin, sealed cruse of pure oil, and eight days of Hallel). Consequently, Chanukah is **not** duplicated below; Rank #44 focuses strictly on the distinct halachic dedication of the new whole-stone *Mizbeach* (*Avodah Zarah* 52b, *Megillas Ta'anis* 23 Cheshvan). Ranks #1–#4 below were implemented in **Pass #98**, Ranks #5–#8 in **Pass #99**, Ranks #9–#12 in **Pass #100**, Ranks #13–#16 in **Pass #101** (marking Tier-1 **14/14 100% COMPLETE!**), Ranks #17–#20 in **Pass #102**, Ranks #21–#24 in **Pass #103**, Ranks #25–#28 in **Pass #104** (marking **100% OF BOTH TIER 1 (14/14) AND TIER 2 (14/14) COMPLETE**), Ranks #29–#32 in **Pass #105** (launching Tier 3 and marking **100% OF ALL MISHKAN AND SHILOH ROADMAP STORIES COMPLETE**), Ranks #33–#36 in **Pass #106** (marking **100% OF ALL MISHKAN, SHILOH & BAYIS RISHON TIER 1–3 STORIES COMPLETE**), Ranks #37–#40 in **Pass #107** (marking **100% OF ALL TIER 1, TIER 2 & TIER 3 STORIES COMPLETE [40/40]**), Ranks #41–#44 in **Pass #108** (launching Tier 4 → **69 STORIES!**), Ranks #45–#48 in **Pass #109** (marking **100% OF ALL BAYIS RISHON STORIES COMPLETE [11/11]** → **73 STORIES!**), and Ranks #49–#52 in **Pass #110** (completing the **GRAND FINALE — ALL 52/52 MASTER CATALOG STORIES 100% COMPLETE!** → **77 STORIES!**); **0 catalog stories remain queued.**

---

## Master Catalog: 52 Primary-Source Stories (52 / 52 IMPLEMENTED — 100% COMPLETE across Passes #98–#110 · 0 Queued!)

Era distribution across the 52 catalog stories (**52 / 52 implemented across Passes #98–#110 · 0 queued — 100% COMPLETE!**):
- **Mishkan** (7 total: 7/7 implemented in Passes #98–#99 & #105, 0 queued — **100% COMPLETE!**)
- **Shiloh / Nov / Givon** (6 total: 6/6 implemented in Passes #98, #101–#102, #105 & #110 [5 pure Shiloh/Nov/Givon + Rank #49 Ramah blueprint preview → *Bayis Rishon*], 0 queued — **100% COMPLETE!**)
- **Bayis Rishon** (11 total: 11/11 implemented in Passes #98–#99, #101–#103, #106 & #109, 0 queued — **100% COMPLETE!**)
- **Bayis Sheni — Ezra & Herod** (24 total: 24/24 implemented in Passes #99–#100, #103–#104 & #106–#110, 0 queued — **100% COMPLETE!**)
- **Bayis Shlishi** (4 total: 4/4 implemented in Passes #100–#101 & #110, 0 queued — **100% COMPLETE!**)

---

### Tier 1 — Iconic / Must-Build (Ranks 1–14 · ALL 14 IMPLEMENTED!)

#### Rank #1 — Building the Mishkan & Betzalel’s Craftsmanship `[IMPLEMENTED — Pass #98]`
- **StoryId:** `mishkan_betzalel`
- **Era:** `mishkan`
- **Primary Citations:** *Shemos* 35:30–36:7, 37:1–39:43, 40:17–33 · *Berachos* 55a · *Shabbos* 98b–99a · *Bamidbar Rabbah* 12:12
- **3D Location:** Full Mishkan desert courtyard, *Kerashim* walls, *Kodesh* & *Devir* interior assembly, *Beis HaAvodah* vessels station.
- **Storyboard (4 scenes):**
  1. **“Too Much!” (*Shemos* 36:5–7):** Piles of donated gold, *Techeiles*, *Argaman*, *Tola'as Shani*, and acacia beams accumulate outside the east gate as Moshe issues the proclamation to cease bringing gifts.
  2. **Betzalel’s Wisdom (*Berachos* 55a):** Inside the artisan workshop area, Betzalel explains why the Mishkan itself must precede the vessels — weaving the four-yarn *Yerios* without gold thread.
  3. **Erecting the 48 *Kerashim* (*Shemos* 40:18–19):** Silver sockets lock into the desert floor as gilded cedar-look acacia boards rise vertically with crossbars and layered coverings.
  4. **The Cloud of Glory (*Shemos* 40:34–38):** At dusk the completed Mishkan stands silent while the *Anan HaKavod* settles over *Ohel Moed* and the *Amud HaEish* ignites above the *Kodesh HaKodashim*.

#### Rank #2 — Nadav & Avihu’s *Eish Zarah* & Aharon’s Silence `[IMPLEMENTED — Pass #98]`
- **StoryId:** `nadav_avihu_silence`
- **Era:** `mishkan`
- **Primary Citations:** *Vayikra* 10:1–7 · *Vayikra Rabbah* 12:1, 20:10 · *Zevachim* 115b · *Ohr HaChaim* on *Vayikra* 10:1
- **3D Location:** *Kodesh* threshold, *Mizbeach HaZahav* (`x ≈ -95`), outer *Chatzer* entrance (`x ≈ -70`).
- **Storyboard (4 scenes):**
  1. **Uncommanded *Ketores* (*Vayikra* 10:1):** In the awe-filled silence following the eighth day’s fire, Nadav and Avihu approach the threshold of *Ohel Moed* with twin bronze incense pans.
  2. **“Through Those Near to Me” (*Vayikra* 10:2–3):** A sudden bolt of radiant celestial fire leaps cleanly from the *Devir* (presented with reverence and restraint); Moshe consoles his brother: *“Bikrovai ekadesh.”*
  3. **“Vayidom Aharon” (*Vayikra* 10:3):** Outside *Ohel Moed*, Aharon stands composed in quiet, luminous stillness — earning the eternal reward of receiving *Parashas Shesuyei Yayin* directly from Hashem.
  4. **Mishael & Elzafan (*Vayikra* 10:4–5):** Reverent Levitical cousins lift the white tunics beyond the camp courtyard as the congregation keeps a solemn vigil around the bronze altar.

#### Rank #3 — Shmuel Hears Hashem’s Voice Beside the Aron at Shiloh `[IMPLEMENTED — Pass #98]`
- **StoryId:** `shmuel_shiloh_call`
- **Era:** `shiloh`
- **Primary Citations:** *Shmuel I* 3:1–19 · *Kiddushin* 72b, 78b · *Yoma* 25a, 38b · *Menachos* 86b · *Rashi*, *Radak* & *Metzudas David* on *Shmuel I* 3
- **3D Location:** *Shiloh* *Chatzer* Levi’im chamber, doorway between *Ezras Levi’im* and *Kodesh*, glowing *Menorah* (*Ner Elokim*) beside the *Paroches*.
- **Storyboard (4 scenes):**
  1. **Before the Lamp Went Out (*Shmuel I* 3:3):** Deep night inside Shiloh’s stone walls beneath the woven *Yerios*; the *Menorah* glows warmly against the *Paroches* as young Shmuel rests in the *Ezras Levi’im* alcove (never lying inside the *Kodesh* itself — per *Radak* and *Chazal*).
  2. **Three Calls in the Night (*Shmuel I* 3:4–8):** Shmuel rushes three times to aged Eli HaKohen’s doorway seat by the *Heichal* post: *“Hineni, ki karasa li!”*
  3. **“Speak, Hashem, for Your Servant Listens” (*Shmuel I* 3:9–14):** Returning to his alcove, Shmuel hears the solemn prophetic call of the coming turning point for Shiloh as dawn light filters through the curtain ridge.
  4. **From Dan to Be’er Sheva (*Shmuel I* 3:19–21):** Morning breaks across the sunlit Shiloh courtyard as pilgrims recognize Shmuel as a true prophet of Hashem.

#### Rank #4 — Construction of Bayis Rishon with the *Shamir* (No Iron Tools!) `[IMPLEMENTED — Pass #98]`
- **StoryId:** `rishon_shamir_build`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Melachim I* 6:1–7, 6:11–14, 6:22 · *Gittin* 68a–b · *Sotah* 48b · *Devarim* 27:5–6 · *Middos* 3:4 · *Rambam, Beis HaBechirah* 1:9 and 1:11
- **3D Location:** *Har HaMoriah* Sanctuary perimeter, quarry-finished ashlar courses, *Heichal* interior cedar-and-gold paneling, *Yatzia* side chambers.
- **Storyboard (4 scenes):**
  1. **Silence at the Building Site (*Melachim I* 6:7):** Rising white ashlar walls lock into place without a single hammer, axe, or chisel sound on the mountain — *"lo nishma ba'bayis."*
  2. **The *Shamir* Splitting Massive Stones (*Gittin* 68a):** At the stone dressing yard off-mount, a tiny glowing barleycorn-sized *Shamir* wrapped in wool and lead silently cleaves flawless ashlar blocks along ink lines.
  3. **Cedar Overlaid With Gold (*Melachim I* 6:15–22):** Inside the rising *Heichal*, fragrant Lebanon cedar planks disappear entirely behind hammered gold leaf — fulfilling zero exposed bare wood inside the inner sanctum.
  4. **“If You Walk in My Statutes” (*Melachim I* 6:11–13):** Golden afternoon light floods the finished 60 × 20 × 30 *Heichal* as the divine covenant promises Hashem’s enduring Presence in Israel.

#### Rank #5 — Korach’s 250 Censers & Aharon Stopping the Plague `[IMPLEMENTED — Pass #99]`
- **StoryId:** `korach_censers`
- **Era:** `mishkan`
- **Primary Citations:** *Bamidbar* 16:1–35, 17:1–15 · *Sanhedrin* 110a · *Shabbos* 89a · *Rashi* on *Bamidbar* 17:12
- **3D Location:** Outer *Mishkan* courtyard east of the bronze *Mizbeach*, *Ohel Moed* entrance, plating of the bronze *Mizbeach*.
- **Storyboard (4 scenes):**
  1. **The Test of the 250 Censers (*Bamidbar* 16:16–18):** Dawn glare across the desert court as 250 contenders line the outer entrance bearing gleaming bronze firepans facing Aharon at *Ohel Moed*.
  2. **Aharon Runs With the *Ketores* (*Bamidbar* 17:11–13):** Amid sudden crisis, Moshe shouts to Aharon; taking fire from the bronze Altar and incense in his pan, Aharon dashes straight between the living and the dead, halting the plague.
  3. **Hammered Bronze Altar Plating (*Bamidbar* 17:1–5):** Elazar gathers the 250 bronze censers and beats them into shining protective sheets covering the bronze *Mizbeach* as a permanent sign.
  4. **Peace Returns to the Courtyard (*Bamidbar* 17:14–15):** Smoke from the *Ketores* rises calmly upward into a clear blue sky while Aharon returns to *Ohel Moed*.

#### Rank #6 — Aharon’s Blossoming Almond Staff (*Mateh Aharon*) `[IMPLEMENTED — Pass #99]`
- **StoryId:** `mateh_aharon`
- **Era:** `mishkan`
- **Primary Citations:** *Bamidbar* 17:16–26 · *Yoma* 52b · *Bamidbar Rabbah* 18:23 · *Rashi* on *Bamidbar* 17:23
- **3D Location:** *Kodesh HaKodashim* before the *Aron HaBris* (`x ≈ -124`), *Ohel Moed* entrance (`x ≈ -95`).
- **Storyboard (4 scenes — expanded in Pass #99 to include *Bamidbar* 17:24):**
  1. **Twelve Inscribed Tribal Staves (*Bamidbar* 17:17–22):** Moshe lays twelve dry almond-wood staves before the *Aron HaBris* inside the twilight hush of the *Devir*, each engraved with its tribe’s *Nasi* — Aharon’s marked for Levi.
  2. **Overnight Miracle (*Bamidbar* 17:23):** At morning light Moshe draws open the *Paroches*: Aharon’s staff alone has sprouted fresh leaves, delicate white blossoms, and ripe almonds simultaneously.
  3. **Showing the Staves to All Twelve Princes (*Bamidbar* 17:24):** Outside *Ohel Moed*, Moshe brings forth all twelve staves before *B’nei Yisrael* so each prince examines them closely and takes back his own unchanged, bare wooden staff — ending all dispute forever.
  4. **Eternal Keepsake Beside the *Aron* (*Bamidbar* 17:25):** Following Hashem’s command, Moshe places *Mateh Aharon* permanently before the *Eidus* — resting beside *Tzintzenes HaMan* for generations.

#### Rank #7 — Shimon HaTzaddik & Alexander the Great at the Gates `[IMPLEMENTED — Pass #99]`
- **StoryId:** `shimon_alexander`
- **Era:** `bayis_sheni_ezra`
- **Primary Citations:** *Yoma* 69a (25 Teves) · *Megillas Ta'anis* (21 Kislev) · *Bereishis Rabbah* 61:7
- **3D Location:** Northern approach & outer Eastern Court of Ezra’s Second Temple (`x ∈ [100, 220]`), sunlit Sanctuary facade.
- **Storyboard (4 scenes):**
  1. **Torchlit March From Antipatris (*Yoma* 69a):** Night turns to dawn as rumors threaten Har HaBayis; Shimon HaTzaddik arrays the Kohanim in white linen garments carrying torches, marching out with the leaders of Israel.
  2. **The King Dismounts and Bows (*Yoma* 69a):** As the sun crests the eastern ridge, the mighty conqueror sees Shimon HaTzaddik’s radiant priestly dignity, descends from his chariot, and bows low to the earth.
  3. **“Why Do You Bow Before a Jew?” (*Yoma* 69a):** Astonished generals question the king; he replies quietly that this very luminous likeness appeared to him before every victory in battle.
  4. **Peace for the Sanctuary (*Yoma* 69a):** Re-entering Har HaBayis together in mutual awe, Shimon HaTzaddik pledges that Jews born that year will bear the king’s name — *Alexander* — and the Temple stands unharmed.

#### Rank #8 — Chizkiyahu Spreading Sancheriv’s Letter Before Hashem `[IMPLEMENTED — Pass #99]`
- **StoryId:** `chizkiyahu_sancheriv`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Melachim II* 19:14–36 · *Yeshayahu* 37:14–37 · *Divrei HaYamim II* 32:1–22 · *Sanhedrin* 94a–95b
- **3D Location:** *Bayis Rishon* *Ezras Kohanim* before the bronze Altar & *Yachin/Boaz* pillars, looking out across Jerusalem’s night hills toward the distant eastern siege glow.
- **Storyboard (4 scenes):**
  1. **Assyria’s Blasphemous Scroll (*Melachim II* 19:14):** King Chizkiyahu walks barefoot into the quiet *Bayis Rishon* courtyard at twilight holding the ominous parchment.
  2. **Spread Wide Before the *Heichal* (*Melachim II* 19:14–19):** Spreading the scroll flat on the stone pavement before Hashem, Chizkiyahu raises his palms toward the *Devir*: *“Incline Your ear, Hashem, and hear!”*
  3. **Yeshayahu’s Urgent Answer (*Melachim II* 19:20–34):** Through the bronze-pillared doorway arrives the prophet’s pledge: *“He shall not shoot an arrow here… I will shield this city!”*
  4. **Dawn of Miraculous Deliverance (*Melachim II* 19:35–36):** First light sweeps over the silent eastern ridges as the siege disappears overnight and all Jerusalem gathers in the Azarah singing *Hallel*.

#### Rank #9 — Hillel & the *Pesach* on Shabbos (*Pesachim* 66a) `[IMPLEMENTED — Pass #100]`
- **StoryId:** `hillel_pesach_shabbos`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Pesachim* 66a–b · *Tosefta Pesachim* 4:13–14 · *Yerushalmi Pesachim* 6:1
- **3D Location:** *Ezras Kohanim*, *Beis HaMitbachayim* north hooks, *Soreg* / *Nikanor* gates, and *Lishkas HaGazis* courtyard steps.
- **Storyboard (4 scenes):**
  1. **Erev Pesach Falls on Shabbos (*Pesachim* 66a):** Noon sun falls over the crowded *Ezras Nashim* and *Nikanor* steps; pilgrims hold knives hesitantly as the elders of B'nei Beseira pause in uncertainty over whether the *Korban Pesach* overrides Shabbos.
  2. **Hillel Steps Forward (*Pesachim* 66a):** A humble scholar from Babylonia steps into the debate citing three proofs — *gezeirah shavah*, *kal va’chomer*, and *hekeish* — showing *“b’moado”* overrides even Shabbos.
  3. **“Tuck the Knife Into the Fleece!” (*Pesachim* 66a):** When asked what to do for those who forgot to bring their knife before Shabbos, Hillel gently reminds them of their own living tradition: tuck the blade between the lamb’s horns or wool and let the animal carry it.
  4. **Crowned *Nasi* of Israel (*Pesachim* 66a):** The B'nei Beseira yield humbly, seating Hillel as *Nasi* as joyful *Hallel* and the silver trumpets echo over the courtyard while the *shurah* lines form for the Pesach offering.

#### Rank #10 — *Yechezkel*’s Vision of the Measuring Guide & Six-Amah Reed `[IMPLEMENTED — Pass #100]`
- **StoryId:** `yechezkel_measuring_reed`
- **Era:** `bayis_shlishi`
- **Primary Citations:** *Yechezkel* 40:1–49, 41:1–26, 42:15–20 · *Rashi*, *Radak*, *Metzudos*, *Malbim* on *Yechezkel* 40–42
- **3D Location:** Full `bayis_shlishi` complex — East Gate (`x = 261`), 500×500 courtyard, *Ritzpah* 30 chambers, inner gates, *Ulam*–*Heichal*–*Devir*, *Beis HaChalifos*, western *Binyan*.
- **Storyboard (4 scenes):**
  1. **The Reed of Six Long Amos (*Yechezkel* 40:3–5):** Beside the radiant *Outer East Gate*, a luminous measuring guide (depicted respectfully as a glowing column of directional light and golden reed — zero winged church-angel motifs!) measures the one-reed wall: 6 × 6 amos.
  2. **Three Guard Chambers Per Side (*Yechezkel* 40:6–16):** Smooth glide through the 50 × 25 amah gatehouse corridor showing recessed side chambers, *Eilim* pilasters, and palm-tree reliefs along the jambs.
  3. **Ascending Into the Inner Court (*Yechezkel* 40:28–47):** Moving up the eight inner steps onto the 100 × 100 *Azarah* centered on the monumental Altar, framing the *Ulam*’s ten/twelve-amah approach.
  4. **“Write It Before Their Eyes!” (*Yechezkel* 43:10–11):** A sweeping aerial pullback revealing the complete 500 × 500 Sanctuary square — reminding viewers that studying its design itself counts as building it (*Midrash Tanchuma Tzav* 14).

#### Rank #11 — Kamtza & Bar Kamtza’s Blemished Offering (*Gittin* 55b–56a) `[IMPLEMENTED — Pass #100]`
- **StoryId:** `kamtza_bar_kamtza`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Gittin* 55b–56a · *Likkutei Sichos* Vol. 28 (Chazon)
- **3D Location:** *Beis HaMitbachayim* / *Ezras Kohanim* altar inspection station (`x ≈ 20`), *Lishkas HaGazis*, eastern *Ezras Nashim* colonnade.
- **Storyboard (4 scenes):**
  1. **The Blemish Discovered (*Gittin* 56a):** At morning sunlight inside the *Azarah*, the inspecting Kohanim examine an imperial peace-offering calf and pause in alarm at a tiny hidden blemish on its upper lip / eyelid (*duk she’b’ayin*).
  2. **The Sages’ Dilemma (*Gittin* 56a):** Debate ripples through the courtyard beside *Lishkas HaGazis* — should they offer it to preserve peace (*mishum shalom malchus*), or decline out of concern people might assume blemished animals are permitted?
  3. **Rabbi Zechariah ben Avkulas’s Hesitation (*Gittin* 56a):** As the tense council lingers in silence, the fateful decision not to offer — and not to silence the instigator — sets tragedy in motion.
  4. **The Call to *Ahavas Yisrael*:** Twilight falls over the *Soreg* and golden Sanctuary facade, underscoring *Chazal*’s lesson that boundless love heals what baseless division broke.

#### Rank #12 — The Broken Floor Tile in *Lishkas Dir HaEitzim* (Hidden *Aron*) `[IMPLEMENTED — Pass #100]`
- **StoryId:** `dir_haeitzim_aron`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Shekalim* 6:1–2 · *Yoma* 53b–54a · *Rambam, Beis HaBechirah* 4:1
- **3D Location:** Northeast corner of *Ezras Nashim* (*Lishkas Dir HaEitzim* / Wood Chamber) + cutaway downward view into deep subterranean *Matmoniyos* vaults (`matmoniyosCutaway.ts`).
- **Storyboard (4 scenes):**
  1. **Sorting Worm-Free Wood (*Shekalim* 6:2):** A gentle, slightly blemished Kohen sits sorting seasoned fig, walnut, and oil-tree logs in the open-sky *Lishkas Dir HaEitzim*, setting aside any log with a wormhole.
  2. **One Floor Stone Slightly Raised (*Shekalim* 6:2):** As his gaze sweeps the stone floor, he notices a single limestone flagstone sitting subtly proud and hollow compared to its neighbors.
  3. **“He Did Not Finish Speaking!” (*Yoma* 54a):** Calling eagerly across the chamber to his fellow Kohen, the floor glows faintly with hidden sanctity — before he can reveal the secret, the silent reverence of the chamber closes the moment forever.
  4. **Deep Below the Sanctuary (*Rambam* 4:1):** Camera transitions cleanly down into the winding subterranean *Matmoniyos* corridors constructed by King Shlomo, preserving the *Aron* beneath the mount until the redemption.

#### Rank #13 — Yeshayahu’s Vision in the *Heichal* (*Yeshayahu* 6) `[IMPLEMENTED — Pass #101]`
- **StoryId:** `yeshayahu_heichal_vision`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Yeshayahu* 6:1–8 · *Rashi*, *Radak*, *Metzudos* on *Yeshayahu* 6 · *Yevamos* 49b
- **3D Location:** *Bayis Rishon* *Heichal* (`x ∈ [-112, -72]`), golden *Mizbeach HaZahav*, *Paroches* doorway, smoke-filled cedar-and-gold vault.
- **Storyboard (4 scenes):**
  1. **In the Year King Uziyahu Passed (*Yeshayahu* 6:1):** Shafts of blinding morning light pierce the high *Shkufim Atumim* windows of the gilded *Heichal*.
  2. **“Kadosh, Kadosh, Kadosh!” (*Yeshayahu* 6:3–4):** The monumental doorway posts tremble gently as fragrant incense smoke swells through the vaulted chamber (depicted via pure luminous rays & sound — zero pagan winged creatures or human-form depictions of Hashem!).
  3. **The Glowing Coal From the Altar (*Yeshayahu* 6:6–7):** A single pure radiant ember lifts softly from the golden incense altar toward the prophet, cleansing his lips for his eternal mission.
  4. **“Hineni, Shlacheni!” (*Yeshayahu* 6:8):** Camera pulls back past the ten golden Menoros and Shulchanos as Yeshayahu accepts the call to bring comfort and truth to Israel.

#### Rank #14 — The River of Healing Flowing to the Dead Sea (*Yechezkel* 47) `[IMPLEMENTED — Pass #101]`
- **StoryId:** `yechezkel_healing_river`
- **Era:** `bayis_shlishi`
- **Primary Citations:** *Yechezkel* 47:1–12 · *Yoma* 77b–78a · *Devarim* 16:21 · *Rambam, Beis HaBechirah* 1:9
- **3D Location:** *Bayis Shlishi* *Devir* threshold → south side of the *Mizbeach* → *Outer East Gate* (`x = 261`) → *Kidron Valley* riverbeds with lush fruit trees strictly *outside* *Har HaBayis*.
- **Storyboard (4 scenes):**
  1. **A Hairline Trickle Beneath the Threshold (*Yechezkel* 47:1):** Inside the gleaming *Kodesh HaKodashim* threshold, a crystal spring rises quietly like the horn of a locust (*Yoma* 77b).
  2. **Ankle → Knee → Waist Deep (*Yechezkel* 47:3–5):** Flowing south of the Altar and exiting strictly outside the East Gate (no trees inside *Har HaBayis*!), the waters deepen rapidly every thousand amos.
  3. **Trees Bearing Fruit Every Month (*Yechezkel* 47:7, 12):** Outside the sacred walls across the valley, twin banks burst with green orchards bearing fresh monthly fruit whose leaves bring healing.
  4. **Healing the Salt Sea (*Yechezkel* 47:8–9):** Camera rises east toward the shimmering horizon where the living stream transforms the barren eastern valley into vibrant life.

---

### Tier 2 — Major Gemara & Tanach (Ranks 15–28 · ALL 14 IMPLEMENTED!)

#### Rank #15 — Capture of the *Aron* & Eli’s Fall at Shiloh `[IMPLEMENTED — Pass #101]`
- **StoryId:** `shiloh_aron_capture`
- **Era:** `shiloh`
- **Primary Citations:** *Shmuel I* 4:1–18 · *Zevachim* 118b · *Yoma* 52b · *Sotah* 35a
- **3D Location:** *Shiloh* gatepost seat, *Devir* curtain threshold, southern approach road.
- **Storyboard (4 scenes):** (1) Elders lift the *Aron* from beneath the Shiloh *Yerios* in anxious haste; (2) Aged Eli waits trembling on his seat by the *Shiloh* gatepost; (3) A dust-covered runner arrives at dusk with torn clothes bearing the devastating news; (4) Reverent stillness falls over the emptied stone enclosure — warning never to treat the *Aron* as a talisman without *teshuvah*.

#### Rank #16 — David & Achimelech’s *Lechem HaPanim* at Nov `[IMPLEMENTED — Pass #101]`
- **StoryId:** `david_nov_lechem`
- **Era:** `shiloh` (Nov sanctuary era — staged with portable Mishkan court architecture clearly labeled as Nov phase)
- **Primary Citations:** *Shmuel I* 21:1–10 · *Menachos* 95b–96a · *Yoma* 82b–83a
- **3D Location:** Portable *Ohel Moed* courtyard, golden *Shulchan* (`x ≈ -103`) holding 12 fresh loaves.
- **Storyboard (4 scenes — expanded in Pass #101 to 4 scenes):** (1) Exhausted David arrives alone at dawn before Achimelech HaKohen outside the tabernacle of Nov; (2) Twelve warm *Lechem HaPanim* loaves sit freshly removed from the golden *Shulchan* (*Shabbos* transition per *Menachos* 95b–96a); (3) Recognizing life-threatening *bulmus* (*Yoma* 82b–83a), Achimelech verifies ritual purity (*Shmuel I* 21:5–7) and offers the consecrated loaves under *pikuach nefesh*; (4) Achimelech retrieves Goliath’s wrapped sword from behind the *Ephod* as David departs swiftly.

#### Rank #17 — Shlomo’s Dream of Wisdom at Givon `[IMPLEMENTED — Pass #102]`
- **StoryId:** `shlomo_givon_dream`
- **Era:** `shiloh` (Givon great *Bamah* phase)
- **Primary Citations:** *Melachim I* 3:4–15 · *Divrei HaYamim II* 1:3–13 · *Zevachim* 118b · *Shir HaShirim Rabbah* 1:9
- **3D Location:** Givon courtyard featuring the original copper *Mizbeach* of Betzalel & *Ohel Moed* tent.
- **Storyboard (4 scenes — expanded in Pass #102 to 4 scenes):** (1) Young King Shlomo brings a thousand offerings on Betzalel’s copper Altar under the open Judean twilight sky; (2) In the quiet night dream, Shlomo calls himself *“na’ar katan”* and asks not for wealth or long life, but for a *“lev shomea”* — a listening, discerning heart; (3) Hashem grants unmatched wisdom alongside unasked honor and treasure; (4) Awakening at dawn, Shlomo returns immediately to Jerusalem to stand before the *Aron HaBris* and offer thanksgiving.

#### Rank #18 — Chizkiyahu’s Great Pesach & Cleansing the Temple `[IMPLEMENTED — Pass #102]`
- **StoryId:** `chizkiyahu_great_pesach`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Divrei HaYamim II* 29:1–36, 30:1–27 · *Sanhedrin* 12a–b · *Pesachim* 56a, 64b
- **3D Location:** *Bayis Rishon* *Ulam* doors, bronze *Mizbeach*, *Yam Shel Shlomo*, full outer court.
- **Storyboard (4 scenes — expanded/delivered at 4 scenes in Pass #102):** (1) On the first day of Nissan, Chizkiyahu throws open and repairs the gilded doors of the *Heichal* that Achaz had sealed; (2) Kohanim and Levi’im cleanse the outer court, *Heichal*, golden *Shulchan*, *Menorah*, and bronze *Mizbeach* over sixteen days; (3) Royal runners invite every tribe from Dan to Be’er Sheva for a unified Pesach celebration in the second month; (4) Chizkiyahu prays *“Hashem ha’tov yechaper b’ad”* as fourteen unforgettable days of Levitical music and joyful thanksgiving echo across the sunlit courts.

#### Rank #19 — Uziyahu’s *Ketores* & *Tzara’as* in the *Heichal* `[IMPLEMENTED — Pass #102]`
- **StoryId:** `uziyahu_ketores`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Divrei HaYamim II* 26:16–21 · *Rosh Hashanah* 19b · *Rashi* on *Melachim II* 15:5 · *Rambam, Klei HaMikdash* 4:1–2
- **3D Location:** *Bayis Rishon* *Heichal* threshold & golden *Mizbeach HaZahav*.
- **Storyboard (4 scenes — expanded in Pass #102 to 4 scenes):** (1) Flush with royal pride, King Uziyahu strides past the outer court holding a golden incense pan toward the *Heichal*; (2) Azaryahu HaKohen Gadol and eighty courageous Kohanim (*b’nei chayil*) block his path firmly: *“Lo lecha Uziyahu l’haktir laHashem!”*; (3) Sudden *tzara’as* appears on the king’s forehead inside the *Heichal* amid the great earthquake; (4) Uziyahu hastens out of the Sanctuary, affirming for all generations the sacred separation between *Keser Malchus* and *Keser Kehunah*.

#### Rank #20 — Zechariah ben Yehoyada in the Azarah `[IMPLEMENTED — Pass #102]`
- **StoryId:** `zechariah_azarah`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Divrei HaYamim II* 24:17–22 · *Gittin* 57b · *Sanhedrin* 96b
- **3D Location:** *Bayis Rishon* *Ezras Kohanim* beside the bronze *Mizbeach* and royal steps.
- **Storyboard (4 scenes — expanded in Pass #102 to 4 scenes):** (1) After Yehoyada HaKohen’s passing, Judean princes flatter King Yoash into straying from the Sanctuary; (2) Standing elevated in the *Ezras Kohanim*, Zechariah — Kohen, prophet, and judge — bravely calls King Yoash and the elders back to Torah faithfulness; (3) Forgetting Yehoyada’s kindness (*kefuy tovah*), the courtyard turns against its own guardian on Shabbos and Yom Kippur; (4) Dusk falls with deep solemnity over the Azarah stones — echoing *Chazal*’s midrashic teaching of justice, moral courage, and sincere *teshuvah*.

#### Rank #21 — Yoshiyahu Finding the *Sefer Torah* in the Temple `[IMPLEMENTED — Pass #103]`
- **StoryId:** `yoshiyahu_sefer_torah`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Melachim II* 22:3–20, 23:1–3 · *Divrei HaYamim II* 34:8–33 · *Yoma* 52b · *Megillah* 14b
- **3D Location:** *Bayis Rishon* treasury chamber (`Lishkas HaBedek`), *Heichal* pillar, outer court assembly.
- **Storyboard (4 scenes):** (1) Artisans repair cracked ashlar courses financed by the Temple chest in complete faithfulness; (2) Chilkiah HaKohen Gadol discovers Moshe Rabbeinu’s original *Sefer Torah* rolled open to the sobering verse *"yolech Hashem oscha"*; (3) Shaphan reads the scroll before a stunned King Yoshiyahu, who tears his garments in heartfelt *teshuvah* and sends to Chuldah the prophetess; (4) Beside the *Heichal* pillar, the entire nation renews its covenant with Hashem under golden afternoon light.

#### Rank #22 — Yirmiyahu’s Temple Gate Sermon (*“Heichal Hashem!”*) `[IMPLEMENTED — Pass #103]`
- **StoryId:** `yirmiyahu_gate_sermon`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Yirmiyahu* 7:1–15, 26:1–24 · *Rashi*, *Radak* & *Malbim* on *Yirmiyahu* 7 & 26
- **3D Location:** Main Eastern Gate of *Bayis Rishon* outer court, facing crowds ascending from the city.
- **Storyboard (4 scenes — expanded in Pass #103 to 4 scenes):** (1) Standing starkly at the threshold of the outer gate as morning pilgrims stream past, Yirmiyahu cries out: *“Do not trust in deceitful words saying, ‘The Temple of Hashem, the Temple of Hashem!’”*; (2) Pointing toward the distant ruins of Shiloh, he pleads for justice toward the stranger, orphan, and widow; (3) Enraged officials seize Yirmiyahu inside the courtyard, yet he answers calmly with fearless prophetic integrity; (4) Wise elders recall King Chizkiyahu heeding Michah HaMorashti’s warning with *teshuvah*, and Achikam ben Shaphan stands protectively beside Yirmiyahu inside the gatehouse.

#### Rank #23 — *Yechezkel*’s Vision of the *Shechinah* Departing in 10 Stages `[IMPLEMENTED — Pass #103]`
- **StoryId:** `yechezkel_shechinah_ten_stages`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Rosh Hashanah* 31a · *Yechezkel* 9:3, 10:4, 10:18–19, 11:22–23 · *Eichah Rabbah* Pesichta 25 · *Megillah* 29a
- **3D Location:** Progressive camera path from *Kapores* → *Keruv* → *Heichal* threshold → *Azarah* → *Altar* → roof → city wall → *Har HaZeisim* (`x ≈ 1006`).
- **Storyboard (4 scenes):** (1) Radiant *Kavod* rises softly from between the *Keruvim* onto the golden *Heichal* threshold; (2) Hovering over the courtyard and *Mizbeach*, the light pauses lovingly at every station for Israel to return; (3) Lingering at the eastern gate and *Har HaZeisim* for three and a half years, calling *"Shuvu banim shovavim!"*; (4) Slow sunset dissolve over *Har HaZeisim* — recalling that the *Shechinah* accompanies Israel in every exile (*Megillah* 29a) and awaiting its glorious return in `shechinah_return`.

#### Rank #24 — Hillel’s *Simchas Beis HaSho’evah*: “If I Am Here, All Are Here!” `[IMPLEMENTED — Pass #103]`
- **StoryId:** `hillel_simchas_hashoevah`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Sukkah* 5:2–4 · *Sukkah* 51b, 53a · *Avos* 2:6 · *Tosafos* on *Sukkah* 53a
- **3D Location:** Nighttime *Ezras Nashim* lit by four 50-amah golden lampstands, 15 semicircular steps.
- **Storyboard (4 scenes — expanded in Pass #103 to 4 scenes):** (1) Four fifty-amah golden candelabra crowned with golden oil bowls illuminate all Jerusalem as sages dance with flaming torches before the fifteen semicircular steps; (2) Amid the rejoicing, Hillel HaZaken raises his voice in humility speaking in Hashem’s name: *“Im ani kan, hakol kan — If I am here, everyone is here; and if I am not here, who is here?”*; (3) He adds the joyous teaching of love for the Sanctuary: *“To the place my heart loves, there my feet carry me — if you come to My House, I will come to your house”*; (4) Closing alongside *Avos* 2:6’s reflection on *middah k’neged middah*, uniting exultant festival joy with humble moral awareness.

#### Rank #25 — Bava ben Buta’s 3,000 Sheep & *Semichah* on Yom Tov `[IMPLEMENTED — Pass #104]`
- **StoryId:** `bava_ben_buta_semichah`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Beitzah* 20a–b · *Bava Basra* 3b–4a · *Chagigah* 16b
- **3D Location:** *Ezras Kohanim* / *Ezras Yisrael* barrier (`x ≈ 20`), northern *Beis HaMitbachayim* pens, *Nikanor* steps.
- **Storyboard (4 scenes — expanded in Pass #104 to 4 scenes):** (1) Five generations of *Zugos* culminate in an intense scholarly debate between Beis Shammai and Beis Hillel over performing *semichah* on Yom Tov festival offerings; (2) Seeing the courtyard crowded with Beis Shammai supporters, elder Bava ben Buta — himself a senior disciple of Shammai who knew the halachah followed Hillel — fills Har HaBayis with three thousand prime sheep and goats of Kedar declaring: *“Whoever wishes to perform semichah, come and lay hands!”*; (3) Without a single harsh word or clash, Hillel’s ruling prevails peacefully for all generations as joyous families offer *Shalmei Simchah*; (4) Closing tribute to the same righteous elder Bava ben Buta advising Herod to rebuild the Beis HaMikdash in shimmering white, blue, and alabaster marble (*Bava Basra* 3b–4a).

#### Rank #26 — Yochanan Kohen Gadol & the *Bas Kol* From *Kodesh HaKodashim* `[IMPLEMENTED — Pass #104]`
- **StoryId:** `yochanan_bas_kol`
- **Era:** `bayis_sheni_ezra`
- **Primary Citations:** *Sotah* 33a · *Yoma* 9b · *Yerushalmi Sotah* 9:13 · *Tosefta Sotah* 13:5 · *Mishnah Yoma* 5:1 · *Rambam, Beis HaBechirah* 4:1
- **3D Location:** *Kodesh* / *Amah Traksin* opposite-folded double *Parochos* corridor (`x ≈ -113`) and *Even HaShtiyah* during Yom Kippur incense offering.
- **Storyboard (4 scenes — expanded in Pass #104 to 4 scenes):** (1) Clad in pure *Bigdei Lavan*, Yochanan Kohen Gadol enters quietly past the opposite-folded double *Parochos* (*Amah Traksin*) toward the *Even HaShtiyah* holding the glowing pan of *Ketores*; (2) An unmistakable heavenly *Bas Kol* echoes inside the silent room in Aramaic: *“Nitzchu talyaya d’azlu l’agacha krava l’Antiochia!”* — announcing the victory of the young soldiers at Antioch; (3) Stepping back out to the breathless *Azarah*, Yochanan marks the exact day and hour in memory (without writing on Yom Kippur); (4) Weeks later couriers arrive from the distant front confirming the victory occurred at that very hour — affirming the undiminished sanctity of the Second Temple’s *Kodesh HaKodashim*.

#### Rank #27 — Rabbi Yishmael ben Elisha Entering *Lifnai VeLifnim* `[IMPLEMENTED — Pass #104]`
- **StoryId:** `rabbi_yishmael_lifnai`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Berachos* 7a · *Yoma* 53b · *Rashi* & *Maharsha* on *Berachos* 7a
- **3D Location:** *Kodesh HaKodashim* (`x ≈ -124`) beside the *Even HaShtiyah* (`floor + 0.125 amah`) on Yom Kippur, illuminated only by golden incense ember glow, and outer *Heichal* brief prayer station.
- **Storyboard (4 scenes — expanded in Pass #104 to 4 scenes):** (1) Dressed in spotless white linen, Rabbi Yishmael ben Elisha pauses before the *Even HaShtiyah* as fragrant *Ketores* curls upward in reverent hush; (2) A gentle radiant presence fills the silent space (zero physical figure depicted!), evoking the unforgettable invitation: *“Yishmael, My son, bless Me!”*; (3) Bowing softly, the Kohen Gadol offers the tender blessing that Hashem’s mercy always conquers strictness (*“Yehi ratzon milfanecha she’yichbeshu rachamecha es ka’asecha…”*) and Heaven metaphorically “nods” in glad acceptance; (4) Stepping back into the outer *Heichal*, he recites the brief Yom Kippur prayer (*Yoma* 53b) for rain, sustenance, and unity so the waiting congregation will not grow alarmed.

#### Rank #28 — Rabban Yochanan ben Zakkai & the Doors Opening Themselves `[IMPLEMENTED — Pass #104]`
- **StoryId:** `yochanan_ben_zakkai_doors`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Yoma* 39b · *Gittin* 56a–b · *Avos deRabbi Nosson* 4:5
- **3D Location:** Towering bronze/gilded doors of the *Heichal* (`x ≈ -69.5`) at midnight, transitioning to the western Jerusalem wall gate at dusk.
- **Storyboard (4 scenes):** (1) During the final forty years before the *Churban*, the western lamp flickers, the crimson wool ceases turning white, and the heavy *Heichal* doors swing mysteriously open on their own each night; (2) Rabban Yochanan ben Zakkai rebukes the open doorway with *Zechariah* 11:1: *“Heichal, Heichal, why do you frighten yourself? I know your end…”*; (3) Years later under siege, carried out by Rabbi Eliezer and Rabbi Yehoshua, Rabban Yochanan makes the far-sighted plea that saves Judaism: *“Ten li Yavneh v’chachameha!”*; (4) Comforting weeping Rabbi Yehoshua with *gemilus chasadim* (*Avos deRabbi Nosson* 4:5) as sunrise rises over the *Bayis Shlishi* horizon — proof that Torah and loving-kindness rebuild the House.

---

### Tier 3 — Rich Gemara & Midrash (Ranks 29–40 · 12/12 IMPLEMENTED)

#### Rank #29 — Eldad, Meidad & the Seventy Elders at *Ohel Moed* `[IMPLEMENTED — Pass #105]`
- **StoryId:** `eldad_meidad_elders`
- **Era:** `mishkan`
- **Primary Citations:** *Bamidbar* 11:16–30 · *Sanhedrin* 17a · *Rashi* on *Bamidbar* 11:16–29
- **3D Location:** *Ohel Moed* entrance semicircle (`x ≈ -90`) inside the Mishkan courtyard.
- **Storyboard (4 scenes — expanded in Pass #105 to 4 scenes):** (1) Moshe gathers seventy-two tribal slips (seventy inscribed *Zaken* and two blank) as seventy elders assemble in a wide semicircle around *Ohel Moed*; (2) The *Anan HaKavod* descends quietly as prophecy flows from Moshe like seventy candles lit from one undiminished flame — *“v’lo yasafu”* (they did not cease!); (3) Having stepped back in humility, Eldad and Meidad prophesy inside the camp itself, foreseeing that Yehoshua will bring Israel into Eretz Yisrael; (4) When loyal Yehoshua cries *“Adoni Moshe k’la’em!”*, Moshe gives his timeless, envy-free reply: *“Mi yiten kol am Hashem nevi’im!”*

#### Rank #30 — Miriam, Aharon & Moshe Summoned to *Ohel Moed* `[IMPLEMENTED — Pass #105]`
- **StoryId:** `miriam_ohel_moed`
- **Era:** `mishkan`
- **Primary Citations:** *Bamidbar* 12:1–15 · *Yevamos* 49b · *Mishnah Sotah* 1:9 · *Sotah* 9b · *Rashi* on *Bamidbar* 12:1–13
- **3D Location:** *Ohel Moed* doorway threshold & outer desert courtyard gate.
- **Storyboard (4 scenes — expanded in Pass #105 to 4 scenes):** (1) Sudden stillness falls over the camp as Hashem calls Moshe, Aharon, and Miriam *pis’om* (suddenly) to *Ohel Moed* to defend the honor of Moshe, the humblest of all people; (2) The *Amud HaAnan* stands at the tent entrance distinguishing Moshe’s clear, awake mouth-to-mouth prophecy (*aspaklarya ha’me’irah*) from every other prophet’s veiled vision; (3) Moshe lifts his hands in the briefest, deepest prayer in Torah — five urgent words of boundless love: *“Keil na refa na lah”*; (4) *Middah k’neged middah* for Miriam’s single hour watching baby Moshe by the Nile, the entire nation, *Shechinah*, *Aron*, and Clouds of Glory wait seven full days in honor of Miriam.

#### Rank #31 — Tzelofchad’s Daughters at the Entrance of *Ohel Moed* `[IMPLEMENTED — Pass #105]`
- **StoryId:** `tzelofchad_daughters`
- **Era:** `mishkan`
- **Primary Citations:** *Bamidbar* 27:1–11 · *Bava Basra* 119b · *Sanhedrin* 8a · *Rashi* on *Bamidbar* 27:2–7
- **3D Location:** Eastern gate of the Mishkan courtyard facing Moshe, Elazar, and the *Nesi’im* seated at the entrance.
- **Storyboard (4 scenes — expanded in Pass #105 to 4 scenes):** (1) Five wise, learned, and righteous sisters — Machlah, Noa, Choglah, Milkah, and Tirtzah (*“chachmaniyos, darshaniyos, tzidkaniyos”*) — step forward at the exact hour Moshe teaches the laws of inheritance; (2) Expressing extraordinary love for Eretz Yisrael, they plead respectfully before Moshe, Elazar, and the tribal princes for their father’s portion in the Land; (3) In fearless judicial humility (*Sanhedrin* 8a), Moshe brings their question straight before Hashem inside *Ohel Moed* so the chapter will be given through their merit; (4) Hashem affirms them directly — *“Ken b’nos Tzelofchad dovros!”* — enshrining an eternal Torah section of inheritance in their honor.

#### Rank #32 — Yehoshua & Elazar Dividing the Land / *Urim VeTumim* Inquiry `[IMPLEMENTED — Pass #105]`
- **StoryId:** `yehoshua_shiloh_lots`
- **Era:** `shiloh`
- **Primary Citations:** *Yehoshua* 18:1–10, 19:51 · *Bamidbar* 26:55–56, 27:21 · *Bava Basra* 122a · *Rashi* & *Radak* on *Yehoshua* 18–19
- **3D Location:** *Shiloh* courtyard before the *Paroches* entrance, sunlit stone floor holding the twin tribal lottery urns.
- **Storyboard (4 scenes — expanded in Pass #105 to 4 scenes):** (1) Once the land is subdued, all Israel assembles at Shiloh to erect *Ohel Moed* as Yehoshua sends three surveyors from each of the seven remaining tribes to chart the territory fairly into a written book; (2) Before *Ohel Moed*, Yehoshua draws from twin urns (tribe & land parcel) while Elazar HaKohen Gadol announces each match beforehand via the *Urim VeTumim*; (3) Uniting written survey, sacred *goral*, and *Urim VeTumim* guarantees complete harmony with zero tribal envy; (4) Scribes seal the completed tribal borders “before Hashem at the entrance of *Ohel Moed* in Shiloh,” anchoring every inheritance in Israel’s spiritual center.

#### Rank #33 — King David Bringing the *Aron* to Jerusalem (*“Kadesh”* Dance) `[IMPLEMENTED — Pass #106]`
- **StoryId:** `david_aron_jerusalem`
- **Era:** `bayis_rishon` (pre-Temple Tent of David on Zion)
- **Primary Citations:** *Shmuel II* 6:12–22 · *Divrei HaYamim I* 15:13–15, 25–29 · *Sotah* 35a–b · *Rashi* & *Radak* on *Shmuel II* 6
- **3D Location:** Southern slope approaching the Ophel / City of David (`hideTemple: true` early mount) toward the silk-tent canopy.
- **Storyboard (4 scenes):** (1) Levites in pure linen carry the golden *Aron* strictly on their shoulders (*“ba’katef yisa’u”*) — never on a wagon; (2) Every six paces Kohanim offer an ox and fattened calf as harps, lyres, cymbals, and trumpets echo off the valley ridges; (3) King David dances joyfully before Hashem wrapped in a simple white linen *ephod*; (4) The *Aron* enters its temporary tent in Zion as David blesses the nation and distributes festive bread, portions, date-cakes, and raisin-cakes.

#### Rank #34 — The *Terumas HaDeshen* Race Accident & Birth of the *Payis* Lottery `[IMPLEMENTED — Pass #106]`
- **StoryId:** `terumas_hadeshen_payis`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Yoma* 2:1–4 · *Yoma* 22a–23a · *Mishnah Tamid* 1:4 · *Rambam, Temidim U’Musafim* 4:1–2
- **3D Location:** Pre-dawn *Kevesh* ramp (`x ≈ 20..40`, `+Z` south), *Lishkas HaGazis*, torchlit *Azarah*.
- **Storyboard (4 scenes — expanded in Pass #106 to 4 scenes):** (1) In predawn blue twilight, eager young Kohanim sprint simultaneously up the 32-amah stone *Kevesh* ramp racing for the final four amos to win *Terumas HaDeshen*; (2) When two Kohanim run abreast and one pushes the other so he slips and fractures his leg on the ramp, the *Beis Din* abolishes the race — proving sacred zeal must be governed by peace and safety; (3) Thereafter *Chazal* institute the calm, dignified *Payis* circle inside *Lishkas HaGazis*: the *Memuneh* removes one Kohen’s turban, announces a large number, and counts extended fingers without counting heads directly; (4) Four daily lotteries (*payisos*) structure each morning’s *Terumas HaDeshen*, *Tamid*, *Ketores*, and ramp service, ensuring fair participation across all priestly families.

#### Rank #35 — Helene HaMalkah’s Golden Candlestick & *Sotah* Tablet `[IMPLEMENTED — Pass #106]`
- **StoryId:** `helene_golden_nivreshes`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Yoma* 3:10 · *Yoma* 37a–b · *Rambam, Beis HaBechirah* 5:9
- **3D Location:** Exterior eastern lintel above the *Heichal* / *Ulam* doorway catching the exact first sunrise beam (`x ≈ -43`).
- **Storyboard (4 scenes — expanded in Pass #106 to 4 scenes):** (1) Royal artisans hoist righteous convert Queen Helene’s gleaming golden *nivreshes* (reflecting disc/candlestick) high over the *Heichal* doorway; (2) At the exact instant the morning sun crests the eastern hills, its first rays strike the golden *nivreshes* and flash across Jerusalem — telling every neighborhood the exact moment for *Krias Shema*; (3) Beneath, her engraved golden tablet of *Parashas Sotah* gleams warmly so Kohanim can copy the passage onto parchment without bringing out a full *Sefer Torah* each time; (4) *“Elu l’shevach”* — the Mishnah immortalizes Queen Helene, King Monbaz, Ben Katin, and Nikanor forever for praise.

#### Rank #36 — Ben Katin’s Twelve-Spigot *Kiyor* & Immersion Wheel `[IMPLEMENTED — Pass #106]`
- **StoryId:** `ben_katin_kiyor_wheel`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Yoma* 3:10 · *Yoma* 37a · *Zevachim* 20a · *Mishnah Tamid* 3:8 · *Rambam, Beis HaBechirah* 3:18, *Bi’as HaMikdash* 5:12
- **3D Location:** Between the *Ulam* and *Mizbeach* (`x ≈ -36, z ≈ +12`), bronze *Kiyor* with 12 spigots and winch pit.
- **Storyboard (4 scenes — expanded in Pass #106 to 4 scenes):** (1) Morning mist lifts across the *Azarah* as all twelve Kohanim of the morning *Tamid* sanctify hands and feet simultaneously from Ben Katin’s expanded twelve-spigot bronze *Kiyor*; (2) At dusk, Ben Katin’s ingenious wooden pulley wheel (`muchni`) lowers the entire *Kiyor* into the subterranean cistern so its sacred water rests within the earth and never becomes invalid through overnight *linah*; (3) Before dawn, the resonant turning of the wooden *muchni* winch hoists the gleaming vessel back up — its unmistakable sound heard all the way from Jerusalem to Jericho (*Tamid* 3:8); (4) Resting freshly upon its base in morning light, the *Kiyor* stands as Rambam’s classic monument to Torah ingenuity serving halachic perfection.

#### Rank #37 — Yehoshua ben Gamla’s Golden *Kalpi* Lots `[IMPLEMENTED — Pass #107]`
- **StoryId:** `yehoshua_ben_gamla_kalpi`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Yoma* 3:9, 4:1 · *Yoma* 37a, 39a · *Bava Basra* 21a · *Rambam, Avodas Yom HaKippurim* 3:1–2
- **3D Location:** Northeast side of *Ezras Kohanim* beside the *Mizbeach* (`x ≈ 6, z ≈ -15`), Yom Kippur *Kalpi* urn & two goats.
- **Storyboard (4 scenes — expanded in Pass #107 to 4 scenes):** (1) Contrast scene echoing `shimon_hatzaddik`: previously plain boxwood lots (`eshkeroa`) rested inside the wooden *Kalpi*; (2) Yehoshua ben Gamla donates two shimmering solid-gold lots engraved *"LaHashem"* and *"LaAzazel"* to honor the Yom Kippur service, earning lasting remembrance for praise; (3) Clad in *Bigdei Lavan* beside the *Segan* and *Rosh Beis Av*, the Kohen Gadol reaches both hands simultaneously into the urn without peeking and declares the lots aloud; (4) *“Zachur oso ha’ish l’tov”* (*Bava Basra* 21a) — honoring Yehoshua ben Gamla’s eternal ordinance placing Torah teachers for children in every city and province so Torah was not forgotten in Israel.

#### Rank #38 — Beis Garmu & Beis Avtinas — Artisans Who Guarded Sacred Craft `[IMPLEMENTED — Pass #107]`
- **StoryId:** `beis_garmu_avtinas`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Yoma* 3:11 · *Yoma* 38a
- **3D Location:** *Lishkas Beis Garmu* (*Lechem HaPanim* oven) & *Lishkas Beis Avtinas* (*Ketores* compounding chamber in *Ezras Nashim* / *Azarah* upper room over the Water Gate).
- **Storyboard (4 scenes — expanded in Pass #107 to 4 scenes):** (1) Inside the warm *Lechem HaPanim* bakery, Beis Garmu draw golden horn-shaped loaves out of the brick oven fresh and unbroken — never cracking or molding; (2) Upstairs over the Water Gate, Beis Avtinas compound the eleven fragrant *Sammanim* plus the secret *ma’aleh ashan* herb so the incense smoke rises straight as a rod; (3) Recalled after outside artisans fail, both families return at doubled wages (*“kiflu lahem secharan u’va’u”*, *Yoma* 38a) and reveal they guarded their secrets solely lest an unworthy person misuse the sacred craft for idolatry outside the Mikdash; (4) Extraordinary scrupulousness (*“v’heiyisem neki’im meHashem u’miYisrael”*): fine bread was never seen in Beis Garmu children’s hands and Beis Avtinas brides never wore perfume.

#### Rank #39 — Ben Kamtzar & Yishmael ben Pabi (Four-Letter Writing & High Priesthood) `[IMPLEMENTED — Pass #107]`
- **StoryId:** `ben_kamtzar_yishmael_pabi`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Yoma* 3:11 · *Yoma* 35b, 38a–b · *Pesachim* 57a · *Rambam, Klei HaMikdash* 7:15–16 & *Commentary on Mishnah Yoma* 3:11
- **3D Location:** *Ezras Nashim* scribe alcove / *Azarah* eastern colonnade overlooking *Nikanor*.
- **Storyboard (4 scenes — expanded in Pass #107 to 4 scenes):** (1) Ben Kamtzar sits at a scribe’s lectern pinching four reed quills between his fingers to pen a four-letter word in one fluid stroke — contrasted by the Sages with those who guarded secrets strictly for Heaven’s sake; (2) Yishmael ben Pabi’s 100-*maneh* linen tunic woven by his mother (*Yoma* 35b) stands beside the courtyard’s lament over abusive priestly retainers (*Pesachim* 57a), showing true greatness is measured by humility and *Lishmah* service; (3) Sunlight pours through *Sha’ar Nikanor* framing *Yoma* 38b’s tribute applying *Mishlei* 10:7 (*“Zecher tzaddik livrachah”*) to the donors of *Mishnah Yoma* 3:10 who gave freely for the Mikdash; (4) Rambam’s enduring lesson (*Klei HaMikdash* 7:15–16; *Commentary on Mishnah Yoma* 3:11) on sharing Torah wisdom and guarding sacred honor.

#### Rank #40 — Nakdimon ben Gurion & the Twelve Water Cisterns (*Ta’anis* 19b–20a) `[IMPLEMENTED — Pass #107]`
- **StoryId:** `nakdimon_twelve_cisterns`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Ta’anis* 19b–20a · *Avos deRabbi Nosson* 6 · *Gittin* 56a
- **3D Location:** *Har HaBayis* western cistern plazas / *Robinson’s Arch* approach & sunlit southern courtyard looking west.
- **Storyboard (4 scenes):** (1) Dry summer sun beats down over parched festival pilgrims ascending the southern steps as Nakdimon borrows twelve giant cisterns of fresh water on credit, pledging twelve talents of silver if rain does not refill them; (2) On the deadline afternoon, clear skies hold while the creditor demands twelve talents of silver before sunset; (3) Slipping barefoot into the quiet *Beis HaMikdash*, Nakdimon prays silently: *“Master of the Universe, it is known to You that I did not do this for my honor nor my father’s house, but solely for Your honor, that festival pilgrims might have water…”*; (4) The double miracle: torrential rain fills all twelve cisterns to overflowing, and wind parts the storm clouds so the sun shines clearly again (*“Nakdimon — she’nikdah lo chamah”*) — cementing his place among the three great benefactors of Jerusalem (*Avos deRabbi Nosson* 6; *Gittin* 56a).

---

### Tier 4 — Deep Gems & Specialized Chronicles (Ranks 41–52 · 12/12 IMPLEMENTED — ALL 52 CATALOG STORIES 100% COMPLETE!)

#### Rank #41 — The *Omer* Night Harvest & *Shtei HaLechem* Miracle `[IMPLEMENTED — Pass #108]`
- **StoryId:** `omer_night_harvest`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Menachos* 10:3–4 · *Menachos* 62a, 65a–b, 68a–b, 76b · *Mishnah Avos* 5:5
- **3D Location:** *Kidron* barley field outside the eastern wall → *Azarah* wind-sifting sieve & *Mizbeach* southwest corner.
- **Storyboard (4 scenes — expanded in Pass #108 to 4 scenes):** (1) Torchlit procession descends past the eastern valley after the first day of Pesach in great public fanfare to refute the Boethusians: *“Has this sun set? — Yes! With this sickle? — Yes! In this basket? — Yes! On this Shabbos? — Yes!”*; (2) Parching the fresh barley in a perforated iron pan (*avuv menukav*), grinding, and passing the flour through thirteen sieves in the sunlit *Azarah* to yield one pure *issaron*; (3) *Tenufah* waving in all four compass directions and up/down (*Menachos* 62a) plus *hagashah* at the *Mizbeach* southwest corner, permitting *chadash* across Israel; (4) Linking the barley *Omer* to *Shtei HaLechem* of new wheat fifty days later on Shavuos and *Avos* 5:5’s open miracle that neither offering ever became disqualified.

#### Rank #42 — The Ten Open Miracles of the Beis HaMikdash (*Avos* 5:5) `[IMPLEMENTED — Pass #108]`
- **StoryId:** `ten_miracles_mikdash`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Avos* 5:5 · *Yoma* 21a–b · *Bava Basra* 99a · *Rambam, Commentary on Mishnah Avos* 5:5
- **3D Location:** Fast vignette tour across *Beis HaMitbachayim*, *Mizbeach* smoke column, *Nikanor* crowd space, *Ulam* floor, and *Har HaBayis* stone court.
- **Storyboard (4 scenes):** (1) Wind sweeps strongly across Jerusalem yet the Altar smoke pillar rises straight as a palm tree, and winter rain never extinguishes the roaring Altar woodpile (*Yoma* 21b); (2) Pilgrims stand packed shoulder-to-shoulder, yet when they prostrate *“omdim tzefufim u’mishtachavim revachim”*, four amos of open space appear around every person so no one overhears his neighbor’s confession (*Yoma* 21a); (3) No fly is ever seen in *Beis HaMitbachayim* and sacrificial meat never spoils (*Avos* 5:5); (4) Daily miracles extend from the Sanctuary across Jerusalem, where no one ever said *"The place is too cramped for me to lodge in Jerusalem"* (*Rambam on Avos* 5:5).

#### Rank #43 — Choni HaMe’agel & the *Mishnah Ta’anis* Rain Prayer `[IMPLEMENTED — Pass #108]`
- **StoryId:** `choni_hameagel_rain`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Ta’anis* 3:8 · *Ta’anis* 23a
- **3D Location:** Open outer *Har HaBayis* southern esplanade overlooking the dry Judean hills, transitioning to lush rain showers & *Hallel*.
- **Storyboard (4 scenes — expanded in Pass #108 to 4 scenes):** (1) Late Adar drought grips the land as Choni draws a circle (*ugah*) on the flagstone and pleads calmly like a cherished child before his Father (*k’ven ha’mischatei al aviv*); (2) Asking neither for meager drops nor violent torrents, Choni prays for *gishmei ratzon, berachah u’nedavah* — rains of goodwill, blessing, and generosity; (3) When the valleys overflow and Jerusalemites ascend to *Har HaBayis*, Choni requests a *par hoda’ah* (thanksgiving bull), teaching we do not pray away an excess of blessing while still praying for measured mercy; (4) Shimon ben Shetach’s famous tribute (*Mishlei* 23:25) crowns the sunlit hills as clouds part over thriving fields.

#### Rank #44 — The *Chashmonaim* & the *B’nei* Altar *Beis HaMoked* Dedication Feast `[IMPLEMENTED — Pass #108]`
- **StoryId:** `chashmonaim_altar_stones`
- **Era:** `bayis_sheni_ezra`
- **Primary Citations:** *Mishnah Middos* 1:6, 3:4 · *Avodah Zarah* 52b · *Megillas Ta’anis* (23 Cheshvan) · *Rambam, Beis HaBechirah* 1:14–17
- **3D Location:** *Beis HaMoked* northeast chamber (*Middos* 1:6) & newly quarried whole-stone *Mizbeach HaOlah*.
- **Storyboard (4 scenes — expanded in Pass #108 to 4 scenes):** *(Distinct from `chanukah_menorah`, focusing strictly on halachic altar sanctity!)* (1) Halachic council in the *Azarah* cites *“u’va’u vah paritzim v’chileluha”* (*Avodah Zarah* 52b), deciding neither to reuse nor destroy the defiled Altar stones, but to store them in honored *genizah* inside the northeast chamber of *Beis HaMoked* (*Middos* 1:6); (2) Virgin whole stones (*avanim sheleimos*) unscarred by iron rise course by course into a brand-new 32 × 32 *Mizbeach* (*Middos* 3:4; *Beis HaBechirah* 1:14–17); (3) Kohanim whitewash the Altar with lime using a linen cloth rather than an iron trowel, honoring the Altar that lengthens human life; (4) Celebrating 23 Cheshvan (*Megillas Ta’anis*) as renewed *Tamid* fires welcome pure service while the stored stones rest peacefully in *Beis HaMoked*.

#### Rank #45 — *Sha’ar Nikanor* & the *Sotah* / *Metzora* / *Yoledes* Threshold `[IMPLEMENTED — Pass #109]`
- **StoryId:** `nikanor_metzora_threshold`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Mishnah Middos* 2:5 · *Mishnah Negaim* 14:8–10 · *Sotah* 7a–8a · *Yoma* 30b · *Bamidbar* 5:16–30 · *Rambam, Mechusrei Kapparah* 1:2–4, 4:2
- **3D Location:** *Lishkas HaMetzora’im* (NW corner of *Ezras Nashim*) and the gleaming threshold of *Sha’ar Nikanor*.
- **Storyboard (4 scenes — expanded in Pass #109 to 4 scenes):** (1) On the eighth day of purification, the healed *metzora* immerses inside *Lishkas HaMetzora’im* in the northwest corner of *Ezras Nashim* (*Middos* 2:5; *Negaim* 14:8) before ascending the 15 semicircular steps with joyful humility; (2) Standing inside unconsecrated *Sha’ar Nikanor* (*Sotah* 7a; *Yoma* 30b — keeping strict *Azarah* boundary law!), he extends his right thumb, right big toe, and right ear across the threshold into the *Azarah*; (3) The officiating Kohen places *asham* blood and *log* of oil in exact halachic order (*Negaim* 14:8–10; *Rambam, Mechusrei Kapparah* 1:2–4, 4:2), completing atonement for *metzora*, *zav*, and *yoledes*; (4) Solemn contrast at the same eastern threshold where the *Sotah* stood before Hashem (*Sotah* 7a–8a; *Bamidbar* 5:16–30), restoring the healed worshiper to full fellowship as the Sanctuary’s gate calls every soul to truth and renewal.

#### Rank #46 — The *Tzitz* & *Choshen* — Kohen Gadol’s Morning Dressing `[IMPLEMENTED — Pass #109]`
- **StoryId:** `tzitz_choshen_vestments`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Shemos* 28:1–39 · *Yoma* 71b–73b · *Zevachim* 88b · *Shabbos* 63b · *Rambam, Klei HaMikdash* 8–10 (9:4)
- **3D Location:** *Lishkas HaKohen Gadol* / *Lishkas Parhedrin* inside the southern *Azarah* wall & sunlit *Ulam* steps.
- **Storyboard (4 scenes — expanded in Pass #109 to 4 scenes):** (1) *Zevachim* 88b showcase of all eight *Bigdei Kehunah* and how each atones for a distinct sin of Klal Yisrael (*kutones*, *michnasayim*, *mitznefes*, *avnet*, *choshen*, *ephod*, *me’il*, and *tzitz*); (2) Close-up of the twelve tribal gemstones of the *Choshen Mishpat* and two *Shoham* shoulder stones of the *Ephod* (*Shemos* 28:9–21; *Yoma* 73b), bearing all twelve tribes over heart and shoulders in remembrance before Hashem; (3) Sunlight catches the hammered pure-gold *Tzitz* plate across the forehead engraved *"Kodesh LaHashem"* on blue *techeiles* cords (*Shemos* 28:36–38; *Shabbos* 63b), securing Divine favor (*ratzon*); (4) Stepping onto the *Ulam* porch in the *Me’il* hem alternating golden bells and woven wool pomegranates (72 per Sages / *Rambam* 9:4, 36 per Rabbi Dosa), every bell chimes gently to announce his entry into the *Kodesh*.

#### Rank #47 — *Sefiras HaShekel* — The Half-Shekel Vault & *Terumas HaLishkah* `[IMPLEMENTED — Pass #109]`
- **StoryId:** `sefiras_hashekel_vault`
- **Era:** `bayis_sheni`
- **Primary Citations:** *Shemos* 30:15 · *Mishnah Shekalim* 1:1, 1:3, 3:1–4, 6:5 · *Rambam, Shekalim* 1:1, 2:10, 4:1
- **3D Location:** *Lishkas HaShekalim* chamber off the *Azarah*, three sealed coin baskets (*kufos*) & *Shofaros* trumpet-shaped chests around *Ezras Nashim*.
- **Storyboard (4 scenes — expanded in Pass #109 to 4 scenes):** (1) On 1 Adar messengers proclaim the half-shekel across Israel, moneychangers’ tables open on 15 Adar in the towns and 25 Adar in the Mikdash, and thirteen curved trumpet-shaped *Shofar* chests receive coins in *Ezras Nashim* (*Shekalim* 1:1, 1:3, 6:5); (2) An appointed Kohen enters *Lishkas HaShekalim* without cuffed cloak, shoes, sandals, tefillin, or amulet so no suspicion can ever arise (*“v’heiyisem neki’im meHashem u’miYisrael”*, *Shekalim* 3:2; *Rambam* 2:10); (3) Three three-*se’ah* baskets labeled *Alef–Beis–Gimmel* are drawn three times a year before Pesach, Shavuos, and Sukkos on behalf of coins already collected, coins en route, and Jews in distant lands (*Shekalim* 3:2, 3:4); (4) *“Ha’ashir lo yarbeh v’hadal lo yam’it”* (*Shemos* 30:15; *Rambam* 1:1, 4:1) — every adult Jew gives the exact same half-shekel so every Jew holds an equal share in the daily communal *Tamid* offerings.

#### Rank #48 — *Parashas HaMelech* — The Royal *Sefer Torah* Scroll `[IMPLEMENTED — Pass #109]`
- **StoryId:** `parashas_hamelech_torah`
- **Era:** `bayis_rishon`
- **Primary Citations:** *Devarim* 17:18–20 · *Melachim II* 11:14, 23:3 · *Sanhedrin* 21b–22a · *Rashi*, *Sforno* & *Radak* · *Rambam, Melachim* 3:1
- **3D Location:** Royal pillar inside *Bayis Rishon* *Ezras Kohanim* beside a scribe’s courtyard lectern.
- **Storyboard (4 scenes — expanded in Pass #109 to 4 scenes):** (1) *“Mishneh haTorah ha’zos”* (*Devarim* 17:18; *Sanhedrin* 21b): a newly crowned king writes two *Sifrei Torah* — one for his treasury and a compact scroll that goes out and comes in with him — proofread against the master scroll safeguarded in the *Azarah*; (2) Fastened respectfully upon his arm like an amulet (*Sanhedrin* 21b–22a; *Rambam, Melachim* 3:1), the compact Torah travels with him to war, judgment, and dining in honor of *“Shivisi Hashem l’negdi samid”*; (3) Daily reading (*Devarim* 17:19–20; *Rashi* & *Sforno*) instills awe of Hashem so *“his heart does not grow haughty over his brethren”*, crowning Jewish monarchy with humility; (4) Standing beside the king’s dedicated royal pillar in the First Temple courtyard (*Melachim II* 11:14, 23:3; *Rashi* & *Radak*), visibly uniting the throne of David with the Sanctuary and public devotion to Torah.

#### Rank #49 — *Shmuel* & *David* Surveying the Foundations of the Sanctuary (*Beis HaMikdash* Blueprint) `[IMPLEMENTED — Pass #110]`
- **StoryId:** `shmuel_david_blueprint`
- **Era:** `shiloh` (Ramah / *Goren* prophetic preview) → `bayis_rishon`
- **Primary Citations:** *Zevachim* 54b · *Divrei HaYamim I* 28:11–20 · *Rashi*, *Radak* & *Metzudas David*
- **3D Location:** *Har HaMoriah* high hilltop vista overlooking the Kidron and Hinnom valleys (`hideTemple: true` transitioning into transparent golden blueprint overlay of `bayis_rishon`).
- **Storyboard (4 scenes — expanded in Pass #110 to 4 scenes):** (1) Shmuel HaNavi and King David sit at Nayos b’Ramah studying *Sefer Yehoshua* and *Devarim* (*Zevachim* 54b) to identify the exact chosen site of *Har HaMoriah*; (2) David hands young Shlomo the prophetic parchment blueprints — *“ha’kol b’chsav mi’yad Hashem alai hiskil”* (*Divrei HaYamim I* 28:11–19) — detailing the *Ulam*, *Heichal*, *Devir*, and treasuries; (3) Golden wireframe outlines of the First Temple and the golden *Merkavah* of the *Keruvim* (*Divrei HaYamim I* 28:18) rise gently over the limestone hilltop; (4) David charges Shlomo: *“Chazak v’ematz va’aseh!”* (*Divrei HaYamim I* 28:20) as dawn bathes the future Sanctuary mount.

#### Rank #50 — *Ezra HaSofer*’s Public Torah Reading at the Water Gate `[IMPLEMENTED — Pass #110]`
- **StoryId:** `ezra_water_gate_torah`
- **Era:** `bayis_sheni_ezra`
- **Primary Citations:** *Nechemyah* 8:1–18 · *Megillah* 3a · *Nedarim* 37b · *Arachin* 32b · *Rashi* & *Metzudas David*
- **3D Location:** Plaza immediately outside the rebuilt *Water Gate* east of Ezra’s Second Temple wall.
- **Storyboard (4 scenes):** (1) On Rosh Hashanah morning (1 Tishrei), Ezra ascends a tall wooden tower built specifically for the gathering as every man, woman, and understanding child stands attentive in the sunlit square before the Water Gate (*Nechemyah* 8:1–4); (2) Opening the *Sefer Torah*, all the people rise together shouting *“Amen! Amen!”* as Levi’im translate and clarify every verse (*“meforash, v’som sechel, va’yavinu ba’mikra”*, *Megillah* 3a & *Nedarim* 37b); (3) Tears of awe turn to joyful celebration (*“Chedvas Hashem hi ma’uzchem!”*, *Nechemyah* 8:9–12); (4) Days later the entire plaza and Jerusalem’s rooftops and courtyards bloom with leafy *Sukkos* echoing the joy of Yehoshua bin Nun’s generation (*Nechemyah* 8:13–18; *Arachin* 32b).

#### Rank #51 — The *Nasi*’s Shabbos & Rosh Chodesh Gate Offering (*Yechezkel* 46) `[IMPLEMENTED — Pass #110]`
- **StoryId:** `nasi_shabbos_gate_yechezkel`
- **Era:** `bayis_shlishi`
- **Primary Citations:** *Yechezkel* 46:1–12 · *Menachos* 45a · *Rambam, Beis HaBechirah* 1:4 · *Rashi*, *Radak*, *Metzudos* & *Malbim*
- **3D Location:** *Bayis Shlishi* Inner Eastern Gate (`x = 53`), *Azarah* threshold facing the Altar, *Outer North/South* pilgrim flow lanes (`north → south`, `south → north`!).
- **Storyboard (4 scenes — expanded in Pass #110 to 4 scenes):** (1) On the six working days the Inner Eastern Gate stands shut; on Shabbos and Rosh Chodesh its bronze doors open smoothly from dawn until evening (*Yechezkel* 46:1–2); (2) The *Nasi* stands quietly at the inner gatepost while Kohanim offer six unblemished lambs and a ram upon the Altar, bowing humbly at the threshold (*Yechezkel* 46:2–7); (3) Festival pilgrims illustrate *Yechezkel* 46:9’s traffic ordinance: entering through the north gate they exit straight through the south, and entering south they exit north — never turning their backs hastily upon the Sanctuary; (4) Sweeping twilight view across the Third Temple courts honoring *Menachos* 45a and *Rambam, Beis HaBechirah* 1:4 — future prophetic law awaiting full elucidation by Eliyahu HaNavi and Mashiach.

#### Rank #52 — *Kibbutz Galuyos* & The Eternal *Birkas Kohanim* `[IMPLEMENTED — Pass #110]`
- **StoryId:** `kibbutz_galuyos_birkas_kohanim`
- **Era:** `bayis_shlishi`
- **Primary Citations:** *Bamidbar* 6:22–27 · *Sotah* 38a–39b · *Tamid* 7:2 · *Yeshayahu* 2:2–3, 56:7 · *Mishnah Berachos* 9:5 · *Rambam, Melachim* 11:1, 12:1–5 & *Beis HaBechirah* 7:2
- **3D Location:** Towering *Ulam* steps of *Bayis Shlishi* looking east across the packed 500×500 *Har HaBayis* courtyard filled with contemporary Klal Yisrael in all 13 Shabbat/Yom Tov dress styles (barefoot per *Berachos* 9:5!).
- **Storyboard (4 scenes):** (1) Morning families arrive from every corner of the globe (*Kibbutz Galuyos*, *Rambam, Melachim* 11:1 & 12:1–5) across the sunlit *Outer East* approaches (with real aerial Jerusalem horizon beyond); (2) *Kohanim* ascend barefoot onto the wide *Duchan* beneath the glistening golden *Ulam* facade (*Tamid* 7:2); (3) Raising hands respectfully in *Birkas Kohanim* (*Bamidbar* 6:22–27; *Sotah* 38a–39b — subtle backlit silhouette; reverent depiction), the three blessings ripple warmly over the vast courtyard as all answer *“Baruch Shem Kevod Malchuso L’Olam Va’ed”*; (4) Camera climbs steadily upward as golden dawn covers the House of Prayer for all nations (*Yeshayahu* 2:2–3, 56:7) — closing with *“Yevarechecha Hashem v’yishmerecha!”*

---

## Implementation Sequencing Recommendation

1. **Wave 1 (`[IMPLEMENTED — Pass #98]`):** Ranks **#1** (`mishkan_betzalel`), **#2** (`nadav_avihu_silence`), **#3** (`shmuel_shiloh_call`), **#4** (`rishon_shamir_build`).
2. **Wave 2 (`[IMPLEMENTED — Pass #99]`):** Ranks **#5** (`korach_censers`), **#6** (`mateh_aharon`), **#7** (`shimon_alexander`), **#8** (`chizkiyahu_sancheriv`).
3. **Wave 3 (`[IMPLEMENTED — Pass #100]`):** Ranks **#9** (`hillel_pesach_shabbos`), **#10** (`yechezkel_measuring_reed`), **#11** (`kamtza_bar_kamtza`), **#12** (`dir_haeitzim_aron`).
4. **Wave 4 (`[IMPLEMENTED — Pass #101]` — Tier-1 14/14 100% Complete!):** Ranks **#13** (`yeshayahu_heichal_vision`), **#14** (`yechezkel_healing_river`), **#15** (`shiloh_aron_capture`), **#16** (`david_nov_lechem`).
5. **Wave 5 (`[IMPLEMENTED — Pass #102]` — All 4 expanded to 4 scenes):** Ranks **#17** (`shlomo_givon_dream`), **#18** (`chizkiyahu_great_pesach`), **#19** (`uziyahu_ketores`), **#20** (`zechariah_azarah`).
6. **Wave 6 (`[IMPLEMENTED — Pass #103]` — #22 & #24 expanded to 4 scenes):** Ranks **#21** (`yoshiyahu_sefer_torah`), **#22** (`yirmiyahu_gate_sermon`), **#23** (`yechezkel_shechinah_ten_stages`), **#24** (`hillel_simchas_hashoevah`).
7. **Wave 7 (`[IMPLEMENTED — Pass #104]` — Tier-1 14/14 + Tier-2 14/14 100% Complete! #25, #26 & #27 expanded to 4 scenes):** Ranks **#25** (`bava_ben_buta_semichah`), **#26** (`yochanan_bas_kol`), **#27** (`rabbi_yishmael_lifnai`), **#28** (`yochanan_ben_zakkai_doors`).
8. **Wave 8 (`[IMPLEMENTED — Pass #105]` — Tier-3 Launch & 100% of All Mishkan & Shiloh Roadmap Stories Complete! All 4 expanded to 4 scenes):** Ranks **#29** (`eldad_meidad_elders`), **#30** (`miriam_ohel_moed`), **#31** (`tzelofchad_daughters`), **#32** (`yehoshua_shiloh_lots`).
9. **Wave 9 (`[IMPLEMENTED — Pass #106]` — 100% of ALL Mishkan, Shiloh & Bayis Rishon Tier 1–3 Stories Complete! #34, #35 & #36 expanded to 4 scenes):** Ranks **#33** (`david_aron_jerusalem`), **#34** (`terumas_hadeshen_payis`), **#35** (`helene_golden_nivreshes`), **#36** (`ben_katin_kiyor_wheel`).
10. **Wave 10 (`[IMPLEMENTED — Pass #107]` — 100% OF ALL TIER 1, TIER 2 & TIER 3 STORIES COMPLETE [40/40]! #37, #38 & #39 expanded to 4 scenes):** Ranks **#37** (`yehoshua_ben_gamla_kalpi`), **#38** (`beis_garmu_avtinas`), **#39** (`ben_kamtzar_yishmael_pabi`), **#40** (`nakdimon_twelve_cisterns`).
11. **Wave 11 (`[IMPLEMENTED — Pass #108]` — Tier-4 Launch [44/52] = 69 Stories! #41, #43 & #44 expanded to 4 scenes):** Ranks **#41** (`omer_night_harvest`), **#42** (`ten_miracles_mikdash`), **#43** (`choni_hameagel_rain`), **#44** (`chashmonaim_altar_stones`).
12. **Wave 12 (`[IMPLEMENTED — Pass #109]` — Tier-4 Continuation [48/52] = 73 Stories! 100% OF ALL BAYIS RISHON STORIES COMPLETE [11/11]! All 4 expanded to 4 scenes):** Ranks **#45** (`nikanor_metzora_threshold`), **#46** (`tzitz_choshen_vestments`), **#47** (`sefiras_hashekel_vault`), **#48** (`parashas_hamelech_torah`).
13. **Wave 13 (`[IMPLEMENTED — Pass #110]` — GRAND FINALE [52/52] = 77 Stories! ALL 52 CATALOG STORIES 100% COMPLETE! #49 & #51 expanded to 4 scenes):** Ranks **#49** (`shmuel_david_blueprint`), **#50** (`ezra_water_gate_torah`), **#51** (`nasi_shabbos_gate_yechezkel`), **#52** (`kibbutz_galuyos_birkas_kohanim`).

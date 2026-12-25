#!/usr/bin/env node
/**
 * Exhaustive offline verification suite for Track 9A:
 *   - Daf Yomi (Bavli) exact 2,711-daf cycle math & >= 21 verified anchor dates
 *   - Rambam 3-Perakim (339-day) & 1-Perek (1,017-day) exact cycle math & >= 28 verified anchor dates
 *   - Daily Chumash (Chitas) exact Orach Chaim 428:4 Parashah & 7-Aliyah math (regular + leap + Israel/Diaspora)
 *   - 100% referential integrity against live repo registries (SOURCE_ENTRIES, POI_LIST, TEMPLE_ERAS,
 *     FESTIVAL_EVENTS + stage IDs, AVODAH_SEQUENCES + stage IDs, TANACH_STORIES, SHITTAH_CONTROLS, KLI_CATEGORIES)
 *   - 100% 6-language coverage, 0 Latin [A-Za-z] in `he` and `yi`, 0 forbidden refs, 0 full Divine Names, 0 network calls
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANGS = ['en', 'he', 'yi', 'fr', 'ru', 'es'];
const HAS_LATIN = /[A-Za-z]/;
const FORBIDDEN_RE = /sefaria|septuagint|ulam_steps_10|10-step/i;
// Exclude architectural "אדני (ה)כסף" / "אדני (ה)נחושת" (Mishkan sockets) while catching any Divine Name usage.
const FULL_DIVINE_NAME_RE = /יהוה|(?<![א-ת])אלהים(?![א-ת])|(?<![א-ת])אלוהים(?![א-ת])|(?<![א-ת])אלוקים(?![א-ת])|(?<![א-ת])אדני(?![א-ת])(?!\s+(?:ה?כסף|ה?נחושת))|(?<![א-ת])אדוני(?![א-ת])|\bYahweh\b|\bJehovah\b/i;

function assertLocalizedText(obj, label) {
  assert.ok(obj && typeof obj === 'object', `Expected LocalizedText object at ${label}`);
  for (const lang of LANGS) {
    const val = obj[lang];
    assert.equal(typeof val, 'string', `Missing ${lang} string at ${label}`);
    assert.ok(val.trim().length > 0, `Empty ${lang} string at ${label}`);
    if (lang === 'he' || lang === 'yi') {
      assert.ok(
        !HAS_LATIN.test(val),
        `Latin character found in ${lang} at ${label}: ${JSON.stringify(val)}`,
      );
    }
    assert.ok(
      !FORBIDDEN_RE.test(val),
      `Forbidden reference in ${lang} at ${label}: ${JSON.stringify(val)}`,
    );
    assert.ok(
      !FULL_DIVINE_NAME_RE.test(val),
      `Unabbreviated Divine Name in ${lang} at ${label}: ${JSON.stringify(val)}`,
    );
  }
}

async function main() {
  const vite = await createServer({
    root: ROOT,
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    logLevel: 'error',
  });

  try {
    const dl = await vite.ssrLoadModule('/src/data/dailyLearning.ts');
    const { SOURCE_ENTRIES } = await vite.ssrLoadModule('/src/data/sources.ts');
    const { SOURCE_IDS } = await vite.ssrLoadModule('/src/data/sourceIds.ts');
    const { POI_LIST } = await vite.ssrLoadModule('/src/data/dimensions.ts');
    const { TEMPLE_ERAS } = await vite.ssrLoadModule('/src/data/eras.ts');
    const { FESTIVAL_EVENTS } = await vite.ssrLoadModule('/src/data/events.ts');
    const { AVODAH_SEQUENCES } = await vite.ssrLoadModule('/src/data/sequences.ts');
    const { TANACH_STORIES } = await vite.ssrLoadModule('/src/data/stories.ts');
    const { SHITTAH_CONTROLS } = await vite.ssrLoadModule('/src/data/shittos.ts');
    const { KLI_CATEGORIES } = await vite.ssrLoadModule('/src/builders/keilimInspector.ts');
    const { getWeeklyParshaSpotlight } = await vite.ssrLoadModule('/src/data/parshaLinks.ts');

    let checks = 0;
    const pass = (msg) => {
      checks += 1;
      console.log(`  [PASS] ${msg}`);
    };

    // -----------------------------------------------------------------------
    // 1. Static Source Hygiene (Offline, Pure Hebrew/Yiddish, Zero Forbidden)
    // -----------------------------------------------------------------------
    const dlSrc = fs.readFileSync(path.join(ROOT, 'src/data/dailyLearning.ts'), 'utf8');
    assert.ok(!FORBIDDEN_RE.test(dlSrc), 'Forbidden reference found in src/data/dailyLearning.ts');
    assert.ok(!FULL_DIVINE_NAME_RE.test(dlSrc), 'Unabbreviated Divine Name found in src/data/dailyLearning.ts');
    assert.ok(!/\bfetch\s*\(|XMLHttpRequest|new WebSocket|https?:\/\//.test(dlSrc), 'Runtime network call or URL found in src/data/dailyLearning.ts');
    assert.ok(!/@ts-ignore|@ts-nocheck/.test(dlSrc), '@ts-ignore/@ts-nocheck found in src/data/dailyLearning.ts');
    pass('Static hygiene: zero forbidden refs, zero full Divine Names, zero network calls, zero @ts-ignore');

    // -----------------------------------------------------------------------
    // 2. Daf Yomi Cycle Integrity & Verified Anchor Dates
    // -----------------------------------------------------------------------
    assert.equal(dl.DAF_YOMI_TRACTATES.length, 40, 'Expected 40 Bavli Daf Yomi tractates');
    const totalDafim = dl.DAF_YOMI_TRACTATES.reduce((acc, t) => acc + (t.endDaf - t.startDaf + 1), 0);
    assert.equal(totalDafim, 2711, 'Total Daf Yomi cycle must equal 2,711 dafim');

    const dafAnchors = [
      ['1923-09-11', 1, 1, 'berachos', 2],
      ['1975-06-24', 8, 1, 'berachos', 2],
      ['2020-01-05', 14, 1, 'berachos', 2],
      ['2024-02-28', 14, 1516, 'bava_kamma', 118],
      ['2024-02-29', 14, 1517, 'bava_kamma', 119],
      ['2024-03-01', 14, 1518, 'bava_metzia', 2],
      ['2025-09-16', 14, 2082, 'zevachim', 2],
      ['2026-01-13', 14, 2201, 'menachos', 2],
      ['2026-05-02', 14, 2310, 'chullin', 2],
      ['2026-09-20', 14, 2451, 'bechoros', 2],
      ['2026-11-19', 14, 2511, 'arachin', 2],
      ['2026-12-22', 14, 2544, 'temurah', 2],
      ['2026-12-25', 14, 2547, 'temurah', 5],
      ['2027-01-23', 14, 2576, 'temurah', 34],
      ['2027-01-24', 14, 2577, 'kerisus', 2],
      ['2027-02-20', 14, 2604, 'meilah', 2],
      ['2027-03-12', 14, 2624, 'meilah', 22],
      ['2027-03-13', 14, 2625, 'kinnim', 23],
      ['2027-03-15', 14, 2627, 'kinnim', 25],
      ['2027-03-16', 14, 2628, 'tamid', 26],
      ['2027-03-23', 14, 2635, 'tamid', 33],
      ['2027-03-24', 14, 2636, 'middos', 34],
      ['2027-03-27', 14, 2639, 'middos', 37],
      ['2027-03-28', 14, 2640, 'niddah', 2],
      ['2027-06-07', 14, 2711, 'niddah', 73],
      ['2027-06-08', 15, 1, 'berachos', 2],
    ];
    for (const [iso, expCycle, expDay, expTractate, expDaf] of dafAnchors) {
      const r = dl.getDafYomi(iso);
      assert.equal(r.cycle, expCycle, `Daf Yomi cycle mismatch on ${iso}`);
      assert.equal(r.dayOfCycle, expDay, `Daf Yomi dayOfCycle mismatch on ${iso}`);
      assert.equal(r.tractateId, expTractate, `Daf Yomi tractate mismatch on ${iso}: got ${r.tractateId}`);
      assert.equal(r.daf, expDaf, `Daf Yomi daf mismatch on ${iso}: got ${r.daf}`);
      assertLocalizedText(r.citation, `dafYomi(${iso}).citation`);
    }
    pass(`Daf Yomi verified across ${dafAnchors.length} historical, leap-year, Kodshim, and Siyum HaShas anchors`);

    // Verify 100% of Seder Kodshim (Temurah..Middos + Zevachim + Menachos + Bechoros + Arachin) yields highlights
    for (const [iso, tractate] of [
      ['2025-09-16', 'zevachim'],
      ['2026-01-13', 'menachos'],
      ['2026-09-20', 'bechoros'],
      ['2026-11-19', 'arachin'],
      ['2026-12-25', 'temurah'],
      ['2027-01-24', 'kerisus'],
      ['2027-02-20', 'meilah'],
      ['2027-03-13', 'kinnim'],
      ['2027-03-16', 'tamid'],
      ['2027-03-24', 'middos'],
    ]) {
      const r = dl.getDafYomi(iso);
      assert.equal(r.tractateId, tractate);
      assert.ok(r.highlight !== null, `Expected Mikdash highlight on Kodshim date ${iso} (${tractate})`);
      assert.equal(r.highlight.relevance, 'direct', `Expected direct relevance for ${tractate} on ${iso}`);
    }
    pass('Seder Kodshim Daf Yomi highlights verified as direct Beis HaMikdash deep links');

    // -----------------------------------------------------------------------
    // 3. Rambam 3-Perakim & 1-Perek Cycle Integrity & Verified Anchor Dates
    // -----------------------------------------------------------------------
    assert.equal(dl.RAMBAM_HILCHOS.length, 84, 'Expected 83 canonical Hilchos + Order of Prayer = 84 sections');
    const sum3 = dl.RAMBAM_HILCHOS.reduce((a, h) => a + h.chapters3, 0);
    const sum1 = dl.RAMBAM_HILCHOS.reduce((a, h) => a + h.chapters1, 0);
    assert.equal(sum3, 1005, 'Rambam 3-Perakim flat chapters must equal 1,005 (335 * 3)');
    assert.equal(sum1, 1005, 'Rambam 1-Perek flat chapters must equal 1,005 (1,017 - 12 intro days)');

    const rambam3Anchors = [
      ['1984-04-29', 1, 1, 'Transmission of the Oral Law 1–45'],
      ['2026-07-17', 46, 165, 'Hilchos Ma’aseh HaKorbanos 19; Hilchos Temidin u’Musafin 1–2'],
      ['2026-12-25', 46, 326, 'Hilchos Eidus 14–16'],
      ['2026-12-26', 46, 327, 'Hilchos Eidus 17–19'],
      ['2026-12-27', 46, 328, 'Hilchos Eidus 20–22'],
      ['2026-12-28', 46, 329, 'Hilchos Mamrim 1–3'],
      ['2026-12-30', 46, 331, 'Hilchos Mamrim 7; Hilchos Aveilus 1–2'],
      ['2027-01-06', 46, 338, 'Hilchos Melachim u’Milchamoseihem 7–9'],
      ['2027-01-07', 46, 339, 'Hilchos Melachim u’Milchamoseihem 10–12'],
      ['2027-01-08', 47, 1, 'Transmission of the Oral Law 1–45'],
      ['2027-01-09', 47, 2, 'Positive Mitzvos 1–248'],
      ['2027-01-10', 47, 3, 'Negative Mitzvos 1–365'],
      ['2027-01-11', 47, 4, 'Overview of Mishneh Torah Contents 1:1–14:10'],
      ['2027-01-12', 47, 5, 'Hilchos Yesodei HaTorah 1–3'],
      ['2027-01-13', 47, 6, 'Hilchos Yesodei HaTorah 4–6'],
      ['2027-02-11', 47, 35, 'Hilchos Milah 2–3; Order of Prayer 1'],
      ['2027-02-12', 47, 36, 'Order of Prayer 2–4'],
      ['2027-02-13', 47, 37, 'Order of Prayer 5; Hilchos Shabbos 1–2'],
      ['2027-02-14', 47, 38, 'Hilchos Shabbos 3–5'],
      ['2027-03-02', 47, 54, 'Hilchos Chametz u’Matzah 2–4'],
      ['2027-03-03', 47, 55, 'Hilchos Chametz u’Matzah 5–7'],
      ['2027-03-04', 47, 56, 'Hilchos Chametz u’Matzah 8; Hilchos Shofar, Sukkah v’Lulav 1–2'],
      ['2027-06-03', 47, 147, 'Hilchos Shemitah VeYovel 12–13; Hilchos Beis HaBechirah 1'],
      ['2027-06-04', 47, 148, 'Hilchos Beis HaBechirah 2–4'],
      ['2027-06-05', 47, 149, 'Hilchos Beis HaBechirah 5–7'],
      ['2027-06-06', 47, 150, 'Hilchos Beis HaBechirah 8; Hilchos Klei HaMikdash 1–2'],
      ['2027-06-07', 47, 151, 'Hilchos Klei HaMikdash 3–5'],
    ];
    for (const [iso, expCycle, expDay, expEn] of rambam3Anchors) {
      const r = dl.getRambam3(iso);
      assert.equal(r.cycle, expCycle, `Rambam 3P cycle mismatch on ${iso}`);
      assert.equal(r.dayOfCycle, expDay, `Rambam 3P dayOfCycle mismatch on ${iso}`);
      assert.equal(r.citation.en, expEn, `Rambam 3P citation mismatch on ${iso}: got ${r.citation.en}`);
      assertLocalizedText(r.citation, `rambam3(${iso}).citation`);
    }
    pass(`Rambam 3-Perakim verified across ${rambam3Anchors.length} Hebcal/Chabad anchors (Cycles 1, 46, 47)`);

    const rambam1Anchors = [
      ['1984-04-29', 1, 1, 'Transmission of the Oral Law 1–15'],
      ['2026-02-03', 16, 1, 'Transmission of the Oral Law 1–15'],
      ['2026-02-06', 16, 4, 'Positive Mitzvos 1–83'],
      ['2026-02-15', 16, 13, 'Hilchos Yesodei HaTorah 1'],
      ['2026-02-16', 16, 14, 'Hilchos Yesodei HaTorah 2'],
      ['2026-05-18', 16, 105, 'Order of Prayer 1'],
      ['2026-05-21', 16, 108, 'Order of Prayer 4–5'],
      ['2026-05-22', 16, 109, 'Hilchos Shabbos 1'],
      ['2026-07-17', 16, 165, 'Hilchos Chametz u’Matzah 8'],
      ['2026-07-18', 16, 166, 'Hilchos Chametz u’Matzah 9'],
      ['2026-07-19', 16, 167, 'Hilchos Shofar, Sukkah v’Lulav 1'],
      ['2026-12-25', 16, 326, 'Hilchos Nedarim 2'],
      ['2026-12-26', 16, 327, 'Hilchos Nedarim 3'],
      ['2026-12-27', 16, 328, 'Hilchos Nedarim 4'],
      ['2027-01-06', 16, 338, 'Hilchos Nezirus 1'],
      ['2027-01-08', 16, 340, 'Hilchos Nezirus 3'],
      ['2027-01-12', 16, 344, 'Hilchos Nezirus 7'],
      ['2027-02-13', 16, 376, 'Hilchos Terumos 1'],
      ['2027-03-24', 16, 415, 'Hilchos Ma’aser Sheni v’Neta Revai 11'],
      ['2027-06-07', 16, 490, 'Hilchos Ma’aseh HaKorbanos 16'],
    ];
    for (const [iso, expCycle, expDay, expEn] of rambam1Anchors) {
      const r = dl.getRambam1(iso);
      assert.equal(r.cycle, expCycle, `Rambam 1P cycle mismatch on ${iso}`);
      assert.equal(r.dayOfCycle, expDay, `Rambam 1P dayOfCycle mismatch on ${iso}`);
      assert.equal(r.citation.en, expEn, `Rambam 1P citation mismatch on ${iso}: got ${r.citation.en}`);
      assertLocalizedText(r.citation, `rambam1(${iso}).citation`);
    }
    pass(`Rambam 1-Perek verified across ${rambam1Anchors.length} Hebcal/Chabad anchors (Cycles 1, 16)`);

    // -----------------------------------------------------------------------
    // 4. Daily Chumash (Chitas) Exact Parashah + Aliyah & Leap/Regular Parity
    // -----------------------------------------------------------------------
    assert.equal(Object.keys(dl.CHUMASH_PARASHIYOS).length, 61, 'Expected 54 single + 7 double = 61 parashah specs');
    assert.equal(Object.keys(dl.CHUMASH_PARASHAH_FALLBACKS).length, 54, 'Expected fallbacks for all 54 single Parashiyos');

    const chumashAnchors = [
      // Today (Friday 15 Teves 5787): Parashas Vayechi, Aliyah 6 (Shishi), Bereishis 49:27-50:20
      ['2026-12-25', 'vayechi', 6, '49:27–50:20', 'chumash_vayechi_a6'],
      ['2026-12-26', 'vayechi', 7, '50:21–26', null],
      ['2026-12-27', 'shemos', 1, '1:1–17', null],
      // Non-leap 5786 combined double Parashiyos
      ['2026-03-14', 'vayakhel_pekudei', 7, '40:1–38', 'chumash_vp_a5_7'],
      ['2026-04-18', 'tazria_metzora', 7, '15:1–33', 'chumash_tm_a7'],
      ['2026-04-25', 'acharei_mos_kedoshim', 7, '20:8–27', 'chumash_amk_a4_7'],
      ['2026-05-09', 'behar_bechukosai', 7, '27:16–34', 'chumash_bb_a6_7'],
      ['2026-06-27', 'chukas_balak', 7, '23:27–25:9', null],
      ['2026-07-11', 'matos_masei', 7, '35:9–36:13', null],
      ['2026-09-05', 'nitzavim_vayeilech', 7, '31:20–30', null],
      // Simchas Torah & Tishrei edge cases across Thursday/Tuesday/Shabbos/Monday Rosh Hashanah years
      ['2024-10-12', 'vezos_haberachah', 1, '33:1–7', null],
      ['2026-09-12', 'haazinu', 7, '32:44–52', null],
      ['2026-10-04', 'vezos_haberachah', 7, '34:1–12', null],
      // Leap year 5787 separate Parashiyos & Terumah Aliyos 1-7
      ['2027-02-07', 'terumah', 1, '25:1–16', 'chumash_terumah_a1'],
      ['2027-02-08', 'terumah', 2, '25:17–30', 'chumash_terumah_a2'],
      ['2027-02-09', 'terumah', 3, '25:31–26:14', 'chumash_terumah_a3'],
      ['2027-02-10', 'terumah', 4, '26:15–30', 'chumash_terumah_a4'],
      ['2027-02-11', 'terumah', 5, '26:31–37', 'chumash_terumah_a5'],
      ['2027-02-12', 'terumah', 6, '27:1–8', 'chumash_terumah_a6'],
      ['2027-02-13', 'terumah', 7, '27:9–19', 'chumash_terumah_a7'],
      ['2027-02-20', 'tetzaveh', 7, '30:1–10', 'chumash_tetzaveh_a7'],
      ['2027-02-21', 'ki_sisa', 1, '30:11–31:17', 'chumash_ki_sisa_a1'],
      ['2027-03-06', 'vayakhel', 7, '38:1–20', 'chumash_vayakhel_a6_7'],
      ['2027-03-13', 'pekudei', 7, '40:28–38', 'chumash_pekudei_a5_7'],
      ['2027-03-14', 'vayikra', 1, '1:1–13', 'chumash_vayikra_a1'],
      ['2027-05-01', 'acharei_mos', 7, '18:22–30', null],
    ];
    for (const [iso, expParsha, expAliyah, expVerses, expHighlightId] of chumashAnchors) {
      const c = dl.getDailyChumash(iso, { israel: false });
      assert.equal(c.parshaKey, expParsha, `Chumash parsha mismatch on ${iso}: got ${c.parshaKey}`);
      assert.equal(c.aliyah, expAliyah, `Chumash aliyah mismatch on ${iso}: got ${c.aliyah}`);
      assert.equal(c.versesEn, expVerses, `Chumash verses mismatch on ${iso}: got ${c.versesEn}`);
      assert.ok(!HAS_LATIN.test(c.versesHe), `Latin char in versesHe on ${iso}: ${c.versesHe}`);
      assertLocalizedText(c.citation, `chumash(${iso}).citation`);
      assert.ok(c.highlight !== null, `Expected highlight for Chumash on ${iso}`);
      if (expHighlightId) {
        assert.equal(c.highlight.id, expHighlightId, `Expected highlight ${expHighlightId} on ${iso}, got ${c.highlight.id}`);
      }
    }
    pass(`Daily Chumash (Chitas) verified across ${chumashAnchors.length} anchors (regular 5786, leap 5787, Terumah 1-7, Simchas Torah)`);

    // Cross-check parity with parshaLinks.ts across 104 consecutive Shabbosos (2 full years, both Diaspora & Israel)
    let parityShabbosos = 0;
    for (const israel of [false, true]) {
      let cur = { year: 2026, month: 1, day: 3 }; // Saturday
      for (let w = 0; w < 104; w += 1) {
        const dt = new Date(Date.UTC(cur.year, cur.month - 1, cur.day, 12, 0, 0));
        const expected = getWeeklyParshaSpotlight(dt, { israel, rollOverAtSunset: false });
        const actual = dl.getDailyChumash(cur, { israel });
        if (!expected.isSpecialReading) {
          assert.equal(
            actual.parshaKey,
            expected.id,
            `Parashah parity mismatch on ${dl.formatCivilDateIso(cur)} (israel=${israel}): ${actual.parshaKey} vs ${expected.id}`,
          );
          assert.equal(actual.aliyah, 7, `Shabbos must be Aliyah 7 on ${dl.formatCivilDateIso(cur)}`);
          parityShabbosos += 1;
        }
        cur = dl.addCivilDays(cur, 7);
      }
    }
    pass(`100% calendar parity with parshaLinks.ts across ${parityShabbosos} regular Shabbosos (Diaspora + Israel)`);

    // -----------------------------------------------------------------------
    // 5. 100% Referential Integrity Audit Against Live Repository Registries
    // -----------------------------------------------------------------------
    const sourceEntryIds = new Set(SOURCE_ENTRIES.map((s) => s.id));
    const eraIds = new Set(Object.values(TEMPLE_ERAS).map((e) => e.id));
    const cameraIds = new Set(POI_LIST.map((p) => p.id));
    const eventStagesById = new Map(
      FESTIVAL_EVENTS.map((ev) => [ev.id, new Set((ev.stages ?? []).map((st) => st.id))]),
    );
    const seqStagesById = new Map(
      Object.entries(AVODAH_SEQUENCES).map(([id, seq]) => [id, new Set((seq.stages ?? []).map((st) => st.id))]),
    );
    const storyIds = new Set(Object.keys(TANACH_STORIES));
    const shittahKeys = new Set(SHITTAH_CONTROLS.map((c) => c.key));
    const keliIds = new Set(KLI_CATEGORIES.flatMap((cat) => cat.vessels));

    const allRuleSets = [
      ['DAF_YOMI_HIGHLIGHT_RULES', dl.DAF_YOMI_HIGHLIGHT_RULES],
      ['RAMBAM_HIGHLIGHT_RULES', dl.RAMBAM_HIGHLIGHT_RULES],
      ['CHUMASH_ALIYAH_RULES', dl.CHUMASH_ALIYAH_RULES],
      ['CHUMASH_PARASHAH_FALLBACKS', Object.values(dl.CHUMASH_PARASHAH_FALLBACKS)],
    ];

    let totalRulesAudited = 0;
    const seenRuleIds = new Set();

    for (const [setName, rules] of allRuleSets) {
      for (const rule of rules) {
        totalRulesAudited += 1;
        const label = `${setName}.${rule.id}`;
        assert.ok(!seenRuleIds.has(rule.id), `Duplicate highlight rule id: ${rule.id}`);
        seenRuleIds.add(rule.id);

        assertLocalizedText(rule.title, `${label}.title`);
        assertLocalizedText(rule.summary, `${label}.summary`);
        assert.ok(rule.relevance === 'direct' || rule.relevance === 'contextual', `Invalid relevance at ${label}`);

        const a = rule.action;
        assert.ok(eraIds.has(a.era), `Invalid era '${a.era}' at ${label}`);
        assert.ok(sourceEntryIds.has(a.sourceId), `sourceId '${a.sourceId}' missing from SOURCE_ENTRIES at ${label}`);
        assert.ok(SOURCE_IDS.has(a.sourceId), `sourceId '${a.sourceId}' missing from SOURCE_IDS at ${label}`);

        if (a.cameraPreset !== undefined) {
          assert.ok(cameraIds.has(a.cameraPreset), `Invalid cameraPreset '${a.cameraPreset}' at ${label}`);
        }
        if (a.eventId !== undefined) {
          assert.ok(eventStagesById.has(a.eventId), `Invalid eventId '${a.eventId}' at ${label}`);
          if (a.stepId !== undefined) {
            assert.ok(
              eventStagesById.get(a.eventId).has(a.stepId),
              `Invalid stepId '${a.stepId}' for event '${a.eventId}' at ${label}`,
            );
          }
        } else {
          assert.equal(a.stepId, undefined, `stepId set without eventId at ${label}`);
        }
        if (a.sequenceId !== undefined) {
          assert.ok(seqStagesById.has(a.sequenceId), `Invalid sequenceId '${a.sequenceId}' at ${label}`);
          if (a.stageId !== undefined) {
            assert.ok(
              seqStagesById.get(a.sequenceId).has(a.stageId),
              `Invalid stageId '${a.stageId}' for sequence '${a.sequenceId}' at ${label}`,
            );
          }
        } else {
          assert.equal(a.stageId, undefined, `stageId set without sequenceId at ${label}`);
        }
        if (a.storyId !== undefined) {
          assert.ok(storyIds.has(a.storyId), `Invalid storyId '${a.storyId}' at ${label}`);
        }
        if (a.keliId !== undefined) {
          assert.ok(keliIds.has(a.keliId), `Invalid keliId '${a.keliId}' at ${label}`);
        }
        assert.ok(Array.isArray(a.shittahKeys), `shittahKeys must be an array at ${label}`);
        for (const sk of a.shittahKeys) {
          assert.ok(shittahKeys.has(sk), `Invalid shittahKey '${sk}' at ${label}`);
        }
      }
    }
    pass(`100% referential integrity & 6-language purity verified across all ${totalRulesAudited} highlight rules`);

    // -----------------------------------------------------------------------
    // 6. Full-Cycle Sweep & Unified Report / Lookahead Verification
    // -----------------------------------------------------------------------
    // Audit every localized name in tractate, Rambam, Sefer, Parashah, and Aliyah tables
    for (const t of dl.DAF_YOMI_TRACTATES) assertLocalizedText(t.name, `tractate.${t.id}`);
    for (const s of dl.RAMBAM_SEFARIM) assertLocalizedText(s.name, `rambamSefer.${s.id}`);
    for (const h of dl.RAMBAM_HILCHOS) assertLocalizedText(h.name, `rambamHilchos.${h.id}`);
    for (const p of Object.values(dl.CHUMASH_PARASHIYOS)) assertLocalizedText(p.name, `parsha.${p.key}`);
    for (const [k, v] of Object.entries(dl.ALIYAH_NAMES)) assertLocalizedText(v, `aliyah.${k}`);
    for (const [k, v] of Object.entries(dl.TRACK_LABELS)) assertLocalizedText(v, `track.${k}`);
    pass('All 6-language catalog labels verified (zero Latin in he/yi)');

    // Full 1,017-day sweep verifying zero runtime exceptions and pure Hebrew/Yiddish citations on every day
    let sweepDate = { year: 2026, month: 1, day: 1 };
    for (let i = 0; i < 1017; i += 1) {
      const day = dl.getDailyLearningDay(sweepDate);
      assertLocalizedText(day.dafYomi.citation, `sweep[${i}].daf`);
      assertLocalizedText(day.rambam3.citation, `sweep[${i}].rambam3`);
      assertLocalizedText(day.rambam1.citation, `sweep[${i}].rambam1`);
      assertLocalizedText(day.chumash.citation, `sweep[${i}].chumash`);
      sweepDate = dl.addCivilDays(sweepDate, 1);
    }
    pass('1,017-day continuous multi-year sweep passed with 0 exceptions and 0 pure-Hebrew/Yiddish violations');

    // Verify unified getDailyLearningReport(date, lookaheadDays = 2) and Date/CivilDate/ISO determinism
    const repIso = dl.getDailyLearningReport('2026-12-25', 2);
    const repObj = dl.getDailyLearningReport({ year: 2026, month: 12, day: 25 }, 2);
    const repDate = dl.getDailyLearningReport(new Date(Date.UTC(2026, 11, 25, 10, 0, 0)), 2);
    assert.deepEqual(repIso, repObj, 'ISO string and CivilDate inputs must yield identical reports');
    assert.deepEqual(repIso, repDate, 'Jerusalem-time Date input must match civil date report');
    assert.equal(repIso.today.iso, '2026-12-25');
    assert.equal(repIso.upcoming.length, 2);
    assert.equal(repIso.upcoming[0].iso, '2026-12-26');
    assert.equal(repIso.upcoming[1].iso, '2026-12-27');
    assert.equal(repIso.today.highlights.length, 4, 'Expected all 4 tracks active on 2026-12-25');
    // Verify direct highlights precede contextual highlights
    let seenContextual = false;
    for (const h of repIso.today.highlights) {
      if (h.relevance === 'contextual') seenContextual = true;
      else assert.ok(!seenContextual, 'Direct highlight appeared after contextual highlight');
    }
    pass('getDailyLearningReport(2026-12-25, 2) determinism, lookahead, and highlight ordering verified');

    console.log(`\nALL ${checks} DAILY LEARNING VERIFICATION GROUPS PASSED (0 failures).`);
    console.log('\nSample Report for 2026-12-25 (+2 days lookahead):');
    for (const d of [repIso.today, ...repIso.upcoming]) {
      console.log(`  ${d.iso} (${d.hebrewDate.formatted.en}):`);
      console.log(`    Daf Yomi : ${d.dafYomi.citation.en} | ${d.dafYomi.citation.he}`);
      console.log(`    Rambam 3P: ${d.rambam3.citation.en} | ${d.rambam3.citation.he}`);
      console.log(`    Rambam 1P: ${d.rambam1.citation.en} | ${d.rambam1.citation.he}`);
      console.log(`    Chumash  : ${d.chumash.citation.en} | ${d.chumash.citation.he}`);
    }
  } finally {
    await vite.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

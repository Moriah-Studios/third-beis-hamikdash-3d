/**
 * Markup, words and search for the drawer: Torah sources, shittos, eras and the Avodah.
 * No state and no events; hud.ts owns those. Every function takes the language,
 * and in Hebrew none of them returns a Latin letter.
 */
import { CERTAINTY_META, getSourceCertainty } from '../data/certainty';
import type { CertaintyLevel } from '../data/certainty';
import { POI_LIST } from '../data/dimensions';
import { ERA_COMPARISON_ROWS, TEMPLE_ERAS, TEMPLE_ERA_MAP } from '../data/eras';
import type { EraText, TempleEraId } from '../data/eras';
import { POI_HE, UI_STRINGS, getLocalizedSource } from '../data/i18n';
import type { Lang, LocalizedSourceEntry } from '../data/i18n';
import { AVODAH_SEQUENCES } from '../data/sequences';
import type { SequenceId, SequenceStage } from '../data/sequences';
import { SHITTAH_CONTROLS, SHITTAH_PRESETS } from '../data/shittos';
import { SOURCE_CATEGORIES, SOURCE_ENTRIES, SOURCE_MAP } from '../data/sources';
import type { SourceCategory, SourceEntry, TorahCitation } from '../data/sources';

export type CategoryFilter = SourceCategory | 'all';

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

/** Words for the controls that src/data/i18n.ts does not have: [English, Hebrew]. */
const MORE_WORDS: Readonly<Record<string, readonly [string, string]>> = {
  langEn: ['EN', 'אנגלית'],
  tabTour: ['Tour', 'סיור'], tabSources: ['Sources', 'מקורות'], tabShittos: ['Shittos', 'שיטות'],
  tabEras: ['4 Eras', 'ארבע תקופות'], tabAvodah: ['Avodah', 'עבודה'],
  guide: ['Guide', 'מדריך'], guideLabel: ['Guide to the Beis HaMikdash', 'מדריך בית המקדש'],
  shittosTabHint: ['Compare opinions live in the model', 'השוואת השיטות בדגם'],
  erasTabHint: ['Mishkan, Bayis Rishon, Bayis Sheni and Bayis Shlishi', 'המשכן, בית ראשון, בית שני ובית שלישי'],
  avodahTabHint: ['Yom Kippur and the daily Tamid, stage by stage', 'יום הכיפורים וקרבן התמיד, שלב אחר שלב'],
  walk: ['Walk', 'הליכה'], walkHint: ['Walk at eye level, 1.65 m (F)', 'הליכה בגובה העיניים, 1.65 מ׳ (כ)'],
  walkAway: ['Walking is available in Bayis Shlishi', 'ההליכה אפשרית בדגם הבית השלישי'],
  walkHelp: ['Walking at eye level · W A S D or arrows to walk · drag to look · Shift faster · F to fly',
    'הליכה בגובה העיניים · חצים או המקשים ׳ ש ד ג להליכה · גררו כדי להביט סביב · מקש ההיסט להאצה · כ לריחוף'],
  movePad: ['Move', 'תנועה'],
  more: ['More controls', 'פקדים נוספים'],
  quality: ['Graphics quality', 'איכות התצוגה'],
  low: ['Low', 'נמוכה'], medium: ['Medium', 'בינונית'], high: ['High', 'גבוהה'], ultra: ['Ultra', 'עילית'],
  soundOn: ['Sound On', 'שמע פעיל'], soundOff: ['Sound Off', 'שמע כבוי'],
  soundFailed: ['Sound is not available here', 'השמע אינו זמין במכשיר זה'],
  share: ['Share Link', 'שיתוף קישור'], copied: ['Link copied', 'הקישור הועתק'],
  copyFailed: ['The link could not be copied. It is now in the address bar.', 'לא ניתן להעתיק את הקישור. הוא מופיע בשורת הכתובת.'],
  viewIn3d: ['View in 3D', 'הצגה בתלת־ממד'],
  certaintyKey: ['How certain is it?', 'מידת הוודאות'],
  erasTitle: ['Four Eras on One Ground', 'ארבע תקופות במקום אחד'],
  erasNote: ['Choose an era to see it in the model. Every era stands on the same place and to the same scale.',
    'בחרו תקופה כדי לראותה בדגם. כל התקופות מוצגות באותו מקום ובאותו קנה מידה.'],
  highlights: ['Highlights', 'עיקרי התקופה'],
  measures: ['Measures and layout', 'מידות ומבנה'],
  footprint: ['Footprint', 'שטח'], sanctuarySize: ['Sanctuary', 'המבנה'], altarSize: ['Altar', 'המזבח'],
  laver: ['Laver', 'הכיור'], aronStatus: ['Aron', 'הארון'], courtyardLayout: ['Courts', 'החצרות'],
  comparison: ['Side-by-Side Comparison', 'השוואה בין התקופות'], topic: ['Topic', 'נושא'],
  widen: ['Widen', 'הרחבה'], narrow: ['Narrow', 'צמצום'],
  avodahNote: ['Each sequence moves the camera, the light, the garments and the Kohen Gadol from stage to stage.',
    'בכל שלב משתנים המבט, התאורה, הבגדים ומקומו של הכהן הגדול.'],
  autoPlay: ['Play automatically', 'מעבר אוטומטי'], autoPause: ['Pause', 'השהיה'],
  prevStage: ['Previous stage', 'השלב הקודם'], nextStage: ['Next stage', 'השלב הבא'],
  openSources: ['Sources of this stage', 'מקורות לשלב זה'],
  feedback: ['Feedback', 'משוב'],
  feedbackHint: ['Feedback, issues & suggestions', 'משוב, תקלות והצעות'],
  reportDetail: ['Report an issue or suggestion for this detail', 'דיווח על טעות או הצעה לפרט זה'],
};

const WORDS: Readonly<Record<Lang, Readonly<Record<string, string>>>> = {
  en: { ...UI_STRINGS.en, ...Object.fromEntries(Object.entries(MORE_WORDS).map(([key, pair]) => [key, pair[0]])) },
  he: { ...UI_STRINGS.he, ...Object.fromEntries(Object.entries(MORE_WORDS).map(([key, pair]) => [key, pair[1]])) },
};
for (const [key, [, hebrew]] of Object.entries(MORE_WORDS)) {
  if (/\p{Script=Latin}/u.test(hebrew)) throw new Error(`Latin letters in the Hebrew text of "${key}"`);
}

/** A word or sentence of the interface. `{0}` and `{1}` take the values. An unknown key is a mistake in the code. */
export function t(lang: Lang, key: string, ...values: readonly (string | number)[]): string {
  const text = WORDS[lang][key];
  if (text === undefined) throw new Error(`No interface text "${key}"`);
  return values.reduce<string>((out, value, i) => out.replace(`{${i}}`, String(value)), text);
}

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** Escaped text in which each Hebrew phrase has its own font and direction. */
const mixed = (text: string): string =>
  escapeHtml(text).replace(/[֐-׿]+(?:[ ־׳״]+[֐-׿]+)*/g, (run) => `<bdi lang="he" dir="rtl">${run}</bdi>`);
/** Text in the language of the page. Hebrew text on a Hebrew page needs no marks of its own. */
const say = (lang: Lang, text: string): string => (lang === 'he' ? escapeHtml(text) : mixed(text));

/** 32 as לב. Chapters, verses and folios all stay below 400. */
const hebrewNumeral = (n: number): string => {
  const letters = (values: string, i: number): string => values[i - 1] ?? '';
  const rest = n % 100;
  const tail = rest === 15 ? 'טו' : rest === 16 ? 'טז'
    : letters('יכלמנסעפצ', Math.floor(rest / 10)) + letters('אבגדהוזחט', rest % 10);
  return letters('קרש', Math.floor(n / 100)) + tail;
};
/** "25:31–40" as it is written in Hebrew. Digits would show the range in the wrong order on a right-to-left line. */
const hebrewRef = (ref: string): string => ref
  .replace(/, (?=\d+:)/g, '; ').replace(/(\d):(?=\d)/g, '$1, ')
  .replace(/\d+/g, (n) => hebrewNumeral(Number(n)));
const reference = (lang: Lang, ref: string): string => say(lang, lang === 'he' ? hebrewRef(ref) : ref);

const counted = (lang: Lang, n: number, one: string, many: string): string => {
  if (n !== 1) return `${n} ${t(lang, many)}`;
  return lang === 'he' ? `${t(lang, one)} אחד` : `1 ${t(lang, one)}`;
};

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------

/** Lower case, without vowel points, accents or apostrophes, so "Meil" finds "Me’il". */
const fold = (text: string): string =>
  text.normalize('NFD').replace(/[̀-֑ͯ-ׇ'’‘ʼ׳״"]/g, '').toLowerCase();

const citationText = ({ work, ref, note }: TorahCitation): string => `${work} ${ref} ${note}`;
const entryText = (e: LocalizedSourceEntry): string => [
  e.title, e.dimension, e.summary, e.reconciliation, ...e.citations.map(citationText),
  ...(e.subDetails ?? []).flatMap((d) => [d.label, d.dimension, ...d.citations.map(citationText)]),
].filter(Boolean).join(' ');

/** One index for both languages, so that either kind of query works on either page. */
const INDEX: readonly { entry: SourceEntry; text: string }[] = SOURCE_ENTRIES.map((entry) => ({
  entry,
  text: fold([
    entryText(getLocalizedSource(entry.id, 'en')), entryText(getLocalizedSource(entry.id, 'he')),
    ...[...entry.citations, ...(entry.subDetails ?? []).flatMap((d) => d.citations)].map((c) => hebrewRef(c.ref)),
    ...(entry.subDetails ?? []).map((d) => d.hebrew ?? ''), t('en', entry.category), t('he', entry.category),
  ].join(' ')),
}));

/** Entries that hold every word of the query, in the order of the catalog. Matches in a title come first. */
export function findSources(query: string, category: CategoryFilter): SourceEntry[] {
  const words = fold(query).split(/\s+/).filter(Boolean);
  const found = INDEX.filter(({ entry, text }) =>
    (category === 'all' || entry.category === category) && words.every((w) => text.includes(w))).map(({ entry }) => entry);
  if (!words.length) return found;
  const inTitle = (e: SourceEntry): boolean => words.every((w) => fold(`${e.titleEn} ${e.titleHe}`).includes(w));
  return [...found.filter(inTitle), ...found.filter((e) => !inTitle(e))];
}

// ---------------------------------------------------------------------------
// Torah sources
// ---------------------------------------------------------------------------

export const categoryPills = (lang: Lang, chosen: CategoryFilter): string => {
  const pill = (id: CategoryFilter, count: number): string =>
    `<button type="button" data-category="${id}" aria-pressed="${id === chosen}">${escapeHtml(t(lang, id))} <span>${count}</span></button>`;
  return pill('all', SOURCE_ENTRIES.length)
    + SOURCE_CATEGORIES.map(({ id }) => pill(id, SOURCE_ENTRIES.filter((e) => e.category === id).length)).join('');
};

const dot = (level: CertaintyLevel): string => `<i class="src-dot" style="--certainty:${CERTAINTY_META[level].color}"></i>`;

/** The meaning of the four coloured dots. */
export const certaintyKey = (lang: Lang): string => (Object.keys(CERTAINTY_META) as CertaintyLevel[]).map((level) => {
  const { label, description } = CERTAINTY_META[level][lang];
  return `<li title="${escapeHtml(description)}">${dot(level)}${escapeHtml(label)}</li>`;
}).join('');

export function sourceRows(entries: readonly SourceEntry[], lang: Lang): string {
  return entries.map((e) => {
    const { level, [lang]: certainty } = getSourceCertainty(e.id);
    return `
    <li>
      <button type="button" class="src-row" data-source="${e.id}">
        ${lang === 'en' ? `<span class="src-row-en">${mixed(e.titleEn)}</span>` : ''}
        <span class="src-row-he" lang="he" dir="rtl">${escapeHtml(e.titleHe)}</span>
        <span class="src-row-meta"><span class="src-row-certainty" title="${escapeHtml(certainty.reason)}">${dot(level)}${escapeHtml(certainty.label)}</span>
          · ${escapeHtml(t(lang, e.category))} · ${counted(lang, e.citations.length, 'source', 'sourcePlural')}${
          e.subDetails ? ` · ${counted(lang, e.subDetails.length, 'detail', 'details')}` : ''}</span>
      </button>
    </li>`;
  }).join('');
}

const citations = (list: readonly TorahCitation[], lang: Lang): string => `
  <ul class="src-citations">${list.map((c) => `
    <li>
      <p class="src-work">${say(lang, c.work)} <span class="src-ref">${reference(lang, c.ref)}</span></p>
      <p class="src-note">${say(lang, c.note)}</p>
    </li>`).join('')}
  </ul>`;

/** More cards than this start closed, so that the list can be read at a glance. */
const OPEN_CARDS = 4;

export function sourceDetail(e: SourceEntry, lang: Lang): string {
  const text = getLocalizedSource(e.id, lang);
  const { level, [lang]: certainty } = getSourceCertainty(e.id);
  const details = text.subDetails ?? [];
  const subDetail = (d: (typeof details)[number], i: number): string => {
    const hebrew = lang === 'en' ? e.subDetails![i]!.hebrew : undefined;
    return `
  <details class="src-sub"${details.length <= OPEN_CARDS ? ' open' : ''}>
    <summary>
      <span class="src-sub-label">${say(lang, d.label)}</span>
      ${hebrew ? `<span class="src-sub-he" lang="he" dir="rtl">${escapeHtml(hebrew)}</span>` : ''}
      ${d.dimension ? `<span class="src-sub-dim">${say(lang, d.dimension)}</span>` : ''}
    </summary>
    ${citations(d.citations, lang)}
  </details>`;
  };
  return `
    <p class="src-badge">${escapeHtml(t(lang, e.category))}${lang === 'en' ? ` <span lang="he" dir="rtl">${t('he', e.category)}</span>` : ''}</p>
    <h3 class="src-title" tabindex="-1">
      <span class="src-title-he" lang="he" dir="rtl">${escapeHtml(e.titleHe)}</span>
      ${lang === 'en' ? `<span class="src-title-en">${mixed(e.titleEn)}</span>` : ''}
    </h3>
    <p class="src-certainty" data-certainty="${level}" style="--certainty:${CERTAINTY_META[level].color}" title="${escapeHtml(CERTAINTY_META[level][lang].description)}">
      <strong>${escapeHtml(certainty.label)}</strong> ${say(lang, certainty.reason)}
    </p>
    ${text.dimension ? `<p class="src-dim"><span>${t(lang, 'dimensions')}</span> ${say(lang, text.dimension)}</p>` : ''}
    <p class="src-summary">${say(lang, text.summary)}</p>
    ${e.focusAmos || e.poiId ? `<button type="button" class="hud-button hud-button-gold src-fly" data-fly="${e.id}">${t(lang, 'flyToDetail')}</button>` : ''}
    <section>
      <h4>${t(lang, 'primarySources')}</h4>
      ${citations(text.citations, lang)}
    </section>
    ${details.length ? `
    <section>
      <div class="src-section-head">
        <h4>${escapeHtml(t(lang, 'detailsSources'))} <span>${details.length}</span></h4>
        ${details.length > OPEN_CARDS ? `<button type="button" class="src-expand" data-expand>${t(lang, 'expandAll')}</button>` : ''}
      </div>
      ${details.map(subDetail).join('')}
    </section>` : ''}
    ${text.reconciliation ? `
    <aside class="src-callout">
      <h4>${escapeHtml(t(lang, 'reconciliation'))}</h4>
      <p>${say(lang, text.reconciliation)}</p>
    </aside>` : ''}
    <p class="src-report-row"><button type="button" class="src-report" data-report="${e.id}">${escapeHtml(t(lang, 'reportDetail'))}</button></p>`;
}

/**
 * Make the report link of a source card work. One listener on the container serves every card drawn into it.
 * `onReportDetail` gets the id of the entry and its title in the language of the page.
 */
export function bindReportLinks(
  container: HTMLElement, getLang: () => Lang, onReportDetail: ((sourceId: string, title: string) => void) | undefined, signal: AbortSignal,
): void {
  container.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('[data-report]');
    const id = button?.dataset.report;
    if (!onReportDetail || !id || !Object.hasOwn(SOURCE_MAP, id)) return;
    const entry = SOURCE_MAP[id]!;
    onReportDetail(id, getLang() === 'he' ? entry.titleHe : entry.titleEn);
  }, { signal });
}

/** The full source entry behind each point of interest of the tour. */
const POI_SOURCE = new Map(SOURCE_ENTRIES.flatMap((e) => (e.poiId ? [[e.poiId, e.id] as const] : [])));

/** The tour. `dimensions` holds the English measures by point of interest. */
export const tourRows = (lang: Lang, dimensions: Readonly<Record<string, string>>): string => POI_LIST.map((p) => {
  const he = POI_HE[p.id]!;
  const more = POI_SOURCE.get(p.id);
  const lines = lang === 'he'
    ? { dim: he.dimension, caption: he.subtitle, source: he.citation }
    : { dim: dimensions[p.id] ?? '', caption: p.caption, source: p.source };
  return `
      <li>
        <button type="button" data-poi="${p.id}">
          <span class="hud-poi-he" lang="he" dir="rtl">${lang === 'he' ? he.title : p.hebrew}</span>
          ${lang === 'en' ? `<span class="hud-poi-title">${p.title}</span>` : ''}
          <span class="hud-poi-dim">${lines.dim}</span>
          <span class="hud-poi-caption">${lines.caption}</span>
          <span class="hud-poi-source">${lines.source}</span>
        </button>
        ${more ? `<button type="button" class="src-more" data-source="${more}">${t(lang, 'viewFullSources')}</button>` : ''}
      </li>`;
}).join('');

// ---------------------------------------------------------------------------
// Shittos
// ---------------------------------------------------------------------------

/** The choice itself is marked by hud.ts, with aria-pressed. */
export const shittosPanel = (lang: Lang): string => `
  <header class="panel-head">
    <h3>${t(lang, 'shittosTitle')}</h3>
    <p>${t(lang, 'shittosNote')}</p>
  </header>
  <h4>${t(lang, 'presets')} <span class="panel-custom" data-ref="shittahCustom" hidden>${t(lang, 'custom')}</span></h4>
  <div class="choice-list">${SHITTAH_PRESETS.map(({ id, [lang]: text }) => `
    <button type="button" class="choice" data-preset="${id}" aria-pressed="false">
      <strong>${say(lang, text.name)}</strong>
      <span>${say(lang, text.summary)}</span>
      <cite>${text.citations.map((c) => say(lang, c)).join(' · ')}</cite>
    </button>`).join('')}
  </div>
  <div class="src-section-head">
    <h4>${t(lang, 'individualOptions')} <span>${SHITTAH_CONTROLS.length}</span></h4>
    <button type="button" class="src-expand" data-shittah-reset>${t(lang, 'resetDefaults')}</button>
  </div>
  ${SHITTAH_CONTROLS.map((control) => {
    const text = control[lang];
    return `
  <section class="dispute" role="group" aria-label="${escapeHtml(text.title)}">
    <div class="src-section-head">
      <h5>${say(lang, text.title)}</h5>
      <button type="button" class="hud-button hud-button-gold" data-shittah-view="${control.key}">${t(lang, 'viewIn3d')}</button>
    </div>
    <div class="choice-pair">${[text.optionA, text.optionB].map((option, i) => `
      <button type="button" class="choice" data-shittah="${control.key}" data-option="${i}" aria-pressed="false">
        <strong>${say(lang, option.label)}</strong>
        <span>${say(lang, option.description)}</span>
        <cite>${say(lang, option.citation)}</cite>
      </button>`).join('')}
    </div>
  </section>`;
  }).join('')}`;

// ---------------------------------------------------------------------------
// Four eras
// ---------------------------------------------------------------------------

const ERA_FACTS: readonly (keyof EraText & string)[] = ['footprint', 'sanctuarySize', 'altarSize', 'laver', 'aronStatus', 'courtyardLayout'];

export const erasPanel = (lang: Lang): string => `
  <header class="panel-head">
    <h3>${t(lang, 'erasTitle')}</h3>
    <p>${t(lang, 'erasNote')}</p>
  </header>
  <div class="era-cards">${TEMPLE_ERAS.map((era) => `
    <button type="button" class="choice" data-era="${era.id}" aria-pressed="false">
      <strong>${say(lang, era[lang].name)}</strong>
      <span>${say(lang, era[lang].subtitle)}</span>
    </button>`).join('')}
  </div>
  <div data-ref="eraDetail"></div>
  <section>
    <div class="src-section-head">
      <h4>${t(lang, 'comparison')} <span>${ERA_COMPARISON_ROWS.length}</span></h4>
      <button type="button" class="src-expand era-widen" data-widen>${t(lang, 'widen')}</button>
    </div>
    <div class="era-matrix" tabindex="0" role="region" aria-label="${t(lang, 'comparison')}">
      <table>
        <thead><tr><th scope="col">${t(lang, 'topic')}</th>${TEMPLE_ERAS.map((era) => `<th scope="col" data-column="${era.id}">${say(lang, era[lang].name)}</th>`).join('')}</tr></thead>
        <tbody>${ERA_COMPARISON_ROWS.map((row) => `
          <tr>
            <th scope="row">${say(lang, lang === 'he' ? row.heLabel : row.enLabel)}<small>${say(lang, row.source[lang])}</small></th>
            ${TEMPLE_ERAS.map(({ id }) => `<td data-column="${id}">${say(lang, row.values[id][lang])}</td>`).join('')}
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </section>`;

export function eraDetail(id: TempleEraId, lang: Lang): string {
  const era = TEMPLE_ERA_MAP[id];
  const text = era[lang];
  return `
    <p class="era-period">${say(lang, text.period)}</p>
    <p class="src-summary">${say(lang, text.summary)}</p>
    <h4>${t(lang, 'highlights')}</h4>
    <div class="src-pills">${era.highlights.map((h) => `<button type="button" data-highlight="${h.id}" title="${escapeHtml(h[lang].detail)}">${say(lang, h[lang].label)}</button>`).join('')}</div>
    <details class="src-sub">
      <summary><span class="src-sub-label">${t(lang, 'measures')}</span></summary>
      <dl class="era-facts">${ERA_FACTS.map((key) => `<dt>${t(lang, key)}</dt><dd>${say(lang, text[key] as string)}</dd>`).join('')}</dl>
    </details>
    <details class="src-sub">
      <summary><span class="src-sub-label">${t(lang, 'primarySources')}</span></summary>
      ${citations(text.citations, lang)}
    </details>`;
}

// ---------------------------------------------------------------------------
// The Avodah
// ---------------------------------------------------------------------------

export const avodahPanel = (lang: Lang): string => `
  <header class="panel-head">
    <h3>${t(lang, 'avodahTitle')}</h3>
    <p>${t(lang, 'avodahNote')}</p>
  </header>
  ${(Object.keys(AVODAH_SEQUENCES) as SequenceId[]).map((id) => {
    const sequence = AVODAH_SEQUENCES[id];
    const text = sequence[lang];
    return `
  <section class="sequence">
    <h4>${say(lang, text.title)}</h4>
    <p class="sequence-sub">${say(lang, text.subtitle)}</p>
    <p class="src-summary">${say(lang, text.overview)}</p>
    <button type="button" class="hud-button hud-button-gold src-fly" data-sequence="${id}">${t(lang, 'startSequence')}</button>
    <ol>${sequence.stages.map((stage, i) => `
      <li><button type="button" data-sequence="${id}" data-stage="${i}"><span>${i + 1}</span>${say(lang, stage[lang].title)}</button></li>`).join('')}
    </ol>
  </section>`;
  }).join('')}`;

/** The words of one stage, for the card over the scene. */
export function stageBody(stage: SequenceStage, lang: Lang): string {
  const text = stage[lang];
  return `
    <h2 tabindex="-1">${say(lang, text.title)}</h2>
    <p class="stage-sub">${say(lang, text.subtitle)}${text.garmentBadge ? `
      <span class="stage-garment" data-garments="${stage.sceneState.kohenGadolGarments}">${say(lang, text.garmentBadge)}</span>` : ''}</p>
    <p class="stage-narration">${say(lang, text.narration)}</p>
    <ul class="stage-citations">${text.citations.map((c) => `
      <li><b>${say(lang, c.work)}</b> <span class="src-ref">${reference(lang, c.ref)}</span> <span>${say(lang, c.note)}</span></li>`).join('')}
    </ul>`;
}

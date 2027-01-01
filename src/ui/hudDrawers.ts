/**
 * Lazy-loaded HUD drawer panels, drawer interaction handlers, mobile sheet gestures,
 * and Settings/Help modal dialogs (`AppsModal`, `WhatsNewModal`, `ShortcutsModal`, `FeedbackModal`).
 *
 * All 6 HUD drawers (Explore, Shittos, Avodah, Views, Sources, Settings) start closed on Frame 1,
 * so `hud.ts` dynamically imports this module right after Frame 1 (or immediately when any drawer,
 * source card, Shittah opinion, or `?` shortcuts modal opens, or under `?deterministic=1`).
 */
import { TEMPLE_ERA_MAP } from '../data/eras';
import type { EraCamera, TempleEraId } from '../data/eras';
import type { AweMomentId, PlaythroughMenuId, StoryId } from '../data/grandeur';
import { recordShittahExplored, recordSourceRead } from '../data/progressStore';
import type { InspectableKliId } from '../builders/keilimInspector';
import {
  FESTIVAL_IDS,
  LANG_LABELS,
  POI_HE,
  SUPPORTED_LANGS,
  UI_STRINGS,
  t as uiText,
  areHebrewSourcesLoaded,
  baseLang,
  ensureHebrewSources,
  ensureLocaleParsha,
  getLocaleAvodah,
  getLocaleChangelog,
  getLocaleContent,
  getLocaleEra,
  getLocaleEvents,
  getLocaleMisc,
  getLocaleParsha,
  getLocalePoi,
  getLocalePracticeLabel,
  getLocaleSourceTitle,
  isLang,
  isRtlLang,
  localizeEraName,
  localizeFestivalTitle,
  localizeKorbanStageTitle,
  localizeShittahControl,
  localizeShittahPreset,
} from '../data/i18n';
import type { Lang } from '../data/i18n';
import { avodahWindowForHour, formatSolarHour } from '../data/avodahSchedule';
import { saveOrShareFile } from '../platform';
import { scrollIntoLocalScrollParent } from './scrollGuard';
import type { FestivalEventId, FestivalEventSpec } from '../data/events';
import { AVODAH_REALISM_MODES, INDIVIDUAL_KORBAN_SEQUENCE_IDS, isFestivalStagedInEra, preferredEraForFestival } from '../data/sequencesMeta';
import type { AvodahRealismMode, SequenceLibrary } from '../data/sequencesMeta';
import type { AvodahSequence } from '../data/sequences';
import type { ComparisonRow } from '../data/erasProse';
import type { ChangelogEntry } from '../data/changelog';
import { ensureCertainty, getLoadedCertainty } from '../data/certaintyLevels';
import { DEFAULT_SHITTAH, SHITTAH_KEYS, changedShittahKeys, ensureShittos, getLoadedShittos } from '../data/shittahDefaults';
import type { ShittahOptions } from '../data/shittahDefaults';
import { AMAH_STANDARDS, BASE_AMAH_METERS, worldMetersToTempleAmos, type AmahStandardId } from '../data/units';
import { POI_LIST } from '../data/dimensions';
import { SOURCE_INDEX_MAP, areFullSourcesLoaded, ensureFullSources, getLoadedSources } from '../data/sourcesIndex';
import type { SourceIndexEntry } from '../data/sourcesIndex';
import type { CinematicFlythrough } from '../cinematic/flythrough';
import type { AudioBusName } from '../engine/audioEngine';
import type { BloodMode } from '../engine/bloodWasm';
import { getKedushahZone } from './minimap';
import type { FeedbackContext, FeedbackModal } from './feedbackModal';
import type { PresentDayMode } from '../builders/presentDayMount';
import {
  VISUAL_CONTEXT_LENSES, belongsTo, bindReportLinks, categoryPills, certaintyKey, comparisonTable, eraDetail, erasPanel, escapeHtml, findSources, playPanel, scopePills,
  readingHome, readingShownIn, sharedReadingView, shittosGroups, shittosPanel, sourceDetail, sourceDetailPreview, sourceRows, sourcesScaleNote, sourceTotal, t, tourRows, viewsLensesSection, viewsStructureSection,
  type CategoryFilter, type EraScope, type VisualContextLensState,
} from './sourcesView';
import { buildShittahShareUrl, buildSourceShareUrl, encodeShittah, shareItem } from './shareLink';
import { LEARNING_ENTRY } from '../data/learningEntry';
import type { LearningState } from './dailyLearningPanel';
import { holdFocus } from './heldFocus';
import type {
  DrawerTab,
  EventLibrary,
  FocusContentFn,
  GuideId,
  GuideList,
  HudActions,
  HudMode,
  Quality,
  SheetDock,
  SheetSize,
} from './hud';

const QUALITIES: readonly Quality[] = ['ultra_low', 'low', 'medium', 'high', 'ultra'];
const isFestival = (id: GuideId): id is FestivalEventId => (FESTIVAL_IDS as readonly string[]).includes(id);
const REALISM_KEYS: Readonly<Record<AvodahRealismMode, { label: string; hint: string }>> = {
  classroom: { label: 'realismClassroom', hint: 'realismClassroomHint' },
  realistic: { label: 'realismRealistic', hint: 'realismRealisticHint' },
};
const realismToggle = (lang: Lang, place: 'settings' | 'stage'): string => {
  const w = (key: string): string => escapeHtml(t(lang, key));
  const buttons = AVODAH_REALISM_MODES.map((mode) => `<button type="button" data-realism="${mode}" aria-pressed="${mode === 'classroom'}" title="${w(REALISM_KEYS[mode].hint)}">${
    mode === 'realistic' ? '<i class="hud-realism-dot" aria-hidden="true"></i>' : ''}${w(REALISM_KEYS[mode].label)}</button>`).join('');
  return place === 'settings'
    ? `<div class="hud-realism hud-realism-settings" role="group" aria-label="${w('realismLabel')}">
      <span class="hud-realism-label">${w('realismLabel')}</span>
      <span class="hud-segment hud-realism-pill">${buttons}</span>
      <span class="hud-realism-hint" data-realism-hint>${w(REALISM_KEYS.classroom.hint)}</span>
    </div>`
    : `<div class="hud-segment hud-realism-pill hud-realism-stage" data-ref="stageRealism" role="group" aria-label="${w('realismLabel')}" hidden>${buttons}</div>`;
};
const BLOOD_MODES: readonly BloodMode[] = ['off', 'kernel', 'full'];
/** The choice of the experimental WebAssembly kernel. Hebrew and Yiddish have no Latin letter, not even in the name. */
export const BLOOD_SETTING_TEXT: Readonly<Record<Lang, Readonly<Record<BloodMode | 'label' | 'hint', string>>>> = {
  en: {
    label: 'Experimental: Blood WASM', off: 'Off', kernel: 'Kernel', full: 'Full 3D',
    hint: 'A second engine, in WebAssembly. Kernel moves the walker. Full 3D also builds the masonry of the Third Beis HaMikdash, with less detail.',
  },
  he: {
    label: 'מנוע בלאד (ניסיוני)', off: 'כבוי', kernel: 'ליבה בלבד', full: 'מלא (תלת־ממד)',
    hint: 'מנוע נוסף לניסיון. הליבה מכוונת את ההליכה. במצב מלא היא גם בונה את אבני בית המקדש השלישי, בפחות פרטים.',
  },
  yi: {
    label: 'בלאָד מאָטאָר (עקספּערימענטאַל)', off: 'אויס', kernel: 'קערן', full: 'פֿול (דרײַ־דימענסיאָנעל)',
    hint: 'אַ צווייטער מאָטאָר אויף פּרוּוו. דער קערן פֿירט דאָס גיין. אין פֿולן מצב בויט ער אויך די שטיינער פֿונעם דריטן בית המקדש, מיט ווייניקער פּרטים.',
  },
  fr: {
    label: 'Expérimental : Blood WASM', off: 'Désactivé', kernel: 'Noyau', full: '3D complète',
    hint: 'Un second moteur, en WebAssembly. Le noyau guide la marche. La 3D complète construit aussi la maçonnerie du troisième Beis HaMikdash, avec moins de détails.',
  },
  es: {
    label: 'Experimental: Blood WASM', off: 'Apagado', kernel: 'Núcleo', full: '3D completo',
    hint: 'Un segundo motor, en WebAssembly. El núcleo guía la marcha. El 3D completo también construye la mampostería del tercer Beis HaMikdash, con menos detalle.',
  },
  ru: {
    label: 'Эксперимент: Blood WASM', off: 'Выкл.', kernel: 'Ядро', full: 'Полный 3D',
    hint: 'Второй движок на WebAssembly. Ядро ведёт пешехода. Полный 3D строит ещё и каменную кладку Третьего Бейс а-Микдаш, но с меньшим числом деталей.',
  },
};
/** Hidden until the app says that it carries the kernel. */
const bloodSetting = (lang: Lang): string => {
  const text = BLOOD_SETTING_TEXT[lang];
  return `<div class="hud-realism hud-blood-setting" data-ref="bloodSetting" role="group" aria-label="${escapeHtml(text.label)}" hidden>
      <span class="hud-realism-label">${escapeHtml(text.label)}</span>
      <span class="hud-segment hud-realism-pill">${BLOOD_MODES.map((mode) =>
    `<button type="button" data-blood="${mode}" aria-pressed="${mode === 'off'}">${escapeHtml(text[mode])}</button>`).join('')}</span>
      <span class="hud-realism-hint">${escapeHtml(text.hint)}</span>
    </div>`;
};
const practiceBadge = (event: FestivalEventSpec, events: EventLibrary, lang: Lang): string =>
  `<span class="event-practice" data-practice="${event.practice}">${escapeHtml(getLocalePracticeLabel(lang, event.practice) ?? events.FESTIVAL_PRACTICE_LABELS[event.practice][baseLang(lang)])}</span>`;
const eraNote = (event: FestivalEventSpec, lang: Lang): string => {
  const eff = baseLang(lang);
  const { eraNote: note, citations } = event[eff];
  const locNote = event.era === 'bayis_shlishi' ? getLocaleEvents(lang)?.[event.id]?.eraNote : undefined;
  const sources = citations.map(({ work, ref }) => `${work} ${ref}`).join(' · ');
  return `<p class="event-note" data-practice="${event.practice}"><b>${escapeHtml(localizeEraName(lang, TEMPLE_ERA_MAP[event.era]))}</b> ${escapeHtml(locNote ?? note)}${
    sources ? ` <cite>${escapeHtml(sources)}</cite>` : ''}</p>`;
};
const yiFastStoryText = (storyId: string, timing: 'today' | 'upcoming', lang: Lang): { badge: string; cta: string; title: string } | null => {
  const fast = getLocaleContent(lang)?.fastDays[storyId];
  const misc = getLocaleMisc(lang);
  if (!fast || !misc) return null;
  const badge = timing === 'today' ? misc.fastTodayBadge : misc.fastUpcomingBadge;
  return { badge, cta: `${fast.title} · ${misc.fastWatchSuffix}`, title: fast.note };
};

type ShittosViewMode = 'presets' | 'granular';

const PEOPLE_SWITCHES = ['showKohanim', 'showOtherPeople'] as const;
/** Where the host has only the one switch of before, both show its state. */
const peopleSwitchOn = (state: HudActions['state'], key: (typeof PEOPLE_SWITCHES)[number]): boolean =>
  state[key] ?? state.showPeople ?? state.quality !== 'ultra_low';

/** Quick stops of the time slider: the middle of each window of the Avodah, in hours. */
const TIME_STOPS: readonly number[] = [6.5, 12, 15.5, 18, 21.5];
const TIME_MAX = 23.75;

/** A source card needs the full prose, the certainty badges and the words of the Shittos. */
const sourceCardsReady = (): boolean => areFullSourcesLoaded() && getLoadedCertainty() !== null && getLoadedShittos() !== null;

const SOURCE_LOAD_ERROR: Readonly<Record<Lang, { readonly msg: string; readonly retry: string }>> = {
  en: { msg: 'Could not load source details.', retry: 'Retry' },
  he: { msg: 'טעינת פרטי המקור נכשלה.', retry: 'ניסיון מחדש' },
  yi: { msg: 'מען האָט ניט געקענט לאָדן די מקור־פרטים.', retry: 'פּרובירן נאָכאַמאָל' },
  fr: { msg: 'Impossible de charger les détails de la source.', retry: 'Réessayer' },
  ru: { msg: 'Не удалось загрузить сведения об источнике.', retry: 'Повторить' },
  es: { msg: 'No se pudieron cargar los detalles de la fuente.', retry: 'Reintentar' },
};

const icon = (path: string): string =>
  `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

const DRAWER_ICONS = {
  user: icon('<circle cx="10" cy="7" r="3.2"/><path d="M3.8 17c.6-3 3.1-4.8 6.2-4.8s5.6 1.8 6.2 4.8"/>'),
  bookmark: icon('<path d="M5 3.5h10v13l-5-3-5 3z"/>'),
  vr: icon('<path d="M2 6.5Q2 5 4 5h12q2 0 2 1.5v7q0 1.5-2 1.5h-2.5L11 12.5H9L6.5 15H4q-2 0-2-1.5z"/><circle cx="6" cy="9.5" r="1.4"/><circle cx="14" cy="9.5" r="1.4"/>'),
  sound: icon('<path d="M3 8v4h3l4 3.5v-11L6 8z"/><path class="wave" d="M13 7.2a4 4 0 0 1 0 5.6M15.3 5a7 7 0 0 1 0 10"/><path class="mute" d="m13.2 8 4 4m0-4-4 4"/>'),
  feedback: icon('<path d="M4 4.5h12v8H9.2L6 15.8v-3.3H4z"/><path d="M7.2 7.6h5.6M7.2 9.9h3.4"/>'),
  share: icon('<path d="M8.4 11.6a3 3 0 0 0 4.3 0l3-3a3 3 0 0 0-4.3-4.3l-1 1M11.6 8.4a3 3 0 0 0-4.3 0l-3 3a3 3 0 0 0 4.3 4.3l1-1"/>'),
  export: icon('<path d="M10 3v9m-3.5-3.5L10 12l3.5-3.5M3.5 13v3.5h13V13"/>'),
  apps: icon('<rect x="3" y="3.5" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="3.5" width="5.5" height="5.5" rx="1"/><rect x="3" y="11" width="5.5" height="5.5" rx="1"/><path d="M14.2 11v5.5M11.5 13.8H17"/>'),
  news: icon('<path d="M10 2.8 11.8 8.2 17.2 10l-5.4 1.8L10 17.2l-1.8-5.4L2.8 10l5.4-1.8z"/>'),
  keyboard: icon('<rect x="2.2" y="5" width="15.6" height="10" rx="1.6"/><path d="M5.2 8.2h1M8 8.2h1M10.8 8.2h1M13.6 8.2h1M5.2 10.7h1M8 10.7h1M10.8 10.7h1M13.6 10.7h1M6.6 13.1h6.8"/>'),
  ruler: icon('<path d="m3 13.5 10.5-10 3.5 3.5-10.5 10z"/><path d="m6.2 10.4 1.7 1.7M8.8 7.9l1.2 1.2M11.4 5.4l1.7 1.7"/>'),
  hud: icon('<path d="M3 7V3.5h3.5M13.5 3.5H17V7M17 13v3.5h-3.5M6.5 16.5H3V13"/>'),
  close: icon('<path d="m5 5 10 10M15 5 5 15"/>'),
  next: icon('<path d="M7.5 4.5 13 10l-5.5 5.5"/>'),
};

const avodahWinLabel = (win: ReturnType<typeof avodahWindowForHour>, lang: Lang): string =>
  getLocaleMisc(lang)?.avodahWindows[win.id]?.label ?? win[baseLang(lang)].label;

/** The late-monarchy city around Bayis Rishon. `syncEra` shows it in that era only, in the settings and over the eras. */
const broadWallToggle = (lang: Lang): string => `<div class="hud-broad-wall" data-broad-wall-row hidden>
      <button type="button" class="hud-button" data-broad-wall aria-pressed="true">${escapeHtml(t(lang, 'broadWallToggle'))}</button>
      <span class="hud-realism-hint">${escapeHtml(t(lang, 'broadWallHint'))}</span>
    </div>`;

const panelHead = (lang: Lang, title: string, note: string): string => `
  <header class="panel-head">
    <h3>${escapeHtml(t(lang, title))}</h3>
    <p>${escapeHtml(t(lang, note))}</p>
  </header>`;

const stageList = (guide: AvodahSequence | FestivalEventSpec, lang: Lang): string => {
  const locAv = getLocaleAvodah(lang);
  const locEv = getLocaleEvents(lang);
  return `
      <ol>${guide.stages.map((stage, i) => {
        const locTitle = locAv?.sequences[guide.id]?.stages[stage.id]?.title
          ?? locEv?.[guide.id]?.stages[stage.id]?.title;
        const title = locTitle ?? (guide.id === 'korbanos'
          ? localizeKorbanStageTitle(lang, stage.id, stage[baseLang(lang)].title)
          : stage[baseLang(lang)].title);
        return `
        <li><button type="button" data-sequence="${guide.id}" data-stage="${i}"><span>${i + 1}</span>${escapeHtml(title)}</button></li>`;
      }).join('')}
      </ol>`;
};

/** The order of an ordinary day in the era in view, each dedicated Korban sequence, and the combined Order of the Offerings. */
const dailyPanel = (lang: Lang, era: TempleEraId, sequences: SequenceLibrary | null): string => {
  if (!sequences) return `${panelHead(lang, 'listDaily', 'dailyNote')}
  <p class="src-summary" role="status">${escapeHtml(t(lang, 'loadingEvents'))}</p>`;
  const eff = baseLang(lang);
  const { getSequenceForEra, INDIVIDUAL_KORBAN_CLASSIFICATION } = sequences;
  const tamid = getSequenceForEra('tamid', era);
  const locSeqs = getLocaleAvodah(lang)?.sequences;
  const text = tamid[eff];
  const tamidTitle = locSeqs?.tamid?.title ?? text.title;
  const tamidSub = locSeqs?.tamid?.subtitle ?? text.subtitle;
  const tamidOver = locSeqs?.tamid?.overview ?? text.overview;
  const korbanos = getSequenceForEra('korbanos', era);
  const order = korbanos[eff];
  const korbSub = locSeqs?.korbanos?.subtitle ?? order.subtitle;
  const korbOver = locSeqs?.korbanos?.overview ?? order.overview;
  const individualCards = INDIVIDUAL_KORBAN_SEQUENCE_IDS.map((id) => {
    const seq = getSequenceForEra(id, era);
    const seqText = seq[eff];
    const displayTitle = localizeKorbanStageTitle(lang, id, seqText.title);
    const cls = INDIVIDUAL_KORBAN_CLASSIFICATION[id];
    return `
  <section class="sequence sequence-korban-item">
    <h4>${escapeHtml(displayTitle)} <span class="korban-class-pill" data-classification="${cls}">${escapeHtml(t(lang, cls))}</span></h4>
    <p class="sequence-sub">${escapeHtml(seqText.subtitle)}</p>
    <button type="button" class="hud-button hud-button-gold src-fly" data-sequence="${id}">${escapeHtml(t(lang, 'startSequence'))}</button>
    <details data-sequence-list="${id}">
      <summary>${escapeHtml(t(lang, 'eventStages', seq.stages.length))}</summary>
      <p class="src-summary">${escapeHtml(seqText.overview)}</p>${stageList(seq, lang)}
    </details>
  </section>`;
  }).join('');
  return `${panelHead(lang, 'listDaily', 'dailyNote')}
  <section class="sequence">
    <h4>${escapeHtml(tamidTitle)}</h4>
    <p class="sequence-sub">${escapeHtml(tamidSub)}</p>
    <p class="src-summary">${escapeHtml(tamidOver)}</p>
    <button type="button" class="hud-button hud-button-gold src-fly" data-sequence="tamid">${escapeHtml(t(lang, 'startSequence'))}</button>
    ${stageList(tamid, lang)}
  </section>
  <section class="sequence sequence-korbanos">
    <h4>${escapeHtml(t(lang, 'korbanos'))}</h4>
    <p class="sequence-sub">${escapeHtml(korbSub)}</p>
    <p class="src-summary">${escapeHtml(t(lang, 'korbanosListNote'))}</p>
    <button type="button" class="hud-button hud-button-gold src-fly" data-sequence="korbanos">${escapeHtml(t(lang, 'startSequence'))}</button>
    <details data-sequence-list="korbanos">
      <summary>${escapeHtml(t(lang, 'eventStages', korbanos.stages.length))}</summary>
      <p class="src-summary">${escapeHtml(korbOver)}</p>${stageList(korbanos, lang)}
    </details>
  </section>
  <div class="festival-group korban-individual-group">
    <h3 class="festival-group-head">${escapeHtml(t(lang, 'korbanIndividualTitle'))}</h3>
    <p class="src-summary">${escapeHtml(t(lang, 'korbanIndividualNote'))}</p>
    ${individualCards}
  </div>`;
};

const FESTIVAL_GROUPS: readonly { readonly headingKey: string; readonly ids: readonly GuideId[] }[] = [
  {
    headingKey: 'festCatAnnual',
    ids: ['pesach', 'shalosh_regalim', 'korban_haomer', 'pesach_sheni', 'shavuos', 'tu_bav_eitzim', 'rosh_hashanah', 'yom_kippur', 'sukkos', 'shemini_atzeres', 'chanukah_kislev'],
  },
  {
    headingKey: 'festCatWeekly',
    ids: ['shabbos_lechem', 'rosh_chodesh', 'kiddush_hachodesh', 'nesachim_chosamos', 'maamad_taanis'],
  },
  {
    headingKey: 'festCatPersonal',
    ids: ['parah_adumah', 'taharas_hametzora', 'tiglachas_hanazir', 'seder_hasotah', 'mechusrei_kapparah'],
  },
  {
    headingKey: 'festCatNational',
    ids: ['hakhel', 'yovel', 'chanukas_habayis', 'shekalim_lishkah', 'arachin_bedek_habayis', 'sacred_craftsmen', 'kohen_gadol_investiture', 'sanhedrin_urim'],
  },
];

/** Yom Kippur and all 28 festivals in the era in view, grouped into 4 clear categories. */
const festivalsPanel = (lang: Lang, era: TempleEraId, events: EventLibrary | null, sequences: SequenceLibrary | null): string => {
  const eff = baseLang(lang);
  const renderCard = (id: GuideId): string => {
    const guide = isFestival(id) ? events?.getEventForEra(id, era) : sequences?.getSequenceForEra(id, era);
    if (!guide) return '';
    const text = guide[eff];
    const locEv = getLocaleEvents(lang)?.[id];
    const locSeq = id === 'yom_kippur' ? getLocaleAvodah(lang)?.sequences.yom_kippur : undefined;
    const displayTitle = id === 'yom_kippur' ? t(lang, 'yom_kippur') : (locEv?.title ?? localizeFestivalTitle(lang, id, text.title));
    const displaySub = locEv?.subtitle ?? locSeq?.subtitle ?? text.subtitle;
    const displayBadge = 'practice' in guide ? (locEv?.badge ?? guide[eff].badge) : '';
    const displayOver = locEv?.overview ?? locSeq?.overview ?? text.overview;
    const stagedHere = !isFestival(id) || isFestivalStagedInEra(id, era);
    const actionLabel = stagedHere
      ? t(lang, 'startEvent')
      : t(lang, 'viewEventInEra', t(lang, `shittosEra_${preferredEraForFestival(id, era)}`));
    return `
  <section class="sequence">
    <h4>${escapeHtml(displayTitle)}</h4>
    <p class="sequence-sub">${escapeHtml(displaySub)}</p>
    ${'practice' in guide ? `<p class="event-facts">${practiceBadge(guide, events!, lang)} <span>${escapeHtml(displayBadge)}</span></p>
    ${eraNote(guide, lang)}` : ''}
    <button type="button" class="hud-button hud-button-gold src-fly" data-sequence="${id}">${escapeHtml(actionLabel)}</button>
    <details data-festival="${id}">
      <summary>${escapeHtml(t(lang, 'eventStages', guide.stages.length))}</summary>
      <p class="src-summary">${escapeHtml(displayOver)}</p>${stageList(guide, lang)}
    </details>
  </section>`;
  };
  return `
  <header class="src-panel-head">
    <h3>${escapeHtml(t(lang, 'festivalsTitle'))}</h3>
    <p>${escapeHtml(t(lang, 'festivalsNote', FESTIVAL_IDS.length))}</p>
  </header>
  ${events && sequences ? '' : `<p class="src-summary" role="status">${escapeHtml(t(lang, 'loadingEvents'))}</p>`}
  ${FESTIVAL_GROUPS.map(({ headingKey, ids }) => {
    const cards = ids.map(renderCard).join('');
    return cards ? `
  <div class="fest-group">
    <h3 class="fest-group-title">${escapeHtml(t(lang, headingKey))}</h3>${cards}
  </div>` : '';
  }).join('')}`;
};

/** Full HTML for the 6 closed drawer bodies inserted directly inside `<aside class="hud-drawer">`. */
function drawerPanelsTemplate(lang: Lang): string {
  const w = (key: string): string => escapeHtml(t(lang, key));
  const translated = (key: string, en: string, he: string): string =>
    UI_STRINGS[baseLang(lang)][key] ? w(key) : escapeHtml(baseLang(lang) === 'he' ? he : en);
  const group = (key: string, en: string, he: string): string =>
    `<div class="hud-extras-group-label" role="heading" aria-level="2">${translated(key, en, he)}</div>`;
  const options = (values: readonly string[]): string => values.map((v) => `<option value="${v}">${w(v)}</option>`).join('');
  // A trailing parenthetical, such as the licence in "Export .glb (GPL v3)", stays on one line, so a narrow
  // button never leaves its last word and bracket alone on the second line.
  const labelText = (key: string): string => {
    const text = t(lang, key);
    const note = /^(.*\S)\s+(\([^()]+\))$/u.exec(text);
    return note ? `${escapeHtml(note[1]!)} <span class="hud-nowrap">${escapeHtml(note[2]!)}</span>` : escapeHtml(text);
  };
  const iconButton = (ref: keyof typeof DRAWER_ICONS, label: string, hint = label): string =>
    `<button type="button" class="hud-button hud-icon" data-ref="${ref}" title="${w(hint)}" aria-label="${w(label)}">${DRAWER_ICONS[ref]}<span class="hud-icon-label">${labelText(label)}</span></button>`;
  return `
  <div class="src-panel" data-panel="play" data-ref="playPanel">
    <div class="hud-study">
      <article class="hud-parsha-card" data-ref="parshaCard" hidden>
        <div class="hud-parsha-head">
          <p class="hud-parsha-eyebrow" data-ref="parshaEyebrow"></p>
          <div class="hud-parsha-loc" role="group" aria-label="${escapeHtml(getLocaleMisc(lang)?.readingSchedule ?? (isRtlLang(lang) ? 'לוח הקריאה' : 'Reading schedule'))}">
            <button type="button" data-ref="parshaDiaspora" aria-pressed="true">${escapeHtml(getLocaleMisc(lang)?.diaspora ?? (isRtlLang(lang) ? 'חו״ל' : 'Diaspora'))}</button>
            <button type="button" data-ref="parshaIsrael" aria-pressed="false">${escapeHtml(getLocaleMisc(lang)?.israel ?? (isRtlLang(lang) ? 'ארץ ישראל' : 'Israel'))}</button>
          </div>
        </div>
        <h4 class="hud-parsha-title" data-ref="parshaTitle"></h4>
        <p class="hud-parsha-summary" data-ref="parshaSummary"></p>
        <p class="hud-parsha-cite" data-ref="parshaCite"></p>
        <button type="button" class="hud-button hud-button-gold hud-parsha-cta" data-ref="spotlight" hidden></button>
      </article>
      <button type="button" class="hud-button hud-button-gold hud-story-spotlight" data-ref="storySpotlight" hidden></button>
      <button type="button" class="hud-button" data-ref="guidedTour">${w('guidedTour')}</button>
      <button type="button" class="hud-button" data-ref="listenIn" title="${w('listenInHint')}">${w('listenIn')}</button>
      <button type="button" class="hud-button" data-ref="shiur">${w('shiurBuilder')}</button>
      <button type="button" class="hud-button" data-ref="passport">${w('learningPassport')}</button>
    </div>
    ${playPanel(lang)}
    <p class="hud-related-note hud-related-play">${w('relatedProjectPrompt')} <a class="hud-related-link" href="https://nightfall-in-yericho.pages.dev/" target="_blank" rel="noopener noreferrer">${w('relatedProjectName')}</a></p>
  </div>
  <div class="tour-here" data-ref="tourHere" aria-live="polite"></div>
  <ol class="src-tour" data-ref="tour"></ol>
  <section class="src-panel" data-panel="daily" data-ref="dailyPanel" aria-label="${escapeHtml(LEARNING_ENTRY[lang][0])}"></section>
  <div class="src-catalog">
    <p class="src-scale-note" data-ref="sourceScaleNote" role="note" hidden></p>
    <div class="src-filter">
      <input type="search" data-ref="sourceSearch" placeholder="${w('searchPlaceholder')}" aria-label="${w('searchLabel')}" autocomplete="off" spellcheck="false" />
      <div class="src-pills-wrap">
        <div class="src-pills" data-ref="sourceScope" role="group" aria-label="${w('eraFilter')}"></div>
        <button type="button" class="src-pills-cue" data-ref="sourceScopeCue" data-scroll-pills="sourceScope" aria-hidden="true" tabindex="-1" hidden>${DRAWER_ICONS.next}</button>
      </div>
      <div class="src-pills-wrap">
        <div class="src-pills" data-ref="sourcePills" role="group" aria-label="${w('category')}"></div>
        <button type="button" class="src-pills-cue" data-ref="sourcePillsCue" data-scroll-pills="sourcePills" aria-hidden="true" tabindex="-1" hidden>${DRAWER_ICONS.next}</button>
      </div>
      <ul class="src-key" aria-label="${w('certaintyKey')}">${certaintyKey(lang)}</ul>
      <p class="src-count" data-ref="sourceCount" role="status"></p>
    </div>
    <ul data-ref="sourceList"></ul>
  </div>
  <div class="src-detail">
    <button type="button" class="src-back" data-ref="sourceBack"></button>
    <article data-ref="sourceDetail"></article>
  </div>
  <div class="src-panel" data-panel="shittos" data-ref="shittosPanel" data-shittos-view="presets">${shittosPanel(lang)}</div>
  <div class="src-panel" data-panel="eras">
    ${erasPanel(lang)}
  </div>
  <div class="src-panel" data-panel="views">
    ${viewsStructureSection(lang)}
    ${broadWallToggle(lang)}
    <div class="panel-group">
      <h4 class="panel-group-title">${w('viewsGroupOverlays')}</h4>
      <section class="today-card" aria-label="${w('todayTitle')}">
        <h3>${w('todayTitle')}</h3>
        <p class="hud-setting-hint">${w('todayOverlayNote')}</p>
        <div class="hud-segment" role="group" aria-label="${w('todayTitle')}">
          <button type="button" data-today="off">${w('todayOff')}</button>
          <button type="button" data-today="overlay">${w('todayOverlay')}</button>
          <button type="button" data-today="present_only">${w('todayOnly')}</button>
        </div>
        <label class="today-opacity" data-ref="opacityRow" hidden>
          ${w('todayOpacity')}
          <input data-ref="todayOpacity" type="range" min="0" max="100" step="1" />
          <span data-ref="opacityValue"></span>
        </label>
        <div class="today-landmarks">
          ${['kotel', 'even-hashtiyah', 'huldah', 'golden-gate', 'mount-comparison'].map((id) =>
            `<button class="hud-button" type="button" data-landmark="${id}">${w(id)}</button>`).join('')}
        </div>
      </section>
      <div class="views-toggle-grid views-overlay-grid">
        <button type="button" class="hud-button views-toggle-btn" data-ref="kedushah" aria-pressed="false">${w('kedushahZones')}</button>
        <button type="button" class="hud-button views-toggle-btn" data-scale-ref aria-pressed="false" title="${w('scaleRefHint')}">${w('scaleRefToggle')}</button>
        <button type="button" class="hud-button views-toggle-btn hud-text-button" data-ref="measure" aria-pressed="false" title="${w('measureHint')}">${DRAWER_ICONS.ruler}<span>${w('measureTool')}</span></button>
      </div>
    </div>
    ${viewsLensesSection(lang)}
  </div>
  <div class="src-panel" data-panel="avodah" data-ref="guided">
    <div class="hud-segment guide-lists" role="group" aria-label="${w('tabGuided')}">
      <button type="button" data-list="daily">${w('listDaily')}</button>
      <button type="button" data-list="festivals">${w('listFestivals')}</button>
    </div>
    ${realismToggle(lang, 'settings')}
    <div data-ref="avodah"></div>
    <div data-ref="festivals"></div>
  </div>
  <div class="src-panel" data-panel="settings">
    <header class="panel-head">
      <h3>${w('settingsTitle')}</h3>
      <p>${w('settingsNote')}</p>
    </header>
    <div class="hud-menu" data-ref="menu" id="hud-menu">
      <div class="hud-extras" data-ref="extras">
        <button type="button" class="hud-button hud-text-button hud-feedback" data-ref="feedback" aria-haspopup="dialog" title="${w('feedbackHint')}">${DRAWER_ICONS.feedback}<span>${w('feedback')}</span></button>
        ${group('settingsGroupView', 'Display & Lighting', 'תצוגה ותאורה')}
        <div class="hud-time" data-ref="timeBox" dir="ltr" role="group" aria-label="${w('timeOfDay')}">
          <output class="hud-time-clock" data-ref="timeClock" dir="ltr" aria-live="off">06:30</output>
          <span class="hud-time-track">
            <input type="range" class="hud-time-range" data-ref="timeSlider" min="0" max="${TIME_MAX}" step="0.25" value="6.5" aria-label="${w('timeOfDay')}" />
            <span class="hud-time-stops" role="presentation">${TIME_STOPS.map((h) => {
              const win = avodahWindowForHour(h);
              const winLabel = avodahWinLabel(win, lang);
              return `<button type="button" class="hud-time-stop" data-hour="${h}" data-clock="${formatSolarHour(h)}" style="--f:${(h / TIME_MAX).toFixed(4)}" aria-label="${formatSolarHour(h)} · ${escapeHtml(winLabel)}" title="${formatSolarHour(h)} · ${escapeHtml(winLabel)}"></button>`;
            }).join('')}</span>
          </span>
          <span class="hud-time-label" data-ref="timeLabel" dir="${isRtlLang(lang) ? 'rtl' : 'ltr'}"></span>
          <span class="hud-time-actions">
            <button type="button" class="hud-button hud-time-timelapse" data-ref="timeTimelapse" dir="${isRtlLang(lang) ? 'rtl' : 'ltr'}" aria-pressed="false" title="${w('timeTimelapseHint')}">${w('timeTimelapse')}</button>
            <button type="button" class="hud-button hud-time-live" data-ref="timeLive" dir="${isRtlLang(lang) ? 'rtl' : 'ltr'}" aria-pressed="false" title="${w('timeLiveHint')}">${w('timeLive')}</button>
          </span>
        </div>
        <label class="hud-setting-row">
          <span class="hud-setting-label">${w('langLabel')}</span>
          <select class="hud-select hud-lang-select" data-ref="langSelect" aria-label="${w('langLabel')}" title="${w('langLabel')}">
            ${SUPPORTED_LANGS.map((code) => `<option value="${code}" lang="${code}"${code === lang ? ' selected' : ''}>${escapeHtml(LANG_LABELS[code].short === LANG_LABELS[code].native ? LANG_LABELS[code].native : `${LANG_LABELS[code].short} · ${LANG_LABELS[code].native}`)}</option>`).join('')}
          </select>
        </label>
        <label class="hud-setting-row">
          <span class="hud-setting-label">${w('quality')}</span>
          <select class="hud-select hud-quality" data-ref="quality" aria-label="${w('quality')}" title="${w('quality')}">${options(QUALITIES)}</select>
        </label>
        <label class="hud-setting-row">
          <span class="hud-setting-label">${w('rendererLabel')}</span>
          <select class="hud-select hud-renderer" data-ref="renderer" aria-label="${w('rendererLabel')}" title="${w('rendererLabel')}"><option value="webgl">${w('rendererWebgl')}</option><option value="webgpu">${w('rendererWebgpu')}</option></select>
        </label>
        <p class="hud-renderer-summary" data-ref="rendererSummary" dir="ltr"></p>
        ${bloodSetting(lang)}
        <button type="button" class="hud-button" data-ref="showKohanim" aria-pressed="true">${w('showKohanimToggle')}</button>
        <button type="button" class="hud-button" data-ref="showOtherPeople" aria-pressed="true">${w('showOtherPeopleToggle')}</button>
        <button type="button" class="hud-button" data-ref="immersiveUi" aria-pressed="true">${w('immersiveUiToggle')}</button>
        ${iconButton('hud', 'hud', 'hudHint')}
        ${group('settingsGroupAudio', 'Sound & Voices', 'צליל וקולות')}
        ${iconButton('sound', 'soundOff')}
        <details class="hud-sound-dropdown" data-ref="audioDropdown">
          <summary class="hud-sound-summary" data-ref="audioDropdownSummary">
            <span class="hud-sound-summary-label" data-ref="audioDropdownLabel">${w('soundSettings')}</span>
            <svg class="hud-sound-chevron" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
          </summary>
          <div class="hud-mixer" data-ref="audioMixer" role="group" aria-label="${w('audioMixerLabel')}">
            <label class="hud-mix-row"><span>${w('audioMaster')}</span><input type="range" min="0" max="1" step="0.05" value="0.78" data-mix-bus="master" /></label>
            <label class="hud-mix-row"><span>${w('audioAmbient')}</span><input type="range" min="0" max="1" step="0.05" value="0.85" data-mix-bus="ambient" /></label>
            <label class="hud-mix-row"><span>${w('audioMusic')}</span><input type="range" min="0" max="1" step="0.05" value="0.82" data-mix-bus="music" /></label>
            <label class="hud-mix-row"><span>${w('audioSfx')}</span><input type="range" min="0" max="1" step="0.05" value="0.90" data-mix-bus="sfx" /></label>
            <label class="hud-mix-row"><span>${w('audioUi')}</span><input type="range" min="0" max="1" step="0.05" value="0.65" data-mix-bus="ui" /></label>
            <button type="button" class="hud-button hud-mix-hrtf" data-ref="audioHrtf" aria-pressed="false">${w('audioHrtf')}</button>
          </div>
        </details>
        <button type="button" class="hud-button" data-ref="overheardVoices" aria-pressed="false">${w('overheardVoicesToggle')}</button>
        <p class="hud-setting-hint">${w('overheardVoicesHint')}</p>
        <button type="button" class="hud-button" data-ref="listenInSettings">${w('listenIn')}</button>
        <p class="hud-setting-hint">${w('listenInHint')}</p>
        ${group('settingsGroupStudy', 'Study & Classroom', 'לימוד וכיתה')}
        <button type="button" class="hud-button" data-ref="classroom" aria-pressed="false">${w('classroomMode')}</button>
        <button type="button" class="hud-button" data-ref="shiurSettings">${w('shiurBuilder')}</button>
        <button type="button" class="hud-button" data-ref="passportSettings">${w('learningPassport')}</button>
        <button type="button" class="hud-button" data-ref="offlineClassroom">${w('offlineClassroomBtn')}</button>
        <button type="button" class="hud-button" data-ref="compareShittos">${escapeHtml(uiText(lang, 'compareShittos'))}</button>
        <button type="button" class="hud-button" data-ref="printSheet">${w('printSheet')}</button>
        ${group('settingsGroupTools', 'Tools & About', 'כלים ואודות')}
        ${iconButton('vr', 'vr', 'vrHint')}
        <button type="button" class="hud-button hud-text-button" data-ref="copyView" title="${w('copyViewLinkHint')}">${DRAWER_ICONS.share}<span>${w('copyViewLink')}</span></button>
        <button type="button" class="hud-button hud-text-button" data-ref="saveView" hidden>${DRAWER_ICONS.bookmark}<span>${w('saveCurrentView')}</span></button>
        <button type="button" class="hud-button hud-text-button" data-ref="settingsAccount" hidden>${DRAWER_ICONS.user}<span data-ref="settingsAccountLabel">${w('accountSignIn')}</span></button>
        ${iconButton('export', 'export', 'exportHint')}
        <button type="button" class="hud-button hud-text-button" data-ref="appsOpen" aria-haspopup="dialog" title="${w('appsVrHint')}">${DRAWER_ICONS.apps}<span>${w('appsVr')}</span></button>
        <button type="button" class="hud-button" data-ref="replayWalkthrough">${w('walkthroughReplay')}</button>
        <button type="button" class="hud-button hud-text-button" data-ref="whatsNew" aria-haspopup="dialog" title="${w('whatsNewHint')}">${DRAWER_ICONS.news}<span>${w('whatsNew')}</span></button>
        <button type="button" class="hud-button hud-text-button hud-shortcuts-btn" data-ref="shortcutsOpen" aria-haspopup="dialog" title="${w('shortcutsHint')}">${DRAWER_ICONS.keyboard}<span>${w('shortcutsTitle')}</span></button>
        <div class="hud-legal-links">
          <a class="hud-license-link" href="/terms" target="_blank" rel="noopener">${w('termsOfService')}</a>
          <span class="hud-legal-sep" aria-hidden="true">·</span>
          <a class="hud-license-link" href="/privacy" target="_blank" rel="noopener">${w('privacyPolicy')}</a>
          <span class="hud-legal-sep" aria-hidden="true">·</span>
          <a class="hud-license-link" href="/LICENSE" target="_blank" rel="noopener">${w('gplLicenseShort')}</a>
        </div>
      </div>
    </div>
  </div>`;
}

// ---------------------------------------------------------------------------
// Apps & VR, What's New, and Keyboard Shortcuts dialogs
// ---------------------------------------------------------------------------

const REPOSITORY = 'https://github.com/Moriah-Studios/third-beis-hamikdash-3d';
const RELEASES_URL = `${REPOSITORY}/releases`;
const LATEST_RELEASE = `${RELEASES_URL}/latest`;

interface AppCard {
  id: string;
  title: string;
  body: string;
  tip?: string;
  /** Technical names that cannot be translated. Shown on the English page only. */
  tags: readonly string[];
  downloadUrl: string;
  guide: string;
}

const APP_CARDS: readonly AppCard[] = [
  { id: 'quest', title: 'appsQuestTitle', body: 'appsQuestBody', tip: 'appsQuestTip', tags: ['app.mikdash', 'APK', 'OpenXR'], downloadUrl: `${LATEST_RELEASE}/download/ThirdBeisHaMikdash-MetaQuest.apk`, guide: RELEASES_URL },
  { id: 'android', title: 'appsAndroidTitle', body: 'appsAndroidBody', tags: ['app.mikdash', 'APK'], downloadUrl: `${LATEST_RELEASE}/download/ThirdBeisHaMikdash-Android.apk`, guide: RELEASES_URL },
  { id: 'desktop', title: 'appsDesktopTitle', body: 'appsDesktopBody', tags: ['Unity', 'Unreal Engine 5.4 / 5.5', 'desktop-hd'], downloadUrl: LATEST_RELEASE, guide: RELEASES_URL },
  { id: 'godot', title: 'appsGodotTitle', body: 'appsGodotBody', tags: ['Godot 4.3+', 'godot'], downloadUrl: LATEST_RELEASE, guide: RELEASES_URL },
];

const DIALOG_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]';

/** A window of the HUD. It lives in the root, over the scene, and is inert while it is closed. Its words are written when it opens. */
abstract class HudWindow {
  readonly element = document.createElement('div');
  private readonly listeners = new AbortController();
  protected lang: Lang;
  private opened = false;
  private frame = 0;

  constructor(lang: Lang, name: string) {
    this.lang = lang;
    this.element.className = `apps-modal ${name}`;
    this.element.hidden = true;
    this.element.inert = true;
    const { signal } = this.listeners;
    this.element.addEventListener('click', (event) => {
      // The backdrop is the element itself, outside of the dialog.
      if (event.target === this.element || (event.target as Element).closest('[data-apps="close"]')) this.close();
    }, { signal });
    // While the window is open it holds the keyboard: the film, the walker and the shortcuts stay out.
    window.addEventListener('keydown', (event) => {
      if (!this.opened) return;
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      } else if (event.key === 'Tab') {
        this.trap(event);
      }
    }, { signal, capture: true });
  }

  get isOpen(): boolean { return this.opened; }

  setLanguage(lang: Lang): void {
    if (lang === this.lang) return;
    this.lang = lang;
    if (this.opened) this.render();
  }

  open(): void {
    if (this.opened) return;
    this.noteOpener();
    this.opened = true;
    this.element.hidden = false;
    this.element.inert = false;
    window.cancelAnimationFrame(this.frame);
    this.frame = window.requestAnimationFrame(() => this.element.classList.add('is-open'));
    this.render();
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    window.cancelAnimationFrame(this.frame);
    this.element.classList.remove('is-open');
    this.element.hidden = true;
    this.element.inert = true;
    this.giveFocusBack();
  }

  dispose(): void {
    this.listeners.abort();
    window.cancelAnimationFrame(this.frame);
    this.element.remove();
  }

  protected noteOpener(): void {}
  protected abstract giveFocusBack(): void;
  /** The dialog, with the class `apps-dialog`. */
  protected abstract markup(w: (key: string) => string): string;

  private render(): void {
    const { lang } = this;
    this.element.lang = lang;
    this.element.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    this.element.innerHTML = this.markup((key) => escapeHtml(t(lang, key)));
    this.element.querySelector<HTMLElement>('.apps-dialog')?.focus({ preventScroll: true });
  }

  private trap(event: KeyboardEvent): void {
    const items = [...this.element.querySelectorAll<HTMLElement>(DIALOG_FOCUSABLE)];
    if (!items.length) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !this.element.contains(active))) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && (active === last || !this.element.contains(active))) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  }
}

/** The window of the native apps. */
class AppsModal extends HudWindow {
  private returnFocus: HTMLElement | null = null;

  constructor(lang: Lang, private readonly fallbackFocus: () => void) { super(lang, 'apps-native'); }

  protected override noteOpener(): void {
    const active = document.activeElement;
    this.returnFocus = active instanceof HTMLElement && active !== document.body && active.isConnected ? active : null;
  }

  protected giveFocusBack(): void {
    const back = this.returnFocus;
    this.returnFocus = null;
    if (back?.isConnected && back.getClientRects().length > 0 && !back.closest('[hidden], [inert]') && getComputedStyle(back).visibility !== 'hidden') {
      back.focus({ preventScroll: true });
    } else {
      this.fallbackFocus();
    }
  }

  protected markup(w: (key: string) => string): string {
    const { lang } = this;
    const link = (href: string): string => `href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"`;
    const cards = APP_CARDS.map((card) => `
      <li class="apps-card" data-app="${card.id}">
        <h3>${w(card.title)}</h3>
        <p>${w(card.body)}</p>
        ${card.tip ? `<p class="apps-tip">${w(card.tip)}</p>` : ''}
        ${lang === 'en' ? `<p class="apps-tags" dir="ltr">${card.tags.map((tag) => `<code>${escapeHtml(tag)}</code>`).join('')}</p>` : ''}
        <p class="apps-links">
          <a class="hud-button hud-button-gold" ${link(card.downloadUrl)}>${w('appsDownload')}</a>
          <a class="hud-button" ${link(card.guide)}>${w('appsGuide')}</a>
        </p>
      </li>`).join('');
    return `
<section class="apps-dialog" role="dialog" aria-modal="true" aria-labelledby="apps-title" aria-describedby="apps-lede" tabindex="-1">
  <header class="apps-head">
    <h2 id="apps-title">${w('appsVr')}</h2>
    <button type="button" class="hud-button hud-icon" data-apps="close" title="${w('close')}" aria-label="${w('close')}">${DRAWER_ICONS.close}</button>
  </header>
  <div class="apps-body">
    <p class="apps-lede" id="apps-lede">${w('appsLede')}</p>
    <ul class="apps-list">${cards}</ul>
    <p class="apps-foot"><a class="hud-button" ${link(RELEASES_URL)}>${w('appsReleases')}</a></p>
  </div>
</section>`;
  }
}

/** What each version added. The entries load when the window is first asked for. */
class WhatsNewModal extends HudWindow {
  constructor(lang: Lang, private readonly entries: readonly ChangelogEntry[], protected readonly giveFocusBack: () => void) {
    super(lang, 'whats-new');
  }

  protected markup(w: (key: string) => string): string {
    const { lang } = this;
    const eff = baseLang(lang);
    const version = (number: string): string => {
      const [before, after] = t(lang, 'whatsNewVersion').split('{0}');
      return `${escapeHtml(before!)}<bdi dir="ltr">${escapeHtml(number)}</bdi>${escapeHtml(after!)}`;
    };
    return `
<section class="apps-dialog" role="dialog" aria-modal="true" aria-labelledby="whats-new-title" aria-describedby="whats-new-lede" tabindex="-1">
  <header class="apps-head">
    <h2 id="whats-new-title">${w('whatsNew')}</h2>
    <button type="button" class="hud-button hud-icon" data-apps="close" title="${w('close')}" aria-label="${w('close')}">${DRAWER_ICONS.close}</button>
  </header>
  <div class="apps-body" tabindex="0" role="region" aria-labelledby="whats-new-title">
    <p class="apps-lede" id="whats-new-lede">${w('whatsNewLede')}</p>
    ${this.entries.map((entry) => {
      const locCl = getLocaleChangelog(lang, entry.version);
      const clDate = locCl?.date ?? entry.date[eff];
      const clTitle = locCl?.title ?? entry.title[eff];
      const clItems = locCl?.items ?? entry[eff];
      return `
    <article class="news-entry" data-version="${escapeHtml(entry.version)}">
      <p class="news-meta"><b>${version(entry.version)}</b> <time datetime="${escapeHtml(entry.released)}">${escapeHtml(clDate)}</time></p>
      <h3>${escapeHtml(clTitle)}</h3>
      <ul>${clItems.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>
    </article>`;
    }).join('')}
  </div>
</section>`;
  }
}

/** Keyboard shortcuts reference dialog, reusing the shared HudWindow shell. */
class ShortcutsModal extends HudWindow {
  private returnFocus: HTMLElement | null = null;

  constructor(lang: Lang, private readonly fallbackFocus: () => void) {
    super(lang, 'shortcuts-modal');
  }

  protected override noteOpener(): void {
    const active = document.activeElement;
    this.returnFocus = active instanceof HTMLElement && active !== document.body && active.isConnected ? active : null;
  }

  protected giveFocusBack(): void {
    const back = this.returnFocus;
    this.returnFocus = null;
    if (back?.isConnected && back.getClientRects().length > 0 && !back.closest('[hidden], [inert]') && getComputedStyle(back).visibility !== 'hidden') {
      back.focus({ preventScroll: true });
    } else {
      this.fallbackFocus();
    }
  }

  protected markup(w: (key: string) => string): string {
    const keycap = (label: string, ltr = true): string => `<kbd dir="${ltr ? 'ltr' : 'rtl'}">${label}</kbd>`;
    const row = (keys: string, labelKey: string): string => `<div class="sc-row"><dt dir="ltr">${keys}</dt><dd>${w(labelKey)}</dd></div>`;
    const isHe = baseLang(this.lang) === 'he';
    return `
<section class="apps-dialog" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title" aria-describedby="shortcuts-lede" tabindex="-1">
  <header class="apps-head">
    <h2 id="shortcuts-title">${w('shortcutsTitle')}</h2>
    <button type="button" class="hud-button hud-icon" data-apps="close" title="${w('close')}" aria-label="${w('close')}">${DRAWER_ICONS.close}</button>
  </header>
  <div class="apps-body" tabindex="0" role="region" aria-labelledby="shortcuts-title">
    <p class="apps-lede" id="shortcuts-lede">${w('shortcutsLede')}</p>
    <div class="sc-grid">
      <section class="sc-group">
        <h3>${w('shortcutsGroupNav')}</h3>
        <dl>
          ${row(keycap('C'), 'scCamera')}
          ${row(keycap('F'), 'scWalk')}
          ${row(`${keycap('W')}${keycap('A')}${keycap('S')}${keycap('D')}`, 'scMove')}
          ${row(`${keycap('Q')}${keycap('E')}`, 'scElev')}
          ${row(keycap(w('scKeyShift'), !isHe), 'scSprint')}
          ${row(`${keycap('←')}${keycap('→')}`, 'scSeek')}
        </dl>
      </section>
      <section class="sc-group">
        <h3>${w('shortcutsGroupPlayback')}</h3>
        <dl>
          ${row(keycap(w('scKeySpace'), !isHe), 'scPlay')}
          ${row(keycap('M'), 'scMute')}
        </dl>
      </section>
      <section class="sc-group">
        <h3>${w('shortcutsGroupModes')}</h3>
        <dl>
          ${row(keycap('I'), 'scInspector')}
          ${row(`${keycap('L')}${keycap('S')}`, 'scSources')}
          ${row(keycap('H'), 'scHud')}
        </dl>
      </section>
      <section class="sc-group">
        <h3>${w('shortcutsGroupPlaythrough')}</h3>
        <dl>
          ${row(keycap('E'), 'scInteract')}
          ${row(keycap('G'), 'scGreet')}
          ${row(keycap('B'), 'scBow')}
          ${row(keycap('R'), 'scAskWay')}
        </dl>
      </section>
      <section class="sc-group">
        <h3>${w('shortcutsGroupDialogs')}</h3>
        <dl>
          ${row(`${keycap('/')}${keycap('Ctrl+K')}`, 'scSearch')}
          ${row(keycap('?'), 'scHelp')}
          ${row(keycap(w('scKeyEsc'), !isHe), 'scClose')}
        </dl>
      </section>
    </div>
    ${isHe ? `<p class="sc-note">${w('scKeyNoteHe')}</p>` : ''}
  </div>
</section>`;
  }
}

// ---------------------------------------------------------------------------
// Host bridge & drawer controller
// ---------------------------------------------------------------------------

export interface SavedDrawerState {
  readonly wide: boolean;
  readonly query: string;
  readonly openedDetails: boolean[];
  readonly audioDropdownOpen: boolean;
}

export interface HudDrawersHost {
  readonly element: HTMLDivElement;
  readonly film: CinematicFlythrough;
  readonly actions: HudActions;
  readonly compact: MediaQueryList;
  readonly sideDock: MediaQueryList;
  /** False where the drawer stands beside the scene and cannot be dragged. */
  drawerIsSheet(): boolean;
  readonly dimensions: Readonly<Record<string, string>>;
  getDrawer(): HTMLElement;
  getSheetHandle(): HTMLElement;
  getInspectorClose(): HTMLElement;
  loadingCopy(): { loading: string; failed: string; retry: string };
  getLang(): Lang;
  getMode(): HudMode;
  isDrawerOpen(): boolean;
  getTab(): DrawerTab;
  getGuideList(): GuideList;
  setGuideList(list: GuideList): void;
  getCategory(): CategoryFilter;
  setCategory(category: CategoryFilter): void;
  getScope(): EraScope;
  setScope(scope: EraScope): void;
  getShownSource(): string | null;
  setShownSource(id: string | null): void;
  isMeasuring(): boolean;
  getSheet(): SheetSize;
  setSheet(sheet: SheetSize): void;
  getDock(): SheetDock;
  getViewer(): { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number };
  getListenersSignal(): AbortSignal;
  showTab(tab: DrawerTab): void;
  toggleTab(tab: DrawerTab): void;
  setDrawer(open: boolean, restoreFocus?: boolean): void;
  setMore(open: boolean): void;
  syncSheet(): void;
  sync(): void;
  closeOverlays(): void;
  showTip(entry: Pick<SourceIndexEntry, 'titleHe' | 'titleEn'> | null, x: number, y: number): void;
  focusVisibleOpener(launcher: HTMLElement): void;
  makeRoom(): void;
  flyTo(cam: EraCamera): void;
  flyToSource(id: string): void;
  enterEra(era: TempleEraId): void;
  setFocus(key: string, content: FocusContentFn): void;
  clearCardCache(): void;
  clearShittahFocusCard(): void;
  openSource(id: string): boolean;
  sequenceOf(id: GuideId): AvodahSequence | FestivalEventSpec;
  cycleHudMode(): void;
  toggleSound(): Promise<void>;
  copyViewLink(): Promise<void>;
  toast(message: string, forMs: number): void;
  notify(key: string): void;
}

export class HudDrawers {
  private readonly refs = new Map<string, HTMLElement>();
  private readonly written = new Map<string, unknown>();
  /** The audio mixer values last written to the sliders. */
  private readonly mixSeen = { valid: false, master: 0, ambient: 0, music: 0, sfx: 0, ui: 0, hrtf: false };
  private feedback?: FeedbackModal;
  private apps?: AppsModal;
  private whatsNew?: WhatsNewModal;
  private shortcuts?: ShortcutsModal;
  /** The controls of the other eras are unfolded. Kept while the era and the language change. */
  private otherErasOpen = false;
  /** User-selected Parsha schedule override (null = auto-detect from timezone). */
  private parshaIsrael: boolean | null = null;
  private lastPromoKey: string | null = null;
  private storyGroupUserPicked = false;
  /** The time slider is being dragged. */
  private scrubbing = false;
  private shittosViewMode: ShittosViewMode = 'presets';
  private hebrewSourcesLoading = false;
  private fullSourcesLoading = false;
  private shittosLoading: Promise<boolean> | null = null;
  private exporting = false;
  /** Ends the time in which `openShittah` holds its opinion in view. */
  private revealStop?: AbortController;
  private sourceSearchTimer = 0;
  private learningState: LearningState = {};
  private lastPillSig = '';
  private lastRevealedScopeKey = '';
  private lastRevealedCatKey = '';
  private lastTourLocSig = '';
  private lastNearbyStop = '';
  private cancelSheetDragFn?: () => void;
  /** Rows of the comparison of the eras. They load when that table is first shown. */
  private comparison: readonly ComparisonRow[] | null = null;
  private comparisonTask: Promise<void> | null = null;
  private comparisonFailed = false;

  constructor(private readonly host: HudDrawersHost) {}

  private get lang(): Lang { return this.host.getLang(); }
  private get element(): HTMLDivElement { return this.host.element; }
  private get drawer(): HTMLElement { return this.host.getDrawer(); }
  private get actions(): HudActions { return this.host.actions; }
  private get film(): CinematicFlythrough { return this.host.film; }
  private get signal(): AbortSignal { return this.host.getListenersSignal(); }

  private ref<T extends HTMLElement = HTMLElement>(name: string): T {
    return this.refs.get(name) as T;
  }

  private changed(key: string, value: unknown): boolean {
    if (this.written.get(key) === value) return false;
    this.written.set(key, value);
    return true;
  }

  private write(name: string, text: string): void {
    const node = this.ref(name);
    if (node.textContent !== text) node.textContent = text;
  }

  /** Insert the 6 drawer panel bodies into `<aside class="hud-drawer">` and bind all drawer interactions. */
  mount(): void {
    const drawer = this.drawer;
    this.refs.clear();
    this.written.clear();
    this.mixSeen.valid = false;
    this.lastPillSig = '';
    this.lastRevealedScopeKey = '';
    this.lastRevealedCatKey = '';
    this.lastTourLocSig = '';
    this.lastNearbyStop = '';
    window.clearTimeout(this.sourceSearchTimer);
    this.sourceSearchTimer = 0;

    drawer.insertAdjacentHTML('beforeend', drawerPanelsTemplate(this.lang));
    for (const node of drawer.querySelectorAll<HTMLElement>('[data-ref]')) {
      this.refs.set(node.dataset.ref!, node);
    }

    // Re-attach any modal dialogs that survive language redraws.
    if (this.feedback) {
      this.feedback.setLanguage(this.lang);
      this.element.appendChild(this.feedback.element);
    }
    for (const dialog of [this.apps, this.whatsNew, this.shortcuts]) {
      if (!dialog) continue;
      dialog.setLanguage(this.lang);
      this.element.appendChild(dialog.element);
    }

    this.syncMeasuring(this.host.isMeasuring());
    this.syncShittosView();
    this.syncSourceBack();
    this.bindAll();
    this.syncGuideList(this.host.getGuideList());
    this.sync();
  }

  captureState(): SavedDrawerState {
    return {
      wide: this.drawer.classList.contains('is-wide'),
      query: this.refs.has('sourceSearch') ? this.ref<HTMLInputElement>('sourceSearch').value : '',
      openedDetails: this.refs.has('sourceDetail')
        ? [...this.ref('sourceDetail').querySelectorAll('details')].map((card) => card.open)
        : [],
      audioDropdownOpen: this.refs.has('audioDropdown') ? this.ref<HTMLDetailsElement>('audioDropdown').open : false,
    };
  }

  /** Re-populate drawer panels after `TempleHUD.draw()` recreated the shell in a new language. */
  remount(saved: SavedDrawerState, view: string | undefined): void {
    this.mount();
    this.ref<HTMLDetailsElement>('audioDropdown').open = saved.audioDropdownOpen;
    this.ref<HTMLInputElement>('sourceSearch').value = saved.query;
    const tab = this.host.getTab();
    if (tab === 'sources') this.listSources();
    if (view === 'daily' && this.host.isDrawerOpen()) void this.loadLearning();
    if (tab === 'play') void this.loadSpotlight();
    const shownSource = this.host.getShownSource();
    if (shownSource) {
      this.renderSourceDetail(shownSource, this.lang, this.actions.state.shittah.amahStandard, saved.openedDetails);
    }
    if (view === 'shittos') void this.loadShittosPanel();
    this.syncShittosView();
    this.setWide(saved.wide);
  }

  dispose(): void {
    this.revealStop?.abort();
    this.cancelSheetDragFn?.();
    window.clearTimeout(this.sourceSearchTimer);
    this.sourceSearchTimer = 0;
    this.feedback?.dispose();
    this.apps?.dispose();
    this.whatsNew?.dispose();
    this.shortcuts?.dispose();
  }

  cancelSheetDrag(): void {
    this.cancelSheetDragFn?.();
  }

  hasOpenModal(): boolean {
    return Boolean(this.apps?.isOpen || this.whatsNew?.isOpen || this.shortcuts?.isOpen || this.feedback?.isOpen());
  }

  hasModalBlockingChrome(): boolean {
    return Boolean(this.whatsNew?.isOpen || this.shortcuts?.isOpen);
  }

  /** Dismiss any open modal window so sibling modals never stack behind a backdrop. */
  closeModals(): void {
    this.apps?.close();
    this.whatsNew?.close();
    this.shortcuts?.close();
    this.feedback?.close();
  }

  syncMeasuring(on: boolean): void {
    this.refs.get('measure')?.setAttribute('aria-pressed', String(on));
  }

  syncSourceBack(): void {
    if (!this.refs.has('sourceBack')) return;
    const tab = this.host.getTab();
    this.write('sourceBack', tab === 'daily' ? (isRtlLang(this.lang) ? '→ ' : '← ') + LEARNING_ENTRY[this.lang][0] : t(this.lang, tab === 'tour' ? 'backTour' : 'backSources'));
  }

  setWide(wide: boolean): void {
    this.drawer.classList.toggle('is-wide', wide);
    this.element.classList.toggle('has-wide-drawer', wide);
    const widen = this.drawer.querySelector('[data-widen]');
    if (widen) widen.textContent = t(this.lang, wide ? 'narrow' : 'widen');
  }

  onShowTab(tab: DrawerTab, previous?: string): void {
    if (tab === 'play') {
      void this.loadSpotlight();
      this.syncFeaturedPlay();
    }
    if (tab === 'daily') {
      if (this.host.drawerIsSheet()) {
        this.host.setSheet('tall');
        this.host.syncSheet();
      }
      const source = this.ref('dailyPanel').querySelector<HTMLButtonElement>('[data-daily-source]');
      if (previous === 'detail' && source) {
        source.focus({ preventScroll: true });
        scrollIntoLocalScrollParent(source, this.drawer, { block: 'nearest' });
      } else if (!(previous === 'daily' && this.ref('dailyPanel').querySelector('[role="tablist"]'))) {
        void this.loadLearning();
      }
    }
    if (tab === 'eras') this.loadComparison();
    if (tab === 'sources') this.listSources();
    if (tab === 'shittos') {
      void this.loadShittosPanel();
      this.syncShittosView();
    }
  }

  onDrawerOpened(): void {
    if (this.drawer.dataset.view === 'tour') {
      this.syncTourLocation();
    }
    if (this.host.getTab() === 'sources') {
      const scopeKey = `${this.lang}|${this.host.getScope()}`;
      const catKey = `${this.lang}|${this.host.getCategory()}`;
      if (scopeKey !== this.lastRevealedScopeKey) {
        this.lastRevealedScopeKey = scopeKey;
        this.revealActivePill(this.ref('sourceScope'));
      }
      if (catKey !== this.lastRevealedCatKey) {
        this.lastRevealedCatKey = catKey;
        this.revealActivePill(this.ref('sourcePills'));
      }
      this.syncPillScrollCues();
    }
  }

  onSourceCategoryChanged(): void {
    this.written.delete('sourceQuery');
    if (this.host.getTab() === 'sources') {
      this.listSources();
      if (this.host.isDrawerOpen()) {
        this.revealActivePill(this.ref('sourcePills'));
        this.syncPillScrollCues();
      }
    }
  }

  /** Render and focus a source detail card inside the open drawer. */
  openSourceDetail(id: string, focusTitle = true): void {
    const article = this.ref('sourceDetail');
    const amahStandard = this.actions.state.shittah.amahStandard;
    const era = this.actions.state.era;
    const expectedFull = sourceCardsReady() ? '1' : '0';
    if (article.dataset.sourceId !== id || article.dataset.amah !== amahStandard || article.dataset.era !== era || article.dataset.full !== expectedFull) {
      this.renderSourceDetail(id, this.lang, amahStandard);
    }
    recordSourceRead(id);
    article.parentElement!.scrollTop = 0;
    if (focusTitle) this.focusSourceCard();
  }

  /** Go to the title of the source card, if it is open. A shared link needs this once more, after the page has opened. */
  focusSourceCard(): void {
    if (!this.host.isDrawerOpen() || this.drawer.dataset.view !== 'detail') return;
    this.ref('sourceDetail').querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
  }

  backFromSource(): void {
    const from = this.host.getShownSource();
    const tab = this.host.getTab();
    this.host.showTab(tab);
    if (tab === 'daily') return;
    // Return to the row that was open, for the keyboard and for the eye.
    const row = from
      ? this.drawer.querySelector<HTMLElement>(`${tab === 'tour' ? '.src-more' : '.src-row'}[data-source="${from}"]`)
      : null;
    if (row) {
      scrollIntoLocalScrollParent(row, this.drawer, { block: 'nearest', pad: 12 });
      row.focus({ preventScroll: true });
    } else if (tab === 'sources') {
      this.ref('sourceSearch').focus({ preventScroll: true });
    } else {
      this.host.getInspectorClose().focus({ preventScroll: true });
    }
  }

  openShittah(key: keyof ShittahOptions): void {
    this.shittosViewMode = 'granular';
    if (!this.host.isDrawerOpen() || this.host.getTab() !== 'shittos') {
      if (this.host.getMode() !== 'full') return;
      this.host.showTab('shittos');
    }
    if (!getLoadedShittos()) {
      // Come back once the panel has its controls, unless the reader has moved on.
      void this.loadShittosPanel().then((ready) => {
        if (ready && this.host.isDrawerOpen() && this.host.getTab() === 'shittos') this.openShittah(key);
      });
      return;
    }
    this.syncShittosView();
    this.viewControl(key);
    // The view may be in another era, whose list puts this control at the top.
    this.host.sync();
    const choice = this.drawer.querySelector<HTMLElement>(`[data-shittah="${key}"][aria-pressed="true"]`);
    const folded = choice?.closest('details');
    if (folded) folded.open = true;
    if (choice) {
      // Cards out of view only have an estimated height (`content-visibility`). While they are drawn for the first time
      // the list grows, so the place is set again until it settles or the viewer takes over.
      const drawer = this.drawer;
      const reveal = (): void => scrollIntoLocalScrollParent(choice, drawer, { block: 'center' });
      reveal();
      if (typeof ResizeObserver !== 'undefined') {
        this.revealStop?.abort();
        const stop = this.revealStop = new AbortController();
        const settling = new ResizeObserver(reveal);
        for (let list = choice.parentElement; list && list !== drawer; list = list.parentElement) settling.observe(list);
        stop.signal.addEventListener('abort', () => settling.disconnect());
        for (const type of ['wheel', 'pointerdown', 'touchstart', 'keydown']) {
          window.addEventListener(type, () => stop.abort(), { capture: true, passive: true, signal: stop.signal });
        }
        // Counted from the next drawn frame, because the start of the app can block the page for longer than this.
        window.requestAnimationFrame(() => window.setTimeout(() => stop.abort(), 3000));
      }
      choice.focus({ preventScroll: true });
    }
  }

  /** Sync all drawer controls against current scene state. Cheap O(1) dirty-checked per frame. */
  sync(): void {
    const { lang, film } = this;
    const { state } = this.actions;
    const eraChanged = this.changed('era', state.era);
    if (eraChanged) this.syncDrawerEra();

    if (this.changed('amah', state.shittah.amahStandard)) {
      const amahStandard = state.shittah.amahStandard;
      const note = this.ref('sourceScaleNote');
      const noteHtml = sourcesScaleNote(lang, amahStandard);
      note.hidden = !noteHtml;
      note.innerHTML = noteHtml;
      this.ref('tour').innerHTML = tourRows(
        lang, this.host.dimensions, state.era, state.scaleRef, state.existingPlatform, state.matmoniyos, state.sanctuaryCutaway, state.today !== 'off', amahStandard, state.visualContext,
      );
      this.ref('eraDetail').innerHTML = eraDetail(state.era, lang, amahStandard);
      this.ref('eraDetail').dataset.amah = amahStandard;
      const shownSource = this.host.getShownSource();
      if (shownSource) {
        const detail = this.ref('sourceDetail');
        const opened = [...detail.querySelectorAll('details')].map((card) => card.open);
        this.renderSourceDetail(shownSource, lang, amahStandard, opened);
      }
    }

    if (this.changed('today', state.today)) {
      const todayActive = state.today !== 'off';
      for (const button of this.drawer.querySelectorAll<HTMLElement>('[data-today]')) {
        button.setAttribute('aria-pressed', String(button.dataset.today === state.today));
      }
      for (const button of this.drawer.querySelectorAll<HTMLElement>('[data-today-quick]')) {
        button.setAttribute('aria-pressed', String(todayActive));
        button.classList.toggle('is-active', todayActive);
      }
      this.ref('opacityRow').hidden = state.today !== 'overlay';
    }

    const opacity = Math.round(state.todayOpacity * 100);
    if (this.changed('todayOpacity', opacity)) {
      this.ref<HTMLInputElement>('todayOpacity').value = String(opacity);
      this.write('opacityValue', opacity + '%');
    }

    this.syncTime(film.solarHour);
    if (this.changed('timeLive', state.live?.following ?? false)) {
      this.ref('timeLive').setAttribute('aria-pressed', String(state.live?.following ?? false));
    }
    if (this.changed('timeTimelapse', state.timelapse ?? false)) {
      this.ref('timeTimelapse').setAttribute('aria-pressed', String(state.timelapse ?? false));
    }

    if (this.changed('poi', film.activePoi) || eraChanged) {
      for (const item of this.drawer.querySelectorAll<HTMLElement>('[data-poi]')) {
        item.classList.toggle('is-current', item.dataset.poi === film.activePoi);
      }
    }

    if (this.changed('quality', state.quality)) this.ref<HTMLSelectElement>('quality').value = state.quality;
    for (const key of PEOPLE_SWITCHES) {
      const on = peopleSwitchOn(state, key);
      if (this.changed(key, on)) this.ref(key).setAttribute('aria-pressed', String(on));
    }
    const voicesOn = state.overheardVoices ?? false;
    if (this.changed('overheardVoices', voicesOn)) {
      this.ref('overheardVoices').setAttribute('aria-pressed', String(voicesOn));
    }
    const immersiveOn = state.immersiveUi ?? true;
    if (this.changed('immersiveUi', immersiveOn)) {
      this.ref('immersiveUi').setAttribute('aria-pressed', String(immersiveOn));
    }
    const rendererMode = state.renderer ?? 'webgl';
    if (this.changed('renderer', rendererMode)) this.ref<HTMLSelectElement>('renderer').value = rendererMode;
    const rendererInfo = state.rendererSummary ?? (rendererMode === 'webgpu' ? 'WebGPU' : 'WebGL2');
    if (this.changed('rendererSummary', rendererInfo)) {
      const sumEl = this.ref('rendererSummary');
      sumEl.textContent = rendererInfo;
      sumEl.hidden = !rendererInfo;
    }

    const bloodMode = this.actions.setBloodMode ? state.bloodMode ?? 'off' : null;
    if (this.changed('bloodMode', bloodMode)) {
      this.ref('bloodSetting').hidden = bloodMode === null;
      for (const button of this.ref('bloodSetting').querySelectorAll<HTMLElement>('[data-blood]')) {
        button.setAttribute('aria-pressed', String(button.dataset.blood === bloodMode));
      }
    }

    this.syncDrawerAccount();

    if (this.changed('sound', state.sound)) {
      const sound = this.ref('sound');
      const label = t(lang, state.sound ? 'soundOn' : 'soundOff');
      sound.setAttribute('aria-pressed', String(state.sound));
      sound.setAttribute('aria-label', label);
      sound.title = label;
      sound.querySelector('.hud-icon-label')!.textContent = label;
      this.ref('audioDropdownLabel').textContent = t(lang, 'soundSettings');
    }

    const mix = state.audioMixer;
    if (mix) {
      // Compared number by number against the last values written, so this per-frame check builds no string.
      const seen = this.mixSeen;
      if (
        !seen.valid || seen.master !== mix.master || seen.ambient !== mix.ambient || seen.music !== mix.music
        || seen.sfx !== mix.sfx || seen.ui !== mix.ui || seen.hrtf !== mix.hrtf
      ) {
        seen.valid = true;
        seen.master = mix.master;
        seen.ambient = mix.ambient;
        seen.music = mix.music;
        seen.sfx = mix.sfx;
        seen.ui = mix.ui;
        seen.hrtf = mix.hrtf;
        for (const slider of this.ref('audioMixer').querySelectorAll<HTMLInputElement>('[data-mix-bus]')) {
          const bus = slider.dataset.mixBus as 'master' | AudioBusName;
          const nextVal = String(mix[bus]);
          if (slider.value !== nextVal) slider.value = nextVal;
        }
        this.ref('audioHrtf').setAttribute('aria-pressed', String(mix.hrtf));
      }
    }

    if (this.changed('scaleRef', state.scaleRef)) {
      for (const btn of this.drawer.querySelectorAll<HTMLElement>('[data-scale-ref]')) {
        btn.setAttribute('aria-pressed', String(state.scaleRef));
      }
    }
    if (this.changed('existingPlatform', state.existingPlatform)) {
      for (const btn of this.drawer.querySelectorAll<HTMLElement>('[data-existing-platform]')) {
        btn.setAttribute('aria-pressed', String(state.existingPlatform));
      }
    }
    if (this.changed('matmoniyos', state.matmoniyos)) {
      for (const btn of this.drawer.querySelectorAll<HTMLElement>('[data-matmoniyos]')) {
        btn.setAttribute('aria-pressed', String(state.matmoniyos));
      }
    }
    if (this.changed('sanctuaryCutaway', state.sanctuaryCutaway)) {
      for (const btn of this.drawer.querySelectorAll<HTMLElement>('[data-sanctuary-cutaway]')) {
        btn.setAttribute('aria-pressed', String(state.sanctuaryCutaway));
      }
    }
    if (this.changed('classroom', state.classroom)) this.ref('classroom').setAttribute('aria-pressed', String(state.classroom));
    if (this.changed('kedushah', state.kedushah)) this.ref('kedushah').setAttribute('aria-pressed', String(state.kedushah));

    const lensKey = VISUAL_CONTEXT_LENSES.filter((l) => state.visualContext?.[l.key]).map((l) => l.key).join(',');
    if (this.changed('visualContext', lensKey)) {
      for (const btn of this.drawer.querySelectorAll<HTMLElement>('[data-lens]')) {
        const k = btn.dataset.lens as keyof VisualContextLensState | undefined;
        btn.setAttribute('aria-pressed', String(Boolean(k && state.visualContext?.[k])));
      }
    }
    if (this.changed('broadWall', state.rishonBroadWall)) {
      for (const button of this.drawer.querySelectorAll<HTMLElement>('[data-broad-wall]')) {
        button.setAttribute('aria-pressed', String(state.rishonBroadWall));
      }
    }
    if (this.changed('realism', state.realism)) {
      for (const button of this.drawer.querySelectorAll<HTMLElement>('[data-realism]')) {
        button.setAttribute('aria-pressed', String(button.dataset.realism === state.realism));
      }
      for (const hint of this.drawer.querySelectorAll<HTMLElement>('[data-realism-hint]')) {
        hint.textContent = t(lang, REALISM_KEYS[state.realism].hint);
      }
    }
    if (this.changed('shittah', state.shittah)) this.syncShittah();

    const sequencesLoaded = this.changed('sequences', state.sequences);
    const listed = this.changed('events', state.events) || sequencesLoaded || eraChanged;
    if (sequencesLoaded && !eraChanged) this.syncDaily();
    if (listed) this.syncFestivals();

    const { sequence, live } = state;
    const seqSig = sequence ? `${sequence.id}|${sequence.stage}` : 'none';
    if (this.changed('stageHighlight', seqSig) || listed) {
      for (const row of this.drawer.querySelectorAll<HTMLElement>('[data-stage]')) {
        row.classList.toggle('is-current', row.dataset.sequence === sequence?.id && Number(row.dataset.stage) === sequence?.stage);
      }
    }
    const promo = live?.moment.featuredStory ?? null;
    const promoKey = promo && live ? `${promo.storyId}:${live.moment.hebrewDate.year}:${promo.timing}:${lang}` : 'none';
    if (this.changed('featuredPlay', promoKey)) {
      if (promoKey !== this.lastPromoKey) {
        this.lastPromoKey = promoKey;
        this.storyGroupUserPicked = false;
      }
      this.syncFeaturedPlay();
    }
  }

  /** Live "You are here" location readout and nearest Tour stop indicator for the Tour drawer. */
  syncTourLocation(): void {
    if (!this.host.isDrawerOpen() || this.drawer.dataset.view !== 'tour') return;
    const box = this.refs.get('tourHere');
    const viewer = this.host.getViewer();
    if (!box || !Number.isFinite(viewer.x)) return;
    const { era, shittah } = this.actions.state;
    const scale = AMAH_STANDARDS[shittah.amahStandard].meters / BASE_AMAH_METERS;
    const [xAmos, yAmos, zAmos] = worldMetersToTempleAmos(viewer.x, viewer.y, viewer.z, scale);
    const zone = getKedushahZone(xAmos, zAmos, era, yAmos);
    const deg = (((-viewer.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const dirIdx = Math.round(deg / 45) % 8;
    const COMPASS_EN = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'] as const;
    const COMPASS_HE = ['צפונה', 'צפון־מזרחה', 'מזרחה', 'דרום־מזרחה', 'דרומה', 'דרום־מערבה', 'מערבה', 'צפון־מערבה'] as const;
    const eff = baseLang(this.lang);
    const compassArr = getLocaleMisc(this.lang)?.compass ?? (eff === 'he' ? COMPASS_HE : COMPASS_EN);
    const facing = compassArr[dirIdx]!;
    const modeWord = this.film.mode === 'cinematic'
      ? t(this.lang, 'tourModeFilm')
      : t(this.lang, this.film.walking ? 'tourModeWalking' : 'tourModeAerial');

    let nearestKey = '';
    let nearestLabel = '';
    let bestDist = Infinity;
    if (era === 'bayis_shlishi') {
      for (const poi of POI_LIST) {
        const [tx, , tz] = poi.position;
        const d = Math.hypot(xAmos - tx, zAmos - tz);
        if (d < bestDist) {
          bestDist = d;
          nearestKey = `poi:${poi.id}`;
          nearestLabel = getLocalePoi(this.lang, poi.id)?.title ?? (eff === 'he' ? (POI_HE[poi.id]?.title ?? poi.hebrew) : poi.title);
        }
      }
    } else {
      for (const h of TEMPLE_ERA_MAP[era].highlights) {
        const [tx, , tz] = h.cameraAmos.target;
        const d = Math.hypot(xAmos - tx, zAmos - tz);
        if (d < bestDist) {
          bestDist = d;
          nearestKey = `hl:${h.id}`;
          nearestLabel = getLocaleEra(this.lang, era)?.highlights[h.id]?.label ?? h[eff].label;
        }
      }
    }

    const sig = `${this.lang}|${era}|${zone.id}|${dirIdx}|${modeWord}|${nearestKey}`;
    if (sig === this.lastTourLocSig) return;
    this.lastTourLocSig = sig;
    const eraName = localizeEraName(this.lang, TEMPLE_ERA_MAP[era]);
    const locZone = getLocaleContent(this.lang)?.minimapZones[zone.id];
    const zoneText = locZone ? { ...zone[eff], name: locZone.name, entryRule: locZone.entryRule } : zone[eff];
    box.innerHTML = `
      <div class="tour-here-top">
        <span class="tour-here-eyebrow">${escapeHtml(t(this.lang, 'tourYouAreHere'))}</span>
        <span class="tour-here-mode">${escapeHtml(modeWord)} · ${escapeHtml(t(this.lang, 'tourFacing', facing))}</span>
      </div>
      <div class="tour-here-zone">
        <strong>${escapeHtml(zoneText.name)}</strong>
        <span class="tour-here-era">${escapeHtml(eraName)}</span>
      </div>
      <p class="tour-here-rule">${escapeHtml(zoneText.entryRule)}</p>
      ${nearestLabel ? `<p class="tour-here-nearest">${escapeHtml(t(this.lang, 'tourNearbyStop'))}: <strong>${escapeHtml(nearestLabel)}</strong></p>` : ''}`;

    if (nearestKey !== this.lastNearbyStop) {
      this.lastNearbyStop = nearestKey;
      const tourList = this.refs.get('tour');
      if (tourList) {
        for (const item of tourList.querySelectorAll<HTMLElement>('[data-poi], [data-highlight]')) {
          const itemKey = item.dataset.highlight ? `hl:${item.dataset.highlight}` : `poi:${item.dataset.poi ?? ''}`;
          item.classList.toggle('is-nearby', itemKey === nearestKey);
        }
      }
    }
  }

  private syncDrawerEra(): void {
    const { lang } = this;
    const { era } = this.actions.state;
    for (const row of this.drawer.querySelectorAll<HTMLElement>('[data-broad-wall-row]')) row.hidden = era !== 'bayis_rishon';
    const amahStandard = this.actions.state.shittah.amahStandard;
    this.ref('tour').innerHTML = tourRows(
      lang, this.host.dimensions, era, this.actions.state.scaleRef, this.actions.state.existingPlatform, this.actions.state.matmoniyos, this.actions.state.sanctuaryCutaway, this.actions.state.today !== 'off', amahStandard, this.actions.state.visualContext,
    );
    this.syncDaily();
    this.syncShittosGroups();
    if (this.host.getTab() === 'sources') this.listSources();
    const shownSource = this.host.getShownSource();
    if (shownSource) {
      const detail = this.ref('sourceDetail');
      const opened = [...detail.querySelectorAll('details')].map((card) => card.open);
      this.renderSourceDetail(shownSource, this.lang, amahStandard, opened);
    }
    this.lastTourLocSig = '';
    this.lastNearbyStop = '';
    this.syncTourLocation();
    this.ref('eraDetail').innerHTML = eraDetail(era, this.lang, amahStandard);
    this.ref('eraDetail').dataset.amah = amahStandard;
    for (const card of this.drawer.querySelectorAll<HTMLElement>('[data-era].choice')) card.setAttribute('aria-pressed', String(card.dataset.era === era));
    // The table is drawn once for each language, so that it keeps its place when the era changes.
    if (this.ref('eraMatrix').firstElementChild) this.markCurrentColumn();
    else this.syncMatrix();
  }

  /** Render a source detail card immediately if full prose is loaded, or show a slim preview while lazy-loading. */
  private renderSourceDetail(id: string, lang: Lang, amahStandard: AmahStandardId, opened?: boolean[]): void {
    const detail = this.ref('sourceDetail');
    const era = this.actions.state.era;
    const fullEntry = sourceCardsReady() ? getLoadedSources()?.SOURCE_MAP[id] : undefined;
    const needsHe = baseLang(lang) === 'he' && !areHebrewSourcesLoaded();
    // The card is written anew when its prose, the language or the amah changes. Its reader keeps the place.
    if (fullEntry) {
      const restoreFocus = holdFocus(detail, 'h3');
      detail.innerHTML = sourceDetail(fullEntry, lang, amahStandard, era);
      detail.dataset.sourceId = id;
      detail.dataset.amah = amahStandard;
      detail.dataset.era = era;
      detail.dataset.full = '1';
      if (opened) detail.querySelectorAll('details').forEach((card, i) => { card.open = opened[i] ?? card.open; });
      this.syncExpand();
      this.syncShittah();
      this.syncBookmark();
      restoreFocus();
      if (needsHe && !this.hebrewSourcesLoading) {
        this.hebrewSourcesLoading = true;
        void ensureHebrewSources()
          .then(() => {
            if (this.signal.aborted || this.host.getShownSource() !== id) return;
            const curOpened = [...detail.querySelectorAll('details')].map((card) => card.open);
            this.renderSourceDetail(id, this.lang, this.actions.state.shittah.amahStandard, curOpened);
          })
          .catch((error: unknown) => {
            console.error(error);
          })
          .finally(() => {
            this.hebrewSourcesLoading = false;
          });
      }
      return;
    }
    const meta = SOURCE_INDEX_MAP[id]!;
    const restoreFocus = holdFocus(detail, 'h3');
    detail.innerHTML = sourceDetailPreview(meta, lang, era);
    detail.dataset.sourceId = id;
    detail.dataset.amah = amahStandard;
    detail.dataset.era = era;
    detail.dataset.full = '0';
    this.syncShittah();
    this.syncBookmark();
    restoreFocus();
    const tasks: Promise<unknown>[] = [ensureFullSources(), ensureCertainty(), ensureShittos()];
    if (needsHe) tasks.push(ensureHebrewSources());
    void Promise.all(tasks)
      .then(() => {
        if (this.signal.aborted || this.host.getShownSource() !== id) return;
        const loaded = getLoadedSources()?.SOURCE_MAP[id];
        if (!loaded) return;
        const curAmah = this.actions.state.shittah.amahStandard;
        const curEra = this.actions.state.era;
        const restoreAfterLoad = holdFocus(detail, 'h3');
        detail.innerHTML = sourceDetail(loaded, this.lang, curAmah, curEra);
        detail.dataset.sourceId = id;
        detail.dataset.amah = curAmah;
        detail.dataset.era = curEra;
        detail.dataset.full = '1';
        this.syncExpand();
        this.syncShittah();
        this.syncBookmark();
        restoreAfterLoad();
      })
      .catch((error: unknown) => {
        console.error(error);
        if (this.signal.aborted || this.host.getShownSource() !== id) return;
        const copy = SOURCE_LOAD_ERROR[this.lang];
        const restoreAfterError = holdFocus(detail, '[data-retry-source]');
        detail.innerHTML = `<div class="src-load-error" role="alert"><p>${escapeHtml(copy.msg)}</p><button type="button" class="hud-button" data-retry-source>${escapeHtml(copy.retry)}</button></div>`;
        detail.querySelector('[data-retry-source]')?.addEventListener('click', () => {
          this.renderSourceDetail(id, this.lang, this.actions.state.shittah.amahStandard);
        }, { once: true });
        restoreAfterError();
      });
  }

  /** The order of the ordinary day, in the era in view. It waits for the stages, which load with the festivals. */
  private syncDaily(): void {
    const { era, sequences } = this.actions.state;
    this.ref('avodah').innerHTML = dailyPanel(this.lang, era, sequences);
  }

  private loadComparison(): void {
    if (this.comparison || this.comparisonTask) return;
    this.comparisonFailed = false;
    const task: Promise<void> = import('../data/erasProse').then(({ ERA_COMPARISON_ROWS }) => {
      this.comparison = ERA_COMPARISON_ROWS;
      this.comparisonFailed = false;
      this.syncMatrix();
    }, (error: unknown) => {
      // Surface an explicit retry button instead of leaving "Loading…" stuck.
      console.error(error);
      this.comparisonFailed = true;
      this.syncMatrix();
    }).finally(() => { if (this.comparisonTask === task) this.comparisonTask = null; });
    this.comparisonTask = task;
  }

  private syncMatrix(): void {
    const rows = this.comparison;
    const matrixEl = this.ref('eraMatrix');
    if (rows) {
      matrixEl.innerHTML = comparisonTable(this.lang, rows);
    } else if (this.comparisonFailed) {
      const retryCopy: Readonly<Record<Lang, { msg: string; retry: string }>> = {
        en: { msg: 'Could not load era comparison.', retry: 'Retry' },
        he: { msg: 'טעינת השוואת התקופות נכשלה.', retry: 'ניסיון מחדש' },
        yi: { msg: 'מען האָט ניט געקענט לאָדן דעם תקופות־פאַרגלייך.', retry: 'פּרובירן נאָכאַמאָל' },
        fr: { msg: 'Impossible de charger la comparaison des époques.', retry: 'Réessayer' },
        ru: { msg: 'Не удалось загрузить сравнение эпох.', retry: 'Повторить' },
        es: { msg: 'No se pudo cargar la comparación de épocas.', retry: 'Reintentar' },
      };
      const copy = retryCopy[this.lang];
      matrixEl.innerHTML = `<div class="src-load-error" role="alert"><p>${escapeHtml(copy.msg)}</p><button type="button" class="hud-button" data-retry-comparison>${escapeHtml(copy.retry)}</button></div>`;
      matrixEl.querySelector('[data-retry-comparison]')?.addEventListener('click', () => {
        this.comparisonFailed = false;
        this.syncMatrix();
        this.loadComparison();
      }, { once: true });
    } else {
      matrixEl.innerHTML = `<p class="src-summary" role="status">${escapeHtml(t(this.lang, 'loadingComparison'))}</p>`;
    }
    this.write('comparisonCount', rows ? String(rows.length) : '');
    this.markCurrentColumn();
  }

  private markCurrentColumn(): void {
    const { era } = this.actions.state;
    for (const cell of this.drawer.querySelectorAll<HTMLElement>('[data-column]')) cell.classList.toggle('is-current', cell.dataset.column === era);
  }

  /** The clock, the window of the Avodah and the slider follow the sky. The slider is left alone while it is being dragged. */
  private syncTime(hour: number): void {
    const { lang } = this;
    const eff = baseLang(lang);
    const win = avodahWindowForHour(hour);
    const clock = formatSolarHour(hour);
    const slider = this.ref<HTMLInputElement>('timeSlider');
    if (this.changed('timeHour', clock) && this.element.querySelector(':focus') !== slider && !this.scrubbing) {
      slider.value = String(Math.min(TIME_MAX, Math.round(hour * 4) / 4));
    }
    this.write('timeClock', clock);
    if (this.changed('timeWindow', `${win.id}|${lang}`)) {
      const wLabel = avodahWinLabel(win, lang);
      this.write('timeLabel', wLabel);
      this.ref('timeBox').title = getLocaleMisc(lang)?.avodahWindows[win.id]?.active
        ?? (eff === 'he' ? win.he.active : `${win.en.active} · ${win.source}`);
      slider.setAttribute('aria-valuetext', `${clock} · ${wLabel}`);
    }
  }

  private selectStoryGroup(groupId: string): void {
    const panel = this.refs.get('playPanel');
    if (!panel) return;
    for (const filter of panel.querySelectorAll<HTMLElement>('[data-story-group]')) {
      filter.setAttribute('aria-pressed', String(filter.dataset.storyGroup === groupId));
    }
    for (const grid of panel.querySelectorAll<HTMLElement>('[data-story-list]')) {
      grid.hidden = grid.dataset.storyList !== groupId;
    }
  }

  syncFeaturedPlay(): void {
    const promo = this.actions.state.live?.moment.featuredStory ?? null;
    const spotlightBtn = this.refs.get('storySpotlight') as HTMLButtonElement | undefined;
    if (spotlightBtn) {
      if (!promo) {
        spotlightBtn.hidden = true;
        spotlightBtn.onclick = null;
      } else {
        const yiFast = yiFastStoryText(promo.storyId, promo.timing, this.lang);
        spotlightBtn.dataset.timing = promo.timing;
        spotlightBtn.innerHTML = `<span class="hud-story-spotlight-badge">${escapeHtml(yiFast?.badge ?? promo.badge[baseLang(this.lang)])}</span><span class="hud-story-spotlight-text">${escapeHtml(yiFast?.cta ?? promo.cta[baseLang(this.lang)])}</span>`;
        spotlightBtn.title = yiFast?.title ?? promo.loaderTitle[this.lang];
        spotlightBtn.onclick = () => {
          this.host.closeOverlays();
          this.actions.watchStory(promo.storyId);
        };
        spotlightBtn.hidden = false;
      }
    }
    const panel = this.refs.get('playPanel');
    if (!panel) return;
    for (const card of panel.querySelectorAll<HTMLElement>('.story-menu-card')) {
      card.classList.remove('is-featured-today');
      card.querySelector('[data-featured-badge]')?.remove();
    }
    if (promo) {
      const card = panel.querySelector<HTMLElement>(`.story-menu-card[data-story="${promo.storyId}"]`);
      if (card) {
        card.classList.add('is-featured-today');
        const top = card.querySelector('.awe-card-top');
        if (top) {
          const badge = document.createElement('span');
          badge.className = 'story-featured-badge';
          badge.dataset.featuredBadge = promo.timing;
          const yiFast = yiFastStoryText(promo.storyId, promo.timing, this.lang);
          badge.textContent = yiFast?.badge ?? promo.badge[baseLang(this.lang)];
          top.prepend(badge);
        }
      }
      if (!this.storyGroupUserPicked) this.selectStoryGroup(promo.group);
    }
  }

  private syncFestivals(): void {
    const { era, events, sequences } = this.actions.state;
    const list = this.ref('festivals');
    const open = [...list.querySelectorAll<HTMLElement>('details[open]')].map((more) => more.dataset.festival);
    list.innerHTML = festivalsPanel(this.lang, era, events, sequences);
    for (const more of list.querySelectorAll('details')) more.open = open.includes(more.dataset.festival);
  }

  syncGuideList(list: GuideList): void {
    this.host.setGuideList(list);
    // Does nothing once they are here. Otherwise this is also how to try again.
    if (list === 'festivals' && this.host.isDrawerOpen()) this.actions.loadEvents();
    for (const button of this.drawer.querySelectorAll<HTMLElement>('[data-list]')) {
      button.setAttribute('aria-pressed', String(button.dataset.list === list));
    }
    this.ref('avodah').hidden = list !== 'daily';
    this.ref('festivals').hidden = list !== 'festivals';
    this.ref('guided').scrollTop = 0;
  }

  /**
   * Fill the panel of the Shittos. Its words load when it first opens, and the panel says so until then.
   * Gives true when the controls are in place.
   */
  private loadShittosPanel(): Promise<boolean> {
    if (this.refs.has('shittahGroups')) return Promise.resolve(true);
    if (getLoadedShittos()) {
      this.drawShittosPanel();
      return Promise.resolve(true);
    }
    return (this.shittosLoading ??= ensureShittos()
      .then(() => {
        if (this.signal.aborted) return false;
        this.drawShittosPanel();
        return true;
      })
      .catch((error: unknown) => {
        console.error(error);
        if (this.signal.aborted) return false;
        const panel = this.ref('shittosPanel');
        panel.innerHTML = `<div class="src-load-error" role="alert"><p>${escapeHtml(t(this.lang, 'loadingFailed'))}</p><button type="button" class="hud-button" data-retry-shittos>${escapeHtml(SOURCE_LOAD_ERROR[this.lang].retry)}</button></div>`;
        panel.querySelector('[data-retry-shittos]')!.addEventListener('click', (event) => {
          event.stopPropagation();
          this.drawShittosPanel();
          // The button that had the focus is gone. Give the focus to the first control, unless the reader has moved on.
          void this.loadShittosPanel().then(() => {
            if (document.activeElement === document.body) panel.querySelector('button')?.focus({ preventScroll: true });
          });
        }, { once: true });
        return false;
      })
      .finally(() => { this.shittosLoading = null; }));
  }

  /** Write the panel of the Shittos anew: the controls if they have loaded, otherwise the note that they are on the way. */
  private drawShittosPanel(): void {
    const panel = this.ref('shittosPanel');
    panel.innerHTML = shittosPanel(this.lang);
    for (const node of panel.querySelectorAll<HTMLElement>('[data-ref]')) this.refs.set(node.dataset.ref!, node);
    this.syncShittosView();
    this.syncShittosGroups();
    // The presets of the account are in this panel too.
    this.written.delete('accountSig');
    this.syncDrawerAccount();
  }

  /** The controls of the era in view stand first, and those of the other eras are folded away below them. */
  private syncShittosGroups(): void {
    if (!this.refs.has('shittahGroups')) return;
    this.ref('shittahGroups').innerHTML = shittosGroups(this.lang, this.actions.state.era, this.otherErasOpen);
    this.syncShittah();
    this.syncShittahExpandBtn();
  }

  private syncShittahExpandBtn(): void {
    const btn = this.ref('shittahGroups').querySelector<HTMLElement>('[data-shittah-expand-all]');
    if (!btn) return;
    const zones = Array.from(this.ref('shittahGroups').querySelectorAll<HTMLDetailsElement>('.shittah-zone'));
    const allOpen = zones.length > 0 && zones.every((z) => z.open);
    btn.setAttribute('aria-expanded', String(allOpen));
    btn.textContent = t(this.lang, allOpen ? 'shittahCollapseAll' : 'shittahExpandAll');
  }

  /** Press a button of the Shittos. If that changes the era, the lists are written anew, so follow the button to its new place. */
  private pressShittah(button: HTMLElement, run: () => void): void {
    const { shittah, option, shittahView } = button.dataset;
    const inDetail = button.closest('[data-ref="sourceDetail"]') !== null;
    const keyboard = button.matches(':focus-visible');
    run();
    this.host.sync();
    if (button.isConnected || !this.host.isDrawerOpen()) return;
    const scope = inDetail ? this.ref('sourceDetail') : this.ref('shittahGroups');
    const again = scope.querySelector<HTMLElement>(
      shittah ? `[data-shittah="${shittah}"][data-option="${option}"]` : `[data-shittah-view="${shittahView}"]`);
    if (!again) return;
    const panel = again.closest(inDetail ? '.src-detail' : '.src-panel');
    const card = again.closest('.dispute');
    if (panel && card) {
      panel.scrollTop += card.getBoundingClientRect().top - panel.getBoundingClientRect().top - 12;
    }
    if (keyboard) again.focus({ preventScroll: true });
  }

  private syncShittosView(): void {
    const panel = this.drawer.querySelector<HTMLElement>('[data-panel="shittos"]');
    if (!panel) return;
    panel.dataset.shittosView = this.shittosViewMode;
    for (const btn of panel.querySelectorAll<HTMLElement>('[data-shittos-mode]')) {
      const selected = btn.dataset.shittosMode === this.shittosViewMode;
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    }
  }

  private syncDrawerAccount(): void {
    const acct = this.actions.state.account;
    const shownSource = this.host.getShownSource();
    const sig = acct
      ? `${acct.status}|${acct.authConfigured}|${acct.user?.name ?? ''}|${acct.user?.email ?? ''}|${acct.presets.map((p) => `${p.id}:${p.name}`).join(',')}|${acct.bookmarks.filter((b) => b.kind === 'source').map((b) => b.sourceId).join(',')}|${shownSource ?? ''}`
      : 'none';
    if (!this.changed('accountSig', sig)) return;
    const show = Boolean(acct && acct.authConfigured);
    const settingsBtn = this.ref('settingsAccount');
    const settingsLabel = this.ref('settingsAccountLabel');
    const saveViewBtn = this.ref('saveView');
    settingsBtn.hidden = !show;
    saveViewBtn.hidden = !show;
    if (acct && show) {
      const signedIn = acct.status === 'signed_in' && Boolean(acct.user);
      settingsLabel.textContent = signedIn ? t(this.lang, 'accountTitle') : t(this.lang, 'accountSignIn');
      const presetsBox = this.drawer.querySelector<HTMLElement>('[data-ref="userShittahPresets"]');
      if (presetsBox) {
        if (!signedIn) {
          presetsBox.hidden = true;
          presetsBox.replaceChildren();
        } else {
          presetsBox.hidden = false;
          const nodes: Node[] = [];
          const head = document.createElement('div');
          head.className = 'shittah-user-presets-head';
          const h4 = document.createElement('h4');
          h4.textContent = t(this.lang, 'myShittahPresets');
          const saveBtn = document.createElement('button');
          saveBtn.type = 'button';
          saveBtn.className = 'src-expand';
          saveBtn.textContent = t(this.lang, 'saveShittahPreset');
          saveBtn.onclick = () => this.actions.saveCurrentShittahQuick?.();
          head.append(h4, saveBtn);
          nodes.push(head);
          if (acct.presets.length > 0) {
            const list = document.createElement('div');
            list.className = 'shittah-user-presets-list';
            for (const preset of acct.presets) {
              const pBtn = document.createElement('button');
              pBtn.type = 'button';
              pBtn.className = 'choice';
              const strong = document.createElement('strong');
              strong.textContent = preset.name;
              pBtn.append(strong);
              if (preset.note) {
                const span = document.createElement('span');
                span.textContent = preset.note;
                pBtn.append(span);
              }
              pBtn.onclick = () => this.actions.applyCustomShittahPreset?.(preset.options);
              list.append(pBtn);
            }
            nodes.push(list);
          }
          presetsBox.replaceChildren(...nodes);
        }
      }
    }
    this.syncBookmark();
  }

  /** The Save button of the open source card. It stays hidden where the site has no accounts. */
  private syncBookmark(): void {
    const acct = this.actions.state.account;
    const button = this.ref('sourceDetail').querySelector<HTMLButtonElement>('[data-bookmark-source]');
    if (!button || !acct?.authConfigured) return;
    const sid = button.dataset.bookmarkSource ?? '';
    const isSaved = acct.status === 'signed_in' && Boolean(acct.user)
      && acct.bookmarks.some((b) => b.kind === 'source' && b.sourceId === sid);
    button.hidden = false;
    button.textContent = t(this.lang, isSaved ? 'bookmarkedSource' : 'bookmarkSource');
    button.setAttribute('aria-pressed', String(isSaved));
  }

  private syncShittah(): void {
    const loaded = getLoadedShittos();
    // Until the words load, nothing on the page shows a reading.
    if (!loaded) return;
    const { SHITTAH_CONTROLS, SHITTAH_PRESETS } = loaded;
    const { shittah } = this.actions.state;
    const preset = SHITTAH_PRESETS.find(({ options }) => SHITTAH_CONTROLS.every(({ key }) => options[key] === shittah[key]));
    for (const card of this.drawer.querySelectorAll<HTMLElement>('[data-preset]')) card.setAttribute('aria-pressed', String(card.dataset.preset === preset?.id));
    const custom = this.refs.get('shittahCustom');
    if (custom) custom.hidden = preset !== undefined;
    for (const { key, values } of SHITTAH_CONTROLS) {
      this.drawer.querySelectorAll<HTMLElement>(`[data-shittah="${key}"]`).forEach((card) => {
        card.setAttribute('aria-pressed', String(values[Number(card.dataset.option)] === shittah[key]));
      });
    }
  }

  private syncExpand(): void {
    const button = this.ref('sourceDetail').querySelector('[data-expand]');
    const closed = [...this.ref('sourceDetail').querySelectorAll('details')].some((card) => !card.open);
    if (button) button.textContent = t(this.lang, closed ? 'expandAll' : 'collapseAll');
  }

  // ------------------------------------------------------------------------
  // Event bindings
  // ------------------------------------------------------------------------

  private bindAll(): void {
    const { signal } = this;
    const click = (node: Element, run: () => void) => node.addEventListener('click', (event) => {
      run();
      // After a pointer click, give Space and the arrows back to the film.
      if ((event as MouseEvent).detail > 0) (node as HTMLElement).blur();
      this.actions.refresh();
    }, { signal });
    const choose = (name: string, run: (value: string) => void) => this.ref(name).addEventListener('change', () => {
      run(this.ref<HTMLSelectElement>(name).value);
      this.ref(name).blur();
      if (this.host.compact.matches) this.host.setMore(false);
      this.actions.refresh();
    }, { signal });

    click(this.ref('hud'), () => this.host.cycleHudMode());
    click(this.ref('export'), () => void this.download());
    click(this.ref('copyView'), () => void this.host.copyViewLink());
    click(this.ref('measure'), () => {
      this.actions.setMeasure(!this.host.isMeasuring());
      if (this.host.compact.matches) this.host.setDrawer(false);
    });
    click(this.ref('appsOpen'), () => this.openApps());
    click(this.ref('whatsNew'), () => void this.openWhatsNew());
    click(this.ref('shortcutsOpen'), () => this.openShortcuts());
    click(this.ref('feedback'), () => this.openFeedback({ from: 'feedback' }));
    click(this.ref('sound'), () => void this.host.toggleSound());

    for (const slider of this.ref('audioMixer').querySelectorAll<HTMLInputElement>('[data-mix-bus]')) {
      slider.addEventListener('input', () => {
        const bus = slider.dataset.mixBus as 'master' | AudioBusName;
        this.actions.setAudioVolume?.(bus, Number(slider.value));
      }, { signal });
    }
    click(this.ref('audioHrtf'), () => {
      const next = !(this.actions.state.audioMixer?.hrtf ?? false);
      this.actions.setAudioHrtf?.(next);
      this.actions.refresh();
    });
    click(this.ref('vr'), async () => {
      this.host.setMore(false);
      if (this.actions.state.renderer === 'webgpu') {
        this.host.toast(t(this.lang, 'vrRequiresWebgl'), 6000);
        return;
      }
      const entered = await this.actions.enterVR().catch(() => false);
      if (!entered) this.host.toast(t(this.lang, 'vrUnavailable'), 5000);
    });
    choose('langSelect', (value) => {
      if (isLang(value)) this.actions.setLanguage(value);
    });
    for (const button of this.drawer.querySelectorAll<HTMLElement>('[data-lang]')) {
      click(button, () => {
        const next = button.dataset.lang;
        if (isLang(next)) this.actions.setLanguage(next);
      });
    }

    const slider = this.ref<HTMLInputElement>('timeSlider');
    // Scrubbing moves the sky at once and rebuilds nothing. The loop idles, so each step asks for a frame.
    slider.addEventListener('input', () => {
      this.scrubbing = true;
      this.actions.setSolarHour(Number(slider.value));
      this.actions.refresh();
    }, { signal });
    slider.addEventListener('change', () => {
      this.scrubbing = false;
      slider.blur();
      this.actions.refresh();
    }, { signal });
    for (const stop of this.drawer.querySelectorAll<HTMLElement>('[data-hour]')) {
      click(stop, () => {
        const hour = Number(stop.dataset.hour);
        slider.value = String(hour);
        this.actions.setSolarHour(hour);
        this.actions.refresh();
      });
    }
    click(this.ref('timeTimelapse'), () => {
      this.actions.setTimelapse?.(!(this.actions.state.timelapse ?? false));
    });
    click(this.ref('timeLive'), () => {
      this.actions.goLive();
      this.host.makeRoom();
    });

    choose('quality', (value) => this.actions.setQuality(value as Quality));
    for (const key of PEOPLE_SWITCHES) click(this.ref(key), () => {
      const next = !peopleSwitchOn(this.actions.state, key);
      // A host from before the two switches has one action for everyone, and then both switches move together.
      const set = (key === 'showKohanim' ? this.actions.setShowKohanim : this.actions.setShowOtherPeople) ?? this.actions.setShowPeople;
      set?.call(this.actions, next);
      this.actions.refresh();
    });
    click(this.ref('overheardVoices'), () => {
      const next = !(this.actions.state.overheardVoices ?? false);
      this.actions.setOverheardVoices?.(next);
      this.actions.refresh();
    });
    click(this.ref('immersiveUi'), () => {
      const next = !(this.actions.state.immersiveUi ?? true);
      this.actions.setImmersiveUi?.(next);
      this.actions.refresh();
    });
    choose('renderer', (value) => {
      const next = value === 'webgpu' ? 'webgpu' : 'webgl';
      if (next === 'webgpu' && !this.actions.state.webgpuSupported) {
        this.ref<HTMLSelectElement>('renderer').value = this.actions.state.renderer ?? 'webgl';
        this.host.toast(t(this.lang, 'rendererWebgpuUnsupported'), 4200);
        return;
      }
      this.actions.setRenderer?.(next);
    });

    for (const button of this.ref('bloodSetting').querySelectorAll<HTMLElement>('[data-blood]')) {
      click(button, () => this.actions.setBloodMode?.(button.dataset.blood as BloodMode));
    }

    const study = (name: string, launch: () => void) => click(this.ref(name), () => {
      const launcher = this.ref(name);
      this.host.closeOverlays();
      // The launcher sits in the drawer or the More menu, and both are hidden now. The study tool saves
      // document.activeElement as its opener, so give it one that is on screen.
      this.host.focusVisibleOpener(launcher);
      launch();
    });
    study('guidedTour', this.actions.openGuidedTour);
    study('listenIn', () => this.actions.openListenIn?.());
    study('listenInSettings', () => this.actions.openListenIn?.());
    study('shiur', this.actions.openShiur);
    study('passport', () => this.actions.openPassport());
    study('shiurSettings', this.actions.openShiur);
    study('passportSettings', () => this.actions.openPassport());
    study('offlineClassroom', () => this.actions.openPassport({ focusOffline: true }));
    study('settingsAccount', () => this.actions.openAccount?.('account'));
    study('saveView', () => this.actions.saveCurrentViewQuick?.());
    study('compareShittos', () => this.actions.openShittahCompare?.());
    study('printSheet', this.actions.printSheet);
    study('classroom', () => this.actions.setClassroom(!this.actions.state.classroom));
    study('kedushah', () => this.actions.setKedushah(!this.actions.state.kedushah));
    study('replayWalkthrough', this.actions.replayWalkthrough);

    this.ref('sourceDetail').addEventListener('click', (event) => {
      const bmBtn = (event.target as Element).closest<HTMLButtonElement>('[data-bookmark-source]');
      if (!bmBtn) return;
      const sid = bmBtn.dataset.bookmarkSource ?? '';
      const title = bmBtn.dataset.bookmarkTitle ?? sid;
      if (sid) this.actions.toggleSourceBookmark?.(sid, title);
    }, { signal });

    // Avodah realism toggle lives inside the Avodah panel (and Stage bar); keep it synced live without closing the panel.
    this.drawer.addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-realism]');
      const mode = button?.dataset.realism as AvodahRealismMode | undefined;
      if (!button || !mode) return;
      this.actions.setRealismMode(mode);
      this.actions.refresh();
    }, { signal });

    this.bindDrawer(signal);
    this.bindSheet(signal);
  }

  private bindDrawer(signal: AbortSignal): void {
    const opacity = this.ref<HTMLInputElement>('todayOpacity');
    opacity.addEventListener('input', () => {
      this.actions.setPresentDay('overlay', opacity.valueAsNumber / 100);
      this.actions.refresh();
    }, { signal });
    bindReportLinks(this.ref('sourceDetail'), () => this.lang, (sourceId, title) => {
      this.openFeedback({ category: 'torah', sourceId, sourceTitle: title });
    }, signal);
    this.drawer.addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('button');
      if (!button || !this.pressInDrawer(button)) return;
      // As elsewhere: after a pointer click, Space and the arrows go back to the film.
      if (event.detail > 0) button.blur();
      if (!button.dataset.storyGroup) this.actions.refresh();
    }, { signal });
    this.drawer.addEventListener('keydown', (event) => {
      if (event.key === 'Tab' && this.drawer.dataset.view === 'daily') {
        const stops = [...this.drawer.querySelectorAll<HTMLElement>(DIALOG_FOCUSABLE)]
          .filter((item) => item.tabIndex >= 0 && item.getClientRects().length);
        if (event.target === stops.at(event.shiftKey ? 0 : -1)) {
          event.preventDefault();
          const next = stops.at(event.shiftKey ? -1 : 0);
          next?.focus({ preventScroll: true });
          if (next) scrollIntoLocalScrollParent(next, this.drawer, { block: 'nearest' });
        }
        return;
      }
      const tab = (event.target as Element | null)?.closest<HTMLElement>('.shittos-mode-seg [role="tab"]');
      if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const tabs = [...this.drawer.querySelectorAll<HTMLElement>('.shittos-mode-seg [role="tab"]')];
      const cur = tabs.indexOf(tab);
      if (cur < 0 || !tabs.length) return;
      event.preventDefault();
      event.stopPropagation();
      const dir = isRtlLang(this.lang) ? -1 : 1;
      const nextIdx = event.key === 'Home' ? 0
        : event.key === 'End' ? tabs.length - 1
          : (cur + (event.key === 'ArrowRight' ? dir : -dir) + tabs.length) % tabs.length;
      const nextTab = tabs[nextIdx]!;
      const mode = nextTab.dataset.shittosMode;
      if (mode === 'presets' || mode === 'granular') {
        this.shittosViewMode = mode;
        this.syncShittosView();
      }
      nextTab.focus({ preventScroll: true });
    }, { signal });
    // A `toggle` event does not bubble, so it is caught on the way down.
    this.ref('shittosPanel').addEventListener('toggle', (event) => {
      const details = event.target as HTMLDetailsElement;
      // A list that was replaced still reports its last change.
      if (!details.isConnected) return;
      if (details.matches('[data-shittos-others]')) this.otherErasOpen = details.open;
      else if (details.matches('.shittah-zone')) this.syncShittahExpandBtn();
    }, { signal, capture: true });
    const search = this.ref<HTMLInputElement>('sourceSearch');
    search.addEventListener('input', () => {
      window.clearTimeout(this.sourceSearchTimer);
      this.sourceSearchTimer = window.setTimeout(() => {
        this.sourceSearchTimer = 0;
        if (!this.signal.aborted) this.listSources();
      }, 65);
    }, { signal });
    search.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape') return;
      window.clearTimeout(this.sourceSearchTimer);
      this.sourceSearchTimer = 0;
      // The first Escape empties the field, the second leaves it.
      if (search.value) search.value = '';
      else search.blur();
      event.preventDefault();
      this.listSources();
    }, { signal });
    for (const name of ['sourceScope', 'sourcePills'] as const) {
      this.ref(name).addEventListener('scroll', () => this.syncPillScrollCue(name), { signal, passive: true });
    }
    window.addEventListener('resize', () => {
      if (this.host.isDrawerOpen() && this.host.getTab() === 'sources') this.syncPillScrollCues();
    }, { signal, passive: true });
  }

  /** Returns false for a button that has a listener of its own. */
  private pressInDrawer(button: HTMLElement): boolean {
    const { actions } = this;
    const { source, tab, category, scope, fly, poi, preset, shittah, shittahView, era, highlight, sequence, list, awe, playthrough, story, inspectKli, scrollPills } = button.dataset;
    if (button.closest('.hud-drawer-head-main, [data-panel="daily"]')) return false;
    if (scrollPills) {
      const target = this.ref(scrollPills);
      const dir = getComputedStyle(target).direction === 'rtl' ? -1 : 1;
      target.scrollBy({ left: dir * Math.max(120, Math.round(target.clientWidth * 0.65)), behavior: 'smooth' });
      return false;
    }
    if (button.dataset.shittosMode === 'presets' || button.dataset.shittosMode === 'granular') {
      this.shittosViewMode = button.dataset.shittosMode;
      this.syncShittosView();
      return false;
    }
    const { shareSource, shareShittah } = button.dataset;
    if (shareSource) {
      void this.shareSource(shareSource);
      return false;
    }
    if (shareShittah !== undefined) {
      void this.shareShittah(shareShittah);
      return false;
    }
    if (button.dataset.open) {
      this.host.showTab(button.dataset.open as DrawerTab);
      return false;
    }
    if (button.dataset.action === 'compareShittos') {
      this.host.setDrawer(false);
      this.actions.openShittahCompare?.();
    } else if ('openArchSources' in button.dataset) {
      this.host.setCategory('archaeology');
      this.host.setScope('all');
      this.host.showTab('sources');
      this.listSources();
      return false;
    } else if ('openArchStudio' in button.dataset) {
      actions.openArchStudio?.();
      this.host.setDrawer(false);
      return false;
    } else if ('scaleRef' in button.dataset) {
      actions.setScaleReference(!actions.state.scaleRef);
    } else if (button.dataset.lens) {
      const lensId = button.dataset.lens as keyof VisualContextLensState;
      actions.setVisualContextLens?.(lensId, !actions.state.visualContext?.[lensId]);
    } else if ('existingPlatform' in button.dataset) {
      actions.setExistingPlatform(!actions.state.existingPlatform);
    } else if ('broadWall' in button.dataset) {
      actions.setRishonBroadWall(!actions.state.rishonBroadWall);
    } else if ('matmoniyos' in button.dataset) {
      const next = !actions.state.matmoniyos;
      actions.setMatmoniyos(next);
      if (next) this.host.makeRoom();
    } else if ('sanctuaryCutaway' in button.dataset) {
      const next = !actions.state.sanctuaryCutaway;
      if (next) this.host.setDrawer(false);
      actions.setSanctuaryCutaway(next);
    } else if ('keilimStudio' in button.dataset) {
      actions.openKeilimStudio('aron_habris');
      this.host.setDrawer(false);
    } else if ('todayQuick' in button.dataset) {
      actions.setPresentDay(actions.state.today === 'off' ? 'overlay' : 'off');
      button.setAttribute('aria-pressed', String(actions.state.today !== 'off'));
    } else if (inspectKli) {
      actions.openKeilimStudio(inspectKli as InspectableKliId);
      this.host.setDrawer(false);
    } else if ('resetSources' in button.dataset) {
      this.ref<HTMLInputElement>('sourceSearch').value = '';
      this.host.setCategory('all');
      this.host.setScope('all');
      this.written.delete('sourceQuery');
      this.listSources();
    } else if (playthrough) {
      actions.startPlaythrough(playthrough as PlaythroughMenuId);
      this.host.setDrawer(false);
    } else if (button.dataset.storyGroup) {
      this.storyGroupUserPicked = true;
      this.selectStoryGroup(button.dataset.storyGroup);
    } else if (story) {
      actions.watchStory(story as StoryId);
      this.host.setDrawer(false);
    } else if (awe) {
      actions.playAweMoment(awe as AweMomentId);
      this.host.makeRoom();
    } else if (source) {
      this.host.openSource(source);
      // The catalog also shows the thing itself. The tour has its own button for the camera.
      if (button.classList.contains('src-row')) this.host.flyToSource(source);
    } else if (tab) {
      this.host.showTab(tab as DrawerTab);
    } else if (list) {
      this.syncGuideList(list as GuideList);
    } else if (category) {
      this.host.setCategory(category as CategoryFilter);
      this.listSources();
    } else if (scope) {
      this.host.setScope(scope as EraScope);
      this.listSources();
    } else if (fly) {
      this.host.flyToSource(fly);
      if (fly === 'chizkiyahu_tunnel') this.host.setDrawer(false);
      else this.host.makeRoom();
    } else if (poi) {
      this.host.enterEra('bayis_shlishi');
      this.film.flyToPoi(poi);
      this.host.makeRoom();
    } else if (preset) {
      this.applyShittah(getLoadedShittos()!.SHITTAH_PRESETS.find((p) => p.id === preset)!.options);
    } else if ('shittahExpandAll' in button.dataset) {
      const zones = Array.from(this.ref('shittahGroups').querySelectorAll<HTMLDetailsElement>('.shittah-zone'));
      const openAll = zones.some((z) => !z.open);
      for (const z of zones) z.open = openAll;
      this.syncShittahExpandBtn();
      return false;
    } else if ('shittahReset' in button.dataset) {
      this.applyShittah(DEFAULT_SHITTAH);
    } else if (shittah) {
      const control = getLoadedShittos()!.SHITTAH_CONTROLS.find((c) => c.key === shittah)!;
      this.pressShittah(button, () => this.applyShittah({ [control.key]: control.values[Number(button.dataset.option)] } as Partial<ShittahOptions>));
    } else if (shittahView) {
      this.pressShittah(button, () => {
        actions.playSequence(false);
        this.viewControl(shittahView);
        this.host.makeRoom();
      });
    } else if (button.dataset.today) {
      actions.setPresentDay(button.dataset.today as PresentDayMode);
    } else if (button.dataset.landmark) {
      actions.visitLandmark(button.dataset.landmark);
      this.host.makeRoom();
    } else if (era) {
      actions.setEra(era as TempleEraId, true);
      // An open sequence goes on in the new era, and its stage has a card of its own.
      if (!actions.state.sequence) {
        this.host.setFocus(`era:${era}`, (lang) => {
          const entry = TEMPLE_ERA_MAP[era as TempleEraId];
          const locEra = getLocaleEra(lang, era);
          const { [baseLang(lang)]: text, he } = entry;
          return {
            title: localizeEraName(lang, entry),
            hebrew: locEra?.name ?? he.name,
            dimension: locEra?.subtitle ?? text.subtitle,
            caption: locEra?.summary ?? text.summary,
            source: locEra?.period ?? text.period,
          };
        });
      }
      this.host.makeRoom();
    } else if (highlight) {
      const view = TEMPLE_ERA_MAP[actions.state.era].highlights.find((h) => h.id === highlight)!;
      actions.playSequence(false);
      this.host.flyTo(view.cameraAmos);
      this.host.setFocus(`highlight:${highlight}`, (lang) => {
        const locHl = getLocaleEra(lang, actions.state.era)?.highlights[highlight];
        const { [baseLang(lang)]: text, he } = view;
        return {
          title: locHl?.label ?? text.label,
          hebrew: locHl?.label ?? he.label,
          dimension: '',
          caption: locHl?.detail ?? text.detail,
          source: text.citation,
        };
      });
      this.host.makeRoom();
    } else if (sequence) {
      const { stage } = button.dataset;
      actions.startSequence(sequence as GuideId, Number(stage ?? 0), stage === undefined);
      // The card of the stage takes over.
      if (window.innerWidth < 1080 || this.host.compact.matches) this.host.setDrawer(false);
    } else if ('widen' in button.dataset) {
      this.setWide(!this.drawer.classList.contains('is-wide'));
    } else if ('expand' in button.dataset) {
      const cards = [...this.ref('sourceDetail').querySelectorAll('details')];
      const open = cards.some((card) => !card.open);
      for (const card of cards) card.open = open;
      this.syncExpand();
    } else if (button === this.ref('sourceBack')) {
      this.backFromSource();
    } else {
      return false;
    }
    return true;
  }

  /** Look at the matter in dispute: in the era in view if it has it, otherwise in an era that does. */
  private viewControl(key: string): void {
    const loaded = getLoadedShittos();
    if (!loaded) {
      void ensureShittos().then(() => this.viewControl(key)).catch((error: unknown) => console.error(error));
      return;
    }
    recordShittahExplored(key);
    const control = loaded.SHITTAH_CONTROLS.find((c) => c.key === key)!;
    const { era } = this.actions.state;
    const home = readingHome(key, era);
    if (home !== era) this.host.enterEra(home);
    this.host.flyTo(sharedReadingView(key, home) ?? control.focusAmos);
    this.host.setFocus(`shittah:${key}:${this.actions.state.shittah[control.key]}`, (lang) => {
      const localized = localizeShittahControl(lang, control);
      const idx = (control.values as readonly unknown[]).indexOf(this.actions.state.shittah[control.key]);
      const opt = localized.options[idx] ?? localized.options[0]!;
      return {
        title: `${localized.title} · ${opt.label}`, hebrew: `${control.he.title} · ${loaded.shittahChoice(control, 'he', this.actions.state.shittah).label}`,
        dimension: '', caption: opt.description, source: opt.citation,
      };
    });
  }

  private applyShittah(options: Partial<ShittahOptions>): void {
    const { state } = this.actions;
    const { era, shittah } = state;
    const changed = changedShittahKeys(options, shittah);
    this.actions.setShittah(options);
    const cause = changed.find((key) => !readingShownIn(key, era));
    // Coming from an earlier era, the old viewpoint means nothing here: look at the matter in dispute.
    if (state.era !== era && cause && !state.sequence) this.viewControl(cause);
    // A view that is explained by a card keeps its card in step.
    else this.host.clearShittahFocusCard();
  }

  // ------------------------------------------------------------------------
  // Sources catalog & Parsha spotlight
  // ------------------------------------------------------------------------

  private async loadLearning(): Promise<void> {
    const panel = this.ref('dailyPanel');
    const copy = this.host.loadingCopy();
    const loading = document.createElement('p');
    loading.setAttribute('role', 'status');
    loading.textContent = copy.loading;
    panel.replaceChildren(loading);
    panel.scrollTop = 0;
    const win = typeof window !== 'undefined' ? (window as unknown as { __mikdashInlineRetryImports?: number }) : null;
    if (win) win.__mikdashInlineRetryImports = (win.__mikdashInlineRetryImports ?? 0) + 1;
    try {
      // Keep both the calendar and its UI out of drawer prefetch and command search.
      const [schedule, { mountLearning }] = await Promise.all([
        import('../data/dailyLearning'),
        import('./dailyLearningPanel'),
      ]);
      if (!loading.isConnected || this.signal.aborted) return;
      mountLearning(panel, schedule, this.lang, this.learningState, {
        launch: (spotlight) => {
          this.host.closeOverlays();
          this.actions.openSpotlight(spotlight);
        },
        source: (id) => this.host.openSource(id),
        shittah: (key) => this.openShittah(key),
        failed: () => this.host.notify('studyFailed'),
      });
    } catch {
      if (!loading.isConnected || this.signal.aborted) return;
      loading.setAttribute('role', 'alert');
      loading.textContent = copy.failed;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'hud-button daily-retry';
      retry.textContent = copy.retry;
      retry.onclick = () => {
        this.drawer.querySelector<HTMLElement>('[data-tab="daily"]')?.focus({ preventScroll: true });
        void this.loadLearning();
      };
      panel.append(retry);
    } finally {
      if (win) win.__mikdashInlineRetryImports = Math.max(0, (win.__mikdashInlineRetryImports ?? 1) - 1);
    }
  }

  private listSources(): void {
    const query = this.ref<HTMLInputElement>('sourceSearch').value;
    if ((!areFullSourcesLoaded() || !getLoadedCertainty()) && !this.fullSourcesLoading) {
      this.fullSourcesLoading = true;
      void Promise.all([ensureFullSources(), ensureCertainty()])
        .then(() => {
          if (this.signal.aborted) return;
          this.written.delete('sourceQuery');
          if (this.host.getTab() === 'sources') this.listSources();
        })
        .catch((error: unknown) => {
          console.error(error);
        })
        .finally(() => {
          this.fullSourcesLoading = false;
        });
    }
    if (/[\u0590-\u05ff]/.test(query) && !areHebrewSourcesLoaded() && !this.hebrewSourcesLoading) {
      this.hebrewSourcesLoading = true;
      void ensureHebrewSources()
        .then(() => {
          if (this.signal.aborted) return;
          this.written.delete('sourceQuery');
          this.listSources();
        })
        .catch((error: unknown) => {
          console.error(error);
        })
        .finally(() => {
          this.hebrewSourcesLoading = false;
        });
    }
    const { era } = this.actions.state;
    const category = this.host.getCategory();
    const scope = this.host.getScope();
    const signature = `${era}|${this.lang}|${category}|${scope}|${areFullSourcesLoaded() ? 1 : 0}|${getLoadedCertainty() ? 1 : 0}|${areHebrewSourcesLoaded() ? 1 : 0}|${query}`;
    if (this.written.get('sourceQuery') === signature) return;
    this.written.set('sourceQuery', signature);
    const found = findSources(query, category, scope, era);
    const list = this.ref('sourceList');
    list.innerHTML = found.length
      ? sourceRows(found, this.lang)
      : `<li class="src-empty"><p>${escapeHtml(t(this.lang, 'noResults'))}</p><button type="button" class="hud-button src-empty-reset" data-reset-sources>${escapeHtml(t(this.lang, 'resetFilters'))}</button></li>`;
    list.scrollTop = 0;
    const scopeTotal = sourceTotal(query, category, scope, era);
    this.write('sourceCount', t(this.lang, 'sourceCount', found.length, scopeTotal));
    const pillSig = `${era}|${this.lang}|${category}|${scope}`;
    if (pillSig !== this.lastPillSig) {
      this.lastPillSig = pillSig;
      const scopeRow = this.ref('sourceScope');
      const pillRow = this.ref('sourcePills');
      scopeRow.innerHTML = scopePills(this.lang, scope, era, category);
      pillRow.innerHTML = categoryPills(this.lang, category, scope, era);
      const scopeKey = `${this.lang}|${scope}`;
      const catKey = `${this.lang}|${category}`;
      if (scopeKey !== this.lastRevealedScopeKey) {
        this.lastRevealedScopeKey = scopeKey;
        this.revealActivePill(scopeRow);
      }
      if (catKey !== this.lastRevealedCatKey) {
        this.lastRevealedCatKey = catKey;
        this.revealActivePill(pillRow);
      }
      this.syncPillScrollCues();
    }
  }

  private revealActivePill(row: HTMLElement): void {
    const active = row.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!active) return;
    if (row.scrollWidth <= row.clientWidth) {
      row.scrollLeft = 0;
      return;
    }
    const a = active.getBoundingClientRect();
    const b = row.getBoundingClientRect();
    const edgePad = 42;
    const isRtl = getComputedStyle(row).direction === 'rtl';
    if (isRtl) {
      if (a.left < b.left + edgePad) row.scrollLeft += a.left - (b.left + edgePad);
      else if (a.right > b.right - 8) row.scrollLeft += a.right - (b.right - 8);
    } else if (a.right > b.right - edgePad) {
      row.scrollLeft += a.right - (b.right - edgePad);
    } else if (a.left < b.left + 8) {
      row.scrollLeft += a.left - (b.left + 8);
    }
  }

  private syncPillScrollCue(name: 'sourceScope' | 'sourcePills'): void {
    const row = this.ref(name);
    const cue = this.ref(`${name}Cue`);
    const max = row.scrollWidth - row.clientWidth;
    const fits = max <= 4;
    const offset = Math.abs(row.scrollLeft);
    const canScrollStart = !fits && offset > 4;
    const canScrollEnd = !fits && offset < max - 4;
    row.classList.toggle('is-fitting', fits);
    row.classList.toggle('has-scroll-start', canScrollStart);
    row.classList.toggle('has-scroll-end', canScrollEnd);
    cue.hidden = !canScrollEnd;
  }

  private syncPillScrollCues(): void {
    this.syncPillScrollCue('sourceScope');
    this.syncPillScrollCue('sourcePills');
  }

  private async loadSpotlight(): Promise<void> {
    const card = this.ref('parshaCard');
    const eyebrow = this.ref('parshaEyebrow');
    const title = this.ref('parshaTitle');
    const summary = this.ref('parshaSummary');
    const cite = this.ref('parshaCite');
    const diasporaBtn = this.ref<HTMLButtonElement>('parshaDiaspora');
    const israelBtn = this.ref<HTMLButtonElement>('parshaIsrael');
    const button = this.ref<HTMLButtonElement>('spotlight');
    try {
      const [{ getWeeklyParshaSpotlight, isDefaultIsraelTimezone }] = await Promise.all([
        import('../data/parshaLinks'),
        getLocaleParsha(this.lang) ? Promise.resolve() : ensureLocaleParsha(this.lang).catch(() => {}),
      ]);
      if (!card.isConnected || !button.isConnected) return;
      const israel = this.parshaIsrael ?? isDefaultIsraelTimezone();
      const week = getWeeklyParshaSpotlight(new Date(), { israel });
      const eff = baseLang(this.lang);
      const locP = getLocaleParsha(this.lang)?.[week.id];
      const weekLabel = t(this.lang, 'thisWeek', locP?.parshaName ?? week.parshaName[eff]);
      eyebrow.textContent = weekLabel;
      title.textContent = locP?.title ?? week.title[eff];
      summary.textContent = locP?.summary ?? week.summary[eff];
      cite.textContent = week.citation[eff];
      card.dataset.differs = String(week.differsByLocation);
      diasporaBtn.setAttribute('aria-pressed', String(!israel));
      israelBtn.setAttribute('aria-pressed', String(israel));
      diasporaBtn.onclick = () => {
        if (this.parshaIsrael === false) return;
        this.parshaIsrael = false;
        void this.loadSpotlight();
      };
      israelBtn.onclick = () => {
        if (this.parshaIsrael === true) return;
        this.parshaIsrael = true;
        void this.loadSpotlight();
      };
      const actionLbl = locP?.actionLabel ?? week.actionLabel[eff];
      button.innerHTML = `<span>${escapeHtml(actionLbl)}</span><span class="hud-parsha-cta-icon">${DRAWER_ICONS.next}</span>`;
      button.setAttribute('aria-label', `${weekLabel} — ${actionLbl}`);
      button.title = `${locP?.title ?? week.title[eff]} · ${actionLbl}`;
      button.onclick = () => {
        this.host.closeOverlays();
        this.actions.openSpotlight(week);
      };
      button.hidden = false;
      card.hidden = false;
    } catch (error) {
      console.warn('Weekly reading unavailable', error);
    }
  }

  // ------------------------------------------------------------------------
  // Mobile bottom/top sheet gestures
  // ------------------------------------------------------------------------

  private bindSheet(signal: AbortSignal): void {
    const drawer = this.drawer;
    const handle = this.host.getSheetHandle();
    const stops = ['peek', 'normal', 'tall'] as const;
    let drag: {
      id: number; x: number; y: number; h0: number; vh: number; sign: number;
      body: boolean; grip: boolean; moved: boolean;
      samples: { time: number; y: number }[];
    } | undefined;
    let suppressClick = false;

    const reset = () => {
      const active = drag;
      drag = undefined;
      if (!active) return;
      if (drawer.hasPointerCapture(active.id)) drawer.releasePointerCapture(active.id);
      drawer.classList.remove('is-dragging');
      drawer.style.height = drawer.style.maxHeight = drawer.style.transform = '';
    };
    signal.addEventListener('abort', reset, { once: true });
    for (const query of [this.host.compact, this.host.sideDock]) query.addEventListener('change', reset, { signal });
    this.cancelSheetDragFn = reset;

    drawer.addEventListener('pointerdown', (ev) => {
      if (!this.host.drawerIsSheet() || !this.host.isDrawerOpen() || ev.button !== 0 || !ev.isPrimary) return;
      ev.stopPropagation();
      reset();
      suppressClick = false;
      const target = ev.target as Element;
      const grip = handle.contains(target);
      const body = !grip && !target.closest('.hud-drawer > header');
      if (body) {
        if (this.host.getDock() === 'top' || target.closest('input, select, textarea')) return;
        for (let node: Element | null = target; node && node !== drawer; node = node.parentElement) {
          if (node.scrollTop > 0) return;
        }
      }
      drag = {
        id: ev.pointerId, x: ev.clientX, y: ev.clientY, h0: drawer.getBoundingClientRect().height,
        vh: window.visualViewport?.height ?? window.innerHeight, sign: this.host.getDock() === 'top' ? -1 : 1,
        body, grip, moved: false, samples: [{ time: ev.timeStamp, y: ev.clientY }],
      };
      if (grip) {
        drawer.classList.add('is-dragging');
        handle.setPointerCapture(ev.pointerId);
      }
    }, { signal });

    // Claim only a downward pull at the scroll boundary before native panning cancels pointer events.
    drawer.addEventListener('touchmove', (ev) => {
      if (!drag || ev.touches.length !== 1) return;
      ev.stopPropagation();
      const touch = ev.touches[0];
      const dy = touch.clientY - drag.y;
      if (ev.cancelable && (drag.moved || (drag.body && dy >= 8 && dy >= Math.abs(touch.clientX - drag.x)))) {
        ev.preventDefault();
      }
    }, { signal, passive: false });
    for (const name of ['touchstart', 'touchend', 'touchcancel']) {
      drawer.addEventListener(name, (ev) => { if (this.host.drawerIsSheet()) ev.stopPropagation(); }, { signal, passive: true });
    }

    drawer.addEventListener('pointermove', (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      ev.stopPropagation();
      const dy = (ev.clientY - drag.y) * drag.sign;
      if (!drag.moved) {
        const dx = Math.abs(ev.clientX - drag.x);
        if (!drag.grip && dx >= 8 && dx > Math.abs(dy)) return reset();
        if (!drag.grip && Math.abs(dy) < 8) return;
        if (drag.body && dy < 0) return reset();
        if (Math.abs(dy) >= 8) {
          drag.moved = true;
          drawer.classList.add('is-dragging');
          drawer.setPointerCapture(ev.pointerId);
        }
      }
      const { samples, h0, vh, sign } = drag;
      samples.push({ time: ev.timeStamp, y: ev.clientY });
      while (samples.length > 1 && samples[0].time < ev.timeStamp - 80) samples.shift();
      const raw = h0 - dy;
      const peek = vh * 0.34;
      const max = vh * 0.84;
      const height = Math.max(peek, raw > max ? max + (raw - max) * 0.22 : raw);
      drawer.style.height = drawer.style.maxHeight = height + 'px';
      drawer.style.transform = 'translate3d(0,' + sign * Math.max(0, peek - raw) + 'px,0)';
    }, { signal });

    drawer.addEventListener('pointerup', (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      ev.stopPropagation();
      const { moved, h0, vh, sign, samples, y: dragStart } = drag;
      reset();
      if (!moved) return;
      suppressClick = true;
      const first = samples.find(sample => ev.timeStamp - sample.time <= 80);
      const vy = first ? sign * (ev.clientY - first.y) / Math.max(1, ev.timeStamp - first.time) : 0;
      const position = h0 - sign * (ev.clientY - dragStart);
      let index = stops.indexOf(this.host.getSheet());
      if (vy < -0.45) index = Math.min(2, index + 1);
      else if (vy > 0.45) index = vy > 1.1 && index === 1 ? -1 : index - 1;
      else if (position < Math.max(vh * 0.17, vh * 0.34 - 72)) index = -1;
      else index = position < vh * 0.44 ? 0 : position < vh * 0.68 ? 1 : 2;
      if (index < 0) return this.host.setDrawer(false);
      this.host.setSheet(stops[index]!);
      this.host.syncSheet();
    }, { signal });
    const cancel = (ev: PointerEvent) => {
      if (drag?.id !== ev.pointerId) return;
      if (ev.type === 'lostpointercapture' && drawer.hasPointerCapture(ev.pointerId)) return;
      ev.stopPropagation();
      reset();
    };
    drawer.addEventListener('pointercancel', cancel, { signal });
    drawer.addEventListener('lostpointercapture', cancel, { signal });
    drawer.addEventListener('click', (ev) => {
      if (!suppressClick || !ev.detail) return;
      suppressClick = false;
      ev.stopImmediatePropagation();
      ev.preventDefault();
    }, { signal, capture: true });
    handle.addEventListener('click', () => {
      this.host.setSheet(this.host.getSheet() === 'normal' ? 'tall' : 'normal');
      this.host.syncSheet();
    }, { signal });
  }

  // ------------------------------------------------------------------------
  // Sharing, dialogs, and GLB export
  // ------------------------------------------------------------------------

  private readonly shareToast = (message: string): void => this.host.toast(message, 2400);

  /** The link names the era in view when the thing stands there, and otherwise its own era, so that it always opens on the thing. */
  async shareSource(id: string): Promise<void> {
    const entry = SOURCE_INDEX_MAP[id];
    if (!entry) return;
    const { lang } = this;
    const { era, shittah } = this.actions.state;
    const url = buildSourceShareUrl({
      sourceId: id,
      era: belongsTo(entry, era) ? era : entry.era ?? 'bayis_shlishi',
      lang,
      shittahParam: encodeShittah(shittah),
      amah: shittah.amahStandard,
    });
    await shareItem(url, getLocaleSourceTitle(lang, id) ?? (baseLang(lang) === 'he' ? entry.titleHe : entry.titleEn), lang, this.shareToast);
  }

  /** One reading as it is chosen now. With an empty key, all that is chosen: a preset or a mix. */
  async shareShittah(key: string): Promise<void> {
    const { lang } = this;
    const { era, shittah } = this.actions.state;
    const loaded = getLoadedShittos() ?? await ensureShittos().catch(() => null);
    const control = loaded?.SHITTAH_CONTROLS.find((c) => c.key === key);
    if (!control) {
      const value = encodeShittah(shittah);
      const preset = loaded?.SHITTAH_PRESETS.find(({ options }) => SHITTAH_KEYS.every((k) => options[k] === shittah[k]));
      const name = preset ? localizeShittahPreset(lang, preset).name : t(lang, 'shittosTitle');
      await shareItem(buildShittahShareUrl({ value, era, lang }), name, lang, this.shareToast);
      return;
    }
    const value = shittah[control.key];
    const words = localizeShittahControl(lang, control);
    const option = words.options[(control.values as readonly unknown[]).indexOf(value)] ?? words.options[0]!;
    const url = buildShittahShareUrl({ key: control.key, value, era: readingHome(control.key, era), lang, amah: shittah.amahStandard });
    await shareItem(url, `${words.title}: ${option.label}`, lang, this.shareToast);
  }

  openApps(): void {
    this.closeModals();
    this.host.setMore(false);
    this.host.showTip(null, 0, 0);
    // The ruler and the window both take the Escape key. Only one of them holds it.
    if (this.host.isMeasuring()) this.actions.setMeasure(false);
    this.apps ??= new AppsModal(this.lang, () => {
      const button = this.ref('appsOpen');
      this.host.focusVisibleOpener(button);
    });
    this.apps.setLanguage(this.lang);
    if (!this.apps.element.isConnected) this.element.appendChild(this.apps.element);
    this.apps.open();
  }

  /** Close Settings first so the dropdown never bleeds through behind the modal backdrop; restore focus on close. */
  async openWhatsNew(): Promise<void> {
    this.closeModals();
    this.host.setMore(false);
    this.host.showTip(null, 0, 0);
    if (this.host.isMeasuring()) this.actions.setMeasure(false);
    try {
      const { CHANGELOG_ENTRIES } = await import('../data/changelog');
      if (this.signal.aborted || this.host.getMode() !== 'full') return;
      this.closeModals();
      this.whatsNew ??= new WhatsNewModal(this.lang, CHANGELOG_ENTRIES, () => {
        const button = this.ref('whatsNew');
        button.focus({ preventScroll: true });
        // The menu is closed, so focus returns to the visible More button (or Guide toggle).
        this.host.focusVisibleOpener(button);
      });
      this.whatsNew.setLanguage(this.lang);
      if (!this.whatsNew.element.isConnected) this.element.appendChild(this.whatsNew.element);
      this.whatsNew.open();
    } catch (error) {
      console.error(error);
      this.host.notify('loadingFailed');
    }
  }

  openShortcuts(): void {
    this.closeModals();
    this.host.setMore(false);
    this.host.showTip(null, 0, 0);
    if (this.host.isMeasuring()) this.actions.setMeasure(false);
    this.shortcuts ??= new ShortcutsModal(this.lang, () => {
      const button = this.ref('shortcutsOpen');
      this.host.focusVisibleOpener(button);
    });
    this.shortcuts.setLanguage(this.lang);
    if (!this.shortcuts.element.isConnected) this.element.appendChild(this.shortcuts.element);
    this.shortcuts.open();
  }

  /** What the reporter knows of the scene. Read when the window opens, and again when the language changes. */
  private feedbackContext(): FeedbackContext {
    const { lang } = this;
    const eff = baseLang(lang);
    const { state } = this.actions;
    // `openFeedback` loads the words of the Shittos first. If that failed, the report still says that a choice was made.
    const shittos = getLoadedShittos();
    const changed = changedShittahKeys(state.shittah);
    const preset = shittos?.SHITTAH_PRESETS.find(({ options }) => SHITTAH_KEYS.every((key) => options[key] === state.shittah[key]));
    const shittahSummary = preset ? localizeShittahPreset(lang, preset).name : !changed.length ? '' : [t(lang, 'custom'), ...(shittos?.SHITTAH_CONTROLS ?? [])
      .filter(({ key }) => changed.includes(key))
      .map((control) => {
        const localized = localizeShittahControl(lang, control);
        const idx = (control.values as readonly unknown[]).indexOf(state.shittah[control.key]);
        const opt = localized.options[idx] ?? localized.options[0]!;
        return `${localized.title}: ${opt.label}`;
      })].join(' · ');
    const { sequence } = state;
    const stage = sequence ? this.host.sequenceOf(sequence.id) : null;
    const reading = this.host.isDrawerOpen() && this.drawer.dataset.view === 'detail' ? this.host.getShownSource() : null;
    const entry = reading && Object.hasOwn(SOURCE_INDEX_MAP, reading) ? SOURCE_INDEX_MAP[reading]! : null;
    const diag = this.actions.feedbackDiagnostics?.() ?? {};
    return {
      shareUrl: this.actions.viewUrl(),
      era: localizeEraName(lang, TEMPLE_ERA_MAP[state.era]),
      eraId: state.era,
      shittahSummary,
      sequenceSummary: sequence && stage ? `${stage[eff].title} · ${t(lang, 'stageOf', sequence.stage + 1, stage.stages.length)}` : '',
      quality: t(lang, state.quality),
      renderer: state.rendererSummary ?? (state.renderer === 'webgpu' ? 'WebGPU' : 'WebGL2'),
      lang,
      sourceId: entry ? entry.id : null,
      sourceTitle: entry ? (getLocaleSourceTitle(lang, entry.id) ?? (eff === 'he' ? entry.titleHe : entry.titleEn)) : null,
      ...diag,
    };
  }

  openFeedback(prefill?: Parameters<FeedbackModal['open']>[0]): void {
    this.closeModals();
    this.host.setMore(false);
    this.host.showTip(null, 0, 0);
    if (this.host.isMeasuring()) this.actions.setMeasure(false);
    if (this.feedback) return this.feedback.open(prefill);
    void Promise.all([import('./feedbackModal'), ensureShittos().catch(() => null)]).then(([{ FeedbackModal }]) => {
      if (this.signal.aborted || this.host.getMode() !== 'full' || this.feedback) return;
      this.closeModals();
      this.feedback = new FeedbackModal(() => this.feedbackContext(), this.actions.captureFeedbackView);
      this.feedback.setLanguage(this.lang);
      this.element.appendChild(this.feedback.element);
      this.feedback.open(prefill);
    }).catch((error) => {
      console.error(error);
      this.host.notify('loadingFailed');
    });
  }

  private async download(): Promise<void> {
    if (this.exporting) return;
    this.exporting = true;
    const button = this.ref<HTMLButtonElement>('export');
    button.disabled = true;
    const { era } = this.actions.state;
    const name = era === 'bayis_shlishi' ? 'third-beis-hamikdash' : era.replaceAll('_', '-');
    this.host.toast(t(this.lang, 'exporting'), 0);
    try {
      // Let the message paint before the exporter occupies the main thread.
      await new Promise((resolve) => window.setTimeout(resolve, 60));
      const buffer = await this.actions.exportGLB();
      if (!(await saveOrShareFile(new Blob([buffer], { type: 'model/gltf-binary' }), `${name}.glb`))) throw new Error('The file was not saved');
      this.host.toast(t(this.lang, 'exported', (buffer.byteLength / 1048576).toFixed(1)).replace('third-beis-hamikdash', name), 5000);
    } catch (error) {
      console.error(error);
      // The text of an error is in English, so the Hebrew page leaves it to the console.
      const reason = this.lang === 'en' ? `: ${error instanceof Error ? error.message : String(error)}` : '';
      this.host.toast(t(this.lang, 'exportFailed') + reason, 8000);
    } finally {
      this.exporting = false;
      // The language may have changed in the meantime, and the button with it.
      this.ref<HTMLButtonElement>('export').disabled = false;
    }
  }
}

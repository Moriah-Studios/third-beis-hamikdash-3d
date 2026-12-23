/**
 * Documentary HUD. Three modes: 'full' (controls), 'cinema' (title card and
 * letterbox only, for video) and 'hidden'.
 *
 * The title card's opacity is computed from film time, not from CSS
 * transitions, so captured frames are repeatable.
 *
 * The interface is written once for each language: `setLanguage` draws it anew,
 * so no word of the other language can be left behind. What the scene shows
 * (era, shittah, sequence, quality, sound) belongs to main.ts. The HUD reads it
 * from `actions.state` and asks for changes through `actions`.
 */
import {
  AMAH, AZARAH, BEIS_HAMITBACHAYIM, BINYAN_ACHORAI, GATE, HAR_HABAYIS,
  HEICHAL, INNER_GATES, KEVESH, KIYOR, KODESH_HAKODASHIM, LEVELS, LISHKOS_HAKODESH, MENORAH, MIZBEACH_HAOLAH,
  MIZBEACH_HAZAHAV, ARON, OUTER_CHAMBERS, OUTER_GATES, BUDGET_EW, PARTITION, POI_LIST, SHULCHAN, SPRING, ULAM,
  amah,
} from '../data/dimensions';
import type { Span, Vec3 } from '../data/dimensions';
import type { PresentDayMode } from '../builders/presentDayMount';
import { TEMPLE_ERAS, TEMPLE_ERA_MAP } from '../data/eras';
import type { EraCamera, TempleEraId } from '../data/eras';
import type { AweMomentId, PlaythroughMenuId, StoryId } from '../data/grandeur';
import type { WeeklyParshaSpotlight } from '../data/parshaLinks';
import { recordShittahExplored, recordSourceRead } from '../data/progressStore';
import type { InspectableKliId } from '../builders/keilimInspector';
import {
  CHAPTER_HE,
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
  getLocaleChapter,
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
import { avodahWindowForHour, formatSolarHour } from '../data/avodahSchedule';
import type { Lang } from '../data/i18n';
import type { AvodahStageGuide } from '../data/avodahGuide';
import { saveOrShareFile } from '../platform';
import { installViewportScrollLock, scrollIntoLocalScrollParent } from './scrollGuard';
import type { FestivalEventId, FestivalEventSpec } from '../data/events';
import type { Narrator } from '../engine/narrator';
import { AVODAH_REALISM_MODES, INDIVIDUAL_KORBAN_SEQUENCE_IDS, isIndividualKorbanSequenceId, isKorbanSequenceId } from '../data/sequencesMeta';
import type { AvodahRealismMode, SequenceId, SequenceLibrary } from '../data/sequencesMeta';
import type { AvodahSequence, SequenceStage } from '../data/sequences';
import type { ComparisonRow } from '../data/erasProse';
import type { ChangelogEntry } from '../data/changelog';
import type { LiveMikdashMoment } from '../data/liveSchedule';
import { ensureCertainty, getLoadedCertainty } from '../data/certaintyLevels';
import { DEFAULT_SHITTAH, SHITTAH_KEYS, changedShittahKeys, ensureShittos, getLoadedShittos } from '../data/shittahDefaults';
import type { ShittahOptions } from '../data/shittahDefaults';
import { AMAH_STANDARDS, BASE_AMAH_METERS, formatHalachicMetric, worldMetersToTempleAmos, type AmahStandardId } from '../data/units';
import { CHAPTER_SOURCES, SOURCE_INDEX_MAP, areFullSourcesLoaded, ensureFullSources, getLoadedSources } from '../data/sourcesIndex';
import type { SourceIndexEntry } from '../data/sourcesIndex';
import type { CinematicFlythrough, FilmChapter } from '../cinematic/flythrough';
import type { AudioBusName, AudioMixerState } from '../engine/audioEngine';
import type { AccountSnapshot } from '../data/accountClient';
import { TempleMinimap, getKedushahZone } from './minimap';
import type { FeedbackContext, FeedbackModal } from './feedbackModal';
import {
  VISUAL_CONTEXT_LENSES, belongsTo, bindReportLinks, categoryPills, certaintyKey, comparisonTable, eraDetail, erasPanel, escapeHtml, findSources, playPanel, scopePills,
  readingHome, readingShownIn, sharedReadingView, shittosGroups, shittosPanel, sourceDetail, sourceDetailPreview, sourceLibraryCounts, sourceOfStop, sourceRows, sourcesScaleNote, sourceTotal, sourceView, stageBody, t, tourRows, viewsLensesSection, viewsStructureSection,
  type VisualContextLensState,
} from './sourcesView';
import type { CategoryFilter, EraScope } from './sourcesView';
import { SHARE_ICON, buildShittahShareUrl, buildSourceShareUrl, encodeShittah, shareItem, shareLabel } from './shareLink';
import { holdFocus } from './heldFocus';

export type HudMode = 'full' | 'cinema' | 'hidden';
export const HUD_MODES: readonly HudMode[] = ['full', 'cinema', 'hidden'];
export type Quality = 'ultra_low' | 'low' | 'medium' | 'high' | 'ultra';
export const QUALITIES: readonly Quality[] = ['ultra_low', 'low', 'medium', 'high', 'ultra'];

/** The festivals, which load when they are first needed. */
export type EventLibrary = typeof import('../data/events');
/** Plain-language stage guides and 3D callout anchors, lazy-loaded alongside events and sequences. */
export type AvodahGuideLibrary = typeof import('../data/avodahGuide');
/** What the stage player can show: the order of the Avodah, or a festival. */
export type GuideId = SequenceId | FestivalEventId;

/** What the scene shows. main.ts owns it. */
export interface SceneState {
  readonly era: TempleEraId;
  readonly today: PresentDayMode;
  readonly todayOpacity: number;
  readonly shittah: Readonly<ShittahOptions>;
  readonly sequence: {
    readonly id: GuideId;
    readonly stage: number;
    /** Moves on by itself when the time of the stage is over. */
    readonly playing: boolean;
    /** Share of the stage that has passed, 0..1. */
    readonly progress: number;
  } | null;
  /** Null until `loadEvents` has done its work. */
  readonly events: EventLibrary | null;
  /** The stages of the daily service and of Yom Kippur. Null until `loadEvents` has done its work, as `events` is. */
  readonly sequences: SequenceLibrary | null;
  /** Plain-language headlines, Quick Facts, steps, and 3D callouts for every stage. Null until loaded. */
  readonly avodahGuide: AvodahGuideLibrary | null;
  /** What the sources place at this hour. `following` is true while the scene shows it. Null until the calendar has loaded. */
  readonly live: { readonly moment: LiveMikdashMoment; readonly following: boolean } | null;
  readonly quality: Quality;
  readonly showPeople?: boolean;
  readonly overheardVoices?: boolean;
  readonly immersiveUi?: boolean;
  readonly renderer?: 'webgl' | 'webgpu';
  readonly rendererSummary?: string;
  readonly webgpuSupported?: boolean;
  readonly sound: boolean;
  readonly soundAutoplayBlocked?: boolean;
  readonly audioMixer?: AudioMixerState;
  readonly scaleRef: boolean;
  readonly existingPlatform: boolean;
  readonly matmoniyos: boolean;
  readonly sanctuaryCutaway: boolean;
  readonly classroom: boolean;
  readonly kedushah: boolean;
  readonly visualContext?: VisualContextLensState;
  /** The city of Chizkiyahu’s time around Bayis Rishon: the Broad Wall and the houses on the Western Hill. */
  readonly rishonBroadWall: boolean;
  /** How the rites of the Avodah are drawn: clean classroom marks, or the halachic mechanics as they were done. */
  readonly realism: AvodahRealismMode;
  readonly studyModalOpen: boolean;
  /** Whether the scene is currently showing night lighting (live Jerusalem night or dark solar hour). */
  readonly isNight?: boolean;
  /** Whether the sky is actively following live Jerusalem night hours. */
  readonly liveNight?: boolean;
  /** Whether continuous 24-hour dawn-to-night solar timelapse is currently sweeping. */
  readonly timelapse?: boolean;
  /** Optional account snapshot (from `accountClient.ts`) for top-bar badge, presets, and bookmarks. */
  readonly account?: AccountSnapshot;
}

export interface HudActions {
  openSearch?(): void;
  openAccount?(tab?: 'tours' | 'views' | 'presets' | 'account'): void;
  saveCurrentViewQuick?(): void;
  saveCurrentShittahQuick?(): void;
  applyCustomShittahPreset?(options: Record<string, string>): void;
  toggleSourceBookmark?(sourceId: string, title: string): void;
  readonly state: SceneState;
  /** Redraw after the user changed something. */
  refresh(): void;
  /** The viewer chose an hour of the solar clock, `[0, 24)`. This ends the follow of the present hour. */
  setSolarHour(hour: number): void;
  /** Toggle continuous 24-hour dawn-to-night solar timelapse sweep. */
  setTimelapse?(on: boolean): void;
  exportGLB(): Promise<ArrayBuffer>;
  setLanguage(lang: Lang): void;
  /** Show an era. With `fly`, go to its overview. A sequence that is open goes on there. */
  setEra(era: TempleEraId, fly: boolean): void;
  setPresentDay(mode: PresentDayMode, opacity?: number): void;
  walkChannel(): void;
  visitLandmark(id: string): void;
  setScaleReference(on: boolean): void;
  setExistingPlatform(on: boolean): void;
  setMatmoniyos(on: boolean): void;
  setSanctuaryCutaway(on: boolean): void;
  /** Close the topmost non-modal overlay/lens/card on Escape. Returns true if one was closed. */
  dismissTopOverlay?(): boolean;
  onHudModeChange?(mode: HudMode): void;
  openSpotlight(spotlight: WeeklyParshaSpotlight): void;
  openGuidedTour(): void;
  /** The dock button closes what it opened. The other launchers only open. */
  openListenIn?(toggle?: boolean): void;
  openShiur(): void;
  openPassport(options?: { focusOffline?: boolean }): void;
  openShittahCompare?(): void;
  openArchStudio?(): void;
  printSheet(): void;
  setClassroom(on: boolean): void;
  setKedushah(on: boolean): void;
  setVisualContextLens?(lens: keyof VisualContextLensState, on: boolean): void;
  setRishonBroadWall(on: boolean): void;
  /** Show the cards of the first visit again. */
  replayWalkthrough(): void;
  /** Choose the classroom or the realistic view of the rites. Both toggles of the HUD show the choice. */
  setRealismMode(mode: AvodahRealismMode): void;
  openKeilimStudio(id?: InspectableKliId): void;
  playAweMoment(id: AweMomentId): void;
  startPlaythrough(id: PlaythroughMenuId): void;
  watchStory(id: StoryId): void;
  enterVR(): Promise<boolean>;
  /** Change readings. One that concerns only the plan of Bayis Shlishi brings that era into view. */
  setShittah(options: Partial<ShittahOptions>): void;
  /** A place in the Temple, given in amos, in world metres at the length of the amah in view. */
  templeMeters(amos: Vec3): Vec3;
  /** Fetch the festivals, for the list of them. */
  loadEvents(): void;
  startSequence(id: GuideId, stage: number, playing: boolean): void;
  /** Show what happens in the Beis HaMikdash at this hour. */
  goLive(): void;
  playSequence(playing: boolean): void;
  exitSequence(): void;
  setQuality(quality: Quality): void;
  setShowPeople?(on: boolean): void;
  setOverheardVoices?(on: boolean): void;
  setImmersiveUi?(on: boolean): void;
  setRenderer?(mode: 'webgl' | 'webgpu'): void;
  /** Resolves to true when sound plays. */
  toggleSound(): Promise<boolean>;
  setAudioVolume?(target: 'master' | AudioBusName, value: number): void;
  setAudioHrtf?(on: boolean): void;
  /** A link that opens the present view again. */
  shareUrl(): string;
  /** A link that reopens exactly this view: era, hour, language, amah standard and the exact camera. */
  viewUrl(): string;
  /** Full 3D location, camera, navigation mode, lighting, and overlay state for Feedback reproducibility. */
  feedbackDiagnostics?(): Partial<FeedbackContext>;
  /** Turn the two-point measuring ruler on or off. The scene reports back through `setMeasuring`. */
  setMeasure(on: boolean): void;
  /** Duck ambient audio and music while stage voice narration is speaking. */
  onNarratorSpeakingChange?(speaking: boolean): void;
  /** Project a world coordinate in Temple amos to viewport pixels (zero-allocation scratch `out`). */
  projectAmos?(amos: Vec3, out: { x: number; y: number; visible: boolean }): void;
}

export interface HudOptions {
  mode: HudMode;
  lang: Lang;
  /** 2.35:1 letterbox in cinema mode, instead of thin bars. */
  scope?: boolean;
}

// ---------------------------------------------------------------------------
// Dimensions, all derived from the blueprint constants
// ---------------------------------------------------------------------------

const num = (v: number): string => String(Math.round(v * 100) / 100);
const length = (span: Span): number => span[1] - span[0];
const metres = (...amos: number[]): string => amos.map((a) => num(amah(a))).join(' × ') + ' m';
const size = (...amos: number[]): string => `${amos.map(num).join(' × ')} amos · ${metres(...amos)}`;
const eastWest = (name: (typeof BUDGET_EW)[number][0]): number => {
  const row = BUDGET_EW.find(([n]) => n === name)!;
  return row[1] - row[2];
};
const altarHeight = MIZBEACH_HAOLAH.topY - LEVELS.inner;

const DIMENSIONS: Record<string, string> = {
  mount: `Platform ${size(HAR_HABAYIS.size, HAR_HABAYIS.size)}`,
  outer: `Gatehouse ${size(GATE.depth, GATE.width)} · ${OUTER_GATES[0]!.steps.length} steps`,
  court: `Court ${size(eastWest('courtEast'))} deep · ${OUTER_CHAMBERS.length} chambers`,
  inner: `Azarah ${size(AZARAH.size, AZARAH.size)} · ${INNER_GATES[0]!.steps.length} steps`,
  altar: `Base ${size(MIZBEACH_HAOLAH.widths[0], MIZBEACH_HAOLAH.widths[0])} · ${num(altarHeight)} amos high (${metres(altarHeight)})`,
  ramp: `Ramp ${size(KEVESH.length, KEVESH.width)}`,
  basin: `Basin ${size(KIYOR.size[0])} across · ${KIYOR.spigots.length} spouts`,
  rings: `${BEIS_HAMITBACHAYIM.rings.length} rings · ${BEIS_HAMITBACHAYIM.tables.length} tables · ${BEIS_HAMITBACHAYIM.nanasim.length} posts`,
  ulam: `Façade ${size(length(ULAM.facade.z), length(ULAM.facade.y))}`,
  heichal: `Hall ${size(length(HEICHAL.interior.x), length(HEICHAL.interior.z), length(HEICHAL.interior.y))}`,
  menorah: `Height ${MENORAH.heightTefachim} tefachim = ${size(MENORAH.height)}`,
  table: `Table ${size(SHULCHAN.size[0], SHULCHAN.size[2])} · ${num(SHULCHAN.size[1])} amos high`,
  incense: `Altar ${size(MIZBEACH_HAZAHAV.size[0], MIZBEACH_HAZAHAV.size[2])} · ${num(MIZBEACH_HAZAHAV.size[1])} amos high`,
  curtain: `Opening ${size(length(PARTITION.opening.y))} high · hall ${num(length(PARTITION.bounds.z))} amos wide`,
  ark: `Room ${size(length(KODESH_HAKODASHIM.interior.x), length(KODESH_HAKODASHIM.interior.z), length(KODESH_HAKODASHIM.interior.y))} · Ark ${size(ARON.size[2], ARON.size[0], ARON.size[1])}`,
  water: `Channel ${size(SPRING.width)} wide at its source`,
  west: `Building ${size(length(BINYAN_ACHORAI.bounds.x), length(BINYAN_ACHORAI.bounds.z))}`,
  chambers: `Each block ${size(length(LISHKOS_HAKODESH[0]!.plot.x), length(LISHKOS_HAKODESH[0]!.plot.z))} · ${LISHKOS_HAKODESH[0]!.stories.length} levels`,
  skyline: `Precinct ${size(HAR_HABAYIS.size, HAR_HABAYIS.size)}`,
};

/** Quick stops of the time slider: the middle of each window of the Avodah, in hours. */
const TIME_STOPS: readonly number[] = [6.5, 12, 15.5, 18, 21.5];
const TIME_MAX = 23.75;

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const ramp = (from: number, to: number, x: number): number => {
  const u = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return u * u * (3 - 2 * u);
};

type ExploreSubTab = 'tour' | 'eras' | 'play';
type DrawerTab = 'play' | 'tour' | 'sources' | 'shittos' | 'eras' | 'avodah' | 'views' | 'settings';
type RailId = 'explore' | 'shittos' | 'avodah' | 'views' | 'sources' | 'settings';
type ShittosViewMode = 'presets' | 'granular';

const EXPLORE_SUBTABS: readonly { id: ExploreSubTab; label: string; hint: string }[] = [
  { id: 'tour', label: 'tabTour', hint: 'inspectorHint' },
  { id: 'eras', label: 'tabEras', hint: 'erasTabHint' },
  { id: 'play', label: 'tabPlay', hint: 'tabPlayHint' },
];

const RAIL_ITEMS: readonly { id: RailId; label: string; hint: string; icon: 'compass' | 'scale' | 'flame' | 'layers' | 'book' | 'gear' }[] = [
  { id: 'explore', label: 'railExplore', hint: 'inspectorHint', icon: 'compass' },
  { id: 'shittos', label: 'railShittos', hint: 'shittosTabHint', icon: 'scale' },
  { id: 'avodah', label: 'railAvodah', hint: 'tabGuidedHint', icon: 'flame' },
  { id: 'views', label: 'railViews', hint: 'viewsNote', icon: 'layers' },
  { id: 'sources', label: 'railSources', hint: 'sourcesHint', icon: 'book' },
  { id: 'settings', label: 'railSettings', hint: 'settingsNote', icon: 'gear' },
];

const railForView = (view: string | undefined): RailId => {
  if (view === 'tour' || view === 'eras' || view === 'play') return 'explore';
  if (view === 'sources' || view === 'detail') return 'sources';
  if (view === 'shittos' || view === 'avodah' || view === 'views' || view === 'settings') return view;
  return 'explore';
};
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

const DRAWER_TITLE_KEYS: Readonly<Record<DrawerTab | 'detail', string>> = {
  tour: 'railExplore',
  eras: 'railExplore',
  play: 'railExplore',
  shittos: 'railShittos',
  avodah: 'railAvodah',
  views: 'viewsTitle',
  sources: 'railSources',
  detail: 'railSources',
  settings: 'settingsTitle',
};
/** The two lists inside the avodah tab. */
type GuideList = 'daily' | 'festivals';

const isFestival = (id: GuideId): id is FestivalEventId => (FESTIVAL_IDS as readonly string[]).includes(id);
/** The sequences of the daily list. The Order of the Offerings and each dedicated Korban sequence stand beside the Tamid, not among the festivals. */
const DAILY_GUIDES: readonly GuideId[] = ['tamid', 'korbanos', ...INDIVIDUAL_KORBAN_SEQUENCE_IDS];
/** The sequences whose rites have a classroom and a realistic view. */
const REALISM_GUIDES: readonly GuideId[] = ['korbanos', ...INDIVIDUAL_KORBAN_SEQUENCE_IDS, 'tamid', 'yom_kippur'];
const REALISM_KEYS: Readonly<Record<AvodahRealismMode, { label: string; hint: string }>> = {
  classroom: { label: 'realismClassroom', hint: 'realismClassroomHint' },
  realistic: { label: 'realismRealistic', hint: 'realismRealisticHint' },
};

/**
 * The segmented Classroom | Realistic toggle. The settings menu shows it with its label and a line of help; the stage
 * player shows the pill alone. Every button carries `data-realism`, so one pass keeps both in step.
 */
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

/** The late-monarchy city around Bayis Rishon. `syncEra` shows it in that era only, in the settings and over the eras. */
const broadWallToggle = (lang: Lang): string => `<div class="hud-broad-wall" data-broad-wall-row hidden>
      <button type="button" class="hud-button" data-broad-wall aria-pressed="true">${escapeHtml(t(lang, 'broadWallToggle'))}</button>
      <span class="hud-realism-hint">${escapeHtml(t(lang, 'broadWallHint'))}</span>
    </div>`;

/** The halachic class of a stage of the Order of the Offerings, and what the chosen view shows of it. */
const korbanContext = (stage: SequenceStage, realism: AvodahRealismMode, lang: Lang, { getKorbanNote, KORBAN_STAGE_INFO }: SequenceLibrary): string => {
  const kind = stage.sceneState.korbanStage;
  if (!kind) return '';
  const { classification } = KORBAN_STAGE_INFO[kind];
  return `<div class="korban-context" data-classification="${classification}" data-realism-mode="${realism}">
      <span class="korban-class-pill" title="${escapeHtml(t(lang, 'korbanClassLabel'))}">${escapeHtml(t(lang, classification))}</span>
      <span class="korban-mode-pill">${escapeHtml(t(lang, REALISM_KEYS[realism].label))}</span>
      <p class="korban-note">${escapeHtml(getKorbanNote(kind, realism, baseLang(lang)))}</p>
    </div>`;
};
/** The second list. Yom Kippur is a sequence of the Avodah, and stands in its place in the year. */
/** All festivals and Yom Kippur, checked against `FESTIVAL_GROUPS`. */

interface CardContent {
  key: string;
  title: string;
  hebrew: string;
  dimension: string;
  caption: string;
  source: string;
}

/** Words for the card over the scene, in either language, while the view stays as it was left. */
interface Focus { key: string; serial: number; content(lang: Lang): Omit<CardContent, 'key'> }

const icon = (path: string): string =>
  `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const ICONS = {
  search: icon('<circle cx="8.5" cy="8.5" r="5.8"/><path d="m13 13 4.5 4.5"/>'),
  user: icon('<circle cx="10" cy="7" r="3.2"/><path d="M3.8 17c.6-3 3.1-4.8 6.2-4.8s5.6 1.8 6.2 4.8"/>'),
  bookmark: icon('<path d="M5 3.5h10v13l-5-3-5 3z"/>'),
  vr: icon('<path d="M2 6.5Q2 5 4 5h12q2 0 2 1.5v7q0 1.5-2 1.5h-2.5L11 12.5H9L6.5 15H4q-2 0-2-1.5z"/><circle cx="6" cy="9.5" r="1.4"/><circle cx="14" cy="9.5" r="1.4"/>'),
  sound: icon('<path d="M3 8v4h3l4 3.5v-11L6 8z"/><path class="wave" d="M13 7.2a4 4 0 0 1 0 5.6M15.3 5a7 7 0 0 1 0 10"/><path class="mute" d="m13.2 8 4 4m0-4-4 4"/>'),
  ear: icon('<path d="M6.2 8a3.9 3.9 0 0 1 7.8 0c0 3.2-3.2 3.9-3.2 6.6A2.4 2.4 0 0 1 6.6 16"/><path d="M8.4 8.2a1.7 1.7 0 0 1 3.4 0c0 1.2-1.4 1.6-1.4 2.7"/>'),
  feedback: icon('<path d="M4 4.5h12v8H9.2L6 15.8v-3.3H4z"/><path d="M7.2 7.6h5.6M7.2 9.9h3.4"/>'),
  share: icon('<path d="M8.4 11.6a3 3 0 0 0 4.3 0l3-3a3 3 0 0 0-4.3-4.3l-1 1M11.6 8.4a3 3 0 0 0-4.3 0l-3 3a3 3 0 0 0 4.3 4.3l1-1"/>'),
  export: icon('<path d="M10 3v9m-3.5-3.5L10 12l3.5-3.5M3.5 13v3.5h13V13"/>'),
  apps: icon('<rect x="3" y="3.5" width="5.5" height="5.5" rx="1"/><rect x="11.5" y="3.5" width="5.5" height="5.5" rx="1"/><rect x="3" y="11" width="5.5" height="5.5" rx="1"/><path d="M14.2 11v5.5M11.5 13.8H17"/>'),
  news: icon('<path d="M10 2.8 11.8 8.2 17.2 10l-5.4 1.8L10 17.2l-1.8-5.4L2.8 10l5.4-1.8z"/>'),
  keyboard: icon('<rect x="2.2" y="5" width="15.6" height="10" rx="1.6"/><path d="M5.2 8.2h1M8 8.2h1M10.8 8.2h1M13.6 8.2h1M5.2 10.7h1M8 10.7h1M10.8 10.7h1M13.6 10.7h1M6.6 13.1h6.8"/>'),
  ruler: icon('<path d="m3 13.5 10.5-10 3.5 3.5-10.5 10z"/><path d="m6.2 10.4 1.7 1.7M8.8 7.9l1.2 1.2M11.4 5.4l1.7 1.7"/>'),
  hud: icon('<path d="M3 7V3.5h3.5M13.5 3.5H17V7M17 13v3.5h-3.5M6.5 16.5H3V13"/>'),
  eye: icon('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.2"/>'),
  more: icon('<path d="M4 6h12M4 10h12M4 14h12"/>'),
  close: icon('<path d="m5 5 10 10M15 5 5 15"/>'),
  exitWalk: icon('<path d="M8.5 3.5H4.5a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4"/><path d="M12.5 13.5 16 10l-3.5-3.5"/><path d="M16 10H7.5"/>'),
  prev: icon('<path d="M12.5 4.5 7 10l5.5 5.5"/>'),
  next: icon('<path d="M7.5 4.5 13 10l-5.5 5.5"/>'),
  compass: icon('<circle cx="10" cy="10" r="7"/><polygon points="8,8 13.8,6.2 12,12 6.2,13.8"/>'),
  scale: icon('<path d="M10 3v14M5 17h10M4 7h12M6 7l-2 5h4zM14 7l-2 5h4z"/>'),
  flame: icon('<path d="M10 3c2.5 3 4.5 5.4 4.5 8.5a4.5 4.5 0 1 1-9 0c0-2 .9-3.7 2-5.1.1 1.4.8 2.2 1.6 2.6C8.6 6.8 9.2 4.8 10 3z"/>'),
  layers: icon('<path d="M10 3.5 16.5 7 10 10.5 3.5 7zM3.5 10.5 10 14l6.5-3.5M3.5 13.5 10 17l6.5-3.5"/>'),
  book: icon('<path d="M3.5 4.5h5a2 2 0 0 1 1.5.7 2 2 0 0 1 1.5-.7h5v11h-5a1.8 1.8 0 0 0-1.5.8 1.8 1.8 0 0 0-1.5-.8h-5z"/>'),
  gear: icon('<circle cx="10" cy="10" r="2.8"/><path d="M10 3v1.8M10 15.2V17M3 10h1.8M15.2 10H17M5 5l1.3 1.3M13.7 13.7L15 15M15 5l-1.3 1.3M6.3 13.7L5 15"/>'),
  sun: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="8" r="3.1"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.15 1.15M11.45 11.45l1.15 1.15M12.6 3.4l-1.15 1.15M4.55 11.45 3.4 12.6"/></svg>',
};

/** The words of a chapter, which the films of the earlier eras keep in another form than that of Bayis Shlishi. */
function chapterWords(chapter: FilmChapter, lang: Lang): Omit<CardContent, 'key'> {
  if ('en' in chapter) {
    const { [baseLang(lang)]: text, he } = chapter;
    return { title: text.title, hebrew: he.title, dimension: text.dimension, caption: text.subtitle, source: text.citation };
  }
  const locCh = getLocaleChapter(lang, chapter.id);
  if (locCh) {
    return {
      title: locCh.title,
      hebrew: isRtlLang(lang) ? locCh.title : chapter.hebrew,
      dimension: locCh.dimension,
      caption: locCh.caption,
      source: isRtlLang(lang) ? CHAPTER_HE[chapter.id]!.citation : (CHAPTER_SOURCES[chapter.id] ?? chapter.source),
    };
  }
  const he = CHAPTER_HE[chapter.id]!;
  return baseLang(lang) === 'he'
    ? { title: he.title, hebrew: he.title, dimension: he.dimension, caption: he.subtitle ?? '', source: he.citation }
    : { title: chapter.title, hebrew: chapter.hebrew, dimension: DIMENSIONS[chapter.id] ?? '', caption: chapter.caption, source: CHAPTER_SOURCES[chapter.id] ?? chapter.source };
}

const isStagingEnv = typeof window !== 'undefined' && (
  window.location.hostname.startsWith('staging.') ||
  new URLSearchParams(window.location.search).get('env') === 'staging'
);

function amahBadgeHtml(lang: Lang, amahStandard: Exclude<AmahStandardId, 'rav_chaim_naeh'>): string {
  if (amahStandard === 'rav_moshe_54') {
    return isRtlLang(lang)
      ? '<span class="hud-amah-badge-prefix">הגר״מ · </span><span dir="ltr">54</span> ס״מ'
      : escapeHtml(t(lang, 'ravMosheBadge')).replace(/^([^·]+·\s*)/, '<span class="hud-amah-badge-prefix">$1</span>');
  }
  return isRtlLang(lang)
    ? '<span class="hud-amah-badge-prefix">חזון איש · </span><span dir="ltr">57.6</span> ס״מ'
    : escapeHtml(t(lang, 'chazonIshBadge'));
}

/** What depends on the era is left empty here. `syncEra` fills it. */
function template(lang: Lang): string {
  const w = (key: string): string => escapeHtml(t(lang, key));
  const envKind = isStagingEnv ? 'staging' : 'beta';
  const translated = (key: string, en: string, he: string): string =>
    UI_STRINGS[baseLang(lang)][key] ? w(key) : escapeHtml(baseLang(lang) === 'he' ? he : en);
  const group = (key: string, en: string, he: string): string =>
    `<div class="hud-extras-group-label" role="heading" aria-level="2">${translated(key, en, he)}</div>`;
  const envLabel = isStagingEnv ? 'stagingBadge' : 'betaBadge';
  const envTitle = isStagingEnv ? 'stagingBadgeTitle' : 'betaBadgeTitle';
  const options = (values: readonly string[]): string => values.map((v) => `<option value="${v}">${w(v)}</option>`).join('');
  // A trailing parenthetical, such as the licence in "Export .glb (GPL v3)", stays on one line, so a narrow
  // button never leaves its last word and bracket alone on the second line.
  const labelText = (key: string): string => {
    const text = t(lang, key);
    const note = /^(.*\S)\s+(\([^()]+\))$/u.exec(text);
    return note ? `${escapeHtml(note[1]!)} <span class="hud-nowrap">${escapeHtml(note[2]!)}</span>` : escapeHtml(text);
  };
  const iconButton = (ref: keyof typeof ICONS, label: string, hint = label): string =>
    `<button type="button" class="hud-button hud-icon" data-ref="${ref}" title="${w(hint)}" aria-label="${w(label)}">${ICONS[ref]}<span class="hud-icon-label">${labelText(label)}</span></button>`;
  return `
<div class="hud-vignette" aria-hidden="true"></div>
<div class="hud-bar hud-bar-top" aria-hidden="true"></div>
<div class="hud-bar hud-bar-bottom" aria-hidden="true"></div>

<header class="hud-top hud-panel">
  <div class="hud-brand notranslate" translate="no">
    <h1 class="hud-brand-heading">
      <button type="button" class="hud-brand-trigger notranslate" translate="no" data-ref="eraTrigger" aria-haspopup="menu" aria-expanded="false" title="${escapeHtml(getLocaleMisc(lang)?.eraTrigger ?? (isRtlLang(lang) ? 'החלף תקופה / מקדש' : 'Switch Era / Beis HaMikdash'))}">
        <span class="hud-brand-row notranslate" translate="no">
          <span class="hud-brand-he notranslate" data-ref="brandHebrew" lang="he" dir="rtl" translate="no"></span>
          <span class="hud-env-badge" data-ref="envBadge" data-env="${envKind}" title="${w(envTitle)}">${w(envLabel)}</span>
          <svg class="hud-brand-chevron" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg>
        </span>
        ${lang !== 'he' ? '<span class="hud-brand-en" data-ref="brandTitle"></span>' : ''}
      </button>
    </h1>
    <div class="hud-era-menu notranslate" translate="no" data-ref="eraMenu" role="menu" aria-label="${escapeHtml(getLocaleMisc(lang)?.eraMenu ?? (isRtlLang(lang) ? 'בחר תקופה או מקדש' : 'Choose Temple Era'))}" hidden inert>
      ${TEMPLE_ERAS.map((e) => {
        const heName = e.id === 'bayis_shlishi' ? t(lang, 'brandHebrew') : e.he.name;
        const enName = e.id === 'bayis_shlishi' ? t(lang, 'title') : localizeEraName(lang, e).split(' (')[0]!;
        return `<button type="button" class="hud-era-item" role="menuitemradio" data-era-pick="${e.id}" aria-checked="false">
          <span class="hud-era-item-names">
            <span class="hud-era-item-he notranslate" lang="he" dir="rtl" translate="no">${escapeHtml(heName)}</span>
            ${lang !== 'he' ? `<span class="hud-era-item-en">${escapeHtml(enName)}</span>` : ''}
          </span>
          <span class="hud-era-item-check" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3.5 8.5 3 3 6-6.5"/></svg></span>
        </button>`;
      }).join('')}
    </div>
  </div>
  <span class="hud-amah-badge" data-ref="amahBadge" role="status" title="${escapeHtml(AMAH_STANDARDS.chazon_ish.label[baseLang(lang)])}" hidden>${amahBadgeHtml(lang, 'chazon_ish')}</span>
  <div class="hud-top-actions">
    <button type="button" class="hud-button hud-walk-menu" data-ref="walkMenu" aria-label="${w('walkMenuBtn')}" title="${w('walkMenuBtn')}">${w('walkMenuBtn')}</button>
    <button type="button" class="hud-button hud-icon hud-search-btn" data-ref="searchOpen" aria-haspopup="dialog" aria-keyshortcuts="/ Control+k Meta+k" aria-label="${translated('searchOpen', 'Search', 'חיפוש')}" title="${translated('searchOpenHint', 'Search', 'חיפוש')}">${ICONS.search}<kbd class="hud-search-kbd" aria-hidden="true">/</kbd></button>
    <button type="button" class="hud-button hud-icon hud-account-btn" data-ref="accountBtn" aria-haspopup="dialog" aria-label="${w('accountSignIn')}" title="${w('accountSignIn')}" hidden>${ICONS.user}<span class="hud-account-initials" data-ref="accountInitials" hidden></span></button>
    <button type="button" class="hud-button hud-icon hud-quick-sound" data-ref="soundQuick" aria-pressed="false" title="${w('soundQuickHint')}" aria-label="${w('soundOff')}">${ICONS.sound}</button>
    <button type="button" class="hud-button hud-icon hud-quick" data-ref="hudQuick" title="${w('hideUi')}" aria-label="${w('hideUi')}">${ICONS.eye}</button>
  </div>
</header>

<div class="hud-modes-float hud-panel" data-ref="modesFloat">
  <div class="hud-segment hud-modes" role="group" aria-label="${w('cameraMode')}">
    <button type="button" data-ref="modeFilm">${w('film')}</button>
    <button type="button" data-ref="modeExplore">${w('explore')}</button>
    <button type="button" data-walk data-ref="walk" title="${w('walkHint')}">${w('walk')}</button>
  </div>
  <div class="hud-segment hud-modes">
    <button type="button" class="hud-listen" data-ref="listenInDock" style="display:grid;place-items:center;min-width:44px" aria-expanded="false" title="${w('listenInHint')}" aria-label="${w('listenIn')}">${ICONS.ear}</button>
  </div>
</div>

<nav class="hud-rail hud-panel" data-ref="rail" aria-label="${w('railNavLabel')}">
  ${RAIL_ITEMS.slice(0, 5).map((item) => {
    const tip = item.id === 'sources'
      ? (() => { const { torah, archaeology } = sourceLibraryCounts(); return escapeHtml(t(lang, 'sourcesTabHint', torah, archaeology)); })()
      : w(item.hint);
    return `<button type="button" class="hud-rail-btn" data-rail="${item.id}" aria-expanded="false" aria-pressed="false" title="${tip}" aria-label="${w(item.label)}">${ICONS[item.icon]}<span class="hud-rail-label">${w(item.label)}</span></button>`;
  }).join('')}
  <div class="hud-rail-spacer" aria-hidden="true"></div>
  <button type="button" class="hud-rail-btn" data-rail="settings" aria-expanded="false" aria-pressed="false" title="${w('settingsNote')}" aria-label="${w('railSettings')}">${ICONS.gear}<span class="hud-rail-label">${w('railSettings')}</span></button>
</nav>

<div class="hud-live-row" data-ref="liveRow">
  <button type="button" class="hud-live" data-ref="live" aria-describedby="hud-live-more" hidden>
    <i class="live-dot" aria-hidden="true"></i>
    <span class="live-text"><b>${w('live')}</b> <span data-ref="liveWhat"></span></span>
    <span class="live-sub" data-ref="liveSub"></span>
  </button>
  <div class="hud-live-more hud-panel" data-ref="liveMore" id="hud-live-more" role="tooltip"></div>
  <div class="hud-live-promo" data-ref="livePromo" role="region" aria-label="${w('featuredPromoLabel')}" hidden>
    <button type="button" class="hud-live-promo-cta" data-ref="livePromoBtn">
      <i class="hud-live-promo-dot" aria-hidden="true"></i>
      <span class="hud-live-promo-text" data-ref="livePromoText"></span>
    </button>
    <button type="button" class="hud-live-promo-dismiss" data-ref="livePromoDismiss" title="${w('featuredPromoDismiss')}" aria-label="${w('featuredPromoDismiss')}">${ICONS.close}</button>
  </div>
  <button type="button" class="hud-live-day" data-ref="liveDay" hidden>
    <span class="live-day-icon" aria-hidden="true">${ICONS.sun}</span>
    <span class="live-day-full">${w('nightHintDesktop')}</span>
    <span class="live-day-short">${w('nightHintShort')}</span>
  </button>
</div>

<section class="hud-card" data-ref="card" aria-live="polite">
  <p class="hud-card-he" data-ref="cardHebrew" lang="he" dir="rtl"></p>
  <h2 class="hud-card-title" data-ref="cardTitle"></h2>
  <p class="hud-card-dim" data-ref="cardDim"></p>
  <p class="hud-card-caption" data-ref="cardCaption"></p>
  <p class="hud-card-source" data-ref="cardSource"></p>
  <button type="button" class="hud-card-toggle" data-ref="cardToggle" aria-expanded="false" hidden>${w('cardMore')}</button>
  <button type="button" class="hud-card-share" data-ref="cardShare" title="${escapeHtml(shareLabel(lang, 'shareItem'))}">${SHARE_ICON}<span>${escapeHtml(shareLabel(lang, 'share'))}</span></button>
</section>

<div class="hud-stage-labels" data-ref="stageLabelsLayer" aria-hidden="true" hidden>
  <div class="stage-callout" data-callout-slot="0" hidden><i></i><span></span></div>
  <div class="stage-callout" data-callout-slot="1" hidden><i></i><span></span></div>
  <div class="stage-callout" data-callout-slot="2" hidden><i></i><span></span></div>
  <div class="stage-callout" data-callout-slot="3" hidden><i></i><span></span></div>
</div>

<section class="hud-stage hud-panel is-compact" data-ref="stage" aria-label="${w('avodahTitle')}" hidden>
  <header>
    <div class="stage-head">
      <p class="stage-meta" data-ref="stageCount"></p>
      <p class="stage-compact-title" data-ref="stageTitle"></p>
      <p class="stage-live-caption" data-ref="stageHeadline"></p>
    </div>
    <div class="stage-head-actions">
      ${realismToggle(lang, 'stage')}
      <button type="button" class="hud-button" data-ref="stageVoice" aria-pressed="false">${w('stageVoice')}</button>
      <button type="button" class="hud-button" data-ref="stageLabels" aria-pressed="false">${w('stageLabels')}</button>
      <button type="button" class="hud-button" data-ref="stageToggle" aria-expanded="false">${w('stageShowDetails')}</button>
      <button type="button" class="hud-button stage-exit-btn" data-ref="stageExit" aria-label="${w('exitSequence')}" title="${w('exitSequence')}"><span class="stage-exit-label" data-ref="stageExitLabel">${w('exitSequence')}</span><span class="stage-exit-icon" aria-hidden="true">${ICONS.close}</span></button>
    </div>
  </header>
  <div class="korban-views-bar" data-ref="korbanViews" role="group" aria-label="${w('korbanViewsLabel')}" hidden></div>
  <div class="stage-body" data-ref="stageBody" aria-live="polite"></div>
  <footer>
    <button type="button" class="hud-button hud-icon" data-ref="stagePrev" title="${w('prevStage')}" aria-label="${w('prevStage')}">${ICONS.prev}</button>
    <button type="button" class="hud-play" data-ref="stagePlay"></button>
    <button type="button" class="hud-button hud-icon" data-ref="stageNext" title="${w('nextStage')}" aria-label="${w('nextStage')}">${ICONS.next}</button>
    <div class="stage-dots" data-ref="stageDots"></div>
  </footer>
</section>

<p class="hud-help" data-ref="help"></p>

<div class="hud-pad" data-ref="pad" role="application" aria-label="${w('movePad')}"><i data-ref="padKnob"></i></div>
<button type="button" class="hud-walk-exit" data-ref="walkExit" hidden>${ICONS.exitWalk}<span>${w('exitWalk')}</span></button>
<button type="button" class="hud-today-pill" data-ref="todayPill" hidden aria-label="${escapeHtml(getLocaleMisc(lang)?.todayPillAria ?? (isRtlLang(lang) ? 'יציאה משכבת ימינו' : 'Exit present-day overlay'))}"><span data-ref="todayPillLabel">${escapeHtml(getLocaleMisc(lang)?.todayPillLabel ?? (isRtlLang(lang) ? 'שכבת ימינו · יציאה' : 'Present-Day Overlay · Exit'))}</span>${ICONS.close}</button>

<footer class="hud-timeline hud-panel">
  <div class="hud-now-playing" data-ref="nowPlaying" role="status" aria-live="polite" hidden>
    <span class="hud-np-dot" aria-hidden="true"></span>
    <span class="hud-np-label" data-ref="nowPlayingLabel"></span>
    <span class="hud-np-title" data-ref="nowPlayingTitle"></span>
  </div>
  <div class="hud-transport">
    <button type="button" class="hud-play" data-ref="play" aria-label="${w('play')}"></button>
    <span class="hud-chapter-label" data-ref="chapterLabel"></span>
    <span class="hud-time" data-ref="time"></span>
    <div class="hud-scrub">
      <input type="range" data-ref="scrub" min="0" max="0" step="0.01" value="0" aria-label="${w('filmTime')}" />
      <span data-ref="marks" style="display:contents"></span>
    </div>
    <span class="hud-time" data-ref="end"></span>
  </div>
  <nav class="hud-chapters" data-ref="chapters" aria-label="${w('chapters')}"></nav>
</footer>

<aside class="hud-drawer hud-panel" data-ref="drawer" data-view="tour" aria-label="${w('guideLabel')}" tabindex="-1" inert>
  <button type="button" class="hud-sheet-handle" data-ref="sheetHandle" aria-expanded="false" aria-label="${w('expandPanel')}" title="${w('expandPanel')}"></button>
  <header class="hud-drawer-head">
    <div class="hud-drawer-head-main">
      <h2 class="hud-drawer-title" data-ref="drawerTitle">${w('railExplore')}</h2>
      <div class="src-tabs hud-explore-subtabs" data-ref="exploreSubtabs" role="group" aria-label="${w('inspectorLists')}">
        ${EXPLORE_SUBTABS.map(({ id, label, hint }) => `<button type="button" data-tab="${id}" aria-pressed="false" title="${w(hint)}">${w(label)}</button>`).join('')}
      </div>
    </div>
    <button type="button" class="hud-button hud-icon" data-ref="inspectorClose" title="${w('close')}" aria-label="${w('closeInspector')}">${ICONS.close}</button>
  </header>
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
  <div class="src-catalog">
    <p class="src-scale-note" data-ref="sourceScaleNote" role="note" hidden></p>
    <div class="src-filter">
      <input type="search" data-ref="sourceSearch" placeholder="${w('searchPlaceholder')}" aria-label="${w('searchLabel')}" autocomplete="off" spellcheck="false" />
      <div class="src-pills-wrap">
        <div class="src-pills" data-ref="sourceScope" role="group" aria-label="${w('eraFilter')}"></div>
        <button type="button" class="src-pills-cue" data-ref="sourceScopeCue" data-scroll-pills="sourceScope" aria-hidden="true" tabindex="-1" hidden>${ICONS.next}</button>
      </div>
      <div class="src-pills-wrap">
        <div class="src-pills" data-ref="sourcePills" role="group" aria-label="${w('category')}"></div>
        <button type="button" class="src-pills-cue" data-ref="sourcePillsCue" data-scroll-pills="sourcePills" aria-hidden="true" tabindex="-1" hidden>${ICONS.next}</button>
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
        <button type="button" class="hud-button views-toggle-btn hud-text-button" data-ref="measure" aria-pressed="false" title="${w('measureHint')}">${ICONS.ruler}<span>${w('measureTool')}</span></button>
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
        ${group('settingsGroupView', 'Display & Lighting', 'תצוגה ותאורה')}
        <div class="hud-time" data-ref="timeBox" dir="ltr" role="group" aria-label="${w('timeOfDay')}">
          <output class="hud-time-clock" data-ref="timeClock" dir="ltr" aria-live="off">06:30</output>
          <span class="hud-time-track">
            <input type="range" class="hud-time-range" data-ref="timeSlider" min="0" max="${TIME_MAX}" step="0.25" value="6.5" aria-label="${w('timeOfDay')}" />
            <span class="hud-time-stops" role="presentation">${TIME_STOPS.map((h) => {
              const win = avodahWindowForHour(h);
              const winLabel = avodahWinLabel(win, lang);
              return `<button type="button" class="hud-time-stop" data-hour="${h}" style="--f:${(h / TIME_MAX).toFixed(4)}" aria-label="${formatSolarHour(h)} · ${escapeHtml(winLabel)}" title="${formatSolarHour(h)} · ${escapeHtml(winLabel)}"></button>`;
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
        <button type="button" class="hud-button" data-ref="showPeople" aria-pressed="true">${w('showPeopleToggle')}</button>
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
        <button type="button" class="hud-button hud-text-button" data-ref="copyView" title="${w('copyViewLinkHint')}">${ICONS.share}<span>${w('copyViewLink')}</span></button>
        <button type="button" class="hud-button hud-text-button" data-ref="saveView" hidden>${ICONS.bookmark}<span>${w('saveCurrentView')}</span></button>
        <button type="button" class="hud-button hud-text-button" data-ref="settingsAccount" hidden>${ICONS.user}<span data-ref="settingsAccountLabel">${w('accountSignIn')}</span></button>
        ${iconButton('export', 'export', 'exportHint')}
        <button type="button" class="hud-button hud-text-button" data-ref="appsOpen" aria-haspopup="dialog" title="${w('appsVrHint')}">${ICONS.apps}<span>${w('appsVr')}</span></button>
        <button type="button" class="hud-button" data-ref="replayWalkthrough">${w('walkthroughReplay')}</button>
        <button type="button" class="hud-button hud-text-button" data-ref="whatsNew" aria-haspopup="dialog" title="${w('whatsNewHint')}">${ICONS.news}<span>${w('whatsNew')}</span></button>
        <button type="button" class="hud-button hud-text-button hud-shortcuts-btn" data-ref="shortcutsOpen" aria-haspopup="dialog" title="${w('shortcutsHint')}">${ICONS.keyboard}<span>${w('shortcutsTitle')}</span></button>
        ${iconButton('feedback', 'feedback', 'feedbackHint')}
        <div class="hud-legal-links">
          <a class="hud-license-link" href="/terms" target="_blank" rel="noopener">${w('termsOfService')}</a>
          <span class="hud-legal-sep" aria-hidden="true">·</span>
          <a class="hud-license-link" href="/privacy" target="_blank" rel="noopener">${w('privacyPolicy')}</a>
          <span class="hud-legal-sep" aria-hidden="true">·</span>
          <a class="hud-license-link" href="/LICENSE" target="_blank" rel="noopener">${w('gplLicenseShort')}</a>
        </div>
      </div>
    </div>
  </div>
</aside>

<p class="hud-tip" data-ref="tip" aria-hidden="true" hidden>
  <span class="hud-tip-he" data-ref="tipHebrew" lang="he" dir="rtl"></span>
  <span class="hud-tip-en" data-ref="tipTitle"></span>
  <span class="hud-tip-hint">${w('tipHint')}</span>
</p>

<button type="button" class="hud-restore" data-ref="restore" title="${w('showUi')}" aria-label="${w('showUi')}">${ICONS.eye}</button>

<p class="hud-toast" data-ref="toast" role="status"></p>
`;
}

const practiceBadge = (event: FestivalEventSpec, events: EventLibrary, lang: Lang): string =>
  `<span class="event-practice" data-practice="${event.practice}">${escapeHtml(getLocalePracticeLabel(lang, event.practice) ?? events.FESTIVAL_PRACTICE_LABELS[event.practice][baseLang(lang)])}</span>`;

/** What the sources say about the event in the era in view, and which sources those are. */
const eraNote = (event: FestivalEventSpec, lang: Lang): string => {
  const eff = baseLang(lang);
  const { eraNote: note, citations } = event[eff];
  const locNote = getLocaleEvents(lang)?.[event.id]?.eraNote;
  const sources = citations.map(({ work, ref }) => `${work} ${ref}`).join(' · ');
  return `<p class="event-note" data-practice="${event.practice}"><b>${escapeHtml(localizeEraName(lang, TEMPLE_ERA_MAP[event.era]))}</b> ${escapeHtml(locNote ?? note)}${
    sources ? ` <cite>${escapeHtml(sources)}</cite>` : ''}</p>`;
};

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
    return `
  <section class="sequence">
    <h4>${escapeHtml(displayTitle)}</h4>
    <p class="sequence-sub">${escapeHtml(displaySub)}</p>
    ${'practice' in guide ? `<p class="event-facts">${practiceBadge(guide, events!, lang)} <span>${escapeHtml(displayBadge)}</span></p>
    ${eraNote(guide, lang)}` : ''}
    <button type="button" class="hud-button hud-button-gold src-fly" data-sequence="${id}">${escapeHtml(t(lang, 'startEvent'))}</button>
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

/** The date without its year, which has no room in the pill. */
const shortDate = (moment: LiveMikdashMoment, lang: Lang): string => moment.hebrewDate.formatted[lang].replace(/ \S+$/, '');

const avodahWinLabel = (win: ReturnType<typeof avodahWindowForHour>, lang: Lang): string =>
  getLocaleMisc(lang)?.avodahWindows[win.id]?.label ?? win[baseLang(lang)].label;

const shirOf = ({ shirShelYom: { day, psalm, psalmHe, title } }: LiveMikdashMoment, lang: Lang): string => {
  const eff = baseLang(lang);
  const locShir = getLocaleContent(lang)?.shirShelYom[psalm];
  return t(lang, 'liveShir', locShir?.dayName ?? day[eff], eff === 'he' ? psalmHe : psalm, locShir?.opening ?? title[eff]);
};

const liveMomentTitle = (moment: LiveMikdashMoment, lang: Lang): string => {
  const locContent = getLocaleContent(lang);
  if (locContent) {
    const slotTitle = moment.kind === 'sequence' && 'dailySlotId' in moment
      ? locContent.dailyAvodahSlots[moment.dailySlotId]?.title
      : undefined;
    if (slotTitle) return slotTitle;
    if (moment.kind === 'sequence') {
      const seqStage = getLocaleAvodah(lang)?.sequences[moment.sequenceId]?.stages[moment.stageId]?.title;
      if (seqStage) return seqStage;
    } else if (moment.kind === 'event') {
      const evStage = getLocaleEvents(lang)?.[moment.eventId]?.stages[moment.stageId]?.title;
      if (evStage) return evStage;
    }
  }
  return moment.title[baseLang(lang)];
};

const yiFastStoryText = (storyId: string, timing: 'today' | 'upcoming', lang: Lang): { badge: string; cta: string; title: string } | null => {
  const fast = getLocaleContent(lang)?.fastDays[storyId];
  const misc = getLocaleMisc(lang);
  if (!fast || !misc) return null;
  const badge = timing === 'today' ? misc.fastTodayBadge : misc.fastUpcomingBadge;
  return {
    badge,
    cta: `${fast.title} · ${misc.fastWatchSuffix}`,
    title: fast.note,
  };
};

/** True when a night-watch or twilight moment should be omitted because Day view is active. */
const isHiddenNightMoment = (moment: LiveMikdashMoment, isNight: boolean): boolean =>
  !isNight && (
    moment.stageId === 'daily_night_watch'
    || moment.stageId === 'rc_night_watch'
    || moment.lighting === 'twilight'
  );

/** What the pill of the present hour explains when it is pointed at. */
const liveDetail = (moment: LiveMikdashMoment, following: boolean, lang: Lang, hideNightLabel = false): string => {
  const eff = baseLang(lang);
  const { heading, window: { start, end }, source, notes, observances, hebrewDate } = moment;
  const locMisc = getLocaleMisc(lang);
  const headingText = locMisc
    ? (moment.kind === 'sequence' && moment.sequenceId === 'yom_kippur'
      ? (getLocaleAvodah(lang)?.sequences.yom_kippur?.title ?? heading[eff])
      : moment.kind === 'event'
        ? (getLocaleEvents(lang)?.[moment.eventId]?.title ?? heading[eff])
        : locMisc.dailyAvodahHeading)
    : heading[eff];
  // The heading is the name of the festival itself when the hour belongs to one.
  const days = observances.map((one) => one[eff]).filter((name) => hideNightLabel || name !== heading[eff]);
  if (hideNightLabel) {
    return `
  <p class="live-day">${escapeHtml([hebrewDate.formatted[lang], ...days].join(' · '))}</p>
  <p>${escapeHtml(shirOf(moment, lang))}</p>
  ${following ? '' : `<p class="live-return">${escapeHtml(t(lang, 'liveReturn'))}</p>`}`;
  }
  const locSlotDetail = moment.kind === 'sequence' && 'dailySlotId' in moment
    ? getLocaleContent(lang)?.dailyAvodahSlots[moment.dailySlotId]?.detail
    : undefined;
  return `
  <p class="live-day">${escapeHtml([hebrewDate.formatted[lang], ...days].join(' · '))}</p>
  <h3>${escapeHtml(liveMomentTitle(moment, lang))}</h3>
  <p>${escapeHtml(`${headingText} · ${t(lang, 'liveHours', start, end)}`)}</p>
  <p>${escapeHtml(shirOf(moment, lang))}</p>
  ${locSlotDetail ? `<p>${escapeHtml(locSlotDetail)}</p>` : notes.map((note) => `<p>${escapeHtml(note[eff])}</p>`).join('')}` + `
  <p><cite>${escapeHtml(source[eff])}</cite></p>
  ${following ? '' : `<p class="live-return">${escapeHtml(t(lang, 'liveReturn'))}</p>`}`;
};

const NARROW = 860;
/** Phones and tablets: a narrow window, or a short landscape viewport. main.css has the same query. */
const COMPACT_QUERY = '(max-width: 820px), (max-height: 500px)';
/** A tap on the scene opens the card of a vessel in this time after the finger came down. */
const TAP_WINDOW_MS = 1500;
type SheetSize = 'peek' | 'normal' | 'tall';
type SheetDock = 'bottom' | 'top';

// ---------------------------------------------------------------------------
// Apps & VR: where the native apps and the engine packs are found
// ---------------------------------------------------------------------------

const REPOSITORY = 'https://github.com/shliachtx/third-beis-hamikdash-3d';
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
  { id: 'quest', title: 'appsQuestTitle', body: 'appsQuestBody', tip: 'appsQuestTip', tags: ['app.mikdash', 'APK', 'OpenXR'], downloadUrl: `${LATEST_RELEASE}/download/ThirdBeisHaMikdash-MetaQuest.apk`, guide: `${REPOSITORY}/blob/main/engines/unity/README.md` },
  { id: 'android', title: 'appsAndroidTitle', body: 'appsAndroidBody', tags: ['app.mikdash', 'APK'], downloadUrl: `${LATEST_RELEASE}/download/ThirdBeisHaMikdash-Android.apk`, guide: `${REPOSITORY}/blob/main/engines/unity/README.md` },
  { id: 'desktop', title: 'appsDesktopTitle', body: 'appsDesktopBody', tags: ['Unity', 'Unreal Engine 5.4 / 5.5', 'desktop-hd'], downloadUrl: LATEST_RELEASE, guide: `${REPOSITORY}/blob/main/engines/unreal/README.md` },
  { id: 'godot', title: 'appsGodotTitle', body: 'appsGodotBody', tags: ['Godot 4.3+', 'godot'], downloadUrl: LATEST_RELEASE, guide: `${REPOSITORY}/blob/main/docs/ENGINE_PIPELINE.md` },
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
    <button type="button" class="hud-button hud-icon" data-apps="close" title="${w('close')}" aria-label="${w('close')}">${ICONS.close}</button>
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
    <button type="button" class="hud-button hud-icon" data-apps="close" title="${w('close')}" aria-label="${w('close')}">${ICONS.close}</button>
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
    <button type="button" class="hud-button hud-icon" data-apps="close" title="${w('close')}" aria-label="${w('close')}">${ICONS.close}</button>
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

export class TempleHUD {
  private readonly element: HTMLDivElement;
  private readonly refs = new Map<string, HTMLElement>();
  private readonly film: CinematicFlythrough;
  private readonly actions: HudActions;
  private readonly minimap: TempleMinimap;
  private readonly disposeViewportLock: () => void;
  private feedback?: FeedbackModal;
  private apps?: AppsModal;
  private whatsNew?: WhatsNewModal;
  private shortcuts?: ShortcutsModal;
  /** The controls of the other eras are unfolded. Kept while the era and the language change. */
  private otherErasOpen = false;
  private measuring = false;
  /** User-selected Parsha schedule override (null = auto-detect from timezone). */
  private parshaIsrael: boolean | null = null;
  /** Session-scoped dismissal for the seasonal fast-story pill beside `.hud-live`. */
  private promoDismissedKey: string | null = null;
  private lastPromoKey: string | null = null;
  private storyGroupUserPicked = false;
  /** Nodes of other modules that live in the root, and come back after the interface is written anew. */
  private readonly attached = new Set<HTMLElement>();
  private listeners = new AbortController();
  private readonly written = new Map<string, unknown>();
  private viewerX = NaN;
  private viewerY = NaN;
  private viewerZ = NaN;
  private viewerYaw = NaN;
  /** The time slider is being dragged. */
  private scrubbing = false;
  private lang: Lang;
  private currentMode: HudMode = 'full';
  private drawerOpen = false;
  /** Compact stage bar by default so the 3D ceremony remains unobstructed; click Details to read full narration. */
  private stageExpanded = false;
  private stageLabelsOn = false;
  private stageVoiceOn = false;
  private stageNarrator: Narrator | null = null;
  private formatNoVoiceNotice: ((uiLang: Lang, spokenLang?: Lang) => string) | null = null;
  private stageNarratorLoading = false;
  private activeStageGuide: AvodahStageGuide | null = null;
  private readonly projected = { x: 0, y: 0, visible: false };
  private readonly calloutBoxes: { el: HTMLElement; x: number; y: number }[] = [];
  private cardExpanded = false;
  private helpDismissed = false;
  private helpTimer = 0;
  private walkHelpShown = false;
  private chromeIdleTimer = 0;
  private readonly scenePointers = new Map<number, { x: number; y: number }>();
  private readonly interactive = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('deterministic') !== '1';
  /** The list that is open, or that a source card returns to. */
  private tab: DrawerTab = 'tour';
  private lastExploreTab: ExploreSubTab = 'tour';
  private shittosViewMode: ShittosViewMode = 'presets';
  private guideList: GuideList = 'daily';
  private category: CategoryFilter = 'all';
  private scope: EraScope = 'all';
  private hebrewSourcesLoading = false;
  private fullSourcesLoading = false;
  private shittosLoading: Promise<boolean> | null = null;
  private shownSource: string | null = null;
  private focus: Focus | null = null;
  private exporting = false;
  private toastTimer = 0;
  /** True on a phone or a small tablet, where the drawer is a sheet at the foot of the screen. */
  private readonly compact = window.matchMedia(COMPACT_QUERY);
  private readonly landscapeShort = window.matchMedia('(max-height: 500px) and (pointer: coarse), (max-width: 820px) and (max-height: 500px)');
  private stageResizeObserver?: ResizeObserver;
  private liveRowResizeObserver?: ResizeObserver;
  /** Ends the time in which `openShittah` holds its opinion in view. */
  private revealStop?: AbortController;
  private stageLabelRectsAt = 0;
  private stageLabelSlots: {
    el: HTMLElement;
    span: HTMLElement | null;
    hidden: boolean;
    accent: string;
    label: string;
    left: string;
    top: string;
  }[] = [];
  private sourceSearchTimer = 0;
  private lastPillSig = '';
  private lastRevealedScopeKey = '';
  private lastRevealedCatKey = '';
  private cachedTopRect: DOMRect | null = null;
  private cachedLiveRect: DOMRect | null = null;
  private cachedRailRect: DOMRect | null = null;
  private cachedStageRect: DOMRect | null = null;
  private cachedModesRect: DOMRect | null = null;
  private cachedMapRect: DOMRect | null = null;
  private cachedTopLimit = 72;
  private cachedBottomLimit = 0;
  private sheet: SheetSize = 'normal';
  private dock: SheetDock = 'bottom';
  private drawerOpener: HTMLElement | null = null;
  /** Where the next opening of the drawer puts the sheet. Set by a tap on a vessel in the scene. */
  private placement: { size: SheetSize; dock: SheetDock } | null = null;
  private lastTap: { y: number; scene: boolean; at: number } | null = null;
  private readonly onCompactChange = (): void => {
    this.minimap.setCompact(this.compact.matches);
    this.setMore(false);
    this.placement = null;
    this.sheet = 'normal';
    this.dock = 'bottom';
    this.syncSheet();
  };

  constructor(root: HTMLElement, film: CinematicFlythrough, actions: HudActions, options: HudOptions) {
    this.film = film;
    this.actions = actions;
    this.lang = options.lang;
    this.element = document.createElement('div');
    this.element.className = options.scope ? 'hud hud-scope' : 'hud';
    if (window.matchMedia('(pointer: coarse)').matches) this.element.classList.add('has-touch');
    root.appendChild(this.element);
    this.disposeViewportLock = installViewportScrollLock(root, this.element);
    this.minimap = new TempleMinimap((x, z) => {
      this.actions.playSequence(false);
      this.film.travelTo(x, z);
      this.actions.refresh();
    });
    // On a phone the map starts as a small badge, so that it does not cover the scene.
    this.minimap.setCompact(this.compact.matches);
    this.minimap.setPresentOnly(this.actions.state.today === 'present_only');
    this.compact.addEventListener('change', this.onCompactChange);
    this.draw();
    this.syncSheet();
    this.setMode(options.mode);
    window.addEventListener('resize', () => { this.stageLabelRectsAt = 0; }, { signal: this.listeners.signal, passive: true });
  }

  get mode(): HudMode { return this.currentMode; }

  setMode(mode: HudMode): void {
    this.currentMode = mode;
    this.element.dataset.mode = mode;
    this.minimap.setVisible(mode === 'full');
    if (mode !== 'full') {
      this.closeModals();
      this.setDrawer(false, false);
      this.setMore(false);
      this.showTip(null, 0, 0);
    }
    this.actions.onHudModeChange?.(mode);
    this.sync();
  }

  /** Write the interface anew in that language. What was open stays open. */
  setLanguage(lang: Lang): void {
    if (lang === this.lang) return;
    const { view } = this.ref('drawer').dataset;
    const wide = this.ref('drawer').classList.contains('is-wide');
    const query = this.ref<HTMLInputElement>('sourceSearch').value;
    const opened = [...this.ref('sourceDetail').querySelectorAll('details')].map((card) => card.open);
    const audioDropdownOpen = this.ref<HTMLDetailsElement>('audioDropdown').open;
    this.lang = lang;
    this.draw();
    this.ref<HTMLDetailsElement>('audioDropdown').open = audioDropdownOpen;
    this.ref<HTMLInputElement>('sourceSearch').value = query;
    if (this.tab === 'sources') this.listSources();
    if (this.tab === 'play') void this.loadSpotlight();
    if (this.shownSource) {
      const amahStandard = this.actions.state.shittah.amahStandard;
      this.renderSourceDetail(this.shownSource, lang, amahStandard, opened);
    }
    this.ref('drawer').dataset.view = view;
    if (view === 'shittos') void this.loadShittosPanel();
    this.syncShittosView();
    this.setWide(wide);
    this.setDrawer(this.drawerOpen);
    this.syncTabs();
    this.feedback?.setLanguage(lang);
    this.sync();
  }

  /** Put a node of another module in the root, over the scene. It stays there when the language changes. */
  attach(node: HTMLElement): void {
    this.attached.add(node);
    this.element.appendChild(node);
  }

  /** Remove an attached node so future language rebuilds do not re-append it. */
  detach(node: HTMLElement): void {
    this.attached.delete(node);
    node.remove();
  }

  /** The ruler turned itself on or off, by Escape or by its own button. */
  setMeasuring(on: boolean): void {
    this.measuring = on;
    this.syncMeasuring();
  }

  private syncMeasuring(): void {
    this.refs.get('measure')?.setAttribute('aria-pressed', String(this.measuring));
  }

  /** Where the viewer is, in world metres, and where they face: radians about +Y with zero to the north. */
  setViewer(position: { x: number; y: number; z: number }, yaw: number): void {
    if (position.x === this.viewerX && position.y === this.viewerY && position.z === this.viewerZ && yaw === this.viewerYaw) return;
    this.viewerX = position.x;
    this.viewerY = position.y;
    this.viewerZ = position.z;
    this.viewerYaw = yaw;
    this.minimap.update(position, yaw);
    this.syncTourLocation();
  }

  private lastTourLocSig = '';
  private lastNearbyStop = '';

  /** Live "You are here" location readout and nearest Tour stop indicator for the Tour drawer. */
  private syncTourLocation(): void {
    if (!this.drawerOpen || this.refs.get('drawer')?.dataset.view !== 'tour') return;
    const box = this.refs.get('tourHere');
    if (!box || !Number.isFinite(this.viewerX)) return;
    const { era, shittah } = this.actions.state;
    const scale = AMAH_STANDARDS[shittah.amahStandard].meters / BASE_AMAH_METERS;
    const [xAmos, yAmos, zAmos] = worldMetersToTempleAmos(this.viewerX, this.viewerY, this.viewerZ, scale);
    const zone = getKedushahZone(xAmos, zAmos, era, yAmos);
    const deg = (((-this.viewerYaw * 180) / Math.PI) % 360 + 360) % 360;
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
            if (this.listeners.signal.aborted || this.shownSource !== id) return;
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
        if (this.listeners.signal.aborted || this.shownSource !== id) return;
        const loaded = getLoadedSources()?.SOURCE_MAP[id];
        if (!loaded) return;
        const curAmah = this.actions.state.shittah.amahStandard;
        const curEra = this.actions.state.era;
        const restoreAfterLoad = holdFocus(detail, 'h3');
        detail.innerHTML = sourceDetail(loaded, this.lang, curAmah, curEra);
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
        if (this.listeners.signal.aborted || this.shownSource !== id) return;
        const copy = SOURCE_LOAD_ERROR[this.lang];
        const restoreAfterError = holdFocus(detail, '[data-retry-source]');
        detail.innerHTML = `<div class="src-load-error" role="alert"><p>${escapeHtml(copy.msg)}</p><button type="button" class="hud-button" data-retry-source>${escapeHtml(copy.retry)}</button></div>`;
        detail.querySelector('[data-retry-source]')?.addEventListener('click', () => {
          this.renderSourceDetail(id, this.lang, this.actions.state.shittah.amahStandard);
        }, { once: true });
        restoreAfterError();
      });
  }

  /** Open the source card of an entry. False for an unknown id, or outside the full interface. */
  openSource(id: string): boolean {
    if (!Object.hasOwn(SOURCE_INDEX_MAP, id) || this.currentMode !== 'full') return false;
    const article = this.ref('sourceDetail');
    const amahStandard = this.actions.state.shittah.amahStandard;
    const era = this.actions.state.era;
    const expectedFull = sourceCardsReady() ? '1' : '0';
    if (this.shownSource !== id || article.dataset.amah !== amahStandard || article.dataset.era !== era || article.dataset.full !== expectedFull) {
      this.renderSourceDetail(id, this.lang, amahStandard);
    }
    recordSourceRead(id);
    this.shownSource = id;
    if (this.tab !== 'tour') this.tab = 'sources';
    this.ref('drawer').dataset.view = 'detail';
    this.syncTabs();
    this.showTip(null, 0, 0);
    this.placeSheetForTap();
    this.setDrawer(true);
    article.parentElement!.scrollTop = 0;
    this.focusSourceCard();
    return true;
  }

  /** Go to the title of the source card, if it is open. A shared link needs this once more, after the page has opened. */
  focusSourceCard(): void {
    if (!this.drawerOpen || this.ref('drawer').dataset.view !== 'detail') return;
    this.ref('sourceDetail').querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
  }

  /**
   * Keep keyboard focus on something the viewer can see after the menu that held `launcher` has closed. Order: the
   * element that already has focus (the drawer button that opened the drawer), the launcher itself, the More button
   * on a phone, then the Guide toggle. Without this the focus falls to the body and a closing modal returns there.
   */
  private focusVisibleOpener(launcher: HTMLElement): void {
    const visible = (el: HTMLElement | null): el is HTMLElement =>
      !!el && el.isConnected && el !== document.body && el.getClientRects().length > 0
      && !el.closest('[hidden], [inert]') && getComputedStyle(el).visibility !== 'hidden';
    const here = document.activeElement;
    if (here instanceof HTMLElement && visible(here)) return;
    const activeRailBtn = this.element.querySelector<HTMLElement>(`[data-rail="${railForView(this.ref('drawer').dataset.view)}"]`);
    for (const candidate of [launcher, activeRailBtn, ...this.element.querySelectorAll<HTMLElement>('[data-rail]')]) {
      if (!visible(candidate)) continue;
      candidate.focus({ preventScroll: true });
      return;
    }
  }

  /** True while a drawer, the menu, a window or the ruler of the HUD is open over the scene. */
  get overlayOpen(): boolean {
    return document.body.classList.contains('has-search') || this.drawerOpen || this.measuring || this.element.classList.contains('has-more')
      || this.element.classList.contains('has-era-menu')
      || Boolean(this.apps?.isOpen || this.whatsNew?.isOpen || this.shortcuts?.isOpen || this.feedback?.isOpen());
  }

  /** Close any open HUD drawer, More popover, era switcher, or hover tooltip (e.g. when entering Studio/Story/Playthrough). */
  closeOverlays(): void {
    this.setDrawer(false);
    this.setMore(false);
    this.setEraMenu(false);
    this.showTip(null, 0, 0);
  }

  openShittah(key: keyof ShittahOptions): void {
    this.shittosViewMode = 'granular';
    if (!this.openTab('shittos')) return;
    if (!getLoadedShittos()) {
      // Come back once the panel has its controls, unless the reader has moved on.
      void this.loadShittosPanel().then((ready) => {
        if (ready && this.drawerOpen && this.tab === 'shittos') this.openShittah(key);
      });
      return;
    }
    this.syncShittosView();
    this.viewControl(key);
    // The view may be in another era, whose list puts this control at the top.
    this.sync();
    const choice = this.element.querySelector<HTMLElement>(`[data-shittah="${key}"][aria-pressed="true"]`);
    const folded = choice?.closest('details');
    if (folded) folded.open = true;
    if (choice) {
      // Cards out of view only have an estimated height (`content-visibility`). While they are drawn for the first time
      // the list grows, so the place is set again until it settles or the viewer takes over.
      const drawer = this.ref('drawer');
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

  /** Bring up one list of the drawer. False outside the full interface. */
  openTab(tab: DrawerTab): boolean {
    if (this.currentMode !== 'full') return false;
    this.showTab(tab);
    return true;
  }

  /** Set the Sources category filter and refresh the pill row if Sources is visible. */
  setSourceCategory(category: CategoryFilter): void {
    this.category = category;
    this.written.delete('sourceQuery');
    if (this.tab === 'sources') {
      this.listSources();
      if (this.drawerOpen) {
        this.revealActivePill(this.ref('sourcePills'));
        this.syncPillScrollCues();
      }
    }
  }

  /** Name the thing under the pointer, at a point of the window. Null hides the label. */
  showTip(entry: Pick<SourceIndexEntry, 'titleHe' | 'titleEn'> | null, x: number, y: number): void {
    const tip = this.ref('tip');
    tip.hidden = !entry || this.currentMode !== 'full';
    if (tip.hidden) return;
    this.write('tipHebrew', entry!.titleHe);
    this.write('tipTitle', !isRtlLang(this.lang) ? entry!.titleEn : '');
    const { offsetWidth: w, offsetHeight: h } = tip;
    const left = x + 18 + w > window.innerWidth - 8 ? x - 14 - w : x + 18;
    const top = y + 20 + h > window.innerHeight - 8 ? y - 12 - h : y + 20;
    tip.style.transform = `translate(${Math.max(8, Math.round(left))}px, ${Math.max(8, Math.round(top))}px)`;
  }

  /** Bring the interface in step with the film and the scene. Cheap enough for every frame. */
  sync(): void {
    const { film, lang } = this;
    const { state } = this.actions;
    // First, because the timeline and the lists below belong to the era.
    const eraChanged = this.changed('era', state.era);
    if (eraChanged) this.syncEra();
    // The words state the length of the model at its own scale.
    if (this.changed('amah', state.shittah.amahStandard)) {
      const amahStandard = state.shittah.amahStandard;
      if (this.refs.has('unit')) {
        this.write('unit', t(lang, 'scale').split(' · ')[0]!.replace(String(BASE_AMAH_METERS), String(AMAH_STANDARDS[amahStandard].meters)));
      }
      const note = this.ref('sourceScaleNote');
      const noteHtml = sourcesScaleNote(lang, amahStandard);
      note.hidden = !noteHtml;
      note.innerHTML = noteHtml;
      const badge = this.ref('amahBadge');
      badge.hidden = amahStandard === 'rav_chaim_naeh';
      if (amahStandard !== 'rav_chaim_naeh') {
        badge.title = AMAH_STANDARDS[amahStandard].label[baseLang(lang)];
        badge.innerHTML = amahBadgeHtml(lang, amahStandard);
      }
      this.ref('tour').innerHTML = tourRows(
        lang, DIMENSIONS, state.era, state.scaleRef, state.existingPlatform, state.matmoniyos, state.sanctuaryCutaway, state.today !== 'off', amahStandard, state.visualContext,
      );
      this.ref('eraDetail').innerHTML = eraDetail(state.era, lang, amahStandard);
      this.ref('eraDetail').dataset.amah = amahStandard;
      if (this.shownSource) {
        const detail = this.ref('sourceDetail');
        const opened = [...detail.querySelectorAll('details')].map((card) => card.open);
        this.renderSourceDetail(this.shownSource, lang, amahStandard, opened);
      }
      this.written.delete('card');
    }
    if (this.changed('today', state.today)) {
      const todayActive = state.today !== 'off';
      for (const button of this.element.querySelectorAll<HTMLElement>('[data-today]')) {
        button.setAttribute('aria-pressed', String(button.dataset.today === state.today));
      }
      for (const button of this.element.querySelectorAll<HTMLElement>('[data-today-quick]')) {
        button.setAttribute('aria-pressed', String(todayActive));
        button.classList.toggle('is-active', todayActive);
      }
      const todayPill = this.ref('todayPill');
      todayPill.hidden = !todayActive;
      if (todayActive) {
        const isOnly = state.today === 'present_only';
        const misc = getLocaleMisc(lang);
        this.write(
          'todayPillLabel',
          misc
            ? (isOnly ? misc.todayPillPresentLabel : misc.todayPillLabel)
            : lang === 'he'
              ? (isOnly ? 'המקום בימינו · יציאה' : 'שכבת ימינו · יציאה')
              : (isOnly ? 'Present-Day Site · Exit' : 'Present-Day Overlay · Exit'),
        );
        todayPill.setAttribute(
          'aria-label',
          misc
            ? (isOnly ? misc.todayPillPresentAria : misc.todayPillAria)
            : lang === 'he'
              ? (isOnly ? 'יציאה מתצוגת ימינו' : 'יציאה משכבת ימינו')
              : (isOnly ? 'Exit present-day site' : 'Exit present-day overlay'),
        );
      }
      this.ref('opacityRow').hidden = state.today !== 'overlay';
      this.minimap.setPresentOnly(state.today === 'present_only');
      this.syncBrand();
    }
    const opacity = Math.round(state.todayOpacity * 100);
    if (this.changed('todayOpacity', opacity)) {
      this.ref<HTMLInputElement>('todayOpacity').value = String(opacity);
      this.write('opacityValue', opacity + '%');
    }
    const time = film.time;
    const chapter = film.getCurrentChapter();

    if (this.changed('second', Math.floor(time))) this.write('time', clock(time));
    const tick = Math.round(time * 100);
    if (this.changed('tick', tick) || eraChanged) {
      const scrub = this.ref<HTMLInputElement>('scrub');
      if (scrub.valueAsNumber !== tick / 100) scrub.valueAsNumber = tick / 100;
      scrub.style.setProperty('--progress', `${tick / film.duration}%`);
    }
    if (this.changed('playing', film.playing)) {
      const play = this.ref<HTMLButtonElement>('play');
      play.classList.toggle('is-playing', film.playing);
      play.setAttribute('aria-label', t(lang, film.playing ? 'pause' : 'play'));
    }
    const modeChanged = this.changed('camera', film.mode);
    if (modeChanged) {
      this.element.dataset.camera = film.mode;
      this.ref('modeFilm').setAttribute('aria-pressed', String(film.mode === 'cinematic'));
      if (film.mode === 'explore') {
        if (!this.helpDismissed) this.scheduleHelpDismiss(5000);
      } else {
        this.wakeChrome();
      }
    }
    const walkingChanged = this.changed('walking', film.walking);
    if (walkingChanged || modeChanged) {
      const isWalking = film.mode === 'explore' && film.walking;
      this.ref('walkExit').hidden = !isWalking;
      this.element.classList.toggle('is-walking', isWalking);
      this.ref('modeExplore').setAttribute('aria-pressed', String(film.mode === 'explore' && !isWalking));
    }
    if (walkingChanged) {
      for (const walk of this.element.querySelectorAll<HTMLButtonElement>('[data-walk]')) {
        walk.setAttribute('aria-pressed', String(film.walking));
      }
      this.write('help', t(lang, film.walking ? 'walkHelp' : 'help'));
      if (film.walking && !this.walkHelpShown && this.interactive) {
        this.walkHelpShown = true;
        this.helpDismissed = false;
        this.ref('help').classList.remove('is-dismissed');
        this.scheduleHelpDismiss(4500);
      }
    }
    this.syncTime(film.solarHour);
    if (this.changed('timeLive', state.live?.following ?? false)) {
      this.ref('timeLive').setAttribute('aria-pressed', String(state.live?.following ?? false));
    }
    if (this.changed('timeTimelapse', state.timelapse ?? false)) {
      this.ref('timeTimelapse').setAttribute('aria-pressed', String(state.timelapse ?? false));
    }
    if (this.changed('chapter', chapter) || modeChanged || walkingChanged || eraChanged) {
      this.write('chapterLabel', film.mode === 'cinematic'
        ? ('en' in chapter ? chapterWords(chapter, lang).title : t(lang, chapter.id))
        : t(lang, film.walking ? 'walk' : 'explore'));
      for (const pill of this.element.querySelectorAll<HTMLElement>('[data-chapter]')) {
        const current = film.mode === 'cinematic' && pill.dataset.chapter === chapter.id;
        pill.classList.toggle('is-current', current);
        if (current) {
          const nav = pill.parentElement!;
          // From the middle of one to the middle of the other, in either writing direction.
          const a = pill.getBoundingClientRect(), b = nav.getBoundingClientRect();
          nav.scrollLeft += a.left + a.width / 2 - b.left - b.width / 2;
        }
      }
    }
    if (this.changed('poi', film.activePoi) || eraChanged) {
      for (const item of this.element.querySelectorAll<HTMLElement>('[data-poi]')) {
        item.classList.toggle('is-current', item.dataset.poi === film.activePoi);
      }
    }
    if (this.changed('quality', state.quality)) this.ref<HTMLSelectElement>('quality').value = state.quality;
    const peopleOn = state.showPeople ?? state.quality !== 'ultra_low';
    if (this.changed('showPeople', peopleOn)) {
      this.ref('showPeople').setAttribute('aria-pressed', String(peopleOn));
    }
    const voicesOn = state.overheardVoices ?? false;
    if (this.changed('overheardVoices', voicesOn)) {
      this.ref('overheardVoices').setAttribute('aria-pressed', String(voicesOn));
    }
    const immersiveOn = state.immersiveUi ?? true;
    if (this.changed('immersiveUi', immersiveOn)) {
      this.element.dataset.ui = immersiveOn ? 'immersive' : 'full';
      this.ref('immersiveUi').setAttribute('aria-pressed', String(immersiveOn));
      if (!immersiveOn) this.wakeChrome();
    }
    const rendererMode = state.renderer ?? 'webgl';
    if (this.changed('renderer', rendererMode)) this.ref<HTMLSelectElement>('renderer').value = rendererMode;
    const rendererInfo = state.rendererSummary ?? (rendererMode === 'webgpu' ? 'WebGPU' : 'WebGL2');
    if (this.changed('rendererSummary', rendererInfo)) {
      const sumEl = this.ref('rendererSummary');
      sumEl.textContent = rendererInfo;
      sumEl.hidden = !rendererInfo;
    }
    this.syncAccount();
    if (this.changed('sound', state.sound)) {
      const sound = this.ref('sound');
      const soundQuick = this.ref('soundQuick');
      const label = t(lang, state.sound ? 'soundOn' : 'soundOff');
      sound.setAttribute('aria-pressed', String(state.sound));
      sound.setAttribute('aria-label', label);
      sound.title = label;
      sound.querySelector('.hud-icon-label')!.textContent = label;
      soundQuick.setAttribute('aria-pressed', String(state.sound));
      soundQuick.setAttribute('aria-label', label);
      soundQuick.title = `${label} · ${t(lang, 'soundQuickHint')}`;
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
      for (const btn of this.element.querySelectorAll<HTMLElement>('[data-scale-ref]')) {
        btn.setAttribute('aria-pressed', String(state.scaleRef));
      }
    }
    if (this.changed('existingPlatform', state.existingPlatform)) {
      for (const btn of this.element.querySelectorAll<HTMLElement>('[data-existing-platform]')) {
        btn.setAttribute('aria-pressed', String(state.existingPlatform));
      }
    }
    if (this.changed('matmoniyos', state.matmoniyos)) {
      for (const btn of this.element.querySelectorAll<HTMLElement>('[data-matmoniyos]')) {
        btn.setAttribute('aria-pressed', String(state.matmoniyos));
      }
    }
    if (this.changed('sanctuaryCutaway', state.sanctuaryCutaway)) {
      for (const btn of this.element.querySelectorAll<HTMLElement>('[data-sanctuary-cutaway]')) {
        btn.setAttribute('aria-pressed', String(state.sanctuaryCutaway));
      }
    }
    if (this.changed('classroom', state.classroom)) this.ref('classroom').setAttribute('aria-pressed', String(state.classroom));
    if (this.changed('kedushah', state.kedushah)) this.ref('kedushah').setAttribute('aria-pressed', String(state.kedushah));
    const lensKey = VISUAL_CONTEXT_LENSES.filter((l) => state.visualContext?.[l.key]).map((l) => l.key).join(',');
    if (this.changed('visualContext', lensKey)) {
      for (const btn of this.element.querySelectorAll<HTMLElement>('[data-lens]')) {
        const k = btn.dataset.lens as keyof VisualContextLensState | undefined;
        btn.setAttribute('aria-pressed', String(Boolean(k && state.visualContext?.[k])));
      }
    }
    if (this.changed('broadWall', state.rishonBroadWall)) {
      for (const button of this.element.querySelectorAll<HTMLElement>('[data-broad-wall]')) {
        button.setAttribute('aria-pressed', String(state.rishonBroadWall));
      }
    }
    if (this.changed('realism', state.realism)) {
      for (const button of this.element.querySelectorAll<HTMLElement>('[data-realism]')) {
        button.setAttribute('aria-pressed', String(button.dataset.realism === state.realism));
      }
      for (const hint of this.element.querySelectorAll<HTMLElement>('[data-realism-hint]')) {
        hint.textContent = t(this.lang, REALISM_KEYS[state.realism].hint);
      }
    }
    const shittahChanged = this.changed('shittah', state.shittah);
    if (shittahChanged) this.syncShittah();
    const guideLoaded = this.changed('avodahGuide', state.avodahGuide);
    const sequencesLoaded = this.changed('sequences', state.sequences);
    const listed = this.changed('events', state.events) || sequencesLoaded || eraChanged;
    if (sequencesLoaded && !eraChanged) this.syncDaily();
    if (listed) this.syncFestivals();
    const { sequence, live } = state;
    this.syncStage(sequence, listed || shittahChanged || guideLoaded);
    this.syncNowPlaying(chapter);
    const isNight = state.isNight ?? true;
    const momentChanged = this.changed('live', live?.moment ?? null);
    const followingChanged = this.changed('following', live?.following ?? false);
    const livePillChanged = this.changed('livePill', live ? `${live.moment.stageId}|${live.moment.lighting}|${live.following ? 1 : 0}|${isNight ? 1 : 0}|${lang}` : 'none');
    if (momentChanged || followingChanged || livePillChanged) this.syncLive(live, isNight);
    this.syncNightHint(state);
    this.syncCard(chapter, sequence);
    if (this.drawerOpen || this.overlayOpen || !immersiveOn || film.mode !== 'explore') {
      this.wakeChrome();
    }
  }

  dispose(): void {
    this.listeners.abort();
    this.stageResizeObserver?.disconnect();
    this.liveRowResizeObserver?.disconnect();
    this.revealStop?.abort();
    this.compact.removeEventListener('change', this.onCompactChange);
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.helpTimer);
    window.clearTimeout(this.chromeIdleTimer);
    window.clearTimeout(this.sourceSearchTimer);
    this.sourceSearchTimer = 0;
    this.scenePointers.clear();
    this.stageNarrator?.dispose();
    this.stageNarrator = null;
    this.stageVoiceOn = false;
    this.minimap.dispose();
    this.feedback?.dispose();
    this.apps?.dispose();
    this.whatsNew?.dispose();
    this.shortcuts?.dispose();
    this.attached.clear();
    this.disposeViewportLock();
    this.element.remove();
  }

  /** Fill the root in the present language and listen to it. */
  private draw(): void {
    this.listeners.abort();
    this.listeners = new AbortController();
    this.scenePointers.clear();
    this.stageNarrator?.stop();
    this.stageVoiceOn = false;
    this.element.lang = this.lang;
    this.element.dir = isRtlLang(this.lang) ? 'rtl' : 'ltr';
    this.element.innerHTML = template(this.lang);
    this.refs.clear();
    this.written.clear();
    this.stageLabelSlots.length = 0;
    this.lastPillSig = '';
    this.lastRevealedScopeKey = '';
    this.lastRevealedCatKey = '';
    window.clearTimeout(this.sourceSearchTimer);
    this.sourceSearchTimer = 0;
    // The sliders are new too, so the next sync must write them.
    this.mixSeen.valid = false;
    for (const node of this.element.querySelectorAll<HTMLElement>('[data-ref]')) this.refs.set(node.dataset.ref!, node);
    this.minimap.setLanguage(this.lang);
    this.element.insertBefore(this.minimap.element, this.ref('drawer'));
    // The window of the reporter lives in the root, so that the cinema and hidden modes cover it too.
    if (this.feedback) this.element.appendChild(this.feedback.element);
    for (const dialog of [this.apps, this.whatsNew, this.shortcuts]) {
      if (!dialog) continue;
      dialog.setLanguage(this.lang);
      this.element.appendChild(dialog.element);
    }
    for (const node of this.attached) this.element.appendChild(node);
    if (this.helpDismissed) this.ref('help').classList.add('is-dismissed');
    this.syncMeasuring();
    this.syncCardExpanded();
    this.syncShittosView();
    this.bind();
    this.observeStageHeight();
    this.observeLiveRowHeight();
    this.showGuideList(this.guideList);
  }

  private scheduleHelpDismiss(ms: number): void {
    if (!this.interactive) return;
    window.clearTimeout(this.helpTimer);
    this.helpTimer = window.setTimeout(() => this.dismissHelp(), ms);
  }

  private dismissHelp(): void {
    if (this.helpDismissed) return;
    this.helpDismissed = true;
    window.clearTimeout(this.helpTimer);
    this.helpTimer = 0;
    this.refs.get('help')?.classList.add('is-dismissed');
  }

  private wakeChrome(): void {
    if (this.chromeIdleTimer) {
      window.clearTimeout(this.chromeIdleTimer);
      this.chromeIdleTimer = 0;
    }
    if (this.element.classList.contains('is-chrome-quiet')) {
      this.element.classList.remove('is-chrome-quiet');
    }
  }

  private onSceneNavigate(): void {
    this.dismissHelp();
    this.scheduleChromeQuiet(250);
  }

  private scheduleChromeQuiet(delayMs = 250): void {
    if (!this.interactive) return;
    if (
      this.currentMode !== 'full'
      || !(this.actions.state.immersiveUi ?? true)
      || this.film.mode !== 'explore'
      || this.drawerOpen
      || this.overlayOpen
      || this.actions.state.studyModalOpen
    ) {
      return;
    }
    if (this.element.classList.contains('is-chrome-quiet') || this.chromeIdleTimer !== 0) return;
    this.chromeIdleTimer = window.setTimeout(() => {
      this.chromeIdleTimer = 0;
      if (
        this.currentMode === 'full'
        && (this.actions.state.immersiveUi ?? true)
        && this.film.mode === 'explore'
        && !this.drawerOpen
        && !this.overlayOpen
        && !this.actions.state.studyModalOpen
      ) {
        this.element.classList.add('is-chrome-quiet');
      }
    }, delayMs);
  }

  private syncCardExpanded(): void {
    const card = this.refs.get('card');
    const btn = this.refs.get('cardToggle');
    if (!card || !btn) return;
    card.classList.toggle('is-expanded', this.cardExpanded);
    btn.setAttribute('aria-expanded', String(this.cardExpanded));
    btn.textContent = t(this.lang, this.cardExpanded ? 'cardLess' : 'cardMore');
  }

  private publishLiveRowHeight(): void {
    const h = Math.ceil(this.ref('liveRow').getBoundingClientRect().height);
    if (h > 0) this.element.style.setProperty('--hud-live-row-h', `${h}px`);
    else this.element.style.removeProperty('--hud-live-row-h');
  }

  private observeLiveRowHeight(): void {
    this.liveRowResizeObserver?.disconnect();
    const row = this.ref('liveRow');
    const publish = (): void => this.publishLiveRowHeight();
    publish();
    if (typeof ResizeObserver !== 'undefined') {
      this.liveRowResizeObserver = new ResizeObserver(publish);
      this.liveRowResizeObserver.observe(row);
    }
  }

  private observeStageHeight(): void {
    this.stageResizeObserver?.disconnect();
    const panel = this.ref('stage');
    const publish = (): void => {
      this.stageLabelRectsAt = 0;
      const h = panel.hidden ? 0 : Math.ceil(panel.getBoundingClientRect().height);
      if (h > 0) this.element.style.setProperty('--hud-stage-h', `${h}px`);
      else this.element.style.removeProperty('--hud-stage-h');
    };
    publish();
    if (typeof ResizeObserver !== 'undefined') {
      this.stageResizeObserver = new ResizeObserver(publish);
      this.stageResizeObserver.observe(panel);
    }
  }

  private syncBrand(): void {
    const { lang } = this;
    const { era, today } = this.actions.state;
    const presentOnly = today === 'present_only';
    const third = era === 'bayis_shlishi';
    this.write('brandHebrew', presentOnly ? t('he', 'presentOnlyTitle') : third ? t(lang, 'brandHebrew') : TEMPLE_ERA_MAP[era].he.name);
    // The bar is one row, so a long name goes without its second part in brackets. The eras tab has it in full.
    if (lang !== 'he') this.write('brandTitle', presentOnly ? t(lang, 'presentOnlyTitle') : third ? t(lang, 'title') : localizeEraName(lang, TEMPLE_ERA_MAP[era]).split(' (')[0]!);
    const envBadge = this.ref('envBadge');
    envBadge.dataset.env = isStagingEnv ? 'staging' : 'beta';
    envBadge.textContent = t(lang, isStagingEnv ? 'stagingBadge' : 'betaBadge');
    envBadge.title = t(lang, isStagingEnv ? 'stagingBadgeTitle' : 'betaBadgeTitle');
  }

  private syncEra(): void {
    const { lang, film } = this;
    const { era } = this.actions.state;
    this.element.dataset.era = era;
    this.syncBrand();
    for (const item of this.element.querySelectorAll<HTMLElement>('[data-era-pick]')) {
      const current = item.dataset.eraPick === era;
      item.setAttribute('aria-checked', String(current));
      item.classList.toggle('is-current', current);
    }
    for (const row of this.element.querySelectorAll<HTMLElement>('[data-broad-wall-row]')) row.hidden = era !== 'bayis_rishon';

    const { chapters, duration } = film;
    this.ref<HTMLInputElement>('scrub').max = String(duration);
    this.ref('marks').innerHTML = chapters.slice(1).map((c) => `<i style="inset-inline-start:${(c.start / duration) * 100}%"></i>`).join('');
    this.write('end', clock(duration));
    this.ref('chapters').innerHTML = chapters.map((c) => {
      const { title } = chapterWords(c, lang);
      // The chapters of Bayis Shlishi have short names for the pills.
      return `<button type="button" data-chapter="${c.id}" title="${escapeHtml(title)}">${escapeHtml('en' in c ? title : t(lang, c.id))}</button>`;
    }).join('');
    this.ref('chapters').scrollLeft = 0;

    const amahStandard = this.actions.state.shittah.amahStandard;
    this.ref('tour').innerHTML = tourRows(
      lang, DIMENSIONS, era, this.actions.state.scaleRef, this.actions.state.existingPlatform, this.actions.state.matmoniyos, this.actions.state.sanctuaryCutaway, this.actions.state.today !== 'off', amahStandard, this.actions.state.visualContext,
    );
    this.syncDaily();
    this.syncShittosGroups();
    if (this.tab === 'sources') this.listSources();
    if (this.shownSource) {
      const detail = this.ref('sourceDetail');
      const opened = [...detail.querySelectorAll('details')].map((card) => card.open);
      this.renderSourceDetail(this.shownSource, this.lang, amahStandard, opened);
    }
    this.lastTourLocSig = '';
    this.lastNearbyStop = '';
    this.syncTourLocation();
    this.ref('eraDetail').innerHTML = eraDetail(era, this.lang, amahStandard);
    this.ref('eraDetail').dataset.amah = amahStandard;
    for (const card of this.element.querySelectorAll<HTMLElement>('[data-era].choice')) card.setAttribute('aria-pressed', String(card.dataset.era === era));
    // The table is drawn once for each language, so that it keeps its place when the era changes.
    if (this.ref('eraMatrix').firstElementChild) this.markCurrentColumn();
    else this.syncMatrix();
    this.minimap.setEra(era);
  }

  /** The order of the ordinary day, in the era in view. It waits for the stages, which load with the festivals. */
  private syncDaily(): void {
    const { era, sequences } = this.actions.state;
    this.ref('avodah').innerHTML = dailyPanel(this.lang, era, sequences);
  }

  /** Rows of the comparison of the eras. They load when that table is first shown. */
  private comparison: readonly ComparisonRow[] | null = null;
  private comparisonTask: Promise<void> | null = null;
  private comparisonFailed = false;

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
    for (const cell of this.element.querySelectorAll<HTMLElement>('[data-column]')) cell.classList.toggle('is-current', cell.dataset.column === era);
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

  private promoStorageKey(moment: LiveMikdashMoment): string | null {
    const promo = moment.featuredStory;
    return promo ? `mikdash_featured_dismissed:${promo.storyId}:${moment.hebrewDate.year}` : null;
  }

  private isPromoDismissed(key: string): boolean {
    if (this.promoDismissedKey === key) return true;
    try {
      return window.sessionStorage.getItem(key) === '1';
    } catch {
      return false;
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

  private syncFeaturedPlay(): void {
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
          this.closeOverlays();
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

  private syncLive(live: SceneState['live'], isNight = true): void {
    const { lang } = this;
    const pill = this.ref('live');
    const promoEl = this.ref('livePromo');
    pill.hidden = !live;
    this.element.classList.toggle('has-live', live !== null);
    if (!live) {
      promoEl.hidden = true;
      this.element.classList.remove('has-live-promo');
      this.publishLiveRowHeight();
      this.syncFeaturedPlay();
      return;
    }
    const { moment, following } = live;
    const hideNightLabel = isHiddenNightMoment(moment, isNight);
    pill.classList.toggle('is-following', following);
    pill.setAttribute('aria-pressed', String(following));
    const eff = baseLang(lang);
    const dateText = shortDate(moment, lang);
    this.write('liveWhat', hideNightLabel ? `· ${dateText}` : `· ${dateText} · ${liveMomentTitle(moment, lang)}`);
    this.write('liveSub', shirOf(moment, lang));
    this.ref('liveMore').innerHTML = liveDetail(moment, following, lang, hideNightLabel);

    const promo = moment.featuredStory;
    const promoKey = this.promoStorageKey(moment);
    if (promoKey !== this.lastPromoKey) {
      this.lastPromoKey = promoKey;
      this.storyGroupUserPicked = false;
    }
    const showPromo = Boolean(promo && promoKey && !this.isPromoDismissed(promoKey));
    promoEl.hidden = !showPromo;
    this.element.classList.toggle('has-live-promo', showPromo);
    if (showPromo && promo) {
      const yiFast = yiFastStoryText(promo.storyId, promo.timing, lang);
      promoEl.dataset.timing = promo.timing;
      this.write('livePromoText', yiFast?.cta ?? promo.cta[eff]);
      this.ref('livePromoBtn').title = yiFast?.title ?? promo.loaderTitle[lang];
    }
    this.publishLiveRowHeight();
    this.syncFeaturedPlay();
  }

  private syncNightHint(state: SceneState): void {
    const button = this.ref('liveDay');
    const isNight = Boolean(state.isNight);
    const liveNight = Boolean(state.liveNight);
    const show = isNight && this.film.mode === 'explore' && state.today === 'off' && !state.sequence && !state.sanctuaryCutaway && !state.studyModalOpen;
    if (!this.changed('nightHint', `${show ? 1 : 0}|${liveNight ? 1 : 0}|${this.lang}`)) return;
    button.hidden = !show;
    this.element.classList.toggle('has-night-hint', show);
    if (show) {
      button.dataset.liveNight = liveNight ? '1' : '0';
      const tip = t(this.lang, liveNight ? 'nightHintTooltip' : 'nightHintManualTooltip');
      button.title = tip;
      button.setAttribute('aria-label', tip);
    }
    this.publishLiveRowHeight();
  }

  private syncFestivals(): void {
    const { era, events, sequences } = this.actions.state;
    const list = this.ref('festivals');
    const open = [...list.querySelectorAll<HTMLElement>('details[open]')].map((more) => more.dataset.festival);
    list.innerHTML = festivalsPanel(this.lang, era, events, sequences);
    for (const more of list.querySelectorAll('details')) more.open = open.includes(more.dataset.festival);
  }

  private showGuideList(list: GuideList): void {
    this.guideList = list;
    // Does nothing once they are here. Otherwise this is also how to try again.
    if (list === 'festivals' && this.drawerOpen) this.actions.loadEvents();
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-list]')) {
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
        if (this.listeners.signal.aborted) return false;
        this.drawShittosPanel();
        return true;
      })
      .catch((error: unknown) => {
        console.error(error);
        if (this.listeners.signal.aborted) return false;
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
    this.syncAccount();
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
    this.sync();
    if (button.isConnected || !this.drawerOpen) return;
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
    const panel = this.element.querySelector<HTMLElement>('[data-panel="shittos"]');
    if (!panel) return;
    panel.dataset.shittosView = this.shittosViewMode;
    for (const btn of panel.querySelectorAll<HTMLElement>('[data-shittos-mode]')) {
      const selected = btn.dataset.shittosMode === this.shittosViewMode;
      btn.setAttribute('aria-selected', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    }
  }

  private syncAccount(): void {
    const acct = this.actions.state.account;
    const sig = acct
      ? `${acct.status}|${acct.authConfigured}|${acct.user?.name ?? ''}|${acct.user?.email ?? ''}|${acct.presets.map((p) => `${p.id}:${p.name}`).join(',')}|${acct.bookmarks.filter((b) => b.kind === 'source').map((b) => b.sourceId).join(',')}|${this.shownSource ?? ''}`
      : 'none';
    if (!this.changed('accountSig', sig)) return;
    const show = Boolean(acct && acct.authConfigured);
    const btn = this.ref('accountBtn');
    const initialsEl = this.ref('accountInitials');
    const iconSvg = btn.querySelector('svg');
    const settingsBtn = this.ref('settingsAccount');
    const settingsLabel = this.ref('settingsAccountLabel');
    const saveViewBtn = this.ref('saveView');
    btn.hidden = !show;
    settingsBtn.hidden = !show;
    saveViewBtn.hidden = !show;
    if (acct && show) {
      const signedIn = acct.status === 'signed_in' && Boolean(acct.user);
      const label = signedIn ? `${t(this.lang, 'accountTitle')} · ${acct.user!.name || acct.user!.email}` : t(this.lang, 'accountSignIn');
      btn.setAttribute('aria-label', label);
      btn.title = label;
      btn.classList.toggle('is-signed-in', signedIn);
      settingsLabel.textContent = signedIn ? t(this.lang, 'accountTitle') : t(this.lang, 'accountSignIn');
      if (signedIn) {
        const src = (acct.user!.name || acct.user!.email).trim();
        const parts = src.split(/[\s.@_-]+/).filter(Boolean);
        const abbr = parts.length >= 2 ? (parts[0]![0]! + parts[1]![0]!).toUpperCase() : src.slice(0, 2).toUpperCase();
        initialsEl.textContent = abbr;
        initialsEl.hidden = false;
        if (iconSvg) iconSvg.style.display = 'none';
      } else {
        initialsEl.hidden = true;
        if (iconSvg) iconSvg.style.display = '';
      }

      const presetsBox = this.element.querySelector<HTMLElement>('[data-ref="userShittahPresets"]');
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
    for (const card of this.element.querySelectorAll<HTMLElement>('[data-preset]')) card.setAttribute('aria-pressed', String(card.dataset.preset === preset?.id));
    const custom = this.refs.get('shittahCustom');
    if (custom) custom.hidden = preset !== undefined;
    for (const { key, values } of SHITTAH_CONTROLS) {
      this.element.querySelectorAll<HTMLElement>(`[data-shittah="${key}"]`).forEach((card) => {
        card.setAttribute('aria-pressed', String(values[Number(card.dataset.option)] === shittah[key]));
      });
    }
  }

  /** `listed` is true when the lists of stages were written anew. */
  private syncStageVoiceState(): void {
    const btn = this.refs.get('stageVoice');
    if (!btn) return;
    const active = this.stageVoiceOn && Boolean(this.stageNarrator?.speaking);
    btn.setAttribute('aria-pressed', String(this.stageVoiceOn));
    btn.textContent = t(this.lang, active ? 'stageVoiceStop' : 'stageVoice');
  }

  private async ensureStageNarrator(): Promise<Narrator | null> {
    if (this.stageNarrator) return this.stageNarrator;
    if (this.stageNarratorLoading) return null;
    this.stageNarratorLoading = true;
    try {
      const { createNarrator, formatNoVoiceNotice } = await import('../engine/narrator');
      this.formatNoVoiceNotice = formatNoVoiceNotice;
      this.stageNarrator = createNarrator({
        onSpeakingChange: (speaking) => {
          this.syncStageVoiceState();
          this.actions.onNarratorSpeakingChange?.(speaking);
        },
      });
      return this.stageNarrator;
    } catch {
      return null;
    } finally {
      this.stageNarratorLoading = false;
    }
  }

  private speakCurrentStage(): void {
    const { sequence } = this.actions.state;
    if (!sequence || !this.stageVoiceOn) return;
    const guide = this.sequenceOf(sequence.id);
    const eff = baseLang(this.lang);
    const currentStage = guide.stages[sequence.stage];
    if (!currentStage) return;
    const locAv = getLocaleAvodah(this.lang);
    const locEv = getLocaleEvents(this.lang);
    const locStage = locAv?.sequences[sequence.id]?.stages[currentStage.id]
      ?? locEv?.[sequence.id]?.stages[currentStage.id];
    const locTitle = locStage?.title;
    const locHeadline = locAv?.guides[sequence.id]?.[currentStage.id]?.headline;
    const locNarr = locStage?.narration;
    const titlePart = locTitle ?? currentStage[eff].title;
    const headlinePart = locHeadline ?? this.activeStageGuide?.headline[eff] ?? '';
    const narrPart = locNarr ?? currentStage[eff].narration;
    const parts = [titlePart, headlinePart, narrPart].filter(Boolean);
    const spoken = parts.join('. ');
    const usedLocalized = Boolean(
      (!titlePart || locTitle) && (!headlinePart || locHeadline) && (!narrPart || locNarr),
    );
    const spokenLang: Lang = usedLocalized ? this.lang : eff;
    void this.ensureStageNarrator().then((narrator) => {
      if (!narrator || !this.stageVoiceOn || !this.actions.state.sequence) return;
      if (!narrator.canSpeak(spokenLang) && this.formatNoVoiceNotice) {
        this.toast(this.formatNoVoiceNotice(this.lang, spokenLang), 5500);
      }
      narrator.speak(spoken, spokenLang, () => {
        this.syncStageVoiceState();
      });
      this.syncStageVoiceState();
    });
  }

  /** Project up to 4 pooled 3D callout pills without per-frame DOM allocations. */
  syncStageLabels(): void {
    const layer = this.refs.get('stageLabelsLayer');
    if (!layer) return;
    const { sequence, era, shittah, avodahGuide } = this.actions.state;
    const project = this.actions.projectAmos;
    const visible = Boolean(
      sequence && this.stageLabelsOn && avodahGuide && project
      && this.currentMode === 'full' && !this.drawerOpen && !this.overlayOpen
      && this.activeStageGuide?.callouts.length,
    );
    layer.hidden = !visible;
    if (!visible || !sequence || !avodahGuide || !project || !this.activeStageGuide) return;
    const stageSpec = this.sequenceOf(sequence.id).stages[sequence.stage];
    if (!stageSpec) { layer.hidden = true; return; }
    const eff = baseLang(this.lang);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const now = performance.now();
    if (now - this.stageLabelRectsAt > 250 || this.cachedBottomLimit === 0) {
      const visibleRect = (el: HTMLElement | null | undefined): DOMRect | null => {
        if (!el || el.hidden) return null;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 ? r : null;
      };
      const topRectNow = visibleRect(this.element.querySelector<HTMLElement>('.hud-top'));
      const liveRectNow = visibleRect(this.refs.get('liveRow'));
      const railRectNow = visibleRect(this.refs.get('rail'));
      const stageRectNow = visibleRect(this.refs.get('stage'));
      const mapRectNow = visibleRect(this.element.querySelector<HTMLElement>('.temple-minimap'));
      this.cachedModesRect = visibleRect(this.refs.get('modesFloat'));
      const topBottom = Math.max(topRectNow?.bottom ?? 0, liveRectNow?.bottom ?? 0);
      this.cachedTopLimit = Math.max(72, topBottom + 8);
      let nextBottom = vh - 64;
      if (stageRectNow) nextBottom = Math.min(nextBottom, stageRectNow.top - 10);
      if (railRectNow && railRectNow.top > vh * 0.5) nextBottom = Math.min(nextBottom, railRectNow.top - 10);
      this.cachedBottomLimit = nextBottom;
      this.cachedTopRect = topRectNow;
      this.cachedLiveRect = liveRectNow;
      this.cachedRailRect = railRectNow;
      this.cachedStageRect = stageRectNow;
      this.cachedMapRect = mapRectNow;
      this.stageLabelRectsAt = now;
    }
    const topRect = this.cachedTopRect;
    const liveRect = this.cachedLiveRect;
    const railRect = this.cachedRailRect;
    const stageRect = this.cachedStageRect;
    const mapRect = this.cachedMapRect;
    const topLimit = this.cachedTopLimit;
    const bottomLimit = this.cachedBottomLimit;
    const hitsRect = (cx: number, cy: number, r: DOMRect | null): boolean => Boolean(
      r && cx + 96 >= r.left && cx - 96 <= r.right && cy >= r.top - 10 && cy - 42 <= r.bottom,
    );
    if (this.stageLabelSlots.length !== 4) {
      this.stageLabelSlots.length = 0;
      for (let slot = 0; slot < 4; slot++) {
        const el = layer.querySelector<HTMLElement>(`[data-callout-slot="${slot}"]`);
        if (!el) continue;
        this.stageLabelSlots.push({
          el,
          span: el.querySelector('span'),
          hidden: Boolean(el.hidden),
          accent: el.dataset.accent ?? '',
          label: '',
          left: el.style.left,
          top: el.style.top,
        });
      }
    }
    this.calloutBoxes.length = 0;

    for (let slot = 0; slot < this.stageLabelSlots.length; slot++) {
      const entry = this.stageLabelSlots[slot]!;
      const { el, span } = entry;
      const spec = this.activeStageGuide.callouts[slot];
      if (!spec) {
        if (!entry.hidden) {
          el.hidden = true;
          entry.hidden = true;
        }
        continue;
      }
      const amos = avodahGuide.resolveCalloutAmos(spec, stageSpec, era, shittah);
      project(amos, this.projected);
      const { x, y, visible: inFront } = this.projected;
      const inBounds = inFront && Number.isFinite(x) && Number.isFinite(y)
        && bottomLimit >= topLimit + 26
        && x >= 24 && x <= vw - 24 && y >= topLimit && y <= bottomLimit;
      if (!inBounds) {
        if (!entry.hidden) {
          el.hidden = true;
          entry.hidden = true;
        }
        continue;
      }
      const clampedX = Math.max(96, Math.min(vw - 96, x));
      let clampedY = Math.max(topLimit + 26, Math.min(bottomLimit, y));
      for (let i = 0; i < this.calloutBoxes.length; i++) {
        const other = this.calloutBoxes[i]!;
        if (Math.abs(other.x - clampedX) < 136 && Math.abs(other.y - clampedY) < 30) {
          clampedY = Math.max(topLimit + 26, other.y - 32);
        }
      }
      if (
        hitsRect(clampedX, clampedY, stageRect)
        || hitsRect(clampedX, clampedY, this.cachedModesRect)
        || hitsRect(clampedX, clampedY, mapRect)
        || hitsRect(clampedX, clampedY, topRect)
        || hitsRect(clampedX, clampedY, liveRect)
        || hitsRect(clampedX, clampedY, railRect)
      ) {
        if (!entry.hidden) {
          el.hidden = true;
          entry.hidden = true;
        }
        continue;
      }
      if (entry.hidden) {
        el.hidden = false;
        entry.hidden = false;
      }
      const accent = spec.accent ?? 'gold';
      if (entry.accent !== accent) {
        el.dataset.accent = accent;
        entry.accent = accent;
      }
      const locCallout = sequence ? getLocaleAvodah(this.lang)?.guides[sequence.id]?.[stageSpec.id]?.callouts[spec.id] : undefined;
      const label = locCallout ?? spec[eff];
      if (span && entry.label !== label) {
        span.textContent = label;
        entry.label = label;
      }
      const leftStr = `${clampedX.toFixed(1)}px`;
      const topStr = `${clampedY.toFixed(1)}px`;
      if (entry.left !== leftStr) {
        el.style.left = leftStr;
        entry.left = leftStr;
      }
      if (entry.top !== topStr) {
        el.style.top = topStr;
        entry.top = topStr;
      }
      this.calloutBoxes.push({ el, x: clampedX, y: clampedY });
    }
  }

  private syncStage(sequence: SceneState['sequence'], listed: boolean): void {
    const panel = this.ref('stage');
    const idChanged = this.changed('sequence', sequence?.id ?? null);
    if (idChanged) this.wakeChrome();
    if (idChanged && !sequence) {
      this.stageVoiceOn = false;
      this.stageNarrator?.stop();
      this.activeStageGuide = null;
      this.syncStageVoiceState();
    }
    if (idChanged && sequence) {
      const festival = isFestival(sequence.id);
      panel.setAttribute('aria-label', t(this.lang, festival ? 'festivalsTitle' : 'avodahTitle'));
      const exitLabel = t(this.lang, festival ? 'exitEvent' : 'exitSequence');
      this.write('stageExitLabel', exitLabel);
      const exitBtn = this.ref('stageExit');
      exitBtn.setAttribute('aria-label', exitLabel);
      exitBtn.title = exitLabel;
      // The drawer lists what is open, whichever way it was opened.
      this.showGuideList(DAILY_GUIDES.includes(sequence.id) ? 'daily' : 'festivals');
    }
    const { realism, era, shittah, avodahGuide } = this.actions.state;
    const realismChanged = this.changed('stageRealism', realism);
    const stageChanged = this.changed('stage', sequence?.stage ?? null);
    if (stageChanged || listed || idChanged || (realismChanged && isKorbanSequenceId(sequence?.id))) {
      panel.hidden = !sequence;
      this.ref('stageRealism').hidden = !sequence || !REALISM_GUIDES.includes(sequence.id);
      this.ref('stageLabels').setAttribute('aria-pressed', String(this.stageLabelsOn));
      this.syncStageVoiceState();
      this.element.classList.toggle('has-stage', sequence !== null);
      this.syncStageExpanded();
      for (const row of this.element.querySelectorAll<HTMLElement>('[data-stage]')) {
        row.classList.toggle('is-current', row.dataset.sequence === sequence?.id && Number(row.dataset.stage) === sequence?.stage);
      }
      if (sequence) {
        const guide = this.sequenceOf(sequence.id);
        const eff = baseLang(this.lang);
        const { stages, [eff]: text } = guide;
        const currentStage = stages[sequence.stage]!;
        const stageGuide = avodahGuide?.getAvodahStageGuide(sequence.id, currentStage.id, currentStage, era, shittah) ?? null;
        this.activeStageGuide = stageGuide;
        const locAv = getLocaleAvodah(this.lang);
        const locEv = getLocaleEvents(this.lang);
        const locSeqs = locAv?.sequences;
        const guideTitle = sequence.id === 'yom_kippur'
          ? t(this.lang, 'yom_kippur')
          : locSeqs?.[sequence.id]?.title
            ?? locEv?.[sequence.id]?.title
            ?? (isIndividualKorbanSequenceId(sequence.id)
              ? localizeKorbanStageTitle(this.lang, sequence.id, text.title)
              : isFestival(sequence.id) ? localizeFestivalTitle(this.lang, sequence.id, text.title) : text.title);
        // The number comes first, so that a long name never hides it. What is cut short can be read in the tooltip.
        const count = `${t(this.lang, 'stageOf', sequence.stage + 1, stages.length)} · ${guideTitle}`;
        const locStage = locSeqs?.[sequence.id]?.stages[currentStage.id]
          ?? locEv?.[sequence.id]?.stages[currentStage.id];
        const locRashiAlt = sequence.id === 'yom_kippur' && shittah.yomKippurMusafOrder === 'r_eliezer_afternoon'
          ? locSeqs?.yom_kippur?.stages[currentStage.id]?.rashiAlt
          : undefined;
        const locG = locAv?.guides[sequence.id]?.[currentStage.id];
        const title = locRashiAlt?.title ?? locStage?.title ?? currentStage[eff].title;
        const headline = locG?.headline ?? stageGuide?.headline[eff] ?? (locStage?.subtitle ?? currentStage[eff].subtitle);
        this.write('stageCount', count);
        this.write('stageTitle', title);
        this.write('stageHeadline', headline);
        this.ref('stageCount').title = count;
        this.ref('stageTitle').title = title;
        this.ref('stageHeadline').title = headline;
        const body = this.ref('stageBody');
        body.innerHTML = stageBody(currentStage, this.lang, stageGuide, shittah, sequence.id);
        if (isKorbanSequenceId(sequence.id)) body.querySelector('.stage-sub')!.insertAdjacentHTML('afterend', korbanContext(currentStage as SequenceStage, realism, this.lang, this.actions.state.sequences!));
        const viewsBar = this.ref('korbanViews');
        const subViews = isKorbanSequenceId(sequence.id) && (currentStage as SequenceStage).sceneState.korbanStage
          ? this.actions.state.sequences!.getKorbanSubViews((currentStage as SequenceStage).sceneState.korbanStage!, era)
          : [];
        viewsBar.hidden = subViews.length === 0;
        viewsBar.innerHTML = subViews.map((v, i) => `<button type="button" data-korban-view="${escapeHtml(v.id)}" aria-pressed="${i === 0}">${escapeHtml(t(this.lang, v.labelKey))}</button>`).join('');
        if ('practice' in guide) {
          body.querySelector('.stage-sub')!.insertAdjacentHTML('beforeend', practiceBadge(guide, this.actions.state.events!, this.lang));
          body.querySelector('.stage-narration')!.insertAdjacentHTML('afterend', eraNote(guide, this.lang));
        }
        body.scrollTop = 0;
        this.ref('stageDots').innerHTML = stages.map((stage, i) => {
          const name = escapeHtml(stage[eff].title);
          const place = i < sequence.stage ? ' class="is-past"' : i === sequence.stage ? ' aria-current="step"' : '';
          return `<button type="button" data-dot="${i}" title="${name}" aria-label="${name}"${place}></button>`;
        }).join('');
        this.ref<HTMLButtonElement>('stagePrev').disabled = sequence.stage === 0;
        this.ref<HTMLButtonElement>('stageNext').disabled = sequence.stage === stages.length - 1;
        if (this.stageVoiceOn && (stageChanged || idChanged)) this.speakCurrentStage();
      } else {
        this.activeStageGuide = null;
        this.ref('korbanViews').hidden = true;
      }
      this.syncStageLabels();
    }
    if (!sequence) return;
    if (this.changed('stagePlaying', sequence.playing)) {
      const play = this.ref('stagePlay');
      play.classList.toggle('is-playing', sequence.playing);
      play.title = t(this.lang, sequence.playing ? 'autoPause' : 'autoPlay');
      play.setAttribute('aria-label', play.title);
    }
    const progress = Math.round(sequence.progress * 1000);
    if (this.changed('stageProgress', progress)) this.ref('stageDots').style.setProperty('--progress', `${progress / 10}%`);
  }

  private syncStageExpanded(): void {
    const panel = this.ref('stage');
    panel.classList.toggle('is-compact', !this.stageExpanded);
    const active = Boolean(this.actions.state.sequence) && !document.body.classList.contains('pt-active');
    this.element.classList.toggle('has-stage-expanded', active && this.stageExpanded);
    const toggle = this.ref('stageToggle');
    toggle.setAttribute('aria-expanded', String(this.stageExpanded));
    this.write('stageToggle', t(this.lang, this.stageExpanded ? 'stageHideDetails' : 'stageShowDetails'));
    const publish = (): void => {
      this.stageLabelRectsAt = 0;
      const h = panel.hidden ? 0 : Math.ceil(panel.getBoundingClientRect().height);
      if (h > 0) this.element.style.setProperty('--hud-stage-h', `${h}px`);
      else this.element.style.removeProperty('--hud-stage-h');
    };
    publish();
    window.requestAnimationFrame(publish);
  }

  private syncCard(chapter: FilmChapter, sequence: SceneState['sequence']): void {
    const { film, lang, focus } = this;
    const stage = sequence && this.currentMode === 'cinema' ? this.sequenceOf(sequence.id).stages[sequence.stage] : null;
    const cinematic = !sequence && film.mode === 'cinematic';
    const place = !sequence && !cinematic ? film.activePoi ?? (focus?.serial === film.viewSerial ? focus : null) : null;
    const key = stage ?? (cinematic ? chapter : place);
    let opacity = key ? 1 : 0;
    if (cinematic && (this.currentMode === 'cinema' || film.playing)) {
      const fade = Math.min(0.9, (chapter.end - chapter.start) * 0.22);
      const now = film.time;
      opacity = ramp(chapter.start + 0.15, chapter.start + 0.15 + fade, now)
        * (1 - ramp(chapter.end - 0.1 - fade, chapter.end - 0.1, now));
    }
    const shown = Math.round(opacity * 1000);
    if (this.changed('opacity', shown)) {
      const card = this.ref('card');
      card.style.opacity = String(shown / 1000);
      card.style.transform = `translateY(${((1 - shown / 1000) * 0.8).toFixed(3)}vh)`;
      if (this.changed('cardVisible', shown > 0)) card.style.visibility = shown === 0 ? 'hidden' : 'visible';
    }
    if (!this.changed('card', key) || !key) return;
    let content: Omit<CardContent, 'key'>;
    if (stage) {
      const text = stage[baseLang(lang)];
      const seqId = this.actions.state.sequence?.id;
      const locStage = seqId
        ? (getLocaleAvodah(lang)?.sequences[seqId]?.stages[stage.id] ?? getLocaleEvents(lang)?.[seqId]?.stages[stage.id])
        : undefined;
      content = {
        title: locStage?.title ?? text.title,
        hebrew: isRtlLang(lang) ? (locStage?.title ?? stage.he.title) : stage.he.title,
        dimension: locStage?.subtitle ?? text.subtitle,
        caption: locStage?.narration ?? text.narration,
        source: text.citations.map((c) => `${c.work} ${c.ref}`).join(' · '),
      };
    } else if (cinematic) content = chapterWords(chapter, lang);
    else if (typeof place === 'string') {
      const poi = POI_LIST.find((p) => p.id === place);
      if (!poi) return;
      const locPoi = getLocalePoi(lang, poi.id);
      const he = POI_HE[poi.id]!;
      content = locPoi
        ? {
            title: locPoi.title,
            hebrew: isRtlLang(lang) ? locPoi.title : poi.hebrew,
            dimension: locPoi.dimension,
            caption: locPoi.caption,
            source: isRtlLang(lang) ? he.citation : poi.source,
          }
        : isRtlLang(lang)
          ? { title: he.title, hebrew: he.title, dimension: he.dimension, caption: he.subtitle, source: he.citation }
          : { title: poi.title, hebrew: poi.hebrew, dimension: DIMENSIONS[poi.id] ?? '', caption: poi.caption, source: poi.source };
    } else if (place) content = place.content(lang);
    else return;
    this.write('cardHebrew', content.hebrew);
    this.write('cardTitle', isRtlLang(lang) ? '' : content.title);
    this.write('cardDim', formatHalachicMetric(content.dimension, this.actions.state.shittah.amahStandard));
    this.write('cardCaption', content.caption);
    this.write('cardSource', content.source);
    const hasDetails = Boolean(content.dimension || content.caption || content.source);
    this.ref('cardToggle').hidden = !hasDetails;
    this.cardExpanded = false;
    this.syncCardExpanded();
  }

  private bind(): void {
    const { signal } = this.listeners;
    const click = (node: Element, run: () => void) => node.addEventListener('click', (event) => {
      run();
      // After a pointer click, give Space and the arrows back to the film.
      if ((event as MouseEvent).detail > 0) (node as HTMLElement).blur();
      this.actions.refresh();
    }, { signal });
    const choose = (name: string, run: (value: string) => void) => this.ref(name).addEventListener('change', () => {
      run(this.ref<HTMLSelectElement>(name).value);
      this.ref(name).blur();
      if (this.compact.matches) this.setMore(false);
      this.actions.refresh();
    }, { signal });

    click(this.ref('play'), () => this.film.toggle());
    click(this.ref('live'), () => {
      this.actions.goLive();
      this.makeRoom();
    });
    click(this.ref('livePromoBtn'), () => {
      const promo = this.actions.state.live?.moment.featuredStory;
      if (!promo) return;
      this.closeOverlays();
      this.actions.watchStory(promo.storyId);
    });
    click(this.ref('livePromoDismiss'), () => {
      const live = this.actions.state.live;
      if (!live) return;
      const key = this.promoStorageKey(live.moment);
      if (!key) return;
      this.promoDismissedKey = key;
      try {
        window.sessionStorage.setItem(key, '1');
      } catch {
        // Private browsing may block sessionStorage; in-memory dismissal still holds for this session.
      }
      this.ref('livePromo').hidden = true;
      this.element.classList.remove('has-live-promo');
      this.publishLiveRowHeight();
    });
    click(this.ref('liveDay'), () => {
      // Switch to warm sunlit late morning (10:30) and leave live-night follow cleanly.
      this.actions.setSolarHour(10.5);
      this.actions.refresh();
    });
    click(this.ref('modeFilm'), () => this.film.setMode('cinematic'));
    click(this.ref('modeExplore'), () => {
      this.film.setMode('explore');
      if (this.film.walking) this.film.setWalking(false);
    });
    for (const walk of this.element.querySelectorAll('[data-walk]')) {
      click(walk, () => {
        this.toggleWalk();
        this.setMore(false);
      });
    }
    click(this.ref('walkExit'), () => {
      this.film.setWalking(false);
    });
    click(this.ref('todayPill'), () => {
      this.actions.setPresentDay('off');
    });
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-rail]')) {
      click(button, () => {
        const railId = button.dataset.rail as RailId;
        const currentView = this.ref('drawer').dataset.view;
        if (this.drawerOpen && railForView(currentView) === railId) {
          this.setDrawer(false);
          return;
        }
        const target: DrawerTab = railId === 'explore' ? this.lastExploreTab : railId;
        this.showTab(target);
      });
    }
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-open]')) {
      click(button, () => this.toggleTab(button.dataset.open as DrawerTab));
    }
    click(this.ref('inspectorClose'), () => this.setDrawer(false));
    this.ref('eraTrigger').addEventListener('click', (event) => {
      event.stopPropagation();
      const opening = !this.element.classList.contains('has-era-menu');
      this.setEraMenu(opening);
      if (opening && event.detail === 0) {
        const menu = this.ref('eraMenu');
        (menu.querySelector<HTMLElement>('[aria-checked="true"]') ?? menu.querySelector<HTMLElement>('[role="menuitemradio"]'))?.focus({ preventScroll: true });
      }
    }, { signal });
    this.ref('eraTrigger').addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      // On foot the arrows belong to the walker. Enter still opens the menu.
      if (this.film.walking && !this.element.classList.contains('has-era-menu')) return;
      event.preventDefault();
      event.stopPropagation();
      this.setEraMenu(true);
      const menu = this.ref('eraMenu');
      const items = [...menu.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
      const target = menu.querySelector<HTMLElement>('[aria-checked="true"]')
        ?? (event.key === 'ArrowUp' ? items.at(-1) : items[0]);
      target?.focus({ preventScroll: true });
    }, { signal });
    this.ref('eraMenu').addEventListener('keydown', (event) => {
      const items = [...this.ref('eraMenu').querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
      if (!items.length) return;
      if (event.key === 'Tab') {
        this.setEraMenu(false);
        return;
      }
      const cur = items.indexOf(document.activeElement as HTMLElement);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        event.stopPropagation();
        const nextIdx = event.key === 'Home' ? 0
          : event.key === 'End' ? items.length - 1
            : (cur + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items[nextIdx]?.focus({ preventScroll: true });
      }
    }, { signal });
    for (const item of this.element.querySelectorAll<HTMLElement>('[data-era-pick]')) {
      item.addEventListener('click', (event) => {
        const picked = item.dataset.eraPick as TempleEraId | undefined;
        this.setEraMenu(false);
        if (picked && picked !== this.actions.state.era) {
          this.actions.setEra(picked, true);
          this.actions.refresh();
        }
        // As elsewhere: after a pointer click, Space and the arrows go back to the scene.
        if (event.detail === 0) this.ref('eraTrigger').focus({ preventScroll: true });
      }, { signal });
    }
    click(this.ref('walkMenu'), () => this.showTab(this.tab));
    document.addEventListener('pointerdown', (event) => {
      if (!this.element.classList.contains('has-era-menu')) return;
      const target = event.target as Element | null;
      if (target?.closest?.('.hud-brand')) return;
      this.setEraMenu(false);
    }, { signal });
    click(this.ref('hud'), () => this.cycle());
    // On a phone the eye hides everything at once, and the small eye that stays brings it back.
    click(this.ref('hudQuick'), () => this.setMode('hidden'));
    click(this.ref('restore'), () => this.setMode('full'));
    this.bindSheet(signal);
    click(this.ref('export'), () => void this.download());
    click(this.ref('copyView'), () => void this.copyViewLink());
    click(this.ref('measure'), () => {
      this.actions.setMeasure(!this.measuring);
      if (this.compact.matches) this.setDrawer(false);
    });
    click(this.ref('searchOpen'), () => this.actions.openSearch?.());
    click(this.ref('appsOpen'), () => this.openApps());
    click(this.ref('whatsNew'), () => void this.openWhatsNew());
    click(this.ref('shortcutsOpen'), () => this.openShortcuts());
    click(this.ref('feedback'), () => this.openFeedback());
    click(this.ref('sound'), () => void this.sound());
    click(this.ref('soundQuick'), () => void this.sound());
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
      this.setMore(false);
      if (this.actions.state.renderer === 'webgpu') {
        this.toast(t(this.lang, 'vrRequiresWebgl'), 6000);
        return;
      }
      const entered = await this.actions.enterVR().catch(() => false);
      if (!entered) this.toast(t(this.lang, 'vrUnavailable'), 5000);
    });
    choose('langSelect', (value) => {
      if (isLang(value)) this.actions.setLanguage(value);
    });
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-lang]')) {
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
    for (const stop of this.element.querySelectorAll<HTMLElement>('[data-hour]')) {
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
      this.makeRoom();
    });
    choose('quality', (value) => this.actions.setQuality(value as Quality));
    click(this.ref('showPeople'), () => {
      const next = !(this.actions.state.showPeople ?? this.actions.state.quality !== 'ultra_low');
      this.actions.setShowPeople?.(next);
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
    click(this.ref('cardShare'), () => void this.shareCard());
    click(this.ref('cardToggle'), () => {
      this.cardExpanded = !this.cardExpanded;
      this.syncCardExpanded();
    });
    choose('renderer', (value) => {
      const next = value === 'webgpu' ? 'webgpu' : 'webgl';
      if (next === 'webgpu' && !this.actions.state.webgpuSupported) {
        this.ref<HTMLSelectElement>('renderer').value = this.actions.state.renderer ?? 'webgl';
        this.toast(t(this.lang, 'rendererWebgpuUnsupported'), 4200);
        return;
      }
      this.actions.setRenderer?.(next);
    });
    // The pills change with the era, so their row listens for them.
    this.ref('chapters').addEventListener('click', (event) => {
      const pill = (event.target as Element).closest<HTMLElement>('[data-chapter]');
      const chapter = this.film.chapters.find((c) => c.id === pill?.dataset.chapter);
      if (!pill || !chapter) return;
      this.film.seek(chapter.start === 0 ? 0 : chapter.start + 0.2);
      if (event.detail > 0) pill.blur();
      this.actions.refresh();
    }, { signal });
    const study = (name: string, launch: () => void) => click(this.ref(name), () => {
      const launcher = this.ref(name);
      this.closeOverlays();
      // The launcher sits in the drawer or the More menu, and both are hidden now. The study tool saves
      // document.activeElement as its opener, so give it one that is on screen.
      this.focusVisibleOpener(launcher);
      launch();
    });
    study('guidedTour', this.actions.openGuidedTour);
    study('listenIn', () => this.actions.openListenIn?.());
    study('listenInSettings', () => this.actions.openListenIn?.());
    study('listenInDock', () => this.actions.openListenIn?.(true));
    study('shiur', this.actions.openShiur);
    study('passport', () => this.actions.openPassport());
    study('shiurSettings', this.actions.openShiur);
    study('passportSettings', () => this.actions.openPassport());
    study('offlineClassroom', () => this.actions.openPassport({ focusOffline: true }));
    study('accountBtn', () => this.actions.openAccount?.());
    study('settingsAccount', () => this.actions.openAccount?.('account'));
    study('saveView', () => this.actions.saveCurrentViewQuick?.());
    this.ref('sourceDetail').addEventListener('click', (event) => {
      const bmBtn = (event.target as Element).closest<HTMLButtonElement>('[data-bookmark-source]');
      if (!bmBtn) return;
      const sid = bmBtn.dataset.bookmarkSource ?? '';
      const title = bmBtn.dataset.bookmarkTitle ?? sid;
      if (sid) this.actions.toggleSourceBookmark?.(sid, title);
    }, { signal });
    study('compareShittos', () => this.actions.openShittahCompare?.());
    study('printSheet', this.actions.printSheet);
    study('classroom', () => this.actions.setClassroom(!this.actions.state.classroom));
    study('kedushah', () => this.actions.setKedushah(!this.actions.state.kedushah));
    study('replayWalkthrough', this.actions.replayWalkthrough);
    // Avodah realism toggle lives inside the Avodah panel (and Stage bar); keep it synced live without closing the panel.
    this.ref('drawer').addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-realism]');
      const mode = button?.dataset.realism as AvodahRealismMode | undefined;
      if (!button || !mode) return;
      this.actions.setRealismMode(mode);
      this.actions.refresh();
    }, { signal });
    this.bindDrawer(signal);
    this.bindStage(signal);
    this.bindPad(signal);
    this.ref('scrub').addEventListener('input', () => {
      this.film.seek(Number(this.ref<HTMLInputElement>('scrub').value));
      this.actions.refresh();
    }, { signal });
    window.addEventListener('keydown', (e) => this.onKey(e), { signal });
    const CHROME_SEL = '.hud-top, .hud-rail, .hud-modes-float, .hud-live-row, .temple-minimap, .hud-card, .hud-stage';
    const NAV_KEYS = new Set([
      'KeyW', 'KeyA', 'KeyS', 'KeyD',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract',
    ]);
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.element.classList.add('has-touch');
      const target = e.target as Element;
      this.lastTap = { y: e.clientY, scene: !target.closest?.('.hud'), at: performance.now() };
      if (this.whatsNew?.isOpen || this.shortcuts?.isOpen) return;
      if (target.closest?.(CHROME_SEL)) {
        this.wakeChrome();
      } else if (!target.closest?.('.hud')) {
        this.scenePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.scenePointers.size >= 2) this.onSceneNavigate();
      }
    }, { signal, capture: true });
    window.addEventListener('pointermove', (e) => {
      const start = this.scenePointers.get(e.pointerId);
      if (start) {
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 8) {
          this.onSceneNavigate();
        }
        return;
      }
      if (e.buttons === 0 && this.element.classList.contains('is-chrome-quiet')) {
        const target = e.target as Element | null;
        if (target?.closest?.(CHROME_SEL)) this.wakeChrome();
      }
    }, { signal, passive: true });
    for (const type of ['pointerup', 'pointercancel'] as const) {
      window.addEventListener(type, (e) => {
        this.scenePointers.delete(e.pointerId);
      }, { signal, passive: true });
    }
    window.addEventListener('blur', () => {
      this.scenePointers.clear();
    }, { signal, passive: true });
    window.addEventListener('wheel', (e) => {
      const target = e.target as Element | null;
      if (!target?.closest?.('.hud')) {
        this.onSceneNavigate();
      }
    }, { signal, passive: true });
    window.addEventListener('keydown', (e) => {
      if (
        NAV_KEYS.has(e.code)
        && !(e.target as Element | null)?.closest?.('input, select, textarea, [contenteditable]')
        && !this.drawerOpen
        && !this.overlayOpen
      ) {
        this.onSceneNavigate();
      }
    }, { signal, passive: true });
    this.element.addEventListener('focusin', (e) => {
      if ((e.target as Element | null)?.closest?.(CHROME_SEL)) this.wakeChrome();
    }, { signal });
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
    this.ref('drawer').addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('button');
      if (!button || !this.pressInDrawer(button)) return;
      // As elsewhere: after a pointer click, Space and the arrows go back to the film.
      if (event.detail > 0) button.blur();
      if (!button.dataset.storyGroup) this.actions.refresh();
    }, { signal });
    this.ref('drawer').addEventListener('keydown', (event) => {
      const tab = (event.target as Element | null)?.closest<HTMLElement>('.shittos-mode-seg [role="tab"]');
      if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      const tabs = [...this.ref('drawer').querySelectorAll<HTMLElement>('.shittos-mode-seg [role="tab"]')];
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
        if (!this.listeners.signal.aborted) this.listSources();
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
      if (this.drawerOpen && this.tab === 'sources') this.syncPillScrollCues();
    }, { signal, passive: true });
  }

  /** Returns false for a button that has a listener of its own. */
  private pressInDrawer(button: HTMLElement): boolean {
    const { actions } = this;
    const { source, tab, category, scope, fly, poi, preset, shittah, shittahView, era, highlight, sequence, list, awe, playthrough, story, inspectKli, scrollPills } = button.dataset;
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
      this.showTab(button.dataset.open as DrawerTab);
      return false;
    }
    if (button.dataset.action === 'compareShittos') {
      this.setDrawer(false);
      this.actions.openShittahCompare?.();
    } else if ('openArchSources' in button.dataset) {
      this.category = 'archaeology';
      this.scope = 'all';
      this.showTab('sources');
      this.listSources();
      return false;
    } else if ('openArchStudio' in button.dataset) {
      actions.openArchStudio?.();
      this.setDrawer(false);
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
      if (next) this.makeRoom();
    } else if ('sanctuaryCutaway' in button.dataset) {
      const next = !actions.state.sanctuaryCutaway;
      if (next) this.setDrawer(false);
      actions.setSanctuaryCutaway(next);
    } else if ('keilimStudio' in button.dataset) {
      actions.openKeilimStudio('aron_habris');
      this.setDrawer(false);
    } else if ('todayQuick' in button.dataset) {
      actions.setPresentDay(actions.state.today === 'off' ? 'overlay' : 'off');
      button.setAttribute('aria-pressed', String(actions.state.today !== 'off'));
    } else if (inspectKli) {
      actions.openKeilimStudio(inspectKli as InspectableKliId);
      this.setDrawer(false);
    } else if ('resetSources' in button.dataset) {
      this.ref<HTMLInputElement>('sourceSearch').value = '';
      this.category = 'all';
      this.scope = 'all';
      this.written.delete('sourceQuery');
      this.listSources();
    } else if (playthrough) {
      actions.startPlaythrough(playthrough as PlaythroughMenuId);
      this.setDrawer(false);
    } else if (button.dataset.storyGroup) {
      this.storyGroupUserPicked = true;
      this.selectStoryGroup(button.dataset.storyGroup);
    } else if (story) {
      actions.watchStory(story as StoryId);
      this.setDrawer(false);
    } else if (awe) {
      actions.playAweMoment(awe as AweMomentId);
      this.makeRoom();
    } else if (source) {
      this.openSource(source);
      // The catalog also shows the thing itself. The tour has its own button for the camera.
      if (button.classList.contains('src-row')) this.flyToSource(source);
    } else if (tab) {
      this.showTab(tab as DrawerTab);
    } else if (list) {
      this.showGuideList(list as GuideList);
    } else if (category) {
      this.category = category as CategoryFilter;
      this.listSources();
    } else if (scope) {
      this.scope = scope as EraScope;
      this.listSources();
    } else if (fly) {
      this.flyToSource(fly);
      if (fly === 'chizkiyahu_tunnel') this.setDrawer(false);
      else this.makeRoom();
    } else if (poi) {
      this.enterEra('bayis_shlishi');
      this.film.flyToPoi(poi);
      this.makeRoom();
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
        this.makeRoom();
      });
    } else if (button.dataset.today) {
      actions.setPresentDay(button.dataset.today as PresentDayMode);
    } else if (button.dataset.landmark) {
      actions.visitLandmark(button.dataset.landmark);
      this.makeRoom();
    } else if (era) {
      actions.setEra(era as TempleEraId, true);
      // An open sequence goes on in the new era, and its stage has a card of its own.
      if (!actions.state.sequence) {
        this.setFocus(`era:${era}`, (lang) => {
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
      this.makeRoom();
    } else if (highlight) {
      const view = TEMPLE_ERA_MAP[actions.state.era].highlights.find((h) => h.id === highlight)!;
      actions.playSequence(false);
      this.flyTo(view.cameraAmos);
      this.setFocus(`highlight:${highlight}`, (lang) => {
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
      this.makeRoom();
    } else if (sequence) {
      const { stage } = button.dataset;
      actions.startSequence(sequence as GuideId, Number(stage ?? 0), stage === undefined);
      // The card of the stage takes over.
      if (window.innerWidth < 1080 || this.compact.matches) this.setDrawer(false);
    } else if ('widen' in button.dataset) {
      this.setWide(!this.ref('drawer').classList.contains('is-wide'));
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

  private backFromSource(): void {
    const from = this.shownSource;
    this.showTab(this.tab);
    // Return to the row that was open, for the keyboard and for the eye.
    const row = from
      ? this.ref('drawer').querySelector<HTMLElement>(`${this.tab === 'tour' ? '.src-more' : '.src-row'}[data-source="${from}"]`)
      : null;
    if (row) {
      scrollIntoLocalScrollParent(row, this.ref('drawer'), { block: 'nearest', pad: 12 });
      row.focus({ preventScroll: true });
    } else if (this.tab === 'sources') {
      this.ref('sourceSearch').focus({ preventScroll: true });
    } else {
      this.ref('inspectorClose').focus({ preventScroll: true });
    }
  }

  private bindStage(signal: AbortSignal): void {
    const { actions } = this;
    this.ref('stage').addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('button');
      const { sequence } = actions.state;
      if (!button || !sequence) return;
      const { ref, dot, stageShittah, stageOption } = button.dataset;
      if (dot) this.goToStage(Number(dot) - sequence.stage);
      else if (ref === 'stagePrev') this.goToStage(-1);
      else if (ref === 'stageNext') this.goToStage(1);
      else if (ref === 'stagePlay') actions.playSequence(!sequence.playing);
      else if (ref === 'stageVoice') {
        this.stageVoiceOn = !this.stageVoiceOn;
        if (this.stageVoiceOn) this.speakCurrentStage();
        else this.stageNarrator?.stop();
        this.syncStageVoiceState();
      } else if (ref === 'stageLabels') {
        this.stageLabelsOn = !this.stageLabelsOn;
        button.setAttribute('aria-pressed', String(this.stageLabelsOn));
        this.syncStageLabels();
      } else if (stageShittah && stageOption !== undefined) {
        const ctrl = getLoadedShittos()?.SHITTAH_CONTROLS.find((c) => c.key === stageShittah);
        if (!ctrl) return;
        const val = ctrl.values[Number(stageOption)];
        if (val !== undefined) actions.setShittah({ [ctrl.key]: val } as Partial<ShittahOptions>);
      } else if (button.dataset.korbanView) {
        const lib = actions.state.sequences;
        if (!lib || !isKorbanSequenceId(sequence.id)) return;
        const guide = this.sequenceOf(sequence.id);
        const kind = (guide.stages[sequence.stage] as SequenceStage | undefined)?.sceneState.korbanStage;
        if (!kind) return;
        const views = lib.getKorbanSubViews(kind, actions.state.era);
        const targetView = views.find((v) => v.id === button.dataset.korbanView);
        if (!targetView) return;
        for (const chip of this.ref('stage').querySelectorAll<HTMLButtonElement>('[data-korban-view]')) {
          chip.setAttribute('aria-pressed', String(chip.dataset.korbanView === targetView.id));
        }
        this.flyTo(targetView.cameraAmos);
      } else if (button.dataset.realism) actions.setRealismMode(button.dataset.realism as AvodahRealismMode);
      else if (ref === 'stageToggle') {
        this.stageExpanded = !this.stageExpanded;
        this.syncStageExpanded();
        this.syncStageLabels();
      } else if (ref === 'stageExit') actions.exitSequence();
      else return;
      if (event.detail > 0) button.blur();
      actions.refresh();
    }, { signal });
  }

  /** The pad under the left thumb. It moves the viewer in both ways of exploring. */
  private bindPad(signal: AbortSignal): void {
    const pad = this.ref('pad');
    const knob = this.ref('padKnob');
    let held: number | null = null;
    const steer = (event: PointerEvent): void => {
      const box = pad.getBoundingClientRect();
      const reach = box.width / 2;
      let x = (event.clientX - box.left - reach) / reach;
      let y = (event.clientY - box.top - reach) / reach;
      const far = Math.max(1, Math.hypot(x, y));
      x /= far;
      y /= far;
      knob.style.transform = `translate(${(x * reach * 0.62).toFixed(1)}px, ${(y * reach * 0.62).toFixed(1)}px)`;
      // A resting thumb is never quite still.
      const still = Math.hypot(x, y) < 0.14;
      if (!still) this.onSceneNavigate();
      this.film.setStick(still ? 0 : x, still ? 0 : -y);
    };
    const release = (event: PointerEvent): void => {
      if (event.pointerId !== held) return;
      held = null;
      knob.style.transform = '';
      this.film.setStick(0, 0);
    };
    pad.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
      if (held !== null) return;
      held = event.pointerId;
      pad.setPointerCapture(held);
      event.preventDefault();
      steer(event);
    }, { signal });
    pad.addEventListener('pointermove', (event) => {
      if (event.pointerId !== held) return;
      event.stopPropagation();
      steer(event);
    }, { signal });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pad.addEventListener(type, release, { signal });
    this.film.setStick(0, 0);
  }

  // ------------------------------------------------------------------------
  // Places and choices
  // ------------------------------------------------------------------------

  private flyTo({ pos, target, fov }: EraCamera): void {
    const { templeMeters } = this.actions;
    this.film.flyTo(templeMeters(pos), templeMeters(target), fov);
  }

  /** Explain the view that was just asked for, until the viewer moves on. */
  private setFocus(key: string, content: Focus['content']): void {
    this.focus = { key, serial: this.film.viewSerial, content };
  }

  /** The stages of a sequence as they were in the era in view. */
  private sequenceOf(id: GuideId): AvodahSequence | FestivalEventSpec {
    const { era, events, sequences, shittah } = this.actions.state;
    return isFestival(id)
      ? events!.getEventForEra(id, era)
      : sequences!.getSequenceForEra(id, era, shittah.evenHashtiyah, shittah.yomKippurMusafOrder);
  }

  /** Go to the era of what will be shown. A guided sequence waits while the viewer looks around. */
  private enterEra(era: TempleEraId): void {
    this.actions.playSequence(false);
    if (this.actions.state.era !== era) this.actions.setEra(era, false);
  }

  /** Stay in the era in view when the thing stands there too. Otherwise go to the era of the source. */
  private flyToSource(id: string): void {
    if ((id === 'givati_first_temple_channel' || id === 'broad_wall') && !this.actions.state.rishonBroadWall) {
      this.actions.setRishonBroadWall(true);
    }
    if (id === 'chizkiyahu_tunnel') {
      this.actions.walkChannel();
      return;
    }
    const { focusAmos, poiId, era = 'bayis_shlishi', category } = SOURCE_INDEX_MAP[id]!;
    const flySurveyed = (cam: EraCamera): void => {
      if (category === 'archaeology' && cam === focusAmos) {
        const { pos, target, fov } = cam;
        this.film.flyTo([pos[0] * AMAH, pos[1] * AMAH, pos[2] * AMAH], [target[0] * AMAH, target[1] * AMAH, target[2] * AMAH], fov);
      } else {
        this.flyTo(cam);
      }
    };
    const here = sourceView(id, this.actions.state.era);
    if (here) {
      this.actions.playSequence(false);
      flySurveyed(here);
      return;
    }
    if (!focusAmos && !poiId) return;
    this.enterEra(era);
    if (focusAmos) flySurveyed(focusAmos);
    else this.film.flyToPoi(poiId!);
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
    if (home !== era) this.enterEra(home);
    this.flyTo(sharedReadingView(key, home) ?? control.focusAmos);
    this.setFocus(`shittah:${key}:${this.actions.state.shittah[control.key]}`, (lang) => {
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
    else if (this.focus?.serial === this.film.viewSerial && this.focus.key.startsWith('shittah:')) this.written.delete('card');
  }

  private goToStage(by: number): void {
    const { sequence } = this.actions.state;
    if (!sequence) return;
    const stage = sequence.stage + by;
    if (stage < 0 || stage >= this.sequenceOf(sequence.id).stages.length) return;
    this.actions.startSequence(sequence.id, stage, sequence.playing);
  }

  /** On a small screen the drawer covers the scene, so it closes when the camera sets off. */
  private makeRoom(): void {
    if (window.innerWidth < NARROW || this.compact.matches) this.setDrawer(false);
    this.setWide(false);
  }

  // ------------------------------------------------------------------------
  // Drawer
  // ------------------------------------------------------------------------

  private listSources(): void {
    const query = this.ref<HTMLInputElement>('sourceSearch').value;
    if ((!areFullSourcesLoaded() || !getLoadedCertainty()) && !this.fullSourcesLoading) {
      this.fullSourcesLoading = true;
      void Promise.all([ensureFullSources(), ensureCertainty()])
        .then(() => {
          if (this.listeners.signal.aborted) return;
          this.written.delete('sourceQuery');
          if (this.tab === 'sources') this.listSources();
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
          if (this.listeners.signal.aborted) return;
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
    const signature = `${era}|${this.lang}|${this.category}|${this.scope}|${areFullSourcesLoaded() ? 1 : 0}|${getLoadedCertainty() ? 1 : 0}|${areHebrewSourcesLoaded() ? 1 : 0}|${query}`;
    if (this.written.get('sourceQuery') === signature) return;
    this.written.set('sourceQuery', signature);
    const found = findSources(query, this.category, this.scope, era);
    const list = this.ref('sourceList');
    list.innerHTML = found.length
      ? sourceRows(found, this.lang)
      : `<li class="src-empty"><p>${escapeHtml(t(this.lang, 'noResults'))}</p><button type="button" class="hud-button src-empty-reset" data-reset-sources>${escapeHtml(t(this.lang, 'resetFilters'))}</button></li>`;
    list.scrollTop = 0;
    const scopeTotal = sourceTotal(query, this.category, this.scope, era);
    this.write('sourceCount', t(this.lang, 'sourceCount', found.length, scopeTotal));
    const pillSig = `${era}|${this.lang}|${this.category}|${this.scope}`;
    if (pillSig !== this.lastPillSig) {
      this.lastPillSig = pillSig;
      const scopeRow = this.ref('sourceScope');
      const pillRow = this.ref('sourcePills');
      scopeRow.innerHTML = scopePills(this.lang, this.scope, era, this.category);
      pillRow.innerHTML = categoryPills(this.lang, this.category, this.scope, era);
      const scopeKey = `${this.lang}|${this.scope}`;
      const catKey = `${this.lang}|${this.category}`;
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
      button.innerHTML = `<span>${escapeHtml(actionLbl)}</span><span class="hud-parsha-cta-icon">${ICONS.next}</span>`;
      button.setAttribute('aria-label', `${weekLabel} — ${actionLbl}`);
      button.title = `${locP?.title ?? week.title[eff]} · ${actionLbl}`;
      button.onclick = () => {
        this.closeOverlays();
        this.actions.openSpotlight(week);
      };
      button.hidden = false;
      card.hidden = false;
    } catch (error) {
      console.warn('Weekly reading unavailable', error);
    }
  }

  private showTab(tab: DrawerTab): void {
    if (tab === 'tour' || tab === 'eras' || tab === 'play') this.lastExploreTab = tab;
    if (tab === 'play') {
      void this.loadSpotlight();
      this.syncFeaturedPlay();
    }
    this.tab = tab;
    this.ref('drawer').dataset.view = tab;
    if (tab === 'avodah') this.actions.loadEvents();
    if (tab === 'eras') this.loadComparison();
    if (tab === 'sources') this.listSources();
    if (tab === 'shittos') {
      void this.loadShittosPanel();
      this.syncShittosView();
    }
    this.syncTabs();
    this.setDrawer(true);
  }

  /** Close the drawer when this list is in view, otherwise bring the list up. */
  private toggleTab(tab: DrawerTab): void {
    if (this.drawerOpen && this.ref('drawer').dataset.view === tab) this.setDrawer(false);
    else this.showTab(tab);
  }

  private syncTabs(): void {
    const view = this.ref('drawer').dataset.view as DrawerTab | 'detail' | undefined;
    const isExplore = view === 'tour' || view === 'eras' || view === 'play';
    this.ref('exploreSubtabs').hidden = !isExplore;
    this.ref('drawerTitle').hidden = isExplore;
    this.write('drawerTitle', t(this.lang, DRAWER_TITLE_KEYS[view ?? 'tour']));
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-tab]')) {
      const current = button.dataset.tab === (view === 'detail' ? 'sources' : view);
      button.setAttribute('aria-pressed', String(current));
    }
    this.write('sourceBack', t(this.lang, this.tab === 'tour' ? 'backTour' : 'backSources'));
    this.syncToggles();
  }

  private syncToggles(): void {
    const view = this.ref('drawer').dataset.view;
    const activeRail = this.drawerOpen ? railForView(view) : null;
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-open]')) {
      button.setAttribute('aria-expanded', String(this.drawerOpen && this.tab === button.dataset.open));
    }
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-rail]')) {
      const on = activeRail === button.dataset.rail;
      button.setAttribute('aria-expanded', String(on));
      button.setAttribute('aria-pressed', String(on));
    }
  }

  private syncExpand(): void {
    const button = this.ref('sourceDetail').querySelector('[data-expand]');
    const closed = [...this.ref('sourceDetail').querySelectorAll('details')].some((card) => !card.open);
    if (button) button.textContent = t(this.lang, closed ? 'expandAll' : 'collapseAll');
  }

  private setWide(wide: boolean): void {
    this.ref('drawer').classList.toggle('is-wide', wide);
    this.element.classList.toggle('has-wide-drawer', wide);
    this.ref('drawer').querySelector('[data-widen]')!.textContent = t(this.lang, wide ? 'narrow' : 'widen');
  }

  private bindSheet(signal: AbortSignal): void {
    const drawer = this.ref('drawer');
    const handle = this.ref('sheetHandle');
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
    this.compact.addEventListener('change', reset, { signal });
    this.cancelSheetDrag = reset;

    drawer.addEventListener('pointerdown', (ev) => {
      if (!this.compact.matches || !this.drawerOpen || ev.button !== 0 || !ev.isPrimary) return;
      ev.stopPropagation();
      reset();
      suppressClick = false;
      const target = ev.target as Element;
      const grip = handle.contains(target);
      const body = !grip && !target.closest('.hud-drawer > header');
      if (body) {
        if (this.dock === 'top' || target.closest('input, select, textarea')) return;
        for (let node: Element | null = target; node && node !== drawer; node = node.parentElement) {
          if (node.scrollTop > 0) return;
        }
      }
      drag = {
        id: ev.pointerId, x: ev.clientX, y: ev.clientY, h0: drawer.getBoundingClientRect().height,
        vh: window.visualViewport?.height ?? window.innerHeight, sign: this.dock === 'top' ? -1 : 1,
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
      drawer.addEventListener(name, (ev) => { if (this.compact.matches) ev.stopPropagation(); }, { signal, passive: true });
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
      let index = stops.indexOf(this.sheet);
      if (vy < -0.45) index = Math.min(2, index + 1);
      else if (vy > 0.45) index = vy > 1.1 && index === 1 ? -1 : index - 1;
      else if (position < Math.max(vh * 0.17, vh * 0.34 - 72)) index = -1;
      else index = position < vh * 0.44 ? 0 : position < vh * 0.68 ? 1 : 2;
      if (index < 0) return this.setDrawer(false);
      this.sheet = stops[index];
      this.syncSheet();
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
      this.sheet = this.sheet === 'normal' ? 'tall' : 'normal';
      this.syncSheet();
    }, { signal });
  }

  private cancelSheetDrag?: () => void;

  private setDrawer(open: boolean, restoreFocus = true): void {
    this.cancelSheetDrag?.();
    const wasOpen = this.drawerOpen;
    // A sheet opens at its usual size (tall in landscape), unless a tap on a vessel chose a place that leaves the vessel in view.
    if (open && (!this.drawerOpen || this.placement)) {
      this.sheet = this.placement?.size ?? (this.landscapeShort.matches ? 'tall' : 'normal');
      this.dock = this.placement?.dock ?? 'bottom';
    }
    this.placement = null;
    if (open && !wasOpen) {
      const active = document.activeElement;
      this.drawerOpener = active instanceof HTMLElement && active !== document.body && !this.ref('drawer').contains(active) ? active : null;
    }
    this.drawerOpen = open;
    this.element.classList.toggle('has-drawer', open);
    this.ref('drawer').inert = !open;
    if (open) {
      this.wakeChrome();
      if (this.element.classList.contains('has-era-menu')) this.setEraMenu(false);
      this.element.classList.remove('has-more');
      if (!wasOpen) {
        // Move focus into the drawer without drawing a focus ring on the Close button on touch taps.
        if (this.element.classList.contains('has-touch')) this.ref('drawer').focus({ preventScroll: true });
        else this.ref('inspectorClose').focus({ preventScroll: true });
      }
    } else if (wasOpen) {
      const opener = this.drawerOpener;
      this.drawerOpener = null;
      if (restoreFocus) {
        if (opener && opener !== document.body && document.contains(opener) && opener.getClientRects().length > 0
            && !opener.closest('[hidden], [inert]') && getComputedStyle(opener).visibility !== 'hidden') {
          opener.focus({ preventScroll: true });
        } else {
          const fallback = this.element.querySelector<HTMLElement>(`[data-rail="${railForView(this.ref('drawer').dataset.view)}"]`);
          if (fallback) this.focusVisibleOpener(fallback);
        }
      }
    }
    this.syncSheet();
    this.syncToggles();
    if (open && this.ref('drawer').dataset.view === 'tour') {
      this.syncTourLocation();
    }
    if (open && this.tab === 'sources') {
      const scopeKey = `${this.lang}|${this.scope}`;
      const catKey = `${this.lang}|${this.category}`;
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

  /** After a tap on a vessel on a phone, the card takes the half of the screen that the finger was not on. */
  private placeSheetForTap(): void {
    const { lastTap } = this;
    if (!this.compact.matches || !lastTap?.scene || performance.now() - lastTap.at > TAP_WINDOW_MS) return;
    this.placement = { size: 'peek', dock: lastTap.y > window.innerHeight * 0.5 ? 'top' : 'bottom' };
  }

  private syncSheet(): void {
    this.element.dataset.sheet = this.sheet;
    this.element.classList.toggle('sheet-top', this.dock === 'top');
    const handle = this.ref('sheetHandle');
    const label = t(this.lang, this.sheet === 'tall' ? 'shrinkPanel' : 'expandPanel');
    handle.setAttribute('aria-expanded', String(this.sheet === 'tall'));
    handle.setAttribute('aria-label', label);
    handle.title = label;
  }

  /** Open or close the quick Era / Beis HaMikdash title dropdown. */
  private setEraMenu(open: boolean): void {
    if (open) {
      if (this.drawerOpen) this.setDrawer(false, false);
      if (this.element.classList.contains('has-more')) this.setMore(false);
    }
    this.element.classList.toggle('has-era-menu', open);
    this.ref('eraTrigger').setAttribute('aria-expanded', String(open));
    const menu = this.ref('eraMenu');
    const held = document.activeElement;
    menu.hidden = !open;
    menu.inert = !open;
    // A closed menu must not keep the arrows from the walker.
    if (!open && held instanceof HTMLElement && menu.contains(held)) held.blur();
  }

  /** Show a live "Now Playing" strip in the timeline naming the active Film or Avodah/Festival sequence. */
  private syncNowPlaying(chapter: ReturnType<TempleHUD['film']['getCurrentChapter']>): void {
    const { film, lang } = this;
    const { era, sequence } = this.actions.state;
    const eff = baseLang(lang);
    let active = false;
    let isPlaying = false;
    let title = '';
    if (sequence) {
      active = true;
      isPlaying = sequence.playing;
      const guide = this.sequenceOf(sequence.id);
      const { stages, [eff]: text } = guide;
      const stage = stages[sequence.stage];
      const guideTitle = sequence.id === 'yom_kippur'
        ? t(lang, 'yom_kippur')
        : isFestival(sequence.id)
          ? localizeFestivalTitle(lang, sequence.id, text.title)
          : (getLocaleAvodah(lang)?.sequences[sequence.id]?.title ?? text.title);
      const stageTitle = stage
        ? (isFestival(sequence.id)
          ? (getLocaleEvents(lang)?.[sequence.id]?.stages[stage.id]?.title ?? stage[eff].title)
          : (getLocaleAvodah(lang)?.sequences[sequence.id]?.stages[stage.id]?.title ?? stage[eff].title))
        : '';
      title = stageTitle ? `${guideTitle} · ${stageTitle}` : guideTitle;
    } else if (film.mode === 'cinematic') {
      active = true;
      isPlaying = film.playing;
      const eraName = lang === 'he'
        ? (era === 'bayis_shlishi' ? t(lang, 'brandHebrew') : TEMPLE_ERA_MAP[era].he.name)
        : (era === 'bayis_shlishi' ? t(lang, 'title') : localizeEraName(lang, TEMPLE_ERA_MAP[era]).split(' (')[0]!);
      const misc = getLocaleMisc(lang);
      const filmSuffix = misc
        ? misc.filmSuffix.replace('{0}', eraName)
        : lang === 'he' ? `סרט ${eraName}` : `${eraName} Film`;
      const chapterTitle = 'en' in chapter ? chapterWords(chapter, lang).title : t(lang, chapter.id);
      title = chapterTitle ? `${filmSuffix} · ${chapterTitle}` : filmSuffix;
    }
    const miscNow = getLocaleMisc(lang);
    const label = miscNow
      ? (isPlaying ? miscNow.nowPlaying : miscNow.paused)
      : lang === 'he'
        ? (isPlaying ? 'מנגן כעת' : 'מושהה')
        : (isPlaying ? 'Now Playing' : 'Paused');
    const key = `${active ? 1 : 0}|${isPlaying ? 1 : 0}|${label}|${title}`;
    if (!this.changed('nowPlaying', key)) return;
    const row = this.ref('nowPlaying');
    row.hidden = !active;
    row.classList.toggle('is-playing', isPlaying);
    this.element.classList.toggle('has-now-playing', active);
    if (active) {
      this.write('nowPlayingLabel', label);
      this.write('nowPlayingTitle', title);
      row.title = `${label}: ${title}`;
    }
  }

  /** Compatibility shim: routes the old More menu callers to the unified Settings rail panel. */
  private setMore(open: boolean): void {
    if (open) {
      if (this.element.classList.contains('has-era-menu')) this.setEraMenu(false);
      this.showTab('settings');
      return;
    }
    this.element.classList.remove('has-more');
    if (this.drawerOpen && this.ref('drawer').dataset.view === 'settings') this.setDrawer(false, false);
  }

  private onKey(event: KeyboardEvent): void {
    if (document.body.classList.contains('has-search') || document.body.classList.contains('has-inline-review')) return;
    const searchKey = (event.ctrlKey || event.metaKey) && (event.code === 'KeyK' || event.key.toLowerCase() === 'k');
    // On a Hebrew keyboard Q also writes a slash, but it doubles as the movement key.
    const slash = (!event.shiftKey && event.code === 'Slash') || (event.key === '/' && event.code !== 'KeyQ');
    if (!event.altKey && ((!event.shiftKey && searchKey) || (slash && !event.ctrlKey && !event.metaKey))) {
      if (event.defaultPrevented || event.isComposing || this.currentMode === 'cinema'
        || this.actions.state.studyModalOpen || this.apps?.isOpen || this.feedback?.isOpen()
        || this.whatsNew?.isOpen || this.shortcuts?.isOpen || document.body.classList.contains('keilim-studio-active')) return;
      if (!searchKey && [event.target, document.activeElement].some((node) =>
        node instanceof Element && node.closest('input, select, textarea, [contenteditable]'))) return;
      event.preventDefault();
      if (!event.repeat) this.actions.openSearch?.();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.isContentEditable || target?.closest?.('input, select, textarea, [contenteditable]')) return;
    if (target?.closest?.('.cmp-bar')) return;
    // Story Theater, Playthroughs, and Keilim 3D Studio own their own keyboard shortcuts,
    // except Escape when the HUD drawer or More menu is open (they yield via sceneKeysBlocked).
    if (
      this.actions.state.studyModalOpen
      || document.body.classList.contains('story-active')
      || document.body.classList.contains('pt-active')
      || document.body.classList.contains('keilim-studio-active')
    ) {
      if (event.key === 'Escape' && !this.actions.state.studyModalOpen) {
        if (this.drawerOpen) {
          event.preventDefault();
          event.stopPropagation();
          this.setDrawer(false);
          this.actions.refresh();
        } else if (this.element.classList.contains('has-era-menu')) {
          event.preventDefault();
          event.stopPropagation();
          this.setEraMenu(false);
          this.actions.refresh();
        } else if (this.element.classList.contains('has-more')) {
          event.preventDefault();
          event.stopPropagation();
          this.setMore(false);
          this.actions.refresh();
        }
      }
      return;
    }
    const full = this.currentMode === 'full';
    const { film, actions } = this;
    const { sequence } = actions.state;
    if (event.code === 'Space') {
      // A focused button or card keeps its own Space behaviour.
      if (target?.closest?.('button, summary')) return;
      event.preventDefault();
      if (sequence) actions.playSequence(!sequence.playing);
      else film.toggle();
    } else if (event.code === 'KeyH' && !event.repeat) {
      this.cycle();
    } else if (event.code === 'KeyM' && !event.repeat) {
      void this.sound();
      return;
    } else if (event.code === 'KeyC' && !event.repeat) {
      film.setMode(film.mode === 'cinematic' ? 'explore' : 'cinematic');
    } else if (event.code === 'KeyF' && !event.repeat) {
      this.toggleWalk();
    } else if (event.code === 'KeyI' && !event.repeat && full) {
      this.toggleTab('tour');
    } else if (event.code === 'KeyL' && !event.repeat && full) {
      this.toggleTab('sources');
    } else if (event.code === 'KeyS' && !event.repeat && full && film.mode === 'cinematic') {
      this.toggleTab('sources');
    } else if ((event.key === '?' || (event.shiftKey && event.code === 'Slash')) && full) {
      event.preventDefault();
      this.openShortcuts();
    } else if (event.code === 'Escape') {
      if (event.defaultPrevented) return;
      if (this.element.classList.contains('has-era-menu')) {
        event.preventDefault();
        this.setEraMenu(false);
        this.ref('eraTrigger').focus({ preventScroll: true });
      } else if (this.drawerOpen) {
        event.preventDefault();
        if (this.ref('drawer').dataset.view === 'detail') this.backFromSource();
        else this.setDrawer(false);
      } else if (this.actions.dismissTopOverlay?.()) {
        event.preventDefault();
      } else if (this.actions.state.sanctuaryCutaway) {
        event.preventDefault();
        actions.setSanctuaryCutaway(false);
      } else if (sequence) {
        event.preventDefault();
        actions.exitSequence();
      } else if (this.element.classList.contains('has-more')) {
        this.setMore(false);
        event.preventDefault();
      }
    } else if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
      // On foot the arrows belong to the walker.
      if (film.walking) return;
      if (event.defaultPrevented || target?.closest?.('[role="tablist"], [role="menu"], [role="slider"]')) return;
      event.preventDefault();
      // The film and the stages run in the direction of writing.
      const on = (event.code === 'ArrowRight') === (!isRtlLang(this.lang)) ? 1 : -1;
      if (sequence) this.goToStage(on);
      else film.seek(film.time + on * 5);
    } else {
      return;
    }
    actions.refresh();
  }

  /**
   * Go on foot, or stop. During a sequence only its camera stops: the ceremony and its card stay, and the viewer walks among them.
   * Play on the card goes back to the view of the stage.
   */
  private toggleWalk(): void {
    const { film, actions } = this;
    const on = film.mode !== 'explore' || !film.walking;
    if (on && actions.state.sequence?.playing) actions.playSequence(false);
    if (film.mode !== 'explore') film.setMode('explore');
    film.setWalking(on);
  }

  private cycle(): void {
    this.setMode(HUD_MODES[(HUD_MODES.indexOf(this.currentMode) + 1) % HUD_MODES.length]!);
    if (this.currentMode !== 'full') (document.activeElement as HTMLElement | null)?.blur();
  }

  // ------------------------------------------------------------------------
  // Sound, sharing and export
  // ------------------------------------------------------------------------

  private async sound(): Promise<void> {
    const wanted = !this.actions.state.sound;
    const plays = await this.actions.toggleSound();
    if (wanted && !plays) {
      this.toast(t(this.lang, this.actions.state.soundAutoplayBlocked ? 'soundAutoplayBlocked' : 'soundFailed'), 4000);
    }
    this.actions.refresh();
  }

  /** One click shares a link that reopens this exact view: era, hour, language, amah standard and camera. */
  private async copyViewLink(): Promise<void> {
    await shareItem(this.actions.viewUrl(), localizeEraName(this.lang, TEMPLE_ERA_MAP[this.actions.state.era]), this.lang, this.shareToast);
  }

  private readonly shareToast = (message: string): void => this.toast(message, 2400);

  /** The link names the era in view when the thing stands there, and otherwise its own era, so that it always opens on the thing. */
  private async shareSource(id: string): Promise<void> {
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
  private async shareShittah(key: string): Promise<void> {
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

  /** The card names a place, a reading or an era. A place with a source shares that source, and the rest share the view. */
  private async shareCard(): Promise<void> {
    const { film, focus } = this;
    const free = !this.actions.state.sequence && film.mode !== 'cinematic';
    const stop = free ? film.activePoi : null;
    const [kind, id = ''] = free && !stop && focus?.serial === film.viewSerial ? focus.key.split(':') : [];
    const source = stop ? sourceOfStop(stop) : kind === 'highlight' ? sourceOfStop(id) : undefined;
    if (source) await this.shareSource(source);
    else if (kind === 'shittah') await this.shareShittah(id);
    else await this.copyViewLink();
  }

  /** Open the card of a source and go to the thing itself. With `keepEra`, a thing of another era only gets its card. */
  focusSource(id: string, keepEra = false): boolean {
    const opened = this.openSource(id);
    const entry = SOURCE_INDEX_MAP[id];
    if (entry && (!keepEra || belongsTo(entry, this.actions.state.era))) this.flyToSource(id);
    return opened;
  }

  /** Dismiss any open modal window so sibling modals never stack behind a backdrop. */
  private closeModals(): void {
    this.apps?.close();
    this.whatsNew?.close();
    this.shortcuts?.close();
    this.feedback?.close();
  }

  private openApps(): void {
    this.closeModals();
    this.setMore(false);
    this.showTip(null, 0, 0);
    // The ruler and the window both take the Escape key. Only one of them holds it.
    if (this.measuring) this.actions.setMeasure(false);
    this.apps ??= new AppsModal(this.lang, () => {
      const button = this.ref('appsOpen');
      this.focusVisibleOpener(button);
    });
    this.apps.setLanguage(this.lang);
    if (!this.apps.element.isConnected) this.element.appendChild(this.apps.element);
    this.apps.open();
  }

  /** Close Settings first so the dropdown never bleeds through behind the modal backdrop; restore focus on close. */
  private async openWhatsNew(): Promise<void> {
    this.closeModals();
    this.setMore(false);
    this.showTip(null, 0, 0);
    if (this.measuring) this.actions.setMeasure(false);
    try {
      const { CHANGELOG_ENTRIES } = await import('../data/changelog');
      if (this.listeners.signal.aborted || this.currentMode !== 'full') return;
      this.closeModals();
      this.whatsNew ??= new WhatsNewModal(this.lang, CHANGELOG_ENTRIES, () => {
        const button = this.ref('whatsNew');
        button.focus({ preventScroll: true });
        // The menu is closed, so focus returns to the visible More button (or Guide toggle).
        this.focusVisibleOpener(button);
      });
      this.whatsNew.setLanguage(this.lang);
      if (!this.whatsNew.element.isConnected) this.element.appendChild(this.whatsNew.element);
      this.whatsNew.open();
    } catch (error) {
      console.error(error);
      this.notify('loadingFailed');
    }
  }

  private openShortcuts(): void {
    this.closeModals();
    this.setMore(false);
    this.showTip(null, 0, 0);
    if (this.measuring) this.actions.setMeasure(false);
    this.shortcuts ??= new ShortcutsModal(this.lang, () => {
      const button = this.ref('shortcutsOpen');
      this.focusVisibleOpener(button);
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
    const stage = sequence ? this.sequenceOf(sequence.id) : null;
    const reading = this.drawerOpen && this.ref('drawer').dataset.view === 'detail' ? this.shownSource : null;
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

  private openFeedback(prefill?: Parameters<FeedbackModal['open']>[0]): void {
    this.closeModals();
    this.setMore(false);
    this.showTip(null, 0, 0);
    if (this.measuring) this.actions.setMeasure(false);
    if (this.feedback) return this.feedback.open(prefill);
    void Promise.all([import('./feedbackModal'), ensureShittos().catch(() => null)]).then(([{ FeedbackModal }]) => {
      if (this.listeners.signal.aborted || this.currentMode !== 'full' || this.feedback) return;
      this.closeModals();
      this.feedback = new FeedbackModal(() => this.feedbackContext());
      this.feedback.setLanguage(this.lang);
      this.element.appendChild(this.feedback.element);
      this.feedback.open(prefill);
    }).catch((error) => {
      console.error(error);
      this.notify('loadingFailed');
    });
  }

  private async download(): Promise<void> {
    if (this.exporting) return;
    this.exporting = true;
    const button = this.ref<HTMLButtonElement>('export');
    button.disabled = true;
    const { era } = this.actions.state;
    const name = era === 'bayis_shlishi' ? 'third-beis-hamikdash' : era.replaceAll('_', '-');
    this.toast(t(this.lang, 'exporting'), 0);
    try {
      // Let the message paint before the exporter occupies the main thread.
      await new Promise((resolve) => window.setTimeout(resolve, 60));
      const buffer = await this.actions.exportGLB();
      if (!(await saveOrShareFile(new Blob([buffer], { type: 'model/gltf-binary' }), `${name}.glb`))) throw new Error('The file was not saved');
      this.toast(t(this.lang, 'exported', (buffer.byteLength / 1048576).toFixed(1)).replace('third-beis-hamikdash', name), 5000);
    } catch (error) {
      console.error(error);
      // The text of an error is in English, so the Hebrew page leaves it to the console.
      const reason = this.lang === 'en' ? `: ${error instanceof Error ? error.message : String(error)}` : '';
      this.toast(t(this.lang, 'exportFailed') + reason, 8000);
    } finally {
      this.exporting = false;
      // The language may have changed in the meantime, and the button with it.
      this.ref<HTMLButtonElement>('export').disabled = false;
    }
  }

  toast(message: string, forMs: number): void {
    const toast = this.ref('toast');
    toast.textContent = message;
    toast.classList.add('is-shown');
    window.clearTimeout(this.toastTimer);
    if (forMs > 0) this.toastTimer = window.setTimeout(() => this.ref('toast').classList.remove('is-shown'), forMs);
  }

  /** Say something in the language of the page. */
  notify(key: string): void { this.toast(t(this.lang, key), 6000); }

  private ref<T extends HTMLElement = HTMLElement>(name: string): T {
    return this.refs.get(name) as T;
  }

  /** The audio mixer values last written to the sliders. */
  private readonly mixSeen = { valid: false, master: 0, ambient: 0, music: 0, sfx: 0, ui: 0, hrtf: false };

  private changed(key: string, value: unknown): boolean {
    if (this.written.get(key) === value) return false;
    this.written.set(key, value);
    return true;
  }

  private write(name: string, text: string): void {
    const node = this.ref(name);
    if (node.textContent !== text) node.textContent = text;
  }
}

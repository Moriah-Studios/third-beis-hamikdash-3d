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
 *
 * Frame 1 mounts only the lightweight shell (top bar, mode dock, navigation rail,
 * Live Now pill, title card, stage bar, timeline, minimap, and closed drawer frame).
 * The 6 closed drawer bodies, renderers, search filters, sheet gestures, and Settings
 * modals live in `hudDrawers.ts` and load asynchronously right after Frame 1 (or
 * immediately on first drawer open / `?deterministic=1`).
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
import type { ParshaSpotlightAction } from '../data/parshaLinks';
import { LEARNING_ENTRY } from '../data/learningEntry';
import type { InspectableKliId } from '../builders/keilimInspector';
import {
  CHAPTER_HE,
  FESTIVAL_IDS,
  POI_HE,
  UI_STRINGS,
  baseLang,
  getLocaleAvodah,
  getLocaleChapter,
  getLocaleContent,
  getLocaleEvents,
  getLocaleMisc,
  getLocalePoi,
  getLocalePracticeLabel,
  isRtlLang,
  localizeEraName,
  localizeFestivalTitle,
  localizeKorbanStageTitle,
} from '../data/i18n';
import type { Lang } from '../data/i18n';
import type { AvodahStageGuide } from '../data/avodahGuide';
import { installViewportScrollLock } from './scrollGuard';
import type { FestivalEventId, FestivalEventSpec } from '../data/events';
import type { Narrator } from '../engine/narrator';
import { AVODAH_REALISM_MODES, INDIVIDUAL_KORBAN_SEQUENCE_IDS, isIndividualKorbanSequenceId, isKorbanSequenceId } from '../data/sequencesMeta';
import type { AvodahRealismMode, SequenceId, SequenceLibrary } from '../data/sequencesMeta';
import type { AvodahSequence, SequenceStage } from '../data/sequences';
import type { LiveMikdashMoment } from '../data/liveSchedule';
import { getLoadedShittos } from '../data/shittahDefaults';
import type { ShittahOptions } from '../data/shittahDefaults';
import { AMAH_STANDARDS, BASE_AMAH_METERS, formatHalachicMetric, type AmahStandardId } from '../data/units';
import { CHAPTER_SOURCES, SOURCE_INDEX_MAP } from '../data/sourcesIndex';
import type { SourceIndexEntry } from '../data/sourcesIndex';
import type { CinematicFlythrough, FilmChapter } from '../cinematic/flythrough';
import type { AudioBusName, AudioMixerState } from '../engine/audioEngine';
import type { BloodMode } from '../engine/bloodWasm';
import type { AccountSnapshot } from '../data/accountClient';
import { SIDE_DOCK_QUERY, sceneShiftBeside } from './drawerDock';
import { noteKeyboard } from './keyboardUse';
import { TempleMinimap } from './minimap';
import type { FeedbackContext } from './feedbackModal';
import {
  belongsTo, escapeHtml, sourceLibraryCounts, sourceOfStop, sourceView, stageBody, t,
  type CategoryFilter, type EraScope, type VisualContextLensState,
} from './sourcesView';
import { SHARE_ICON, shareItem, shareLabel } from './shareLink';
import type { HudDrawers, HudDrawersHost } from './hudDrawers';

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
  /** Anyone at all: `showKohanim || showOtherPeople`. */
  readonly showPeople?: boolean;
  readonly showKohanim?: boolean;
  readonly showOtherPeople?: boolean;
  readonly overheardVoices?: boolean;
  readonly immersiveUi?: boolean;
  readonly renderer?: 'webgl' | 'webgpu';
  readonly rendererSummary?: string;
  /** The experimental WebAssembly kernel: off, only its walking and zones, or its masonry too. */
  readonly bloodMode?: BloodMode;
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
  /** The era transition screen covers the HUD. Its shortcuts must not open anything underneath. */
  readonly eraVeiled?: boolean;
  /** Whether the scene is currently showing night lighting (live Jerusalem night or dark solar hour). */
  readonly isNight?: boolean;
  /** Whether the sky is actively following live Jerusalem night hours. */
  readonly liveNight?: boolean;
  /** Whether continuous 24-hour dawn-to-night solar timelapse is currently sweeping. */
  readonly timelapse?: boolean;
  /** Optional account snapshot (from `accountClient.ts`) for top-bar badge, presets, and bookmarks. */
  readonly account?: AccountSnapshot;
}

export interface StudySpotlight {
  era: TempleEraId;
  sourceId: string;
  shittah?: Partial<ShittahOptions>;
  action?: ParshaSpotlightAction
    | { kind: 'event'; eventId: FestivalEventId; stepId?: string }
    | { kind: 'view'; focus: EraCamera; preset?: string };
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
  openSpotlight(spotlight: StudySpotlight): void;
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
  /** Both switches at once. */
  setShowPeople?(on: boolean): void;
  setShowKohanim?(on: boolean): void;
  setShowOtherPeople?(on: boolean): void;
  setOverheardVoices?(on: boolean): void;
  setImmersiveUi?(on: boolean): void;
  setRenderer?(mode: 'webgl' | 'webgpu'): void;
  /** Absent where the kernel does not ship. Settings then leaves its choice out. */
  setBloodMode?(mode: BloodMode): void;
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
  captureFeedbackView?(): HTMLCanvasElement;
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

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

const ramp = (from: number, to: number, x: number): number => {
  const u = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return u * u * (3 - 2 * u);
};

export type ExploreSubTab = 'tour' | 'eras' | 'play';
export type DrawerTab = 'play' | 'tour' | 'daily' | 'sources' | 'shittos' | 'eras' | 'avodah' | 'views' | 'settings';
export type RailId = 'explore' | 'shittos' | 'avodah' | 'views' | 'sources' | 'settings';
/** The two lists inside the avodah tab. */
export type GuideList = 'daily' | 'festivals';
export type SheetSize = 'peek' | 'normal' | 'tall';
export type SheetDock = 'bottom' | 'top';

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
  if (view === 'sources' || view === 'daily' || view === 'detail') return 'sources';
  if (view === 'shittos' || view === 'avodah' || view === 'views' || view === 'settings') return view;
  return 'explore';
};

const DRAWER_LOADING_COPY: Readonly<Record<Lang, { readonly loading: string; readonly failed: string; readonly retry: string }>> = {
  en: { loading: 'Loading panel…', failed: 'Could not load panel.', retry: 'Retry' },
  he: { loading: 'טוען את החלונית…', failed: 'טעינת החלונית נכשלה.', retry: 'ניסיון מחדש' },
  yi: { loading: 'לאָדט די פּאַנעל…', failed: 'מען האָט ניט געקענט לאָדן די פּאַנעל.', retry: 'פּרובירן נאָכאַמאָל' },
  fr: { loading: 'Chargement du panneau…', failed: 'Impossible de charger le panneau.', retry: 'Réessayer' },
  ru: { loading: 'Загрузка панели…', failed: 'Не удалось загрузить панель.', retry: 'Повторить' },
  es: { loading: 'Cargando panel…', failed: 'No se pudo cargar el panel.', retry: 'Reintentar' },
};

const DRAWER_TITLE_KEYS: Readonly<Record<DrawerTab | 'detail', string>> = {
  tour: 'railExplore',
  eras: 'railExplore',
  play: 'railExplore',
  shittos: 'railShittos',
  avodah: 'railAvodah',
  views: 'viewsTitle',
  sources: 'railSources',
  daily: 'railSources',
  detail: 'railSources',
  settings: 'settingsTitle',
};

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

interface CardContent {
  key: string;
  title: string;
  hebrew: string;
  dimension: string;
  caption: string;
  source: string;
}

export type FocusContentFn = (lang: Lang) => Omit<CardContent, 'key'>;

/** Words for the card over the scene, in either language, while the view stays as it was left. */
interface Focus { key: string; serial: number; content: FocusContentFn }

const icon = (path: string): string =>
  `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const ICONS = {
  search: icon('<circle cx="8.5" cy="8.5" r="5.8"/><path d="m13 13 4.5 4.5"/>'),
  user: icon('<circle cx="10" cy="7" r="3.2"/><path d="M3.8 17c.6-3 3.1-4.8 6.2-4.8s5.6 1.8 6.2 4.8"/>'),
  sound: icon('<path d="M3 8v4h3l4 3.5v-11L6 8z"/><path class="wave" d="M13 7.2a4 4 0 0 1 0 5.6M15.3 5a7 7 0 0 1 0 10"/><path class="mute" d="m13.2 8 4 4m0-4-4 4"/>'),
  ear: icon('<path d="M6.2 8a3.9 3.9 0 0 1 7.8 0c0 3.2-3.2 3.9-3.2 6.6A2.4 2.4 0 0 1 6.6 16"/><path d="M8.4 8.2a1.7 1.7 0 0 1 3.4 0c0 1.2-1.4 1.6-1.4 2.7"/>'),
  eye: icon('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.2"/>'),
  close: icon('<path d="m5 5 10 10M15 5 5 15"/>'),
  feedback: icon('<path d="M4 4.5h12v8H9.2L6 15.8v-3.3H4z"/><path d="M7.2 7.6h5.6M7.2 9.9h3.4"/>'),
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

/** Frame-1 HUD shell. All 6 closed drawer bodies are hydrated lazily by `hudDrawers.ts`. */
function template(lang: Lang): string {
  const w = (key: string): string => escapeHtml(t(lang, key));
  const envKind = isStagingEnv ? 'staging' : 'beta';
  const translated = (key: string, en: string, he: string): string =>
    UI_STRINGS[baseLang(lang)][key] ? w(key) : escapeHtml(baseLang(lang) === 'he' ? he : en);
  const envLabel = isStagingEnv ? 'stagingBadge' : 'betaBadge';
  const envTitle = isStagingEnv ? 'stagingBadgeTitle' : 'betaBadgeTitle';
  // The rail has room for it on a wide screen, the dock on a phone. The style sheet shows one of the two.
  const feedback = (ref: string, classes: string, label: string): string =>
    `<button type="button" class="${classes}" data-ref="${ref}" aria-haspopup="dialog" title="${w('feedbackHint')}" aria-label="${w('feedback')}">${ICONS.feedback}<span class="${label}">${w('feedback')}</span></button>`;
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
    ${feedback('feedbackDock', 'hud-feedback', 'hud-feedback-label')}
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
  ${feedback('feedbackRail', 'hud-rail-btn hud-feedback', 'hud-rail-label')}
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
    <div class="hud-drawer-head-main" data-ref="drawerNav">
      <h2 class="hud-drawer-title" data-ref="drawerTitle">${w('railExplore')}</h2>
      <div class="src-tabs hud-explore-subtabs" data-ref="exploreSubtabs" role="group" aria-label="${w('inspectorLists')}">
        ${EXPLORE_SUBTABS.map(({ id, label, hint }) => `<button type="button" data-tab="${id}" aria-pressed="false" title="${w(hint)}">${w(label)}</button>`).join('')}
      </div>
      <div class="src-tabs hud-explore-subtabs hud-source-subtabs" data-ref="sourceSubtabs" role="group" aria-label="${w('railSources')}" hidden>
        <button type="button" data-tab="sources" aria-pressed="false">${w('railSources')}</button>
        <button type="button" data-tab="daily" aria-pressed="false">${escapeHtml(LEARNING_ENTRY[lang][0])}</button>
      </div>
    </div>
    <button type="button" class="hud-button hud-icon" data-ref="inspectorClose" title="${w('close')}" aria-label="${w('closeInspector')}">${ICONS.close}</button>
  </header>
  <div class="hud-drawer-loading" data-ref="drawerLoading" role="status" hidden></div>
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
  const locNote = event.era === 'bayis_shlishi' ? getLocaleEvents(lang)?.[event.id]?.eraNote : undefined;
  const sources = citations.map(({ work, ref }) => `${work} ${ref}`).join(' · ');
  return `<p class="event-note" data-practice="${event.practice}"><b>${escapeHtml(localizeEraName(lang, TEMPLE_ERA_MAP[event.era]))}</b> ${escapeHtml(locNote ?? note)}${
    sources ? ` <cite>${escapeHtml(sources)}</cite>` : ''}</p>`;
};

/** The date without its year, which has no room in the pill. */
const shortDate = (moment: LiveMikdashMoment, lang: Lang): string => moment.hebrewDate.formatted[lang].replace(/ \S+$/, '');

const shirOf = ({ shirShelYom: { day, psalm, psalmHe, title } }: LiveMikdashMoment, lang: Lang): string => {
  const eff = baseLang(lang);
  const locShir = getLocaleContent(lang)?.shirShelYom[psalm];
  return t(lang, 'liveShir', locShir?.dayName ?? day[eff], eff === 'he' ? psalmHe : psalm, locShir?.opening ?? title[eff]);
};

/** The name of a guided sequence or a festival. */
export const guideTitle = (guide: AvodahSequence | FestivalEventSpec, lang: Lang): string => {
  const id: GuideId = guide.id;
  const { title } = guide[baseLang(lang)];
  if (id === 'yom_kippur') return t(lang, 'yom_kippur');
  return getLocaleAvodah(lang)?.sequences[id]?.title
    ?? getLocaleEvents(lang)?.[id]?.title
    ?? (isIndividualKorbanSequenceId(id) ? localizeKorbanStageTitle(lang, id, title) : isFestival(id) ? localizeFestivalTitle(lang, id, title) : title);
};

export const liveMomentTitle = (moment: LiveMikdashMoment, lang: Lang): string => {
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

export class TempleHUD {
  private readonly element: HTMLDivElement;
  private readonly refs = new Map<string, HTMLElement>();
  private readonly film: CinematicFlythrough;
  private readonly actions: HudActions;
  private readonly minimap: TempleMinimap;
  private readonly disposeViewportLock: () => void;
  private drawers: HudDrawers | null = null;
  private drawersPromise: Promise<HudDrawers | null> | null = null;
  private disposed = false;
  private prefetchRaf = 0;
  private prefetchRaf2 = 0;
  private prefetchIdle = 0;
  private prefetchTimeout = 0;
  private pendingShittahKey: keyof ShittahOptions | null = null;
  private pendingFocusSourceCard = false;
  private pendingModal: 'shortcuts' | 'feedback' | null = null;
  /** The `data-ref` of the button that asked for the feedback window. */
  private feedbackFrom: string | undefined;
  private measuring = false;
  /** Session-scoped dismissal for the seasonal fast-story pill beside `.hud-live`. */
  private promoDismissedKey: string | null = null;
  /** Nodes of other modules that live in the root, and come back after the interface is written anew. */
  private readonly attached = new Set<HTMLElement>();
  private listeners = new AbortController();
  private readonly written = new Map<string, unknown>();
  private viewerX = NaN;
  private viewerY = NaN;
  private viewerZ = NaN;
  private viewerYaw = NaN;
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
  private guideList: GuideList = 'daily';
  private category: CategoryFilter = 'all';
  private scope: EraScope = 'all';
  private shownSource: string | null = null;
  private focus: Focus | null = null;
  private toastTimer = 0;
  /** True on a phone or an upright tablet: one slim bar on top, and the dock at the foot. */
  private readonly compact = window.matchMedia(COMPACT_QUERY);
  /** True on a tablet, where the drawer stands beside the scene. */
  private readonly sideDock = window.matchMedia(SIDE_DOCK_QUERY);
  private readonly landscapeShort = window.matchMedia('(max-height: 500px) and (pointer: coarse), (max-width: 820px) and (max-height: 500px)');
  private stageResizeObserver?: ResizeObserver;
  private liveRowResizeObserver?: ResizeObserver;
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
  private cachedTopRect: DOMRect | null = null;
  private cachedLiveRect: DOMRect | null = null;
  private cachedRailRect: DOMRect | null = null;
  private cachedStageRect: DOMRect | null = null;
  private cachedModesRect: DOMRect | null = null;
  private cachedMapRect: DOMRect | null = null;
  private cachedTopLimit = 72;
  private cachedBottomLimit = 0;
  private besideDrawer = 0;
  private sheet: SheetSize = 'normal';
  private dock: SheetDock = 'bottom';
  private drawerOpener: HTMLElement | null = null;
  /** Where the next opening of the drawer puts the sheet. Set by a tap on a vessel in the scene. */
  private placement: { size: SheetSize; dock: SheetDock } | null = null;
  private lastTap: { y: number; scene: boolean; at: number } | null = null;
  private readonly onCompactChange = (): void => {
    this.minimap.setCompact(this.compact.matches);
    this.setMore(false);
    this.onDockChange();
  };
  /** The drawer became a sheet, or stopped being one. */
  private readonly onDockChange = (): void => {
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
    this.sideDock.addEventListener('change', this.onDockChange);
    this.draw();
    this.syncSheet();
    this.setMode(options.mode);
    window.addEventListener('resize', () => {
      this.stageLabelRectsAt = 0;
      if (this.drawerOpen) this.measureDrawer();
    }, { signal: this.listeners.signal, passive: true });
    if (!this.interactive) {
      void this.ensureDrawersLoaded();
    } else {
      this.scheduleDrawerPrefetch();
    }
  }

  get mode(): HudMode { return this.currentMode; }

  /** On a tablet: how far the picture must move, in pixels, to have its middle beside the open drawer. Else 0. */
  get sceneShift(): number {
    return this.drawerOpen && this.sideDock.matches && !this.element.classList.contains('has-wide-drawer') ? this.besideDrawer : 0;
  }

  /** The place of the drawer without its slide, so that the scene does not follow the slide. */
  private measureDrawer(): void {
    const { offsetLeft, offsetWidth } = this.ref('drawer');
    this.besideDrawer = sceneShiftBeside(offsetLeft, offsetWidth, this.element.clientWidth);
  }

  setMode(mode: HudMode): void {
    this.currentMode = mode;
    this.element.dataset.mode = mode;
    this.minimap.setVisible(mode === 'full');
    if (mode !== 'full') {
      this.pendingModal = null;
      this.pendingShittahKey = null;
      this.pendingFocusSourceCard = false;
      this.drawers?.closeModals();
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
    const savedDrawer = this.drawers?.captureState() ?? null;
    this.lang = lang;
    this.draw();
    this.ref('drawer').dataset.view = view;
    if (this.drawers && savedDrawer) {
      this.drawers.remount(savedDrawer, view);
    } else if (this.drawerOpen) {
      this.showDrawerLoading();
    }
    this.setDrawer(this.drawerOpen);
    this.syncTabs();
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
    this.drawers?.syncMeasuring(on);
  }

  /** Where the viewer is, in world metres, and where they face: radians about +Y with zero to the north. */
  setViewer(position: { x: number; y: number; z: number }, yaw: number): void {
    if (position.x === this.viewerX && position.y === this.viewerY && position.z === this.viewerZ && yaw === this.viewerYaw) return;
    this.viewerX = position.x;
    this.viewerY = position.y;
    this.viewerZ = position.z;
    this.viewerYaw = yaw;
    this.minimap.update(position, yaw);
    this.drawers?.syncTourLocation();
  }

  // ------------------------------------------------------------------------
  // Lazy HUD Drawers loader
  // ------------------------------------------------------------------------

  private scheduleDrawerPrefetch(): void {
    if (this.disposed || this.drawers || this.drawersPromise) return;
    const trigger = (): void => {
      if (this.disposed || this.drawers || this.drawersPromise) return;
      void this.ensureDrawersLoaded();
    };
    const afterFirstFrame = (): void => {
      this.prefetchRaf2 = 0;
      if (this.disposed || this.drawers || this.drawersPromise) return;
      // Wait briefly past Frame 1 & vessel hydration so cold-boot bandwidth stays uncontended.
      this.prefetchTimeout = window.setTimeout(() => {
        this.prefetchTimeout = 0;
        if (this.disposed || this.drawers || this.drawersPromise) return;
        const ric = (window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        }).requestIdleCallback;
        if (typeof ric === 'function') {
          this.prefetchIdle = ric(() => {
            this.prefetchIdle = 0;
            trigger();
          }, { timeout: 1500 });
        } else {
          trigger();
        }
      }, 150);
    };
    this.prefetchRaf = window.requestAnimationFrame(() => {
      this.prefetchRaf = 0;
      if (this.disposed || this.drawers || this.drawersPromise) return;
      this.prefetchRaf2 = window.requestAnimationFrame(afterFirstFrame);
    });
  }

  private cancelDrawerPrefetch(): void {
    if (this.prefetchRaf) { window.cancelAnimationFrame(this.prefetchRaf); this.prefetchRaf = 0; }
    if (this.prefetchRaf2) { window.cancelAnimationFrame(this.prefetchRaf2); this.prefetchRaf2 = 0; }
    if (this.prefetchIdle) {
      (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback?.(this.prefetchIdle);
      this.prefetchIdle = 0;
    }
    if (this.prefetchTimeout) { window.clearTimeout(this.prefetchTimeout); this.prefetchTimeout = 0; }
  }

  private showDrawerLoading(): void {
    const slot = this.refs.get('drawerLoading');
    if (!slot || this.drawers) return;
    slot.hidden = false;
    slot.innerHTML = `<p class="src-summary" role="status">${escapeHtml(DRAWER_LOADING_COPY[this.lang].loading)}</p>`;
  }

  private hideDrawerLoading(): void {
    const slot = this.refs.get('drawerLoading');
    if (!slot) return;
    slot.hidden = true;
    slot.replaceChildren();
  }

  private showDrawerLoadError(): void {
    const slot = this.refs.get('drawerLoading');
    if (!slot || this.drawers) return;
    const copy = DRAWER_LOADING_COPY[this.lang];
    slot.hidden = false;
    slot.innerHTML = `<div class="src-load-error" role="alert"><p>${escapeHtml(copy.failed)}</p><button type="button" class="hud-button" data-retry-drawer>${escapeHtml(copy.retry)}</button></div>`;
    slot.querySelector('[data-retry-drawer]')?.addEventListener('click', () => {
      this.showDrawerLoading();
      void this.ensureDrawersLoaded();
    }, { once: true });
  }

  private createDrawersHost(): HudDrawersHost {
    return {
      element: this.element,
      film: this.film,
      actions: this.actions,
      compact: this.compact,
      sideDock: this.sideDock,
      drawerIsSheet: () => this.drawerIsSheet(),
      dimensions: DIMENSIONS,
      getDrawer: () => this.ref('drawer'),
      getSheetHandle: () => this.ref('sheetHandle'),
      getInspectorClose: () => this.ref('inspectorClose'),
      loadingCopy: () => DRAWER_LOADING_COPY[this.lang],
      getLang: () => this.lang,
      getMode: () => this.currentMode,
      isDrawerOpen: () => this.drawerOpen,
      getTab: () => this.tab,
      getGuideList: () => this.guideList,
      setGuideList: (list) => { this.guideList = list; },
      getCategory: () => this.category,
      setCategory: (category) => { this.category = category; },
      getScope: () => this.scope,
      setScope: (scope) => { this.scope = scope; },
      getShownSource: () => this.shownSource,
      setShownSource: (id) => { this.shownSource = id; },
      isMeasuring: () => this.measuring,
      getSheet: () => this.sheet,
      setSheet: (sheet) => { this.sheet = sheet; },
      getDock: () => this.dock,
      getViewer: () => ({ x: this.viewerX, y: this.viewerY, z: this.viewerZ, yaw: this.viewerYaw }),
      getListenersSignal: () => this.listeners.signal,
      showTab: (tab) => this.showTab(tab),
      toggleTab: (tab) => this.toggleTab(tab),
      setDrawer: (open, restoreFocus) => this.setDrawer(open, restoreFocus),
      setMore: (open) => this.setMore(open),
      syncSheet: () => this.syncSheet(),
      sync: () => this.sync(),
      closeOverlays: () => this.closeOverlays(),
      showTip: (entry, x, y) => this.showTip(entry, x, y),
      focusVisibleOpener: (launcher) => this.focusVisibleOpener(launcher),
      makeRoom: () => this.makeRoom(),
      flyTo: (cam) => this.flyTo(cam),
      flyToSource: (id) => this.flyToSource(id),
      enterEra: (era) => this.enterEra(era),
      setFocus: (key, content) => this.setFocus(key, content),
      clearCardCache: () => { this.written.delete('card'); },
      clearShittahFocusCard: () => {
        if (this.focus?.serial === this.film.viewSerial && this.focus.key.startsWith('shittah:')) {
          this.written.delete('card');
        }
      },
      openSource: (id) => this.openSource(id),
      sequenceOf: (id) => this.sequenceOf(id),
      cycleHudMode: () => this.cycle(),
      toggleSound: () => this.sound(),
      copyViewLink: () => this.copyViewLink(),
      toast: (msg, forMs) => this.toast(msg, forMs),
      notify: (key) => this.notify(key),
    };
  }

  private ensureDrawersLoaded(): Promise<HudDrawers | null> {
    if (this.drawers) return Promise.resolve(this.drawers);
    if (this.disposed) return Promise.resolve(null);
    this.cancelDrawerPrefetch();
    return (this.drawersPromise ??= import('./hudDrawers')
      .then(({ HudDrawers }) => {
        if (this.disposed) return null;
        const drawers = new HudDrawers(this.createDrawersHost());
        this.drawers = drawers;
        this.hideDrawerLoading();
        drawers.mount();
        this.syncTabs();
        this.reconcilePendingDrawerActions(drawers);
        return drawers;
      })
      .catch((error: unknown) => {
        console.error(error);
        this.drawersPromise = null;
        if (this.disposed) return null;
        if (this.drawerOpen) this.showDrawerLoadError();
        if (this.pendingModal) {
          this.pendingModal = null;
          this.notify('loadingFailed');
        }
        return null;
      }));
  }

  private reconcilePendingDrawerActions(drawers: HudDrawers): void {
    const view = this.ref('drawer').dataset.view as DrawerTab | 'detail' | undefined;
    const shittahKey = this.pendingShittahKey;
    const focusCard = this.pendingFocusSourceCard;
    const modal = this.pendingModal;
    this.pendingShittahKey = null;
    this.pendingFocusSourceCard = false;
    this.pendingModal = null;

    if (this.drawerOpen) {
      if (view === 'detail' && this.shownSource) {
        drawers.openSourceDetail(this.shownSource, focusCard);
      } else if (shittahKey && this.tab === 'shittos') {
        drawers.openShittah(shittahKey);
      } else if (view && view !== 'detail') {
        drawers.onShowTab(view);
      }
      drawers.onDrawerOpened();
    }
    if (modal && this.currentMode === 'full') {
      if (modal === 'shortcuts') drawers.openShortcuts();
      else drawers.openFeedback({ from: this.feedbackFrom });
    }
  }

  // ------------------------------------------------------------------------
  // Public drawer & overlay API (100% preserved)
  // ------------------------------------------------------------------------

  /** Open the source card of an entry. False for an unknown id, or outside the full interface. */
  openSource(id: string): boolean {
    if (!Object.hasOwn(SOURCE_INDEX_MAP, id) || this.currentMode !== 'full') return false;
    this.shownSource = id;
    this.pendingShittahKey = null;
    if (this.tab !== 'tour' && (this.tab !== 'daily' || !this.drawerOpen)) this.tab = 'sources';
    this.ref('drawer').dataset.view = 'detail';
    this.syncTabs();
    this.showTip(null, 0, 0);
    this.placeSheetForTap();
    this.setDrawer(true);
    if (this.drawers) {
      this.drawers.openSourceDetail(id, true);
    } else {
      this.pendingFocusSourceCard = true;
      this.showDrawerLoading();
      void this.ensureDrawersLoaded();
    }
    return true;
  }

  /** Go to the title of the source card, if it is open. A shared link needs this once more, after the page has opened. */
  focusSourceCard(): void {
    if (!this.drawerOpen || this.ref('drawer').dataset.view !== 'detail') return;
    if (this.drawers) this.drawers.focusSourceCard();
    else this.pendingFocusSourceCard = true;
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
      || Boolean(this.drawers?.hasOpenModal());
  }

  /** Close any open HUD drawer, More popover, era switcher, or hover tooltip (e.g. when entering Studio/Story/Playthrough). */
  closeOverlays(): void {
    this.setDrawer(false);
    this.setMore(false);
    this.setEraMenu(false);
    this.showTip(null, 0, 0);
  }

  openShittah(key: keyof ShittahOptions): void {
    if (!this.openTab('shittos')) return;
    if (this.drawers) {
      this.drawers.openShittah(key);
    } else {
      this.pendingShittahKey = key;
      this.showDrawerLoading();
      void this.ensureDrawersLoaded();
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
    this.drawers?.onSourceCategoryChanged();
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
      const badge = this.ref('amahBadge');
      badge.hidden = amahStandard === 'rav_chaim_naeh';
      if (amahStandard !== 'rav_chaim_naeh') {
        badge.title = AMAH_STANDARDS[amahStandard].label[baseLang(lang)];
        badge.innerHTML = amahBadgeHtml(lang, amahStandard);
      }
      this.written.delete('card');
    }
    if (this.changed('today', state.today)) {
      const todayActive = state.today !== 'off';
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
      this.minimap.setPresentOnly(state.today === 'present_only');
      this.syncBrand();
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
    const immersiveOn = state.immersiveUi ?? true;
    if (this.changed('immersiveUi', immersiveOn)) {
      this.element.dataset.ui = immersiveOn ? 'immersive' : 'full';
      if (!immersiveOn) this.wakeChrome();
    }
    this.syncTopAccount();
    if (this.changed('sound', state.sound)) {
      const soundQuick = this.ref('soundQuick');
      const label = t(lang, state.sound ? 'soundOn' : 'soundOff');
      soundQuick.setAttribute('aria-pressed', String(state.sound));
      soundQuick.setAttribute('aria-label', label);
      soundQuick.title = `${label} · ${t(lang, 'soundQuickHint')}`;
    }
    if (this.changed('realism', state.realism)) {
      for (const button of this.ref('stageRealism').querySelectorAll<HTMLElement>('[data-realism]')) {
        button.setAttribute('aria-pressed', String(button.dataset.realism === state.realism));
      }
    }
    const shittahChanged = this.changed('shittah', state.shittah);
    const guideLoaded = this.changed('avodahGuide', state.avodahGuide);
    const sequencesLoaded = this.changed('sequences', state.sequences);
    const listed = this.changed('events', state.events) || sequencesLoaded || eraChanged;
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
    this.drawers?.sync();
    if (this.drawerOpen || this.overlayOpen || !immersiveOn || film.mode !== 'explore') {
      this.wakeChrome();
    }
  }

  dispose(): void {
    this.disposed = true;
    this.cancelDrawerPrefetch();
    this.listeners.abort();
    this.stageResizeObserver?.disconnect();
    this.liveRowResizeObserver?.disconnect();
    this.compact.removeEventListener('change', this.onCompactChange);
    this.sideDock.removeEventListener('change', this.onDockChange);
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.helpTimer);
    window.clearTimeout(this.chromeIdleTimer);
    this.scenePointers.clear();
    this.stageNarrator?.dispose();
    this.stageNarrator = null;
    this.stageVoiceOn = false;
    this.minimap.dispose();
    this.drawers?.dispose();
    this.drawers = null;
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
    for (const node of this.element.querySelectorAll<HTMLElement>('[data-ref]')) this.refs.set(node.dataset.ref!, node);
    this.minimap.setLanguage(this.lang);
    this.element.insertBefore(this.minimap.element, this.ref('drawer'));
    for (const node of this.attached) this.element.appendChild(node);
    if (this.helpDismissed) this.ref('help').classList.add('is-dismissed');
    this.syncCardExpanded();
    this.bind();
    this.observeStageHeight();
    this.observeLiveRowHeight();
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
      if (h > 0) this.showCurrentDot();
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
    this.minimap.setEra(era);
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
      this.drawers?.syncFeaturedPlay();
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
    this.drawers?.syncFeaturedPlay();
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

  private showGuideList(list: GuideList): void {
    this.guideList = list;
    this.drawers?.syncGuideList(list);
  }

  private syncTopAccount(): void {
    const acct = this.actions.state.account;
    const sig = acct
      ? `${acct.status}|${acct.authConfigured}|${acct.user?.name ?? ''}|${acct.user?.email ?? ''}`
      : 'none';
    if (!this.changed('topAccountSig', sig)) return;
    const show = Boolean(acct && acct.authConfigured);
    const btn = this.ref('accountBtn');
    const initialsEl = this.ref('accountInitials');
    const iconSvg = btn.querySelector('svg');
    btn.hidden = !show;
    if (acct && show) {
      const signedIn = acct.status === 'signed_in' && Boolean(acct.user);
      const label = signedIn ? `${t(this.lang, 'accountTitle')} · ${acct.user!.name || acct.user!.email}` : t(this.lang, 'accountSignIn');
      btn.setAttribute('aria-label', label);
      btn.title = label;
      btn.classList.toggle('is-signed-in', signedIn);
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
      if (sequence) {
        const guide = this.sequenceOf(sequence.id);
        const eff = baseLang(this.lang);
        const { stages } = guide;
        const currentStage = stages[sequence.stage]!;
        const stageGuide = avodahGuide?.getAvodahStageGuide(sequence.id, currentStage.id, currentStage, era, shittah) ?? null;
        this.activeStageGuide = stageGuide;
        const locAv = getLocaleAvodah(this.lang);
        const locEv = getLocaleEvents(this.lang);
        const locSeqs = locAv?.sequences;
        // The number comes first, so that a long name never hides it. What is cut short can be read in the tooltip.
        const count = `${t(this.lang, 'stageOf', sequence.stage + 1, stages.length)} · ${guideTitle(guide, this.lang)}`;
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
        this.showCurrentDot();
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

  /** On a touch screen the row of steps can be wider than its card. The present step stays in view. */
  private showCurrentDot(): void {
    const dots = this.ref('stageDots');
    const current = dots.querySelector('[aria-current]');
    if (!current || dots.scrollWidth <= dots.clientWidth) return;
    const [row, dot] = [dots.getBoundingClientRect(), current.getBoundingClientRect()];
    dots.scrollLeft += dot.left + dot.width / 2 - row.left - row.width / 2;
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
    this.ref('drawerNav').addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLElement>('[data-tab]');
      if (!button?.dataset.tab) return;
      this.showTab(button.dataset.tab as DrawerTab);
      if (event.detail > 0 && button.closest('[data-ref="exploreSubtabs"]')) button.blur();
      this.actions.refresh();
    }, { signal });
    click(this.ref('inspectorClose'), () => this.setDrawer(false));
    this.ref('sheetHandle').addEventListener('click', () => {
      if (this.drawers) return;
      this.sheet = this.sheet === 'normal' ? 'tall' : 'normal';
      this.syncSheet();
    }, { signal });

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
        // As elsewhere: after a pointer click, Space and the arrows go back to the scene. The keyboard returns to its opener
        // before the era changes, because the transition screen covers the HUD at once and gives back the focus it found.
        if (event.detail === 0) this.ref('eraTrigger').focus({ preventScroll: true });
        if (picked && picked !== this.actions.state.era) {
          this.actions.setEra(picked, true);
          this.actions.refresh();
        }
      }, { signal });
    }
    click(this.ref('walkMenu'), () => this.showTab(this.tab));
    document.addEventListener('pointerdown', (event) => {
      if (!this.element.classList.contains('has-era-menu')) return;
      const target = event.target as Element | null;
      if (target?.closest?.('.hud-brand')) return;
      this.setEraMenu(false);
    }, { signal });
    // On a phone the eye hides everything at once, and the small eye that stays brings it back.
    click(this.ref('hudQuick'), () => this.setMode('hidden'));
    click(this.ref('restore'), () => this.setMode('full'));
    click(this.ref('searchOpen'), () => this.actions.openSearch?.());
    click(this.ref('soundQuick'), () => void this.sound());
    click(this.ref('cardShare'), () => void this.shareCard());
    click(this.ref('cardToggle'), () => {
      this.cardExpanded = !this.cardExpanded;
      this.syncCardExpanded();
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
      this.focusVisibleOpener(launcher);
      launch();
    });
    study('listenInDock', () => this.actions.openListenIn?.(true));
    study('accountBtn', () => this.actions.openAccount?.());
    for (const name of ['feedbackRail', 'feedbackDock']) study(name, () => this.openFeedback(name));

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
      if (this.drawers?.hasModalBlockingChrome()) return;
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

  private backFromSource(): void {
    if (this.drawers) this.drawers.backFromSource();
    else this.showTab(this.tab);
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
  private setFocus(key: string, content: FocusContentFn): void {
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

  private goToStage(by: number): void {
    const { sequence } = this.actions.state;
    if (!sequence) return;
    const stage = sequence.stage + by;
    if (stage < 0 || stage >= this.sequenceOf(sequence.id).stages.length) return;
    this.actions.startSequence(sequence.id, stage, sequence.playing);
  }

  /** On a phone the drawer rises from the foot of the screen. On a tablet it stands beside the scene. */
  private drawerIsSheet(): boolean {
    return this.compact.matches && !this.sideDock.matches;
  }

  /** On a small screen the drawer covers the scene, so it closes when the camera sets off. Beside the scene it stays. */
  private makeRoom(): void {
    if (this.drawerIsSheet() || (window.innerWidth < NARROW && !this.sideDock.matches)) this.setDrawer(false);
    this.drawers?.setWide(false);
  }

  // ------------------------------------------------------------------------
  // Drawer shell state
  // ------------------------------------------------------------------------

  private showTab(tab: DrawerTab): void {
    if (tab === 'tour' || tab === 'eras' || tab === 'play') this.lastExploreTab = tab;
    this.tab = tab;
    this.pendingShittahKey = null;
    this.pendingFocusSourceCard = false;
    const previous = this.ref('drawer').dataset.view;
    this.ref('drawer').dataset.view = tab;
    if (tab === 'avodah') this.actions.loadEvents();
    this.syncTabs();
    this.setDrawer(true);
    if (this.drawers) {
      this.drawers.onShowTab(tab, previous);
    } else {
      this.showDrawerLoading();
      void this.ensureDrawersLoaded();
    }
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
    const isSources = view === 'sources' || view === 'daily';
    this.ref('sourceSubtabs').hidden = !isSources;
    this.ref('drawerTitle').hidden = isExplore || isSources;
    this.write('drawerTitle', t(this.lang, DRAWER_TITLE_KEYS[view ?? 'tour']));
    for (const button of this.element.querySelectorAll<HTMLElement>('[data-tab]')) {
      const current = button.dataset.tab === (view === 'detail' ? 'sources' : view);
      button.setAttribute('aria-pressed', String(current));
    }
    this.drawers?.syncSourceBack();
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

  private setDrawer(open: boolean, restoreFocus = true): void {
    this.drawers?.cancelSheetDrag();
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
      this.pendingShittahKey = null;
      this.pendingFocusSourceCard = false;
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
    if (open) {
      this.measureDrawer();
      this.drawers?.onDrawerOpened();
    }
  }

  /** After a tap on a vessel on a phone, the card takes the half of the screen that the finger was not on. */
  private placeSheetForTap(): void {
    const { lastTap } = this;
    if (!this.drawerIsSheet() || !lastTap?.scene || performance.now() - lastTap.at > TAP_WINDOW_MS) return;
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
      const name = sequence.id === 'yom_kippur'
        ? t(lang, 'yom_kippur')
        : isFestival(sequence.id)
          ? localizeFestivalTitle(lang, sequence.id, text.title)
          : (getLocaleAvodah(lang)?.sequences[sequence.id]?.title ?? text.title);
      const stageTitle = stage
        ? (isFestival(sequence.id)
          ? (getLocaleEvents(lang)?.[sequence.id]?.stages[stage.id]?.title ?? stage[eff].title)
          : (getLocaleAvodah(lang)?.sequences[sequence.id]?.stages[stage.id]?.title ?? stage[eff].title))
        : '';
      title = stageTitle ? `${name} · ${stageTitle}` : name;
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

  private openShortcuts(): void {
    if (this.drawers) {
      this.drawers.openShortcuts();
    } else {
      this.pendingModal = 'shortcuts';
      void this.ensureDrawersLoaded();
    }
  }

  /** Open the feedback window, which loads on first use. `from`: the `data-ref` of the button that gets the focus back. */
  openFeedback(from?: string): void {
    this.feedbackFrom = from;
    if (this.drawers) {
      this.drawers.openFeedback({ from });
    } else {
      this.pendingModal = 'feedback';
      void this.ensureDrawersLoaded();
    }
  }

  private onKey(event: KeyboardEvent): void {
    noteKeyboard(event);
    if (document.body.classList.contains('has-search') || document.body.classList.contains('has-inline-review')) return;
    if (this.actions.state.eraVeiled) return;
    const searchKey = (event.ctrlKey || event.metaKey) && (event.code === 'KeyK' || event.key.toLowerCase() === 'k');
    // On a Hebrew keyboard Q also writes a slash, but it doubles as the movement key.
    const slash = (!event.shiftKey && event.code === 'Slash') || (event.key === '/' && event.code !== 'KeyQ');
    if (!event.altKey && ((!event.shiftKey && searchKey) || (slash && !event.ctrlKey && !event.metaKey))) {
      if (event.defaultPrevented || event.isComposing || this.currentMode === 'cinema'
        || this.actions.state.studyModalOpen || this.drawers?.hasOpenModal()
        || document.body.classList.contains('keilim-studio-active')) return;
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
      if (event.defaultPrevented || target?.closest?.('[data-view="daily"], [role="tablist"], [role="menu"], [role="slider"]')) return;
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
  // Sound & sharing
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

  /** The card names a place, a reading or an era. A place with a source shares that source, and the rest share the view. */
  private async shareCard(): Promise<void> {
    const { film, focus } = this;
    const free = !this.actions.state.sequence && film.mode !== 'cinematic';
    const stop = free ? film.activePoi : null;
    const [kind, id = ''] = free && !stop && focus?.serial === film.viewSerial ? focus.key.split(':') : [];
    const source = stop ? sourceOfStop(stop) : kind === 'highlight' ? sourceOfStop(id) : undefined;
    if (source) {
      const drawers = await this.ensureDrawersLoaded();
      await drawers?.shareSource(source);
    } else if (kind === 'shittah') {
      const drawers = await this.ensureDrawersLoaded();
      await drawers?.shareShittah(id);
    } else {
      await this.copyViewLink();
    }
  }

  /** Open the card of a source and go to the thing itself. With `keepEra`, a thing of another era only gets its card. */
  focusSource(id: string, keepEra = false): boolean {
    const opened = this.openSource(id);
    const entry = SOURCE_INDEX_MAP[id];
    if (entry && (!keepEra || belongsTo(entry, this.actions.state.era))) this.flyToSource(id);
    return opened;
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

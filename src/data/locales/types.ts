/**
 * Canonical TypeScript interfaces for lazy-loaded locale content packs
 * (`yi`, `fr`, `es`, `ru`). Types only — zero runtime code.
 */
import type { TempleEraId } from '../eras';
import type { CertaintyLevel } from '../certaintyLevels';
import type { BystanderCompass, BystanderTip } from '../playthroughWorldData';

export interface LocaleChapterEntry {
  readonly title: string;
  readonly dimension: string;
  readonly caption: string;
}

export interface LocalePoiEntry {
  readonly title: string;
  readonly dimension: string;
  readonly caption: string;
}

export interface LocaleCertaintyEntry {
  readonly label: string;
  readonly description: string;
}

/** Every level must be named, so a new one cannot fall back to English in silence. */
export type LocaleCertaintyMeta = Readonly<Record<string, LocaleCertaintyEntry>> & Readonly<Record<CertaintyLevel, LocaleCertaintyEntry>>;
export type LocaleCertaintyLens = Readonly<Record<string, string>>
  & Readonly<Record<CertaintyLevel | 'title' | 'legendLabel' | 'hintIdle' | 'hintFiltered' | 'showAll', string>>;

export interface LocaleKedushahLevelEntry {
  readonly name: string;
  readonly rule: string;
}

export interface LocaleDailyAvodahSlotEntry {
  readonly title: string;
  readonly detail: string;
}

export interface LocaleShirEntry {
  readonly dayName: string;
  readonly opening: string;
}

export interface LocaleFastDayEntry {
  readonly title: string;
  readonly note: string;
}

export interface LocaleAweMomentEntry {
  readonly title: string;
  readonly subtitle: string;
  readonly badge: string;
}

export interface LocaleChangelogEntry {
  readonly date: string;
  readonly title: string;
  readonly items: readonly string[];
}

export interface LocaleAvodahWindowEntry {
  readonly label: string;
  readonly active: string;
}

export interface LocaleClassroomLabels {
  readonly prev: string;
  readonly next: string;
  readonly cutaway: string;
  readonly kedushah: string;
  readonly toggleLang: string;
  readonly print: string;
  readonly exit: string;
  readonly ariaLabel: string;
}

export interface LocaleMiscUi {
  readonly compass: readonly [string, string, string, string, string, string, string, string];
  readonly minimapCompass: readonly [string, string, string, string];
  readonly minimapEntry: string;
  readonly minimapLabel: string;
  readonly facing: string;
  readonly eraTrigger: string;
  readonly eraMenu: string;
  readonly todayPillLabel: string;
  readonly todayPillPresentLabel: string;
  readonly todayPillAria: string;
  readonly todayPillPresentAria: string;
  readonly readingSchedule: string;
  readonly diaspora: string;
  readonly israel: string;
  readonly filmPrefix: string;
  readonly playing: string;
  readonly paused: string;
  readonly read: string;
  readonly storyTheaterLabel: string;
  readonly closeCommentaries: string;
  readonly commentaries: string;
  readonly nextPlaythrough: string;
  readonly stop: string;
  readonly exit: string;
  readonly walkThere: string;
  readonly arrived: string;
  readonly rightHere: string;
  readonly awayMeters: string;
  readonly subtitles: string;
  readonly voice: string;
  readonly voiceOff: string;
  readonly labels: string;
  readonly labelsOn: string;
  readonly labelsOff: string;
  readonly sceneCount: string;
  readonly nowPlaying: string;
  readonly filmSuffix: string;
  readonly chazonIshScaleTag: string;
  readonly dailyAvodahHeading: string;
  readonly fastTodayBadge: string;
  readonly fastUpcomingBadge: string;
  readonly fastWatchSuffix: string;
  readonly avodahWindows: Readonly<Record<string, LocaleAvodahWindowEntry>>;
  readonly loaderLoadingBadge: string;
  readonly loaderLoadingEnter: string;
  readonly loaderEnter: string;
  readonly loaderReady: string;
  readonly loaderChosen: string;
  readonly loaderOpensSoon: string;
  readonly classroomLabels: LocaleClassroomLabels;
}

export interface LocaleEraOverlay {
  readonly name: string;
  readonly subtitle: string;
  readonly period: string;
  readonly footprint: string;
  readonly sanctuarySize: string;
  readonly altarSize: string;
  readonly laver: string;
  readonly aronStatus: string;
  readonly courtyardLayout: string;
  readonly summary: string;
  readonly highlights: Readonly<Record<string, { readonly label: string; readonly detail: string }>>;
}

export interface LocaleScaleRef {
  sanctuaryLabel(amos: number, m: string, stories: number): string;
  readonly tower15Label: string;
  towerBenchLabel(stories: number, m: string): string;
  readonly humanLabel: string;
  readonly fieldHerodian: string;
  fieldMount(m: number): string;
  readonly stoneLabel: string;
}

export interface LocaleEraComparisonRow {
  readonly label: string;
  readonly source: string;
  readonly values: Readonly<Record<string, string>>;
}

export interface LocaleContentPack {
  readonly chapters: Readonly<Record<string, LocaleChapterEntry>>;
  readonly pois: Readonly<Record<string, LocalePoiEntry>>;
  readonly certaintyMeta: LocaleCertaintyMeta;
  readonly kedushahLevels: Readonly<Record<string, LocaleKedushahLevelEntry>>;
  readonly kedushahRoles: Readonly<Record<string, string>>;
  readonly practiceLabels: Readonly<Record<string, string>>;
  readonly dailyAvodahSlots: Readonly<Record<string, LocaleDailyAvodahSlotEntry>>;
  readonly shirShelYom: Readonly<Record<number, LocaleShirEntry>>;
  readonly fastDays: Readonly<Record<string, LocaleFastDayEntry>>;
  readonly aweMoments: Readonly<Record<string, LocaleAweMomentEntry>>;
  readonly changelog: Readonly<Record<string, LocaleChangelogEntry>>;
  readonly feedbackWords: Readonly<Record<string, string>>;
  readonly passportWords: Readonly<Record<string, string>>;
  readonly tourBarLabels: Readonly<Record<string, string>>;
  readonly compareBarWords: Readonly<Record<string, string>>;
  readonly commandPaletteWords: Readonly<Record<string, string>>;
  readonly shiurWords: Readonly<Record<string, string>>;
  /** Text of the built-in Shiurim, keyed by the exact English text. A string that is missing shows in English. */
  readonly starterShiurim?: Readonly<Record<string, string>>;
  readonly miscUi: LocaleMiscUi;
  readonly shittahSummaries: Readonly<Record<string, readonly string[]>>;
  /** The measures on which two readings differ, in the order of `values`. A control that is missing uses its `shittahSummaries`. */
  readonly shittahFacts: Readonly<Record<string, readonly string[]>>;
  readonly eras: Readonly<Record<string, LocaleEraOverlay>>;
  readonly sourceTitles: Readonly<Record<string, string>>;
  readonly keilimUi: Readonly<Record<string, string>>;
  /** Names of the Keilim Studio shelves and short names of its vessels, by id. */
  readonly keilimNames: Readonly<Record<string, string>>;
  /** Localized Keilim Studio main vessel card copy overrides (keyed by vessel id or `id:variant`). */
  readonly keilimCards?: Readonly<Record<string, {
    readonly title?: string;
    readonly subtitle?: string;
    readonly measure?: string;
    readonly summary?: string;
    readonly citation?: string;
  }>>;
  /** Localized Keilim Studio part breakdown copy overrides (keyed by part id or `id:variant`). */
  readonly keilimParts?: Readonly<Record<string, {
    readonly name?: string;
    readonly measure?: string;
    readonly detail?: string;
    readonly citation?: string;
  }>>;
  readonly minimapZones: Readonly<Record<string, { readonly name: string; readonly entryRule: string }>>;
  readonly minimapUi: Readonly<Record<string, string>>;
  readonly certaintyLens: LocaleCertaintyLens;
  readonly contextPins: Readonly<Record<string, string>>;
  readonly cutaway: Readonly<Record<string, string>>;
  readonly scaleRef: LocaleScaleRef;
  readonly eraComparison: Readonly<Record<string, LocaleEraComparisonRow>>;
}

export interface LocaleSourceEntry {
  readonly citationNotes?: readonly { readonly work: string; readonly note: string }[];
  readonly title: string;
  readonly dimension?: string;
  readonly summary: string;
  readonly subDetails?: readonly { readonly label: string; readonly dimension?: string }[];
  readonly reconciliation?: string;
}

export interface LocaleTourStopOverlay {
  readonly title: string;
  readonly concise: string;
  readonly full: string;
}

export interface LocaleTourOverlay {
  readonly title: string;
  readonly subtitle: string;
  readonly stops: Readonly<Record<string, LocaleTourStopOverlay>>;
}

export interface LocalePlaythroughChoiceOverlay {
  readonly label: string;
  readonly feedback: string;
  readonly badge?: string;
}

export interface LocalePlaythroughStepOverlay {
  readonly location: string;
  readonly title: string;
  readonly narrative: string;
  readonly prompt: string;
  readonly choices: Readonly<Record<string, LocalePlaythroughChoiceOverlay>>;
}

export interface LocalePlaythroughOverlay {
  readonly title: string;
  readonly subtitle: string;
  readonly roleBadge: string;
  readonly completionTitle: string;
  readonly completionSummary: string;
  readonly steps: Readonly<Record<string, LocalePlaythroughStepOverlay>>;
}

export interface LocalePlaythroughUi {
  readonly listen: string;
  readonly stop: string;
  readonly walkThere: string;
  readonly hintOhTouch: string;
  readonly hintOhDesk: string;
  readonly hintFpTouch: string;
  readonly hintFpDesk: string;
  readonly petLamb: string;
  readonly liftBasket: string;
  readonly raiseFlask: string;
  readonly liftShovel: string;
  readonly greet: string;
  readonly bow: string;
  readonly askWay: string;
  readonly rotLeft: string;
  readonly rotRight: string;
  readonly shoulder: string;
  readonly angled: string;
  readonly topdown: string;
  readonly chooseEra: string;
  readonly completeBanner: string;
  readonly playMode: string;
  readonly modeFp: string;
  readonly modeOh: string;
  readonly modeStory: string;
  readonly sfx: string;
  readonly muted: string;
  readonly sfxTitle: string;
  readonly detailsTitle: string;
  readonly exit: string;
  readonly nearby: string;
  readonly arrived: string;
  readonly sheepGuideTitle: string;
  readonly sheepBlemishFound: string;
  readonly sheepPickReady: string;
  readonly sheepPickPending: string;
  readonly sheepCheckAll: string;
  readonly bikkurimPrompt: (n: number) => string;
  readonly payisPrompt: string;
  readonly payisOne: string;
  readonly payisTwo: string;
  readonly payisWrong: string;
  readonly payisWon: string;
  readonly payisClaim: string;
  readonly goralPrompt: string;
  readonly goralShake: string;
  readonly goralShaken: string;
  readonly goralDraw: string;
  readonly goralDrawn: string;
  readonly expand: string;
  readonly hide: string;
  readonly complete: string;
  readonly nextPrefix: string;
  readonly replay: string;
  readonly templeSurroundings: string;
  readonly close: string;
  readonly fullSources: string;
  readonly keepWalking: string;
  readonly followDir: string;
  readonly sources: string;
  readonly stepOf: (a: number, b: number) => string;
  readonly stepShort: (a: number, b: number) => string;
  readonly continueStory: string;
  readonly continueWalk: string;
  readonly completeJourney: string;
  readonly toastGreet: string;
  readonly toastBow: string;
  readonly toastLamb: string;
  readonly toastItem: string;
  readonly toastHere: string;
  readonly toastDist: (m: number) => string;
  readonly toastNext: (name: string, dir: string) => string;
  readonly vrDist: (m: number) => string;
  readonly vrNearby: string;
  readonly vrTeleport: string;
  readonly vrOpenStation: string;
  readonly vrNextStep: string;
  readonly vrPayisOne: string;
  readonly vrPayisWon: string;
  readonly vrGoralDraw: string;
  readonly vrSheepCert: string;
  readonly dirAhead: string;
  readonly dirBehind: string;
  readonly dirRight: string;
  readonly dirBackRight: string;
  readonly dirLeft: string;
  readonly dirBackLeft: string;
  readonly metersUnit: string;
  readonly pressEToPrefix?: string;
  /** Verb of the interact pill for a tablet, and for a person without a tactile action. */
  readonly verbInspect: string;
  readonly verbSpeak: string;
  /** Replies to the player's greeting, in the order of `GREET_REPLIES` in playthroughWorld.ts. */
  readonly greetReplies: readonly string[];
}

export interface LocaleBystanderText {
  readonly name: string;
  readonly role: string;
  readonly speech: string;
  readonly citation: string;
  readonly ambientCallout?: string;
  readonly tactileLabel?: string;
  readonly tactileResult?: string;
}

/** The text of one bystander. `eras` holds only what an era says differently from the text above it. */
export interface LocaleBystanderEntry extends LocaleBystanderText {
  readonly eras?: { readonly [era in TempleEraId]?: Partial<LocaleBystanderText> };
}

/** The live directions that a bystander gives. `line` takes the finished compass word, name, verb and tip. */
export interface LocaleBystanderDirections {
  readonly compass: Readonly<Record<BystanderCompass, string>>;
  readonly tips: Readonly<Record<BystanderTip, string>>;
  readonly line: (compass: string, distM: number, name: string, verb: string, tip: string) => string;
}

export interface LocalePlaythroughPack {
  readonly playthroughs: Readonly<Record<string, LocalePlaythroughOverlay>>;
  readonly eraShortLabels: Readonly<Record<string, string>>;
  readonly sheepGuide: readonly string[];
  readonly sheepCandidates: Readonly<Record<string, {
    readonly name: string;
    readonly summary: string;
    readonly checks: Readonly<Record<string, { readonly label: string; readonly finding: string }>>;
    readonly rejectReason?: string;
  }>>;
  readonly bikkurimItems: Readonly<Record<string, { readonly label: string; readonly note: string }>>;
  readonly stepInteractions: Readonly<Record<string, readonly { readonly actorName: string; readonly actionVerb: string; readonly greeting: string }[]>>;
  readonly bystanders: Readonly<Record<string, LocaleBystanderEntry>>;
  readonly bystanderDirections: LocaleBystanderDirections;
  readonly ptUi: LocalePlaythroughUi;
}

export interface LocaleSeqStageOverlay {
  readonly title: string;
  readonly subtitle: string;
  readonly garmentBadge?: string;
  readonly narration: string;
  readonly rashiAlt?: { readonly title: string; readonly subtitle: string; readonly narration: string };
}

export interface LocaleSeqOverlay {
  readonly title: string;
  readonly subtitle?: string;
  readonly overview?: string;
  readonly stages: Readonly<Record<string, LocaleSeqStageOverlay>>;
}

export interface LocaleStageGuideOverlay {
  readonly headline: string;
  readonly facts: { readonly who: string; readonly where: string; readonly rule: string };
  readonly steps: readonly string[];
  readonly callouts: Readonly<Record<string, string>>;
  readonly shittos?: readonly string[];
}

export interface LocaleAvodahPack {
  readonly sequences: Readonly<Record<string, LocaleSeqOverlay>>;
  readonly guides: Readonly<Record<string, Readonly<Record<string, LocaleStageGuideOverlay>>>>;
}

export interface LocaleStoryOverlay {
  readonly title: string;
  readonly sourceBadge: string;
  readonly scenes: Readonly<Record<string, { readonly title: string; readonly narration: string }>>;
}

export interface LocaleEventStageOverlay {
  readonly title: string;
  readonly subtitle: string;
  readonly garmentBadge?: string;
  readonly narration: string;
}

export interface LocaleEventOverlay {
  readonly title: string;
  readonly subtitle: string;
  readonly badge?: string;
  readonly overview: string;
  readonly eraNote?: string;
  readonly stages: Readonly<Record<string, LocaleEventStageOverlay>>;
}

export interface LocaleParshaOverlay {
  readonly parshaName: string;
  readonly shortName: string;
  readonly title: string;
  readonly summary: string;
  readonly actionLabel: string;
}

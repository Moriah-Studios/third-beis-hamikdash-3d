/**
 * Living-World Interactive Playthrough HUD ("Walk in Their Footsteps").
 *
 * Features:
 *  - Three live-switchable modes: `first_person` (default), `overhead` (with free camera angle
 *    presets & rotate buttons + wall-avoiding spring-arm), and optional click-through `story`.
 *  - Natural conversational NPC prompts alongside hands-on interactive mini-games:
 *      • Korban Pesach 4-Candidate Sheep Inspection (Bedikas Mumim) with guided halachic checklist
 *      • Shavuos Seven-Species Bikkurim Basket Packing mini-game
 *      • Morning Payis Finger-Count Lottery, Yom Kippur Kalpi Draw & Sukkos Nisuch HaMayim pour
 *  - Quick in-world gesture bar (Greet, Bow, Directions, Use Item, SFX toggle)
 *  - Live 3D-to-screen floating speech callouts above nearby NPCs
 *  - Tactile surroundings interactions (drop half-shekel into Shofar chests, splash Mikveh, hear trumpets)
 *  - Non-intrusive Temple landmark inspect card when clicking buildings/vessels while walking
 *
 * Every `he` string is 100% pure Hebrew (zero Latin letters).
 */
import { recordPlaythroughCompleted } from '../data/progressStore';
import type { Vec3 } from '../data/dimensions';
import type { TempleEraId } from '../data/eras';
import { baseLang, getLocalizedSource, getYiPlaythroughs, getYiSourceTitle, type Lang } from '../data/i18n';
import type { SourceEntry } from '../data/sources';
import { AMAH_STANDARDS, formatHalachicMetric, type AmahStandardId } from '../data/units';
import { sceneKeysBlocked, type WalkPerspective } from '../cinematic/flythrough';
import { createNarrator, type Narrator } from '../engine/narrator';
import type { SfxKind } from '../engine/playthroughSfx';
import {
  PLAYTHROUGHS,
  resolvePlaythroughStep,
  PLAYTHROUGH_SUMMARIES,
  type BilingualText,
  type PlaythroughChoice,
  type PlaythroughId,
  type PlaythroughSpec,
  type PlaythroughStep,
} from '../data/playthroughs';
import {
  BIKKURIM_ORCHARD_ITEMS,
  ERA_SHORT_LABELS,
  getBystanderDirection,
  getDressNote,
  PLAYTHROUGH_META,
  resolveStepLayout,
  SHEEP_CANDIDATES,
  SHEEP_INSPECTION_GUIDE,
  type JourneyBystander,
  type PlayerPropId,
  type StepWorldLayout,
  type TactileEffectKind,
} from '../data/playthroughWorldData';
import { DEFAULT_SHITTAH, SHITTAH_PRESETS } from '../data/shittos';
import type {
  InteractableInfo,
  PlayerGestureKind,
  PlaythroughWorldState,
  ScreenCallout,
} from '../builders/playthroughWorld';

export type PlaythroughPlayMode = 'first_person' | 'overhead' | 'story';
export type OverheadAnglePreset = 'shoulder' | 'angled' | 'topdown';

export interface VRPlaythroughButton {
  readonly action: string;
  readonly label: string;
  readonly active?: boolean;
  readonly accent?: 'gold' | 'green' | 'red';
  readonly disabled?: boolean;
}

export interface VRPlaythroughView {
  readonly id: PlaythroughId;
  readonly title: string;
  readonly roleBadge: string;
  readonly stepLabel: string;
  readonly era: TempleEraId;
  readonly availableEras: readonly { readonly id: TempleEraId; readonly label: string }[];
  readonly distText: string;
  readonly stationName: string;
  readonly stationVerb: string;
  readonly panelMode: 'objective' | 'station' | 'bystander' | 'completed';
  readonly heading: string;
  readonly body: string;
  readonly extraNote?: string;
  readonly feedback?: { readonly ok: boolean; readonly text: string; readonly citation?: string };
  readonly buttons: readonly VRPlaythroughButton[];
  readonly signature: string;
}

export interface PlaythroughHost {
  applyScene(opts: {
    spec: PlaythroughSpec;
    step: PlaythroughStep;
    stepIdx: number;
    era: TempleEraId;
    mode: PlaythroughPlayMode;
    layout: StepWorldLayout;
    worldState: PlaythroughWorldState;
    repositionWalker: boolean;
  }): void;
  setWalkPerspective(perspective: WalkPerspective): void;
  setOverheadAngle(preset: OverheadAnglePreset): void;
  nudgeWalkAngle(dYaw: number, dPitch?: number): void;
  startAutoWalk(waypointsAmos: readonly (readonly [number, number])[], stopRadiusAmos: number, onArrive?: () => void): void;
  cancelAutoWalk(): void;
  triggerEffect(kind: TactileEffectKind, posAmos: Vec3): void;
  triggerGesture(gesture: PlayerGestureKind): void;
  playSfx(kind: SfxKind): void;
  setSfxEnabled(on: boolean): void;
  onSpeakingChange?(speaking: boolean): void;
  openSource(sourceId: string): void;
  teleportToStation?(): void;
  onExit(): void;
}

export interface PlaythroughController {
  start(id: PlaythroughId, eraOverride?: TempleEraId): void;
  close(): void;
  setLanguage(lang: Lang): void;
  syncSound(on: boolean): void;
  setMode(mode: PlaythroughPlayMode): void;
  setEra(era: TempleEraId): void;
  interact(target?: InteractableInfo): void;
  /** Show a sleek non-intrusive landmark inspection card when clicking a Temple building/vessel while walking. */
  inspectLandmark(entry: SourceEntry): void;
  getVrView(): VRPlaythroughView | null;
  runVrAction(action: string): void;
  updateProximity(opts: {
    feetAmos: Vec3;
    yaw: number;
    autoWalking: boolean;
    nearest: { info: InteractableInfo; distAmos: number } | null;
    stationPos: Vec3 | null;
    callouts: readonly ScreenCallout[];
  }): void;
  readonly active: boolean;
  readonly currentId: PlaythroughId | null;
  readonly currentEra: TempleEraId | null;
  readonly currentMode: PlaythroughPlayMode;
  readonly dialogueOpen: boolean;
  dispose(): void;
}

const ROT_LEFT_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M4.5 5.5A5 5 0 1 1 3.4 9.6"/><polyline points="4.5 2.5 4.5 5.8 7.8 5.8"/></svg>';
const ROT_RIGHT_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px"><path d="M11.5 5.5A5 5 0 1 0 12.6 9.6"/><polyline points="11.5 2.5 11.5 5.8 8.2 5.8"/></svg>';
const CHECK_SVG = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-1px"><polyline points="3 8.5 6.5 12 13 4.5"/></svg>';
const INFO_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="vertical-align:-2px" aria-hidden="true"><circle cx="8" cy="8" r="6"/><line x1="8" y1="7.2" x2="8" y2="11.2"/><circle cx="8" cy="4.9" r="0.6" fill="currentColor" stroke="none"/></svg>';
const TARGET_DOT_SVG = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" style="flex:none"><circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.2" fill="currentColor" stroke="none"/></svg>';
const navArrowSvg = (deg: number): string =>
  `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="transform:rotate(${deg}deg);flex:none"><line x1="8" y1="13" x2="8" y2="3.5"/><polyline points="4 7.5 8 3 12 7.5"/></svg>`;
const HE_PREP_END = /(?:^|\s)(עם|אל|את|על)$/;
const formatInteractHe = (verb: string, name: string): string => {
  const v = verb.trim();
  const n = name.trim();
  if (!n) return v;
  return HE_PREP_END.test(v) ? `${v} ${n}` : `${v}: ${n}`;
};

function esc(s: string): string {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

const dirWord = (angleDeg: number, isHe: boolean, isYi = false): string => {
  const a = ((angleDeg % 360) + 540) % 360 - 180;
  if (Math.abs(a) < 30) return isYi ? 'גלייך פאָרויס' : isHe ? 'ישר לפנים' : 'ahead';
  if (Math.abs(a) > 150) return isYi ? 'הינטן' : isHe ? 'מאחור' : 'behind';
  if (a > 0) return a < 110 ? (isYi ? 'אויף רעכטס' : isHe ? 'מימין' : 'to the right') : (isYi ? 'הינטן אויף רעכטס' : isHe ? 'אחורנית לימין' : 'back right');
  return a > -110 ? (isYi ? 'אויף לינקס' : isHe ? 'משמאל' : 'to the left') : (isYi ? 'הינטן אויף לינקס' : isHe ? 'אחורנית לשמאל' : 'back left');
};

const YI_PT_UI = {
  listen: 'צוהערן',
  stop: 'שטעלן אָפּ',
  walkThere: 'גיי אַהין',
  hintOhTouch: 'ניצט דעם קנעפּל צו גיין · ציט צו דרייען · דריקט אויפן דיל צו גיין אָדער אויף מענטשן צו רעדן',
  hintOhDesk: 'פייל־קנעפּלעך צו גיין · שלעפּט צו דרייען · סקראָלט צו זומען · קליקט אויפן דיל צו גיין · שיפט+קליק צו קוקן אויף געביידעס',
  hintFpTouch: 'ניצט דעם קנעפּל צו גיין · ציט זיך אַרומצוקוקן · דריקט אויף מענטשן, חיות אָדער געביידעס',
  hintFpDesk: 'פייל־קנעפּלעך צו גיין · שלעפּט זיך אַרומצוקוקן · קליקט אויף מענטשן, זאַכן אָדער געביידעס אינעם מקדש',
  petLamb: 'גלעט דאָס שעפסל',
  liftBasket: 'הייב דעם קאָרב',
  raiseFlask: 'הייב די פלעשל',
  liftShovel: 'הייב די מחתה',
  greet: 'גיב שלום',
  bow: 'בוק זיך',
  askWay: 'פרעג דעם וועג',
  rotLeft: 'דריי קוק לינקס',
  rotRight: 'דריי קוק רעכטס',
  shoulder: 'נידעריג',
  angled: 'מיטן',
  topdown: 'פון אויבן',
  chooseEra: 'קלייבט אויס אַ תקופה',
  completeBanner: 'די רייזע איז פאַרטיג!',
  playMode: 'קוק־מאָדע',
  modeFp: 'פערזענליך',
  modeOh: 'פון אויבן',
  modeStory: 'סיפור',
  sfx: 'קלאַנג',
  muted: 'שטיל',
  sfxTitle: 'קלאַנגען פון גיין און רעדן',
  detailsTitle: 'קליידער און הלכה',
  exit: 'אַרויס',
  nearby: 'נאָענט',
  arrived: 'אָנגעקומען!',
  sheepGuideTitle: 'הלכה־ווייזער: וואָס מען זוכט אין אַ שעפסל?',
  sheepBlemishFound: 'אַ מום געפונען — קוקט אָן אַן אַנדער שעפסל',
  sheepPickReady: 'קלייבט אויס דאָס שעפסל פאַרן קרבן פסח!',
  sheepPickPending: 'קלייבט אויס דאָס שעפסל (בודק זייט אַלע 4 סימנים)',
  sheepCheckAll: 'זייט פלייסיג! בודק זייט אַלע 4 ערטער (עלטער, אויגן, אויערן, פיס) איידער איר באַשטעטיגט דאָס שעפסל פאַרן מזבח!',
  bikkurimPrompt: (n: number) => `לייגט אַריין 4 פירות פון שבעת המינים אין אייער קאָרב (${n}/4):`,
  payisPrompt: 'קרייז פונעם פיס פאַר תרומת הדשן — ווי אַזוי גייט איר אַריין אינעם ציילן?',
  payisOne: 'שטעלט אויס איין פינגער (מען ציילט ניט אידן גלייך)',
  payisTwo: 'שטעלט אויס צוויי פינגער צו טאָפּלען דעם שאַנס',
  payisWrong: 'אַ געזונטער כהן שטעלט אויס נאָר איין פינגער — צוויי פינגער מעג נאָר אַ שוואַכער און עס ציילט זיך ניט טאָפּל (יומא כ״ג ע״א). פּרואווט אויסשטעלן איין פינגער!',
  payisWon: 'דער ממונה רופט אויס ״זיבן און זיבעציג!״ און הייבט אָן צו ציילן אַרום קרייז: 1... 24... 58... 77 — אייער פינגער האָט געוואונען דעם פיס!',
  payisClaim: 'נעמט די זילבערנע מחתה פאַר תרומת הדשן',
  goralPrompt: 'ציען די צוויי גורלות פונעם קלפי:',
  goralShake: 'מישט אויס דעם קלפי מיט ביידע הענט',
  goralShaken: 'די גורלות זיינען אויסגעמישט אינעם קלפי. לייגט אַריין ביידע הענט אויף איין מאָל און ציט זיי אַרויס!',
  goralDraw: 'ציט אַרויס ביידע גורלות!',
  goralDrawn: 'דער גורל ״לה׳״ איז אַרויף אין אייער רעכטער האַנט! דער סגן רופט מיט שמחה: ״אישי כהן גדול, הייבט הויך אייער רעכטע האַנט!״',
  expand: 'עפענען',
  hide: 'באַהאַלטן',
  complete: 'פאַרטיג',
  nextPrefix: 'ווייטער: ',
  replay: 'שפּילט נאָכאַמאָל',
  templeSurroundings: 'אַרום דעם בית המקדש',
  close: 'פאַרמאַכן',
  fullSources: 'אַלע מקורות',
  keepWalking: 'גייט ווייטער',
  followDir: 'גייט נאָכדער אָנווייזונג',
  sources: 'מקורות',
  stepOf: (a: number, b: number) => `שטאַפּל ${a} פון ${b}`,
  stepShort: (a: number, b: number) => `שטאַפּל ${a}/${b}`,
  continueStory: 'גייט ווייטער',
  continueWalk: 'גייט ווייטער צום נעקסטן שטאַפּל',
  completeJourney: 'ענדיגן די רייזע',
  toastGreet: 'איר האָט אָפּגעגעבן שלום צו די עולי רגל און כהנים לעבן אייך!',
  toastBow: 'איר האָט זיך געבוקט מיט יראת המקדש (מדות ב׳, ג׳)',
  toastLamb: 'אייער תמימ׳דיג שעפסל שפּרינגט פרייליך לעבן אייך!',
  toastItem: 'איר האָט אויפגעהויבן אייער קרבן־כלי!',
  toastHere: 'דאָ',
  toastDist: (m: number) => `אַרום ${m} מ׳`,
  toastNext: (name: string, dir: string) => `נעקסטע סטאַנציע: ${name} (${dir}) — דריקט ״גיי אַהין״!`,
  vrDist: (m: number) => `${m} מ׳ פונעם אָרט`,
  vrNearby: 'נאָענט: ',
  vrTeleport: 'שפּרינגט צו דער סטאַנציע',
  vrOpenStation: 'רעדט מיט דעם מענטש',
  vrNextStep: 'נעקסטער שטאַפּל',
  vrPayisOne: 'שטעלט אויס איין פינגער',
  vrPayisWon: 'דער ממונה האָט אויסגערופן ״זיבן און זיבעציג!״ — אייער פינגער האָט געוואונען דעם פיס!',
  vrGoralDraw: 'ציט אַרויס ביידע גורלות',
  vrSheepCert: 'באַשטעטיגט דאָס שעפסל פאַרן פסח',
} as const;

function relativeArrow(
  playerAmos: Vec3,
  yaw: number,
  targetAmos: Vec3,
  amahStandard: AmahStandardId = 'rav_chaim_naeh',
): { arrived: boolean; angleDeg: number; distM: number } {
  const dx = targetAmos[0] - playerAmos[0];
  const dz = targetAmos[2] - playerAmos[2];
  const distM = Math.max(0, Math.round(Math.hypot(dx, dz) * AMAH_STANDARDS[amahStandard].meters));
  if (distM <= 2) return { arrived: true, angleDeg: 0, distM };
  const fwd = dx * -Math.sin(yaw) + dz * -Math.cos(yaw);
  const right = dx * Math.cos(yaw) + dz * -Math.sin(yaw);
  const ang = Math.atan2(right, fwd);
  return { arrived: false, angleDeg: Math.round((ang * 180) / Math.PI), distM };
}

const isTouchDevice = (): boolean =>
  typeof window !== 'undefined' && (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);

export function createPlaythroughOverlay(
  parent: HTMLElement,
  host: PlaythroughHost,
  initialLang: Lang,
): PlaythroughController {
  const wrap = document.createElement('div');
  wrap.className = 'pt-layer';
  wrap.hidden = true;
  parent.appendChild(wrap);

  // 0. Floating 3D-projected ambient speech callouts above nearby NPCs (max 2 reusable nodes)
  const calloutEls: HTMLDivElement[] = [];
  for (let i = 0; i < 2; i++) {
    const el = document.createElement('div');
    el.className = 'pt-callout';
    el.hidden = true;
    wrap.appendChild(el);
    calloutEls.push(el);
  }

  // 1. Sleek Top Compass, Era, Mode, Viewing Angle & SFX Bar
  const compass = document.createElement('div');
  compass.className = 'pt-compass';
  compass.hidden = true;
  wrap.appendChild(compass);

  // 2. Bottom-Center Floating Interaction Pill + Quick Action Bar
  const promptWrap = document.createElement('div');
  promptWrap.className = 'pt-prompt-wrap';
  wrap.appendChild(promptWrap);

  const interactBtn = document.createElement('button');
  interactBtn.type = 'button';
  interactBtn.className = 'pt-interact-pill';
  interactBtn.hidden = true;
  promptWrap.appendChild(interactBtn);

  const actionBar = document.createElement('div');
  actionBar.className = 'pt-action-bar';
  promptWrap.appendChild(actionBar);

  const toastEl = document.createElement('div');
  toastEl.className = 'pt-mini-toast';
  toastEl.hidden = true;
  promptWrap.appendChild(toastEl);

  const controlsHint = document.createElement('div');
  controlsHint.className = 'pt-walk-hint';
  promptWrap.appendChild(controlsHint);

  // 3. Compact Dialogue / Mini-Game / Bystander / Landmark Inspect Card (bottom-start)
  const card = document.createElement('aside');
  card.className = 'pt-card';
  card.hidden = true;
  card.setAttribute('aria-live', 'polite');
  wrap.appendChild(card);

  let lang: Lang = initialLang;
  let spec: PlaythroughSpec | null = null;
  let era: TempleEraId = 'bayis_sheni';
  let mode: PlaythroughPlayMode = 'first_person';
  let overheadPreset: OverheadAnglePreset = 'angled';
  let sfxOn = true;
  let stepIdx = 0;
  let picked: PlaythroughChoice | null = null;
  let completed = false;
  let collapsed = false;
  let stationOpen = false;
  let openBystander: JourneyBystander | null = null;
  let bystanderTactileDone = false;
  let inspectedLandmark: SourceEntry | null = null;
  let activeTopicReply: { ask: BilingualText; reply: BilingualText; citation?: BilingualText } | null = null;
  let isAutoWalking = false;
  let lastFeet: Vec3 = [0, 0, 0];
  let lastYaw = 0;
  let lastStationPos: Vec3 | null = null;
  let nearestTarget: { info: InteractableInfo; distAmos: number } | null = null;
  const badges: BilingualText[] = [];
  const props = new Set<PlayerPropId>();

  // The host exposes live readings through its canonical share URL, including
  // programmatic changes that never touch local storage or the address bar.
  let reading = DEFAULT_SHITTAH;
  let resolved: ReturnType<typeof resolvePlaythroughStep> | undefined;
  let resolvedKey = '';
  const current = () => {
    const id = spec!.id;
    const stepId = spec!.steps[stepIdx]!.id;
    const key = [id, stepId, era, reading.paroches, reading.ezrasNashim].join('/');
    if (!resolved || resolvedKey !== key) {
      resolved = resolvePlaythroughStep(id, stepId, era, reading);
      resolvedKey = key;
    }
    return resolved;
  };
  const syncReading = () => {
    const url = window.__TEMPLE_APP__?.getShareUrl?.();
    const encoded = url && new URL(url).searchParams.get('shittah');
    const preset = SHITTAH_PRESETS.find(p => p.id === encoded);
    const values = encoded?.split(',') ?? [];
    const nextAmah: AmahStandardId = preset?.options.amahStandard
      ?? (values.includes('amahStandard:chazon_ish') ? 'chazon_ish' : 'rav_chaim_naeh');
    const nextParoches = era === 'bayis_shlishi'
      ? (preset?.options.paroches ?? (values.includes('paroches:offset') ? 'offset' : 'drawn'))
      : reading.paroches;
    const nextEzrasNashim = era === 'bayis_shlishi'
      ? (preset?.options.ezrasNashim ?? (values.includes('ezrasNashim:included') ? 'included' : 'omitted'))
      : reading.ezrasNashim;
    const layoutChanged = nextParoches !== reading.paroches || nextEzrasNashim !== reading.ezrasNashim;
    const amahChanged = nextAmah !== reading.amahStandard;
    if (!layoutChanged && !amahChanged) return { layoutChanged: false, amahChanged: false };
    reading = {
      ...(preset?.options ?? DEFAULT_SHITTAH),
      amahStandard: nextAmah,
      paroches: nextParoches,
      ezrasNashim: nextEzrasNashim,
    };
    return { layoutChanged, amahChanged };
  };
  const refreshSelection = () => {
    const choiceId = picked?.id;
    picked = current().step.choices.find(c => c.id === choiceId) ?? null;
    activeTopicReply = null;
    badges.length = 0;
    for (const previous of spec!.steps.slice(0, stepIdx + Number(!!picked?.correct))) {
      const { step } = resolvePlaythroughStep(spec!.id, previous.id, era, reading);
      const badge = step.choices.find(c => c.correct)?.badge;
      if (badge) badges.push(badge);
    }
  };

  // Mini-game state (reset cleanly per step)
  let sheepIdx = 0;
  const sheepChecked = new Map<string, Set<string>>();
  let sheepMsg: { ok: boolean; text: BilingualText; citation?: BilingualText } | null = null;
  const bikkurimPacked = new Set<string>();
  let bikkurimMsg: { ok: boolean; text: BilingualText } | null = null;
  let payisStage: 'ready' | 'counting' | 'won' = 'ready';
  let payisWrongMsg: { text: BilingualText; citation: BilingualText; sourceId?: string } | null = null;
  let goralStage: 'ready' | 'shaken' | 'drawn' = 'ready';

  let toastTimer = 0;
  let hintTimer = 0;
  let hintDismissed = false;
  let showCompassDetails = false;
  let narrator: Narrator | null = null;
  const interactive = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('deterministic') !== '1';
  let compassDistEl: HTMLElement | null = null;
  let compassAutoBtn: HTMLButtonElement | null = null;
  let lastDistKey = '';
  let lastDistHtml = '';
  let lastPillText = '';

  const stopSpeech = (): void => {
    if (narrator?.speaking || narrator?.paused) narrator.stop();
  };

  const dismissHint = (): void => {
    if (hintDismissed) return;
    hintDismissed = true;
    window.clearTimeout(hintTimer);
    hintTimer = 0;
    controlsHint.classList.add('is-dismissed');
  };

  const scheduleHintDismiss = (ms = 5000): void => {
    if (!interactive || hintDismissed) return;
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(dismissHint, ms);
  };

  const yiPt = () => getYiPlaythroughs(lang);
  const yiSpec = () => (spec ? yiPt()?.YI_PLAYTHROUGHS[spec.id] : undefined);
  const yiStep = (stepId: string) => yiSpec()?.steps[stepId];
  const yiInter = (idx = stepIdx) => (spec ? yiPt()?.YI_STEP_INTERACTIONS[spec.id]?.[idx] : undefined);
  const eraLabel = (e: TempleEraId): string => yiPt()?.YI_ERA_SHORT_LABELS[e] ?? ERA_SHORT_LABELS[e][baseLang(lang)];
  const roleBadgeText = (): string => yiSpec()?.roleBadge ?? spec!.roleBadge[baseLang(lang)];
  const completionTitleText = (): string => yiSpec()?.completionTitle ?? current().completion.title[baseLang(lang)];
  const completionSummaryText = (): string => yiSpec()?.completionSummary ?? current().completion.summary[baseLang(lang)];
  const stepText = (step: PlaythroughStep) => {
    const eff = baseLang(lang);
    const ov = yiStep(step.id);
    return {
      location: ov?.location ?? step.location[eff],
      title: ov?.title ?? step.title[eff],
      narrative: ov?.narrative ?? step.narrative[eff],
      prompt: ov?.prompt ?? step.prompt[eff],
    };
  };
  const choiceText = (stepId: string, c: PlaythroughChoice) => {
    const eff = baseLang(lang);
    const ov = yiStep(stepId)?.choices[c.id];
    return {
      label: ov?.label ?? c.label[eff],
      feedback: ov?.feedback ?? c.feedback[eff],
      badge: ov?.badge ?? c.badge?.[eff],
    };
  };
  const badgeText = (b: BilingualText): string => {
    if (lang === 'yi' && spec) {
      for (const s of spec.steps) {
        const res = resolvePlaythroughStep(spec.id, s.id, era, reading);
        const found = res.step.choices.find((c) => c.badge?.en === b.en);
        const ovBadge = found ? yiStep(s.id)?.choices[found.id]?.badge : undefined;
        if (ovBadge) return ovBadge;
      }
    }
    return b[baseLang(lang)];
  };
  const actorNameText = (): string => yiInter()?.actorName ?? current().interaction.actorName[baseLang(lang)];
  const actionVerbText = (): string => yiInter()?.actionVerb ?? current().interaction.actionVerb[baseLang(lang)];
  const greetingText = (): string => yiInter()?.greeting ?? current().interaction.greeting[baseLang(lang)];
  const landmarkTitleText = (entry: SourceEntry): string =>
    (lang === 'yi' ? getYiSourceTitle(lang, entry.id) : undefined) ?? (baseLang(lang) === 'he' ? entry.titleHe : entry.titleEn);

  const currentSpokenText = (): string => {
    if (!spec) return '';
    const eff = baseLang(lang);
    if (completed) {
      return `${completionTitleText()}. ${completionSummaryText()}`;
    }
    if (inspectedLandmark && !stationOpen && !openBystander && mode !== 'story') {
      const loc = getLocalizedSource(inspectedLandmark.id, lang);
      return `${landmarkTitleText(inspectedLandmark)}. ${loc.summary}`;
    }
    if (openBystander && !stationOpen && mode !== 'story') {
      return `${openBystander.name[eff]}. ${openBystander.speech[eff]}`;
    }
    if (mode === 'story' || stationOpen) {
      const { step } = current();
      const st = stepText(step);
      return `${st.title}. ${mode === 'story' ? st.narrative : greetingText()}`;
    }
    return '';
  };

  const speakBtnHtml = (): string => {
    const isHe = baseLang(lang) === 'he';
    const isYi = lang === 'yi';
    const speaking = Boolean(narrator?.speaking);
    return `<button type="button" class="pt-mini-btn${speaking ? ' is-sfx-on' : ''}" data-pt-speak aria-pressed="${speaking}">${esc(speaking ? (isYi ? YI_PT_UI.stop : isHe ? 'עצור' : 'Stop') : (isYi ? YI_PT_UI.listen : isHe ? 'האזנה' : 'Listen'))}</button>`;
  };

  const toggleSpeak = (): void => {
    if (!spec) return;
    if (narrator?.speaking) {
      stopSpeech();
      renderCard();
      return;
    }
    const text = currentSpokenText();
    if (!text) return;
    narrator ??= createNarrator({
      onSpeakingChange: (speaking) => {
        host.onSpeakingChange?.(speaking);
        if (spec) renderCard();
      },
    });
    narrator.setMuted(false);
    narrator.speak(text, lang, () => {
      if (spec) renderCard();
    });
    renderCard();
  };

  const clearToast = (): void => {
    window.clearTimeout(toastTimer);
    toastTimer = 0;
    toastEl.textContent = '';
    toastEl.hidden = true;
  };

  const showToast = (msg: string): void => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { toastEl.hidden = true; }, 3200);
  };

  const worldState = (): PlaythroughWorldState => ({
    specId: spec!.id,
    era,
    stepIdx,
    props,
    completed,
  });

  const resetMiniGames = (): void => {
    sheepIdx = 0;
    sheepChecked.clear();
    sheepMsg = null;
    bikkurimPacked.clear();
    bikkurimMsg = null;
    payisStage = 'ready';
    payisWrongMsg = null;
    goralStage = 'ready';
    activeTopicReply = null;
    bystanderTactileDone = false;
  };

  const solveCurrentStep = (choiceId?: string): void => {
    if (!spec) return;
    const { step } = current();
    const validChoice = (choiceId ? step.choices.find((c) => c.id === choiceId) : null)
      ?? step.choices.find((c) => c.correct)
      ?? step.choices[0]!;
    picked = validChoice;
    if (validChoice.correct) {
      host.playSfx('success');
      const pos = lastStationPos ?? lastFeet;
      const actorKind = current().interaction.actorKind;
      if (actorKind === 'kiyor_basin' || actorKind === 'shiloach_spring' || actorKind === 'nisuch_sefalim') {
        host.playSfx('water');
        host.triggerEffect('water', pos);
      } else if (actorKind === 'ketores_altar' || actorKind === 'yk_devir_stone') {
        host.playSfx('incense');
        host.triggerEffect('incense', pos);
      } else if (actorKind === 'water_gate_trumpets' || actorKind === 'azarah_kohen') {
        host.playSfx('trumpet');
        host.triggerEffect('trumpet', pos);
      } else if (actorKind === 'chosamos_treasurer') {
        host.playSfx('coin');
        host.triggerEffect('coin', pos);
      } else {
        host.triggerEffect('sparkle', pos);
      }

      if (validChoice.badge && !badges.some((b) => b.en === validChoice.badge!.en)) {
        badges.push(validChoice.badge);
      }
      const grant = current().interaction.grantProp;
      if (grant && !props.has(grant)) {
        props.add(grant);
        applyCurrentScene(false);
      }
    } else {
      host.playSfx('try_again');
    }
    renderAll();
  };

  const renderControlsHint = (): void => {
    if (!spec || mode === 'story' || stationOpen || completed) {
      controlsHint.hidden = true;
      return;
    }
    controlsHint.hidden = false;
    controlsHint.classList.toggle('is-dismissed', hintDismissed);
    const touch = isTouchDevice();
    if (!hintDismissed) scheduleHintDismiss(5000);
    const isYi = lang === 'yi';
    controlsHint.textContent = isYi
      ? (mode === 'overhead'
        ? (touch ? YI_PT_UI.hintOhTouch : YI_PT_UI.hintOhDesk)
        : (touch ? YI_PT_UI.hintFpTouch : YI_PT_UI.hintFpDesk))
      : baseLang(lang) === 'he'
        ? (mode === 'overhead'
          ? (touch
            ? 'השתמש בכפתור התנועה להליכה · גרור לסיבוב הזווית · הקש על רצפה להליכה או על אנשים לשיחה'
            : 'חיצים להליכה · גרירה לסיבוב זווית · גלילה לזום · לחיצה על רצפה להליכה · מקש ההיסט+לחיצה לבדיקת מבנים')
          : (touch
            ? 'השתמש בכפתור התנועה להליכה · גרור למבט סביב · הקש על אנשים, חיות או מבנים במקדש'
            : 'חיצים להליכה · גרירה למבט סביב · לחיצה על אנשים, חפצים או מבנים במקדש'))
        : (mode === 'overhead'
          ? (touch
            ? 'Use thumbstick to walk · Drag to rotate view · Tap ground to walk or people to talk'
            : 'WASD walk · Drag to orbit · Scroll zoom · Click ground to walk · Shift-click landmarks to inspect')
          : (touch
            ? 'Use thumbstick to walk · Drag to look around · Tap people, animals, or landmarks'
            : 'WASD walk · Drag to look around · Press E or Click people, animals, or Temple landmarks'));
  };

  const renderActionBar = (): void => {
    if (!spec || mode === 'story' || completed) {
      actionBar.hidden = true;
      actionBar.innerHTML = '';
      return;
    }
    actionBar.hidden = false;
    const isHe = baseLang(lang) === 'he';
    const isYi = lang === 'yi';
    const touch = isTouchDevice();
    const hasUsableProp = props.has('lamb') || props.has('bikkurim_basket') || props.has('shiloach_flask') || props.has('machtah');
    const propLabel = props.has('lamb')
      ? (isYi ? YI_PT_UI.petLamb : isHe ? 'לטף את השה' : 'Pet Lamb')
      : props.has('bikkurim_basket')
        ? (isYi ? YI_PT_UI.liftBasket : isHe ? 'הנף הטנא' : 'Lift Basket')
        : props.has('shiloach_flask')
          ? (isYi ? YI_PT_UI.raiseFlask : isHe ? 'הגבה הצלוחית' : 'Raise Flask')
          : (isYi ? YI_PT_UI.liftShovel : isHe ? 'הרם מחתה' : 'Lift Shovel');

    actionBar.innerHTML = `
      <button type="button" class="pt-act-btn" data-pt-act="greet">${esc(isYi ? YI_PT_UI.greet : isHe ? 'ברך לשלום' : (touch ? 'Greet' : 'Greet (G)'))}</button>
      <button type="button" class="pt-act-btn" data-pt-act="bow">${esc(isYi ? YI_PT_UI.bow : isHe ? 'השתחווה' : (touch ? 'Bow' : 'Bow (B)'))}</button>
      <button type="button" class="pt-act-btn" data-pt-act="ask_dir">${esc(isYi ? YI_PT_UI.askWay : isHe ? 'שאל לדרך' : (touch ? 'Ask Way' : 'Ask Way (H)'))}</button>
      ${hasUsableProp ? `<button type="button" class="pt-act-btn pt-act-gold" data-pt-act="use_item">${esc(propLabel)}</button>` : ''}
      <span class="pt-act-sep" aria-hidden="true"></span>
      <span class="pt-rot-pair" dir="ltr">
        <button type="button" class="pt-act-btn" data-pt-rot="left" title="${isYi ? YI_PT_UI.rotLeft : isHe ? 'סובב מבט שמאלה' : 'Rotate view left'}" aria-label="${isYi ? YI_PT_UI.rotLeft : isHe ? 'סובב מבט שמאלה' : 'Rotate view left'}">${ROT_LEFT_SVG}</button>
        <button type="button" class="pt-act-btn" data-pt-rot="right" title="${isYi ? YI_PT_UI.rotRight : isHe ? 'סובב מבט ימינה' : 'Rotate view right'}" aria-label="${isYi ? YI_PT_UI.rotRight : isHe ? 'סובב מבט ימינה' : 'Rotate view right'}">${ROT_RIGHT_SVG}</button>
      </span>
      ${mode === 'overhead' ? `
        <button type="button" class="pt-act-btn${overheadPreset === 'shoulder' ? ' is-on' : ''}" data-pt-angle="shoulder">${esc(isYi ? YI_PT_UI.shoulder : isHe ? 'כתף' : 'Low')}</button>
        <button type="button" class="pt-act-btn${overheadPreset === 'angled' ? ' is-on' : ''}" data-pt-angle="angled">${esc(isYi ? YI_PT_UI.angled : isHe ? 'אלכסוני' : 'Mid')}</button>
        <button type="button" class="pt-act-btn${overheadPreset === 'topdown' ? ' is-on' : ''}" data-pt-angle="topdown">${esc(isYi ? YI_PT_UI.topdown : isHe ? 'ממעוף' : 'Top')}</button>
      ` : ''}
    `;
  };

  const renderCompass = (): void => {
    if (!spec) {
      compass.hidden = true;
      compass.innerHTML = '';
      compassDistEl = null;
      compassAutoBtn = null;
      return;
    }
    compass.hidden = false;
    const isHe = baseLang(lang) === 'he';
    const isYi = lang === 'yi';
    const eff = baseLang(lang);
    const meta = PLAYTHROUGH_META[spec.id];
    const { step } = current();
    const total = spec.steps.length;
    const dress = getDressNote(meta.role, era, props.has('bigdei_lavan'));

    const eraOptions = meta.availableEras.map((e) =>
      `<option value="${e}"${e === era ? ' selected' : ''}>${esc(eraLabel(e))}</option>`,
    ).join('');

    const stepLabel = completed
      ? (isYi ? YI_PT_UI.completeBanner : isHe ? 'המסע הושלם!' : 'Journey Complete!')
      : `${actionVerbText()} — ${actorNameText()}`;

    const modeBtn = (m: PlaythroughPlayMode, en: string, he: string, yiTxt: string) =>
      `<button type="button" class="pt-mode-btn${mode === m ? ' is-active' : ''}" data-pt-mode="${m}" aria-pressed="${mode === m}">${esc(isYi ? yiTxt : isHe ? he : en)}</button>`;

    compass.innerHTML = `
      <div class="pt-compass-row">
        <div class="pt-compass-left">
          <span class="pt-role">${esc(roleBadgeText())}</span>
          <span class="pt-progress" dir="ltr">${stepIdx + 1}/${total}</span>
          <select class="pt-era-select" data-pt-era aria-label="${isYi ? YI_PT_UI.chooseEra : isHe ? 'בחר תקופה' : 'Choose Era'}">${eraOptions}</select>
        </div>
        <div class="pt-compass-mid">
          ${mode !== 'story' ? `<span class="pt-compass-dist" data-pt-dist>${lastDistHtml || `${TARGET_DOT_SVG}<span>${esc(isYi ? YI_PT_UI.nearby : isHe ? 'קרוב' : 'Nearby')}</span>`}</span>` : ''}
          <span class="pt-compass-obj" title="${esc(stepLabel)}">${esc(stepLabel)}</span>
        </div>
        <div class="pt-compass-right">
          <div class="pt-mode-group" role="group" aria-label="${isYi ? YI_PT_UI.playMode : isHe ? 'מצב תצוגה' : 'Play Mode'}">
            ${modeBtn('first_person', '1st Person', 'גוף ראשון', YI_PT_UI.modeFp)}
            ${modeBtn('overhead', 'Overhead', 'מבט על', YI_PT_UI.modeOh)}
            ${modeBtn('story', 'Story', 'סיפור', YI_PT_UI.modeStory)}
          </div>
          ${mode !== 'story' && !completed ? `
            <button type="button" class="pt-mini-btn pt-auto-btn${isAutoWalking ? ' is-walking' : ''}" data-pt-autowalk>
              ${esc(isAutoWalking ? (isYi ? YI_PT_UI.stop : isHe ? 'עצור' : 'Stop') : (isYi ? YI_PT_UI.walkThere : isHe ? 'הלך ליעד' : 'Walk There'))}
            </button>
          ` : ''}
          <button type="button" class="pt-mini-btn${sfxOn ? ' is-sfx-on' : ''}" data-pt-sfx aria-pressed="${sfxOn}" title="${isYi ? YI_PT_UI.sfxTitle : isHe ? 'צלילי הליכה ואינטראקציה' : 'Toggle walkthrough sounds'}">
            ${esc(sfxOn ? (isYi ? YI_PT_UI.sfx : isHe ? 'צליל' : 'SFX') : (isYi ? YI_PT_UI.muted : isHe ? 'מושתק' : 'Muted'))}
          </button>
          <button type="button" class="pt-mini-btn" data-pt-details aria-expanded="${showCompassDetails}" aria-label="${esc(isYi ? YI_PT_UI.detailsTitle : isHe ? 'לבוש והלכה' : 'Attire & Halachah')}" title="${esc(isYi ? YI_PT_UI.detailsTitle : isHe ? 'לבוש והלכה' : 'Attire & Halachah')}">${INFO_SVG}</button>
        </div>
        <button type="button" class="pt-mini-btn pt-compass-exit" data-pt-close>${esc(isYi ? YI_PT_UI.exit : isHe ? 'סיום' : 'Exit')}</button>
      </div>
      <div class="pt-compass-sub">
        <span class="pt-dress-note">${esc(dress[eff])}</span>
        ${badges.length ? `<span class="pt-inv-inline">${badges.map((b) => `<i class="pt-badge">• ${esc(badgeText(b))}</i>`).join('')}</span>` : ''}
      </div>
    `;
    compass.classList.toggle('show-details', showCompassDetails);
    compassDistEl = compass.querySelector('[data-pt-dist]');
    compassAutoBtn = compass.querySelector('[data-pt-autowalk]');
    compass.setAttribute('aria-label', stepText(step).title);
  };

  /** Render hands-on Sheep Inspection (Bedikas Mumim) mini-game for Pesach Step 1! */
  const renderSheepMiniGame = (isHe: boolean): string => {
    const isYi = lang === 'yi';
    const eff = isHe ? 'he' : 'en';
    const cand = SHEEP_CANDIDATES[sheepIdx]!;
    const ovCand = (cId: string) => yiPt()?.YI_SHEEP_CANDIDATES[cId];
    const checked = sheepChecked.get(cand.id) ?? new Set<string>();
    const allChecked = cand.checks.every((ch) => checked.has(ch.id));
    const foundBlemish = cand.checks.some((ch) => checked.has(ch.id) && !ch.ok);
    const guideItems = isYi && yiPt() ? yiPt()!.YI_SHEEP_GUIDE : SHEEP_INSPECTION_GUIDE.map((g) => g[eff]);

    return `
      <details class="pt-guide-box">
        <summary>${esc(isYi ? YI_PT_UI.sheepGuideTitle : isHe ? 'מדריך בדיקת מומים: מה מחפשים בכבש?' : 'Halachic Guide: What to Look For')}</summary>
        <ul class="pt-guide-list">
          ${guideItems.map((g) => `<li>${esc(g)}</li>`).join('')}
        </ul>
      </details>
      <div class="pt-cand-tabs">
        ${SHEEP_CANDIDATES.map((c, idx) => {
          const st = sheepChecked.get(c.id);
          const hasBad = st ? c.checks.some((ch) => st.has(ch.id) && !ch.ok) : false;
          const allGood = st ? c.checks.every((ch) => st.has(ch.id) && ch.ok) : false;
          const mark = hasBad ? ' ×' : allGood ? ` ${CHECK_SVG}` : '';
          return `<button type="button" class="pt-cand-tab${idx === sheepIdx ? ' is-active' : ''}${hasBad ? ' is-bad' : ''}${allGood ? ' is-good' : ''}" data-pt-sheep-idx="${idx}">${esc(ovCand(c.id)?.name ?? c.name[eff])}${mark}</button>`;
        }).join('')}
      </div>
      <div class="pt-cand-card">
        <p class="pt-cand-sum">${esc(ovCand(cand.id)?.summary ?? cand.summary[eff])}</p>
        <div class="pt-check-grid">
          ${cand.checks.map((ch) => {
            const done = checked.has(ch.id);
            const cls = done ? (ch.ok ? ' is-ok' : ' is-bad') : '';
            const icon = done ? (ch.ok ? `${CHECK_SVG} ` : '× ') : '• ';
            return `<button type="button" class="pt-check-btn${cls}" data-pt-sheep-check="${ch.id}">${icon}${esc(ovCand(cand.id)?.checks[ch.id]?.label ?? ch.label[eff])}</button>`;
          }).join('')}
        </div>
        ${sheepMsg ? `
          <div class="pt-feedback ${sheepMsg.ok ? 'is-ok' : 'is-try'}">
            <p class="pt-fb-text">${esc(sheepMsg.text[eff])}</p>
            ${sheepMsg.citation ? `<div class="pt-fb-foot"><span class="pt-cite">${esc(sheepMsg.citation[eff])}</span></div>` : ''}
          </div>
        ` : ''}
        <div class="pt-footer">
          <button type="button" class="pt-btn pt-btn-primary" data-pt-sheep-pick ${foundBlemish ? 'disabled' : ''}>
            ${esc(
              foundBlemish
                ? (isYi ? YI_PT_UI.sheepBlemishFound : isHe ? 'נמצא פסול — בדוק כבש אחר' : 'Blemish Found — Inspect Another')
                : allChecked
                  ? (isYi ? YI_PT_UI.sheepPickReady : isHe ? 'בחר כבש זה לקרבן פסח!' : 'Choose This Lamb for Pesach!')
                  : (isYi ? YI_PT_UI.sheepPickPending : isHe ? 'בחר כבש זה (בדוק כל 4 הסימנים)' : 'Select This Lamb (Check all 4 first)'),
            )}
          </button>
        </div>
      </div>
    `;
  };

  /** Render hands-on Seven-Species Bikkurim Basket Builder for Shavuos Step 1! */
  const renderBikkurimMiniGame = (isHe: boolean): string => {
    const isYi = lang === 'yi';
    const eff = isHe ? 'he' : 'en';
    const count = bikkurimPacked.size;
    return `
      <div class="pt-prompt">${esc(isYi ? YI_PT_UI.bikkurimPrompt(count) : isHe ? `בחר 4 פירות משבעת המינים לטנא שלך (${count}/4):` : `Pack 4 valid Seven-Species fruits into your basket (${count}/4):`)}</div>
      <div class="pt-check-grid">
        ${BIKKURIM_ORCHARD_ITEMS.map((item) => {
          const chosen = bikkurimPacked.has(item.id);
          const lbl = yiPt()?.YI_BIKKURIM_ITEMS[item.id]?.label ?? item.label[eff];
          return `<button type="button" class="pt-check-btn${chosen ? ' is-ok' : ''}" data-pt-fruit="${item.id}" ${chosen ? 'disabled' : ''}>${chosen ? `${CHECK_SVG} ` : '+ '}${esc(lbl)}</button>`;
        }).join('')}
      </div>
      ${bikkurimMsg ? `
        <div class="pt-feedback ${bikkurimMsg.ok ? 'is-ok' : 'is-try'}">
          <p class="pt-fb-text">${esc(bikkurimMsg.text[eff])}</p>
        </div>
      ` : ''}
    `;
  };

  /** Render hands-on Morning Payis Finger-Count Lottery for Kohen Step 2! */
  const renderPayisMiniGame = (isHe: boolean): string => {
    const isYi = lang === 'yi';
    const eff = isHe ? 'he' : 'en';
    return `
    <div class="pt-prompt">${esc(isYi ? YI_PT_UI.payisPrompt : isHe ? 'מעגל הפיס לתרומת הדשן — כיצד תשתתף במניין?' : 'Circle of Kohanim for Terumas HaDeshen — how do you join the count?')}</div>
    ${payisStage === 'ready' ? `
      <div class="pt-choices">
        <button type="button" class="pt-choice" data-pt-payis="one">${esc(isYi ? YI_PT_UI.payisOne : isHe ? 'הושט אצבע אחת (אין מונין את ישראל לגולגולתם)' : 'Extend 1 Finger (never counting people directly)')}</button>
        <button type="button" class="pt-choice${payisWrongMsg ? ' is-wrong' : ''}" data-pt-payis="two">${esc(isYi ? YI_PT_UI.payisTwo : isHe ? 'הושט שתי אצבעות להכפיל את הסיכוי' : 'Extend 2 Fingers to double your chances')}</button>
      </div>
      ${payisWrongMsg ? `
        <div class="pt-feedback is-try">
          <p class="pt-fb-text">${esc(payisWrongMsg.text[eff])}</p>
          <div class="pt-fb-foot">
            <span class="pt-cite">${esc(payisWrongMsg.citation[eff])}</span>
            ${payisWrongMsg.sourceId ? `<button type="button" class="pt-src-link" data-pt-src="${payisWrongMsg.sourceId}">${isYi ? YI_PT_UI.sources : isHe ? 'למקורות' : 'Sources'}</button>` : ''}
          </div>
        </div>
      ` : ''}
    ` : `
      <div class="pt-feedback is-ok">
        <p class="pt-fb-text">${esc(isYi ? YI_PT_UI.payisWon : isHe ? 'הממונה מכריז ״שבעים ושבע!״ ומתחיל לספור סביב המעגל: 1... 24... 58... 77 — אצבעך זכתה בפיס!' : 'The Memuneh calls “77!” and counts around the circle: 1… 24… 58… 77 — your finger wins the Payis!')}</p>
      </div>
      <div class="pt-footer">
        <button type="button" class="pt-btn pt-btn-primary" data-pt-payis="claim">${esc(isYi ? YI_PT_UI.payisClaim : isHe ? 'קח את מחתת הכסף לתרומת הדשן' : 'Take the Silver Machtah Shovel')}</button>
      </div>
    `}
  `;
  };

  /** Render hands-on Yom Kippur Golden Kalpi Draw for Step 1! */
  const renderGoralMiniGame = (isHe: boolean): string => {
    const isYi = lang === 'yi';
    return `
    <div class="pt-prompt">${esc(isYi ? YI_PT_UI.goralPrompt : isHe ? 'הגרלת שני השעירים לפני הקלפי:' : 'Drawing the Two Lots from the Kalpi:')}</div>
    ${goralStage === 'ready' ? `
      <div class="pt-footer">
        <button type="button" class="pt-btn pt-btn-primary" data-pt-goral="shake">${esc(isYi ? YI_PT_UI.goralShake : isHe ? 'טרוף בקלפי והכן שתי ידיך' : 'Shake the Kalpi')}</button>
      </div>
    ` : goralStage === 'shaken' ? `
      <div class="pt-feedback is-ok">
        <p class="pt-fb-text">${esc(isYi ? YI_PT_UI.goralShaken : isHe ? 'הגורלות מעורבבים בקלפי. שלח שתי ידיך כאחת והעלה את שני הגורלות!' : 'The lots are mixed inside the urn. Plunge both hands in at once to draw!')}</p>
      </div>
      <div class="pt-footer">
        <button type="button" class="pt-btn pt-btn-primary" data-pt-goral="draw">${esc(isYi ? YI_PT_UI.goralDraw : isHe ? 'העלה את שני הגורלות בשתי ידיך!' : 'Draw Both Lots!')}</button>
      </div>
    ` : `
      <div class="pt-feedback is-ok">
        <p class="pt-fb-text">${esc(isYi ? YI_PT_UI.goralDrawn : isHe ? 'גורל ״לה׳״ עלה בימינך! הסגן קורא בשמחה: ״אישי כהן גדול, הגבה ימינך!״' : 'The lot “LaHashem” rose in your right hand! The Segan cries joyfully: “My master Kohen Gadol, raise your right hand high!”')}</p>
      </div>
    `}
  `;
  };

  const focusAction = (): void => {
    if (card.hidden || sceneKeysBlocked()) return;
    if (collapsed) {
      card.querySelector<HTMLElement>('[data-pt-toggle]')?.focus({ preventScroll: true });
      return;
    }
    const action = card.querySelector<HTMLElement>('[data-pt-advance], [data-pt-next-journey]')
      ?? card.querySelector<HTMLElement>('button:enabled:not(.pt-mini-btn):not([data-pt-topic])')
      ?? card.querySelector<HTMLElement>('button:enabled');
    action?.focus({ preventScroll: true });
  };

  const syncCardScrollCue = (): void => {
    const more = !card.hidden
      && card.scrollHeight > card.clientHeight + 2
      && card.scrollTop + card.clientHeight < card.scrollHeight - 2;
    card.classList.toggle('has-more-below', more);
  };
  let cardCueRaf = 0;
  const scheduleCardScrollCue = (): void => {
    if (cardCueRaf) return;
    cardCueRaf = window.requestAnimationFrame(() => {
      cardCueRaf = 0;
      syncCardScrollCue();
    });
  };
  card.addEventListener('scroll', syncCardScrollCue, { passive: true });
  window.addEventListener('resize', scheduleCardScrollCue, { passive: true });

  const renderCard = (): void => {
    const active = document.activeElement;
    const key = active && card.contains(active) ? active.getAttributeNames().find(name => name.startsWith('data-pt-')) : null;
    const value = key && active?.getAttribute(key);
    drawCard();
    scheduleCardScrollCue();
    if (!key || card.hidden) return;
    const replacement = [...card.querySelectorAll<HTMLElement>('button:enabled')].find(el => el.getAttribute(key) === value);
    if (replacement) replacement.focus({ preventScroll: true });
    else focusAction();
  };

  const drawCard = (): void => {
    if (!spec) {
      card.hidden = true;
      card.innerHTML = '';
      return;
    }
    const isHe = baseLang(lang) === 'he';
    const isYi = lang === 'yi';
    const eff = baseLang(lang);

    card.classList.toggle('is-collapsed', collapsed);
    const toggle = `<button type="button" class="pt-mini-btn" data-pt-toggle aria-expanded="${!collapsed}">${collapsed ? (isYi ? YI_PT_UI.expand : isHe ? 'הרחב' : 'Expand') : (isYi ? YI_PT_UI.hide : isHe ? 'מזער' : 'Hide')}</button>`;

    // Completion card
    if (completed) {
      card.hidden = false;
      const nextIdx = (PLAYTHROUGH_SUMMARIES.findIndex((s) => s.id === spec!.id) + 1) % PLAYTHROUGH_SUMMARIES.length;
      const nextSummary = PLAYTHROUGH_SUMMARIES[nextIdx]!;
      const nextTitle = yiPt()?.YI_PLAYTHROUGHS[nextSummary.id]?.title ?? nextSummary[eff].title;
      card.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(roleBadgeText())}</span>
            <span class="pt-progress">${isYi ? YI_PT_UI.complete : isHe ? 'הושלם' : 'Complete'}</span>
          </div>
          <div class="pt-head-btns">
            ${speakBtnHtml()}
            ${toggle}
            <button type="button" class="pt-mini-btn" data-pt-close>${esc(isYi ? YI_PT_UI.exit : isHe ? 'סיום' : 'Exit')}</button>
          </div>
        </div>
        <h3 class="pt-title pt-done-title">${esc(completionTitleText())}</h3>
        <p class="pt-body">${esc(completionSummaryText())}</p>
        ${badges.length ? `<div class="pt-badges">${badges.map((b) => `<span class="pt-badge">• ${esc(badgeText(b))}</span>`).join('')}</div>` : ''}
        <div class="pt-footer">
          <button type="button" class="pt-btn pt-btn-primary" data-pt-next-journey="${nextSummary.id}">
            ${isYi ? YI_PT_UI.nextPrefix : isHe ? 'המסלול הבא: ' : 'Next: '}${esc(nextTitle)}
          </button>
          <button type="button" class="pt-btn" data-pt-replay>${isYi ? YI_PT_UI.replay : isHe ? 'שחק שוב' : 'Replay'}</button>
        </div>
      `;
      return;
    }

    // Non-intrusive Temple Landmark inspection card (clicking buildings/vessels while walking!)
    if (inspectedLandmark && !stationOpen && !openBystander && mode !== 'story') {
      const entry = inspectedLandmark;
      const loc = getLocalizedSource(entry.id, lang);
      card.hidden = false;
      card.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(isYi ? YI_PT_UI.templeSurroundings : isHe ? 'סביבת המקדש' : 'Temple Surroundings')}</span>
          </div>
          <div class="pt-head-btns">
            ${speakBtnHtml()}
            ${toggle}
            <button type="button" class="pt-mini-btn" data-pt-dismiss>${esc(isYi ? YI_PT_UI.close : isHe ? 'סגור' : 'Close')}</button>
          </div>
        </div>
        <h3 class="pt-title">${esc(landmarkTitleText(entry))}</h3>
        <p class="pt-body">${esc(loc.summary)}</p>
        <div class="pt-fb-foot">
          <span class="pt-cite">${esc(loc.dimension ? formatHalachicMetric(loc.dimension, reading.amahStandard, { isArchaeology: entry.category === 'archaeology' }) : '')}</span>
          <button type="button" class="pt-src-link" data-pt-src="${entry.id}">${isYi ? YI_PT_UI.fullSources : isHe ? 'פתח מקורות מלאים' : 'Full Sources'}</button>
        </div>
      `;
      return;
    }

    // Bystander / Tactile Surroundings conversation & live directions card
    if (openBystander && !stationOpen && mode !== 'story') {
      const b = openBystander;
      const dir = getBystanderDirection(b, spec.id, stepIdx, era, lastFeet, lastStationPos, current().interaction);
      card.hidden = false;
      card.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(b.role[eff])}</span>
          </div>
          <div class="pt-head-btns">
            ${speakBtnHtml()}
            ${toggle}
            <button type="button" class="pt-mini-btn" data-pt-dismiss>${esc(isYi ? YI_PT_UI.keepWalking : isHe ? 'חזור להליכה' : 'Keep Walking')}</button>
          </div>
        </div>
        <h3 class="pt-title">${esc(b.name[eff])}</h3>
        <p class="pt-body">${esc(b.speech[eff])}</p>
        ${b.tactileAction ? (
          bystanderTactileDone
            ? `<div class="pt-feedback is-ok"><p class="pt-fb-text">${esc(b.tactileAction.result[eff])}</p></div>`
            : `<div class="pt-footer" style="margin-bottom:8px"><button type="button" class="pt-btn pt-btn-primary" data-pt-tactile>${esc(b.tactileAction.label[eff])}</button></div>`
        ) : ''}
        ${dir ? `<p class="pt-dir-box">${esc(dir[eff])}</p>` : ''}
        <div class="pt-fb-foot">
          <span class="pt-cite">${esc(b.citation[eff])}</span>
          <div class="pt-head-btns">
            ${b.sourceId ? `<button type="button" class="pt-src-link" data-pt-src="${b.sourceId}">${isYi ? YI_PT_UI.sources : isHe ? 'למקורות' : 'Sources'}</button>` : ''}
            ${dir ? `<button type="button" class="pt-btn pt-btn-primary pt-btn-sm" data-pt-follow-dir>${esc(isYi ? YI_PT_UI.followDir : isHe ? 'צעד לפי ההכוונה' : 'Follow Directions')}</button>` : ''}
          </div>
        </div>
      `;
      return;
    }

    if (mode !== 'story' && !stationOpen) {
      card.hidden = true;
      card.innerHTML = '';
      return;
    }

    card.hidden = false;
    const { step, interaction: interact } = current();
    const st = stepText(step);
    const eraNote = step.note;
    const topics = interact.topics;
    const total = spec.steps.length;
    const canAdvance = picked?.correct === true;
    const nextBtnLabel = stepIdx + 1 < total
      ? (mode === 'story' ? (isYi ? YI_PT_UI.continueStory : isHe ? 'המשך לשלב הבא' : 'Continue') : (isYi ? YI_PT_UI.continueWalk : isHe ? 'המשך ללכת לשלב הבא' : 'Continue Walking'))
      : (isYi ? YI_PT_UI.completeJourney : isHe ? 'סיום המסע' : 'Complete Journey');

    // Interactive hands-on mini-games in 1st-Person / Overhead mode before step is solved!
    const useSheepGame = mode !== 'story' && !canAdvance && step.id === 'pesach_acquire';
    const useBikkurimGame = mode !== 'story' && !canAdvance && step.id === 'bikkurim_species';
    const usePayisGame = mode !== 'story' && !canAdvance && step.id === 'kohen_payis';
    const useGoralGame = mode !== 'story' && !canAdvance && step.id === 'yk_goralos';
    const hasMiniGame = useSheepGame || useBikkurimGame || usePayisGame || useGoralGame;

    card.innerHTML = `
      <div class="pt-head">
        <div class="pt-head-meta">
          <span class="pt-role">${esc(actorNameText())}</span>
          <span class="pt-progress">${isYi ? YI_PT_UI.stepOf(stepIdx + 1, total) : isHe ? `שלב ${stepIdx + 1} מתוך ${total}` : `Step ${stepIdx + 1} / ${total}`}</span>
        </div>
        <div class="pt-head-btns">
          ${speakBtnHtml()}
          ${toggle}
          ${mode === 'story' ? '' : `<button type="button" class="pt-mini-btn" data-pt-dismiss>${esc(isYi ? YI_PT_UI.keepWalking : isHe ? 'חזור להליכה' : 'Keep Walking')}</button>`}
        </div>
      </div>
      <div class="pt-bar"><i style="width:${((stepIdx + (canAdvance ? 1 : 0.2)) / total) * 100}%"></i></div>
      ${collapsed ? `<div class="pt-collapsed-title">${esc(st.title)}</div>` : `
        <div class="pt-loc">${esc(`${st.location} · ${eraLabel(era)}`)}</div>
        <h3 class="pt-title">${esc(st.title)}</h3>
        <p class="pt-body">${esc(mode === 'story' ? st.narrative : greetingText())}</p>
        ${eraNote ? `<p class="pt-dir-box">${esc(eraNote[eff])}</p>` : ''}
        ${topics.length && !canAdvance ? `
          <div class="pt-convo-wrap">
            ${topics.map((tp) => `<button type="button" class="pt-convo-btn" data-pt-topic="${tp.id}">• ${esc(tp.ask[eff])}</button>`).join('')}
          </div>
          ${activeTopicReply ? `
            <div class="pt-convo-reply">
              <p>${esc(activeTopicReply.reply[eff])}</p>
              ${activeTopicReply.citation ? `<span class="pt-cite">${esc(activeTopicReply.citation[eff])}</span>` : ''}
            </div>
          ` : ''}
        ` : ''}
        ${useSheepGame ? renderSheepMiniGame(isHe) :
          useBikkurimGame ? renderBikkurimMiniGame(isHe) :
            usePayisGame ? renderPayisMiniGame(isHe) :
              useGoralGame ? renderGoralMiniGame(isHe) : `
          <div class="pt-prompt">${esc(st.prompt)}</div>
          <div class="pt-choices">
            ${step.choices.map((c) => {
              const isPicked = picked?.id === c.id;
              const cls = isPicked ? (c.correct ? ' is-correct' : ' is-wrong') : (canAdvance && c.correct ? ' is-correct' : '');
              return `<button type="button" class="pt-choice${cls}" data-pt-choice="${c.id}" ${canAdvance && !isPicked ? 'disabled' : ''}>${esc(choiceText(step.id, c).label)}</button>`;
            }).join('')}
          </div>
        `}
        ${!hasMiniGame && picked ? `
          <div class="pt-feedback ${picked.correct ? 'is-ok' : 'is-try'}">
            <p class="pt-fb-text">${esc(choiceText(step.id, picked).feedback)}</p>
            <div class="pt-fb-foot">
              <span class="pt-cite">${esc(picked.citation[eff])}</span>
              ${picked.sourceId ? `<button type="button" class="pt-src-link" data-pt-src="${picked.sourceId}">${isYi ? YI_PT_UI.sources : isHe ? 'למקורות' : 'Sources'}</button>` : ''}
            </div>
          </div>
        ` : ''}
        ${canAdvance ? `
          <div class="pt-footer">
            <button type="button" class="pt-btn pt-btn-primary" data-pt-advance>${esc(nextBtnLabel)}</button>
          </div>
        ` : ''}
      `}
    `;
  };

  const syncWalkBodyClass = (): void => {
    const walkingPt = !!spec && mode !== 'story' && !completed;
    const modalOpen = !!spec && (completed || stationOpen || !!openBystander || !!inspectedLandmark);
    document.body.classList.toggle('has-playthrough-walk', walkingPt);
    document.body.classList.toggle('has-pt-modal', walkingPt && modalOpen);
  };

  const renderAll = (): void => {
    wrap.hidden = !spec;
    document.body.classList.toggle('pt-active', spec !== null);
    syncWalkBodyClass();
    renderCompass();
    renderCard();
    renderActionBar();
    renderControlsHint();
    interactBtn.hidden = !spec || mode === 'story' || stationOpen || completed || !nearestTarget;
    if (!spec || mode === 'story') {
      for (const el of calloutEls) el.hidden = true;
    }
  };

  const applyCurrentScene = (repositionWalker: boolean): void => {
    if (!spec) return;
    if (syncReading().layoutChanged) refreshSelection();
    const { step } = current();
    const layout = resolveStepLayout(spec.id, stepIdx, era);
    host.applyScene({
      spec,
      step,
      stepIdx,
      era,
      mode,
      layout,
      worldState: worldState(),
      repositionWalker,
    });
  };

  const enterStep = (idx: number, repositionWalker: boolean): void => {
    if (!spec) return;
    stopSpeech();
    stepIdx = idx;
    picked = null;
    completed = false;
    collapsed = false;
    stationOpen = mode === 'story';
    openBystander = null;
    inspectedLandmark = null;
    resetMiniGames();
    applyCurrentScene(repositionWalker);
    renderAll();
  };

  const start = (id: PlaythroughId, eraOverride?: TempleEraId): void => {
    clearToast();
    stopSpeech();
    hintDismissed = false;
    showCompassDetails = false;
    spec = PLAYTHROUGHS[id];
    const meta = PLAYTHROUGH_META[id];
    era = eraOverride && meta.availableEras.includes(eraOverride) ? eraOverride : meta.defaultEra;
    badges.length = 0;
    props.clear();
    isAutoWalking = false;
    lastDistKey = '';
    lastDistHtml = '';
    lastPillText = '';
    nearestTarget = null;
    enterStep(0, true);
    syncWalkBodyClass();
  };

  const close = (): void => {
    clearToast();
    stopSpeech();
    window.clearTimeout(hintTimer);
    hintTimer = 0;
    if (!spec) {
      syncWalkBodyClass();
      return;
    }
    spec = null;
    detailOpener = null;
    picked = null;
    completed = false;
    stationOpen = false;
    openBystander = null;
    inspectedLandmark = null;
    isAutoWalking = false;
    nearestTarget = null;
    badges.length = 0;
    props.clear();
    host.cancelAutoWalk();
    renderAll();
    syncWalkBodyClass();
    host.onExit();
  };

  const setMode = (next: PlaythroughPlayMode): void => {
    if (next !== 'first_person' && next !== 'overhead' && next !== 'story') return;
    if (next === mode) return;
    stopSpeech();
    const wasStory = mode === 'story';
    mode = next;
    if (!spec) {
      syncWalkBodyClass();
      return;
    }
    if (next === 'story') {
      host.cancelAutoWalk();
      collapsed = false;
      stationOpen = true;
      openBystander = null;
      inspectedLandmark = null;
      applyCurrentScene(false);
    } else if (wasStory) {
      stationOpen = false;
      openBystander = null;
      inspectedLandmark = null;
      applyCurrentScene(true);
    } else {
      host.setWalkPerspective(next);
    }
    renderAll();
    syncWalkBodyClass();
    if (next === 'story') focusAction();
    else compass.querySelector<HTMLElement>('[data-pt-mode][aria-pressed="true"]')?.focus({ preventScroll: true });
  };

  const setEra = (nextEra: TempleEraId): void => {
    if (!spec) return;
    const meta = PLAYTHROUGH_META[spec.id];
    if (!meta.availableEras.includes(nextEra) || nextEra === era) return;
    stopSpeech();
    era = nextEra;
    syncReading();
    refreshSelection();
    nearestTarget = null;
    lastStationPos = null;
    lastPillText = '';
    lastDistKey = '';
    lastDistHtml = '';
    host.cancelAutoWalk();
    openBystander = null;
    inspectedLandmark = null;
    applyCurrentScene(true);
    renderAll();
  };

  let detailOpener: HTMLElement | null = null;
  const rememberTrigger = (): void => {
    const active = document.activeElement;
    detailOpener = active instanceof HTMLElement && active !== document.body && !card.contains(active) ? active : null;
  };

  const dismissDetails = (): void => {
    stopSpeech();
    stationOpen = false;
    openBystander = null;
    inspectedLandmark = null;
    renderAll();
    const back = detailOpener?.isConnected && detailOpener.getClientRects().length ? detailOpener
      : !interactBtn.hidden ? interactBtn : compass.querySelector<HTMLElement>('[data-pt-autowalk], [data-pt-close]');
    detailOpener = null;
    back?.focus({ preventScroll: true });
  };

  const triggerAutoWalkToStation = (): void => {
    if (!spec || completed || mode === 'story') return;
    rememberTrigger();
    const layout = resolveStepLayout(spec.id, stepIdx, era);
    stationOpen = false;
    openBystander = null;
    inspectedLandmark = null;
    host.startAutoWalk(layout.autoWalkVia, Math.min(4.2, layout.interactRadius * 0.6), () => {
      host.playSfx('interact');
      collapsed = false;
      stationOpen = true;
      renderAll();
      focusAction();
    });
    isAutoWalking = true;
    renderAll();
  };

  const interact = (target?: InteractableInfo): void => {
    if (!spec || completed) return;
    const chosen = target ?? nearestTarget?.info ?? null;
    if (!chosen) return;
    rememberTrigger();
    collapsed = false;
    host.playSfx('interact');
    inspectedLandmark = null;
    if (chosen.kind === 'station') {
      host.cancelAutoWalk();
      openBystander = null;
      stationOpen = true;
      renderAll();
      focusAction();
      return;
    }
    if (chosen.kind === 'bystander' && chosen.bystander) {
      host.cancelAutoWalk();
      stationOpen = false;
      openBystander = chosen.bystander;
      bystanderTactileDone = false;
      renderAll();
      focusAction();
    }
  };

  const inspectLandmark = (entry: SourceEntry): void => {
    if (!spec || mode === 'story' || stationOpen) return;
    host.playSfx('interact');
    openBystander = null;
    rememberTrigger();
    collapsed = false;
    inspectedLandmark = entry;
    renderAll();
    focusAction();
  };

  const runQuickAction = (act: string): void => {
    if (!spec || completed) return;
    const isHe = baseLang(lang) === 'he';
    const isYi = lang === 'yi';
    if (act === 'greet') {
      host.playSfx('greet');
      host.triggerGesture('greet');
      showToast(isYi ? YI_PT_UI.toastGreet : isHe ? 'ברכת לשלום את הסובבים אותך!' : 'You greeted nearby pilgrims & Kohanim!');
    } else if (act === 'bow') {
      host.playSfx('bow');
      host.triggerGesture('bow');
      showToast(isYi ? YI_PT_UI.toastBow : isHe ? 'השתחוויה במורא מקדש (מידות ב׳, ג׳)' : 'You bowed in reverence facing the Sanctuary (Middos 2:3)');
    } else if (act === 'use_item') {
      host.playSfx(props.has('shiloach_flask') ? 'water' : 'greet');
      host.triggerGesture('use_item');
      showToast(
        props.has('lamb')
          ? (isYi ? YI_PT_UI.toastLamb : isHe ? 'השה התמים שלך מקפץ לצדך בשמחה!' : 'Your unblemished Pesach lamb hops happily beside you!')
          : (isYi ? YI_PT_UI.toastItem : isHe ? 'הנפת את כלי המצווה שבידך!' : 'You raised your carried offering!'),
      );
    } else if (act === 'ask_dir') {
      host.playSfx('interact');
      const st = lastStationPos;
      if (st) {
        const { arrived, angleDeg, distM } = relativeArrow(lastFeet, lastYaw, st, reading.amahStandard);
        const dir = arrived ? (isYi ? YI_PT_UI.toastHere : isHe ? 'כאן' : 'right here') : `${dirWord(angleDeg, isHe, isYi)}, ${isYi ? YI_PT_UI.toastDist(distM) : isHe ? `כ־${distM} מ׳` : `~${distM} m away`}`;
        showToast(isYi
          ? YI_PT_UI.toastNext(actorNameText(), dir)
          : isHe
            ? `היעד הבא: ${current().interaction.actorName.he} (${dir}) — לחץ ״הלך ליעד״ להובלה!`
            : `Next stop: ${current().interaction.actorName.en} (${dir}) — follow the golden dots or click Walk There!`);
      }
    }
  };

  let nextReadingCheck = 0;
  const updateProximity: PlaythroughController['updateProximity'] = ({
    feetAmos, yaw, autoWalking, nearest, stationPos, callouts,
  }) => {
    if (!spec) return;
    if (performance.now() >= nextReadingCheck) {
      nextReadingCheck = performance.now() + 500;
      const changed = syncReading();
      if (changed.layoutChanged) {
        refreshSelection();
        renderAll();
      } else if (changed.amahChanged && inspectedLandmark) {
        renderCard();
      }
    }
    lastFeet = feetAmos;
    lastYaw = yaw;
    lastStationPos = stationPos;
    if (nearest?.info.kind === 'station') {
      const { actorName, actionVerb } = current().interaction;
      nearest = { ...nearest, info: { ...nearest.info, name: actorName, verb: actionVerb } };
    }
    nearestTarget = nearest;

    if (autoWalking !== isAutoWalking) {
      isAutoWalking = autoWalking;
      if (compassAutoBtn) {
        compassAutoBtn.classList.toggle('is-walking', isAutoWalking);
        compassAutoBtn.textContent = isAutoWalking
          ? (lang === 'yi' ? YI_PT_UI.stop : baseLang(lang) === 'he' ? 'עצור' : 'Stop')
          : (lang === 'yi' ? YI_PT_UI.walkThere : baseLang(lang) === 'he' ? 'הלך ליעד' : 'Walk There');
      }
    }

    if (compassDistEl && stationPos && !completed && mode !== 'story') {
      const { arrived, angleDeg, distM } = relativeArrow(feetAmos, yaw, stationPos, reading.amahStandard);
      const isArrived = arrived || distM <= 3;
      const distKey = `${lang}:${reading.amahStandard}:${isArrived ? 'arrived' : `${angleDeg}:${distM}`}`;
      if (distKey !== lastDistKey) {
        lastDistKey = distKey;
        const html = isArrived
          ? `${TARGET_DOT_SVG}<span>${esc(lang === 'yi' ? YI_PT_UI.arrived : baseLang(lang) === 'he' ? 'הגעת!' : 'Arrived!')}</span>`
          : `${navArrowSvg(angleDeg)}<span>${esc(baseLang(lang) === 'he' ? `${distM} מ׳` : `${distM} m`)}</span>`;
        lastDistHtml = html;
        compassDistEl.innerHTML = html;
      }
    }

    const showPill = mode !== 'story' && !stationOpen && !completed && nearest !== null;
    interactBtn.hidden = !showPill;
    if (showPill && nearest) {
      const { info } = nearest;
      const pillVerb = info.kind === 'station' ? actionVerbText() : info.verb[baseLang(lang)];
      const pillName = info.kind === 'station' ? actorNameText() : info.name[baseLang(lang)];
      const pillText = lang === 'yi'
        ? `• ${pillVerb} — ${pillName}`
        : baseLang(lang) === 'he'
          ? `• ${formatInteractHe(info.verb.he, info.name.he)}`
          : (isTouchDevice() ? `• ${info.verb.en} — ${info.name.en}` : `[E] ${info.verb.en} — ${info.name.en}`);
      if (pillText !== lastPillText) {
        lastPillText = pillText;
        interactBtn.textContent = pillText;
      }
    }

    // Show at most 1 close-range ambient speech bubble so nearby NPCs feel alive without cluttering the scene.
    const showCallouts = mode !== 'story' && !stationOpen && !completed;
    for (let i = 0; i < calloutEls.length; i++) {
      const el = calloutEls[i]!;
      const raw = showCallouts && i === 0 ? callouts[0] : undefined;
      const c = raw && raw.opacity >= 0.55 ? raw : undefined;
      if (!c) {
        el.hidden = true;
        continue;
      }
      el.hidden = false;
      el.style.transform = `translate(${Math.round(c.x)}px, ${Math.round(c.y)}px) translate(-50%, -100%)`;
      el.style.opacity = c.opacity.toFixed(2);
      const station = c.id === 'station';
      const eff = baseLang(lang);
      const txt = station ? greetingText() : c.text[eff];
      const spk = station ? actorNameText() : c.speaker[eff];
      if (el.dataset.lastTxt !== txt) {
        el.dataset.lastTxt = txt;
        el.innerHTML = `<span class="pt-callout-name">${esc(spk)}</span><span class="pt-callout-txt">${esc(txt)}</span>`;
      }
    }

    if (openBystander) {
      const d = Math.hypot(openBystander.posAmos[0] - feetAmos[0], openBystander.posAmos[1] - feetAmos[2]);
      if (d > 20) {
        openBystander = null;
        renderCard();
      }
    }
  };

  interactBtn.addEventListener('click', () => interact());

  compass.addEventListener('change', (ev) => {
    const sel = (ev.target as HTMLElement | null)?.closest<HTMLSelectElement>('select[data-pt-era]');
    if (sel) setEra(sel.value as TempleEraId);
  });

  const pickTopic = (topicId: string): void => {
    if (!spec) return;
    const interactMeta = current().interaction;
    const topic = interactMeta.topics.find((tp) => tp.id === topicId);
    if (!topic) return;
    host.playSfx('interact');
    activeTopicReply = topic;
    renderCard();
  };

  const selectSheepIdx = (idx: number): void => {
    sheepIdx = Math.max(0, Math.min(SHEEP_CANDIDATES.length - 1, idx));
    sheepMsg = null;
    host.playSfx('interact');
    renderCard();
  };

  const checkSheepArea = (areaId: string): void => {
    const cand = SHEEP_CANDIDATES[sheepIdx]!;
    const area = cand.checks.find((ch) => ch.id === areaId);
    if (!area) return;
    let set = sheepChecked.get(cand.id);
    if (!set) { set = new Set(); sheepChecked.set(cand.id, set); }
    set.add(area.id);
    host.playSfx(area.ok ? 'interact' : 'try_again');
    const ovFinding = yiPt()?.YI_SHEEP_CANDIDATES[cand.id]?.checks[area.id]?.finding;
    sheepMsg = {
      ok: area.ok,
      text: ovFinding ? { en: area.finding.en, he: ovFinding } : area.finding,
      citation: area.ok ? undefined : cand.citation,
    };
    renderCard();
  };

  const pickSelectedSheep = (): void => {
    const cand = SHEEP_CANDIDATES[sheepIdx]!;
    const set = sheepChecked.get(cand.id) ?? new Set<string>();
    if (!cand.valid) {
      host.playSfx('try_again');
      const ovReject = yiPt()?.YI_SHEEP_CANDIDATES[cand.id]?.rejectReason;
      sheepMsg = {
        ok: false,
        text: ovReject ? { en: cand.rejectReason.en, he: ovReject } : cand.rejectReason,
        citation: cand.citation,
      };
      renderCard();
      return;
    }
    if (set.size < 4) {
      host.playSfx('try_again');
      sheepMsg = {
        ok: false,
        text: {
          en: 'Be thorough! Inspect all 4 areas (Age, Eyes, Ears, Legs) before certifying this lamb for the Altar!',
          he: lang === 'yi'
            ? YI_PT_UI.sheepCheckAll
            : 'הקפד בבדיקה! בדוק את כל 4 הסימנים (גיל, עיניים, אוזניים, רגליים) לפני שתאשר את השה למזבח!',
        },
      };
      renderCard();
      return;
    }
    solveCurrentStep('lamb_valid');
  };

  const packBikkurimFruit = (fruitId: string): void => {
    const item = BIKKURIM_ORCHARD_ITEMS.find((f) => f.id === fruitId);
    if (!item) return;
    const ovNote = yiPt()?.YI_BIKKURIM_ITEMS[item.id]?.note;
    const noteText = ovNote ? { en: item.note.en, he: ovNote } : item.note;
    if (!item.valid) {
      host.playSfx('try_again');
      bikkurimMsg = { ok: false, text: noteText };
      renderCard();
      return;
    }
    bikkurimPacked.add(item.id);
    host.playSfx('interact');
    bikkurimMsg = { ok: true, text: noteText };
    if (bikkurimPacked.size >= 4) solveCurrentStep('seven_species');
    else renderCard();
  };

  const handlePayis = (val: string): void => {
    if (val === 'two') {
      if (!spec) return;
      const wrong = current().step.choices.find((c) => c.id === 'two_fingers');
      payisWrongMsg = wrong
        ? {
            text: { en: wrong.feedback.en, he: choiceText(current().step.id, wrong).feedback },
            citation: wrong.citation,
            sourceId: wrong.sourceId,
          }
        : {
          text: {
            en: 'A healthy Kohen extends only one finger — extending two counts as one or is reserved only for the infirm (Yoma 23a). Try extending one finger!',
            he: lang === 'yi'
              ? YI_PT_UI.payisWrong
              : 'כהן בריא מוציא אצבע אחת בלבד — הוצאת שתי אצבעות מותרת רק לחולה ואינה נספרת כפליים (יומא כ״ג ע״א). נסה להושיט אצבע אחת!',
          },
          citation: { en: 'Yoma 23a', he: 'יומא כ״ג ע״א' },
        };
      solveCurrentStep('two_fingers');
    } else if (val === 'one') {
      payisWrongMsg = null;
      payisStage = 'counting';
      host.playSfx('interact');
      renderCard();
    } else if (val === 'claim') {
      payisWrongMsg = null;
      solveCurrentStep('extend_one_finger');
    }
  };

  const handleGoral = (val: string): void => {
    if (val === 'shake') {
      goralStage = 'shaken';
      host.playSfx('coin');
      renderCard();
    } else if (val === 'draw') {
      goralStage = 'drawn';
      solveCurrentStep('raise_right_hand');
    }
  };

  const activateBystanderTactile = (): void => {
    if (!openBystander?.tactileAction) return;
    bystanderTactileDone = true;
    const eff = openBystander.tactileAction.effect;
    host.playSfx(eff === 'embers' || eff === 'sparkle' ? 'success' : eff);
    host.triggerEffect(eff, [openBystander.posAmos[0], lastFeet[1], openBystander.posAmos[1]]);
    renderCard();
  };

  const advanceOrCompleteStep = (): void => {
    if (!spec) return;
    if (stepIdx + 1 < spec.steps.length) {
      enterStep(stepIdx + 1, mode === 'story');
    } else {
      completed = true;
      recordPlaythroughCompleted(spec.id, badges);
      collapsed = false;
      stationOpen = true;
      applyCurrentScene(false);
      renderAll();
      syncWalkBodyClass();
    }
  };

  wrap.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn || !spec) return;
    if (btn === interactBtn) return;

    if ('ptClose' in btn.dataset) { close(); return; }
    if ('ptDismiss' in btn.dataset) {
      dismissDetails();
      return;
    }
    if ('ptToggle' in btn.dataset) { collapsed = !collapsed; renderCard(); return; }
    if ('ptSpeak' in btn.dataset) { toggleSpeak(); return; }
    if ('ptDetails' in btn.dataset) {
      showCompassDetails = !showCompassDetails;
      compass.classList.toggle('show-details', showCompassDetails);
      btn.setAttribute('aria-expanded', String(showCompassDetails));
      return;
    }
    if (btn.dataset.ptMode) { setMode(btn.dataset.ptMode as PlaythroughPlayMode); return; }
    if ('ptSfx' in btn.dataset) {
      sfxOn = !sfxOn;
      host.setSfxEnabled(sfxOn);
      renderCompass();
      return;
    }
    if (btn.dataset.ptRot) {
      host.nudgeWalkAngle(btn.dataset.ptRot === 'left' ? 0.55 : -0.55, 0);
      return;
    }
    if (btn.dataset.ptAngle) {
      overheadPreset = btn.dataset.ptAngle as OverheadAnglePreset;
      host.setOverheadAngle(overheadPreset);
      renderActionBar();
      return;
    }
    if (btn.dataset.ptAct) {
      runQuickAction(btn.dataset.ptAct);
      return;
    }
    if ('ptAutowalk' in btn.dataset) {
      if (isAutoWalking) {
        host.cancelAutoWalk();
        isAutoWalking = false;
        renderCompass();
      } else {
        triggerAutoWalkToStation();
      }
      return;
    }
    if ('ptFollowDir' in btn.dataset) { triggerAutoWalkToStation(); return; }
    if ('ptTactile' in btn.dataset) { activateBystanderTactile(); return; }
    if (btn.dataset.ptTopic) { pickTopic(btn.dataset.ptTopic); return; }

    // --- Mini-Game 1: Sheep Inspection (Bedikas Mumim) ---
    if (btn.dataset.ptSheepIdx !== undefined) { selectSheepIdx(Number(btn.dataset.ptSheepIdx)); return; }
    if (btn.dataset.ptSheepCheck) { checkSheepArea(btn.dataset.ptSheepCheck); return; }
    if ('ptSheepPick' in btn.dataset) { pickSelectedSheep(); return; }

    // --- Mini-Game 2: Bikkurim Seven-Species Basket ---
    if (btn.dataset.ptFruit) { packBikkurimFruit(btn.dataset.ptFruit); return; }

    // --- Mini-Game 3: Payis Lottery ---
    if (btn.dataset.ptPayis) { handlePayis(btn.dataset.ptPayis); return; }

    // --- Mini-Game 4: Yom Kippur Golden Kalpi ---
    if (btn.dataset.ptGoral) { handleGoral(btn.dataset.ptGoral); return; }

    if ('ptReplay' in btn.dataset) {
      badges.length = 0;
      props.clear();
      enterStep(0, true);
      return;
    }
    if (btn.dataset.ptNextJourney) { start(btn.dataset.ptNextJourney as PlaythroughId); return; }
    if (btn.dataset.ptSrc) { host.openSource(btn.dataset.ptSrc); return; }
    if ('ptAdvance' in btn.dataset) { advanceOrCompleteStep(); return; }
    const choiceId = btn.dataset.ptChoice;
    if (choiceId) {
      solveCurrentStep(choiceId);
    }
  });

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (!spec || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (sceneKeysBlocked(ev)) return;
    if (ev.code === 'Escape') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (ev.repeat) return;
      if (!completed && mode === 'story' && !collapsed) {
        collapsed = true;
        renderCard();
        card.querySelector<HTMLElement>('[data-pt-toggle]')?.focus({ preventScroll: true });
      } else if (!completed && mode !== 'story' && (stationOpen || openBystander || inspectedLandmark)) {
        dismissDetails();
      } else close();
      return;
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code)) {
      dismissHint();
    }
    if (openBystander || inspectedLandmark) return;
    if (ev.code === 'KeyE' && mode !== 'story' && !stationOpen && !completed && nearestTarget) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      interact(nearestTarget.info);
    } else if (ev.code === 'KeyG' && mode !== 'story' && !stationOpen && !completed) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      runQuickAction('greet');
    } else if (ev.code === 'KeyB' && mode !== 'story' && !stationOpen && !completed) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      runQuickAction('bow');
    } else if (ev.code === 'KeyH' && mode !== 'story' && !stationOpen && !completed) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      runQuickAction('ask_dir');
    }
  };
  window.addEventListener('keydown', onKeyDown, true);
  const onPointerDrag = (ev: PointerEvent): void => {
    if (spec && mode !== 'story' && ev.buttons !== 0 && !(ev.target as Element | null)?.closest?.('.pt-layer')) {
      dismissHint();
    }
  };
  window.addEventListener('pointermove', onPointerDrag, { passive: true });

  const getVrView = (): VRPlaythroughView | null => {
    if (!spec) return null;
    const isHe = baseLang(lang) === 'he';
    const isYi = lang === 'yi';
    const eff = baseLang(lang);
    const meta = PLAYTHROUGH_META[spec.id];
    const { step, interaction: interactMeta } = current();
    const st = stepText(step);
    const total = spec.steps.length;
    const availableEras = meta.availableEras.map((e) => ({ id: e, label: eraLabel(e) }));
    const distInfo = lastStationPos ? relativeArrow(lastFeet, 0, lastStationPos) : null;
    const distText = distInfo
      ? (distInfo.arrived || distInfo.distM <= 3 ? (isYi ? YI_PT_UI.arrived : isHe ? 'הגעת!' : 'Arrived!') : (isYi ? YI_PT_UI.vrDist(distInfo.distM) : isHe ? `${distInfo.distM} מ׳ מהיעד` : `${distInfo.distM} m away`))
      : (isYi ? YI_PT_UI.nearby : isHe ? 'קרוב' : 'Nearby');
    const title = yiSpec()?.title ?? current().title[eff];

    let panelMode: VRPlaythroughView['panelMode'] = 'objective';
    let heading = '';
    let body = '';
    let extraNote: string | undefined;
    let feedback: VRPlaythroughView['feedback'];
    const buttons: VRPlaythroughButton[] = [];

    if (completed) {
      panelMode = 'completed';
      heading = completionTitleText();
      body = completionSummaryText();
      if (badges.length) extraNote = badges.map((b) => badgeText(b)).join(' · ');
      const nextIdx = (PLAYTHROUGH_SUMMARIES.findIndex((s) => s.id === spec!.id) + 1) % PLAYTHROUGH_SUMMARIES.length;
      const nextSummary = PLAYTHROUGH_SUMMARIES[nextIdx]!;
      const nextTitle = yiPt()?.YI_PLAYTHROUGHS[nextSummary.id]?.title ?? nextSummary[eff].title;
      buttons.push(
        { action: `next_journey:${nextSummary.id}`, label: `${isYi ? YI_PT_UI.nextPrefix : isHe ? 'המסלול הבא: ' : 'Next: '}${nextTitle}`, accent: 'gold' },
        { action: 'replay', label: isYi ? YI_PT_UI.replay : isHe ? 'שחק שוב' : 'Replay', accent: 'green' },
        { action: 'close', label: isYi ? YI_PT_UI.exit : isHe ? 'סיום' : 'Exit Journey', accent: 'red' },
      );
    } else if (openBystander && !stationOpen) {
      panelMode = 'bystander';
      const b = openBystander;
      const dir = getBystanderDirection(b, spec.id, stepIdx, era, lastFeet, lastStationPos, current().interaction);
      heading = `${b.name[eff]} · ${b.role[eff]}`;
      body = b.speech[eff];
      extraNote = dir ? dir[eff] : b.citation[eff];
      if (b.tactileAction && bystanderTactileDone) {
        feedback = { ok: true, text: b.tactileAction.result[eff], citation: b.citation[eff] };
      }
      if (b.tactileAction && !bystanderTactileDone) {
        buttons.push({ action: 'tactile', label: b.tactileAction.label[eff], accent: 'gold' });
      }
      if (dir) {
        buttons.push({ action: 'teleport_station', label: isYi ? YI_PT_UI.vrTeleport : isHe ? 'השתגר ליעד הבא' : 'Teleport to Station', accent: 'green' });
      }
      buttons.push({ action: 'dismiss', label: isYi ? YI_PT_UI.keepWalking : isHe ? 'חזור להליכה' : 'Keep Walking' });
    } else if (stationOpen) {
      panelMode = 'station';
      const eraNote = step.note;
      const topics = interactMeta.topics;
      const canAdvance = picked?.correct === true;
      const useSheepGame = !canAdvance && step.id === 'pesach_acquire';
      const useBikkurimGame = !canAdvance && step.id === 'bikkurim_species';
      const usePayisGame = !canAdvance && step.id === 'kohen_payis';
      const useGoralGame = !canAdvance && step.id === 'yk_goralos';

      heading = `${actorNameText()} — ${st.title}`;
      body = mode === 'story' ? st.narrative : greetingText();
      if (activeTopicReply) {
        extraNote = activeTopicReply.reply[eff];
      } else if (useSheepGame) {
        const cand = SHEEP_CANDIDATES[sheepIdx]!;
        const ovCand = yiPt()?.YI_SHEEP_CANDIDATES[cand.id];
        extraNote = `${ovCand?.name ?? cand.name[eff]}: ${ovCand?.summary ?? cand.summary[eff]}`;
      } else if (useBikkurimGame) {
        extraNote = isYi
          ? YI_PT_UI.bikkurimPrompt(bikkurimPacked.size)
          : isHe
            ? `בחר 4 פירות משבעת המינים (${bikkurimPacked.size}/4 נבחרו)`
            : `Pack 4 Seven-Species fruits (${bikkurimPacked.size}/4 packed)`;
      } else if (eraNote) {
        extraNote = eraNote[eff];
      }

      if (useSheepGame) {
        if (sheepMsg) feedback = { ok: sheepMsg.ok, text: sheepMsg.text[eff], citation: sheepMsg.citation?.[eff] };
        const cand = SHEEP_CANDIDATES[sheepIdx]!;
        const ovCand = yiPt()?.YI_SHEEP_CANDIDATES[cand.id];
        const checked = sheepChecked.get(cand.id) ?? new Set<string>();
        const foundBlemish = cand.checks.some((ch) => checked.has(ch.id) && !ch.ok);
        SHEEP_CANDIDATES.forEach((c, idx) => {
          buttons.push({ action: `sheep_idx:${idx}`, label: yiPt()?.YI_SHEEP_CANDIDATES[c.id]?.name ?? c.name[eff], active: idx === sheepIdx });
        });
        cand.checks.forEach((ch) => {
          const done = checked.has(ch.id);
          buttons.push({
            action: `sheep_check:${ch.id}`,
            label: ovCand?.checks[ch.id]?.label ?? ch.label[eff],
            active: done,
            accent: done ? (ch.ok ? 'green' : 'red') : undefined,
          });
        });
        buttons.push({
          action: 'sheep_pick',
          label: foundBlemish
            ? (isYi ? YI_PT_UI.sheepBlemishFound : isHe ? 'נמצא מום — בדוק כבש אחר' : 'Blemish Found')
            : (isYi ? YI_PT_UI.vrSheepCert : isHe ? 'אשר כבש זה לקרבן פסח' : 'Certify This Lamb'),
          accent: 'gold',
          disabled: foundBlemish,
        });
      } else if (useBikkurimGame) {
        if (bikkurimMsg) feedback = { ok: bikkurimMsg.ok, text: bikkurimMsg.text[eff] };
        for (const item of BIKKURIM_ORCHARD_ITEMS) {
          const chosen = bikkurimPacked.has(item.id);
          buttons.push({
            action: `fruit:${item.id}`,
            label: yiPt()?.YI_BIKKURIM_ITEMS[item.id]?.label ?? item.label[eff],
            active: chosen,
            accent: chosen ? 'green' : undefined,
            disabled: chosen,
          });
        }
      } else if (usePayisGame) {
        if (payisStage === 'ready') {
          buttons.push(
            { action: 'payis:one', label: isYi ? YI_PT_UI.vrPayisOne : isHe ? 'הושט אצבע אחת (כהלכה)' : 'Extend 1 Finger', accent: 'gold' },
            { action: 'payis:two', label: isYi ? YI_PT_UI.payisTwo : isHe ? 'הושט שתי אצבעות' : 'Extend 2 Fingers' },
          );
        } else {
          feedback = {
            ok: true,
            text: isYi
              ? YI_PT_UI.vrPayisWon
              : isHe
                ? 'הממונה הכריז ״שבעים ושבע!״ ואצבעך זכתה בפיס לתרומת הדשן!'
                : 'The Memuneh called “77!” and your finger won the Payis lottery!',
          };
          buttons.push({ action: 'payis:claim', label: isYi ? YI_PT_UI.payisClaim : isHe ? 'קח את מחתת הכסף' : 'Take Silver Machtah', accent: 'gold' });
        }
      } else if (useGoralGame) {
        if (goralStage === 'ready') {
          buttons.push({ action: 'goral:shake', label: isYi ? YI_PT_UI.goralShake : isHe ? 'טרוף בקלפי והכן שתי ידיך' : 'Shake the Kalpi', accent: 'gold' });
        } else {
          feedback = {
            ok: true,
            text: isYi
              ? YI_PT_UI.goralShaken
              : isHe
                ? 'הגורלות מעורבבים בקלפי. שלח שתי ידיך כאחת והעלה את גורל לה׳!'
                : 'Lots mixed in the urn. Plunge both hands at once to draw!',
          };
          buttons.push({ action: 'goral:draw', label: isYi ? YI_PT_UI.vrGoralDraw : isHe ? 'העלה את שני הגורלות' : 'Draw Both Lots', accent: 'gold' });
        }
      } else {
        if (picked) {
          feedback = { ok: picked.correct, text: choiceText(step.id, picked).feedback, citation: picked.citation[eff] };
        } else {
          extraNote = activeTopicReply ? activeTopicReply.reply[eff] : st.prompt;
        }
        for (const c of step.choices) {
          const isPicked = picked?.id === c.id;
          buttons.push({
            action: `choice:${c.id}`,
            label: choiceText(step.id, c).label,
            active: isPicked,
            accent: isPicked ? (c.correct ? 'green' : 'red') : undefined,
            disabled: canAdvance && !isPicked,
          });
        }
      }

      if (!canAdvance) {
        for (const tp of topics.slice(0, 2)) {
          buttons.push({ action: `topic:${tp.id}`, label: tp.ask[eff], active: activeTopicReply?.ask.en === tp.ask.en });
        }
      }
      if (canAdvance) {
        buttons.push({
          action: 'advance',
          label: stepIdx + 1 < total ? (isYi ? YI_PT_UI.vrNextStep : isHe ? 'המשך לשלב הבא' : 'Next Step') : (isYi ? YI_PT_UI.completeJourney : isHe ? 'סיום המסע' : 'Complete Journey'),
          accent: 'gold',
        });
      }
      buttons.push({ action: 'dismiss', label: isYi ? YI_PT_UI.keepWalking : isHe ? 'חזור להליכה' : 'Keep Walking' });
    } else {
      panelMode = 'objective';
      heading = `${actionVerbText()} — ${actorNameText()}`;
      body = st.title;
      extraNote = nearestTarget
        ? `${isYi ? YI_PT_UI.vrNearby : isHe ? 'קרוב ליעד: ' : 'Nearby: '}${nearestTarget.info.kind === 'station' ? actorNameText() : nearestTarget.info.name[eff]}`
        : `${st.location} · ${distText}`;
      if (nearestTarget) {
        buttons.push({
          action: 'interact_nearest',
          label: isYi
            ? `${nearestTarget.info.kind === 'station' ? actionVerbText() : nearestTarget.info.verb[eff]} — ${nearestTarget.info.kind === 'station' ? actorNameText() : nearestTarget.info.name[eff]}`
            : isHe
              ? formatInteractHe(nearestTarget.info.verb.he, nearestTarget.info.name.he)
              : `${nearestTarget.info.verb.en} — ${nearestTarget.info.name.en}`,
          accent: 'gold',
        });
      }
      buttons.push(
        { action: 'open_station', label: isYi ? YI_PT_UI.vrOpenStation : isHe ? 'דבר עם דמות השלב' : 'Open Station Dialogue', accent: nearestTarget ? undefined : 'gold' },
        { action: 'teleport_station', label: isYi ? YI_PT_UI.vrTeleport : isHe ? 'השתגר אל מול היעד' : 'Teleport to Station', accent: 'green' },
        { action: 'gesture:greet', label: isYi ? YI_PT_UI.greet : isHe ? 'ברך לשלום' : 'Greet' },
        { action: 'gesture:bow', label: isYi ? YI_PT_UI.bow : isHe ? 'השתחווה' : 'Bow' },
        { action: 'close', label: isYi ? YI_PT_UI.completeJourney : isHe ? 'סיום המסע' : 'Exit Journey', accent: 'red' },
      );
    }

    const signature = [
      resolvedKey,
      era,
      stepIdx,
      panelMode,
      lang,
      distText,
      picked?.id ?? '',
      sheepIdx,
      sheepChecked.get(SHEEP_CANDIDATES[sheepIdx]?.id ?? '')?.size ?? 0,
      bikkurimPacked.size,
      payisStage,
      goralStage,
      bystanderTactileDone,
      activeTopicReply?.ask.en ?? '',
      nearestTarget?.info.id ?? '',
      completed,
    ].join('|');

    return {
      id: spec.id,
      title,
      roleBadge: roleBadgeText(),
      stepLabel: isYi ? YI_PT_UI.stepShort(stepIdx + 1, total) : isHe ? `שלב ${stepIdx + 1}/${total}` : `Step ${stepIdx + 1}/${total}`,
      era,
      availableEras,
      distText,
      stationName: actorNameText(),
      stationVerb: actionVerbText(),
      panelMode,
      heading,
      body,
      extraNote,
      feedback,
      buttons,
      signature,
    };
  };

  const runVrAction = (action: string): void => {
    if (!spec) return;
    if (action === 'close') { close(); return; }
    if (action === 'dismiss') {
      dismissDetails();
      return;
    }
    if (action === 'open_station') {
      host.playSfx('interact');
      openBystander = null;
      collapsed = false;
      stationOpen = true;
      renderAll();
      return;
    }
    if (action === 'interact_nearest') { interact(); return; }
    if (action === 'teleport_station') {
      stationOpen = false;
      openBystander = null;
      host.teleportToStation?.();
      renderAll();
      return;
    }
    if (action === 'advance') { advanceOrCompleteStep(); return; }
    if (action === 'replay') {
      badges.length = 0;
      props.clear();
      enterStep(0, true);
      return;
    }
    if (action === 'tactile') { activateBystanderTactile(); return; }
    if (action.startsWith('era:')) { setEra(action.slice(4) as TempleEraId); return; }
    if (action.startsWith('gesture:')) { runQuickAction(action.slice(8)); return; }
    if (action.startsWith('topic:')) { pickTopic(action.slice(6)); return; }
    if (action.startsWith('choice:')) { solveCurrentStep(action.slice(7)); return; }
    if (action.startsWith('sheep_idx:')) { selectSheepIdx(Number(action.slice(10))); return; }
    if (action.startsWith('sheep_check:')) { checkSheepArea(action.slice(12)); return; }
    if (action === 'sheep_pick') { pickSelectedSheep(); return; }
    if (action.startsWith('fruit:')) { packBikkurimFruit(action.slice(6)); return; }
    if (action.startsWith('payis:')) { handlePayis(action.slice(6)); return; }
    if (action.startsWith('goral:')) { handleGoral(action.slice(6)); return; }
    if (action.startsWith('next_journey:')) { start(action.slice(13) as PlaythroughId); }
  };

  return {
    start,
    close,
    setLanguage(next: Lang) {
      lang = next;
      lastDistKey = '';
      lastDistHtml = '';
      lastPillText = '';
      if (spec) renderAll();
    },
    syncSound(on: boolean) {
      if (sfxOn === on) return;
      sfxOn = on;
      if (spec) renderAll();
    },
    setMode,
    setEra,
    interact,
    inspectLandmark,
    updateProximity,
    getVrView,
    runVrAction,
    get active() { return spec !== null; },
    get currentId() { return spec?.id ?? null; },
    get currentEra() { return spec ? era : null; },
    get currentMode() { return mode; },
    get dialogueOpen() { return stationOpen || openBystander !== null || inspectedLandmark !== null; },
    dispose() {
      window.clearTimeout(toastTimer);
      window.clearTimeout(hintTimer);
      stopSpeech();
      narrator?.dispose();
      narrator = null;
      if (cardCueRaf) window.cancelAnimationFrame(cardCueRaf);
      card.removeEventListener('scroll', syncCardScrollCue);
      window.removeEventListener('resize', scheduleCardScrollCue);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointermove', onPointerDrag);
      document.body.classList.remove('pt-active', 'has-playthrough-walk');
      wrap.remove();
    },
  };
}

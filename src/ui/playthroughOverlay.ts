/**
 * Living-World Interactive Playthrough HUD ("Walk in Their Footsteps").
 *
 * Features:
 *  - Three live-switchable modes: `first_person` (default), `overhead` (with free camera angle
 *    presets & rotate buttons + wall-avoiding spring-arm), and optional click-through `story`.
 *  - Natural conversational NPC prompts alongside hands-on mini-games (`playthroughMinigames.ts`). A station with a game opens on
 *    the game while walking and on the question in Story mode, and the player can always change from one to the other.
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
import { areHebrewSourcesLoaded, areLocaleSourcesLoaded, baseLang, ensureHebrewSources, ensureLocaleSources, getLocalePlaythroughs, getLocaleEra, getLocaleSourceTitle, getLocalizedSource, isExtraLang, localizeBystander, localizeBystanderDirection, type Lang, type LocalizedBystander } from '../data/i18n';
import type { LocalePlaythroughUi } from '../data/locales/types';
import type { SourceEntry } from '../data/sources';
import { AMAH_STANDARDS, formatHalachicMetric, type AmahStandardId } from '../data/units';
import { sceneKeysBlocked, type WalkPerspective } from '../cinematic/flythrough';
import { createNarrator, formatNoVoiceNotice, type Narrator } from '../engine/narrator';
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
  autoWalkLegs,
  BIKKURIM_ORCHARD_ITEMS,
  ERA_SHORT_LABELS,
  getBystanderDirection,
  getDressNote,
  PLAYTHROUGH_META,
  playerRoleForStep,
  PROPS_LAID_DOWN,
  resolveStepLayout,
  routeToStation,
  SHEEP_CANDIDATES,
  SHEEP_INSPECTION_GUIDE,
  type BystanderDirection,
  type JourneyBystander,
  type PlayerPropId,
  type StepWorldLayout,
  type TactileEffectKind,
  type Waypoint,
} from '../data/playthroughWorldData';
import { DEFAULT_SHITTAH, SHITTAH_PRESETS } from '../data/shittos';
import type {
  InteractableInfo,
  PlayerGestureKind,
  PlaythroughWorldState,
  ScreenCallout,
} from '../builders/playthroughWorld';
import { noteKeyboard, showTouchHints } from './keyboardUse';
import { citeText, createMinigameUi, ensureMinigameText, minigameText, STEP_MINIGAMES, type MinigameId, type MinigameUi } from './playthroughMinigames';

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
  /** The last step is done. */
  onFinish?(): void;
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

const dirWord = (angleDeg: number, isHe: boolean, ptUi?: LocalePlaythroughUi): string => {
  const a = ((angleDeg % 360) + 540) % 360 - 180;
  if (Math.abs(a) < 30) return ptUi?.dirAhead ?? (isHe ? 'ישר לפנים' : 'ahead');
  if (Math.abs(a) > 150) return ptUi?.dirBehind ?? (isHe ? 'מאחור' : 'behind');
  if (a > 0) return a < 110 ? (ptUi?.dirRight ?? (isHe ? 'מימין' : 'to the right')) : (ptUi?.dirBackRight ?? (isHe ? 'אחורנית לימין' : 'back right'));
  return a > -110 ? (ptUi?.dirLeft ?? (isHe ? 'משמאל' : 'to the left')) : (ptUi?.dirBackLeft ?? (isHe ? 'אחורנית לשמאל' : 'back left'));
};

function relativeArrow(
  playerAmos: Vec3,
  yaw: number,
  targetAmos: Vec3,
  amahStandard: AmahStandardId = 'rav_chaim_naeh',
  /** The way that is left, through the gates (`routeToStation`). The arrow points along it, and the distance is its length. */
  route: readonly Waypoint[] = [],
): { arrived: boolean; angleDeg: number; distM: number } {
  const { meters } = AMAH_STANDARDS[amahStandard];
  let distM = Math.max(0, Math.round(Math.hypot(targetAmos[0] - playerAmos[0], targetAmos[2] - playerAmos[2]) * meters));
  if (distM <= 2) return { arrived: true, angleDeg: 0, distM };
  if (route.length > 1) {
    let [length, x, z] = [0, playerAmos[0], playerAmos[2]];
    for (const [nx, nz] of route) {
      length += Math.hypot(nx - x, nz - z);
      [x, z] = [nx, nz];
    }
    distM = Math.round(length * meters);
  }
  const [aimX, aimZ] = route[0] ?? [targetAmos[0], targetAmos[2]];
  const dx = aimX - playerAmos[0];
  const dz = aimZ - playerAmos[2];
  const fwd = dx * -Math.sin(yaw) + dz * -Math.cos(yaw);
  const right = dx * Math.cos(yaw) + dz * -Math.sin(yaw);
  const ang = Math.atan2(right, fwd);
  return { arrived: false, angleDeg: Math.round((ang * 180) / Math.PI), distM };
}

export function createPlaythroughOverlay(
  parent: HTMLElement,
  host: PlaythroughHost,
  initialLang: Lang,
): PlaythroughController {
  const setElHidden = (el: HTMLElement, hide: boolean): void => {
    el.hidden = hide;
    el.inert = hide;
  };

  const wrap = document.createElement('div');
  wrap.className = 'pt-layer';
  setElHidden(wrap, true);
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
  setElHidden(compass, true);
  wrap.appendChild(compass);

  // 2. Bottom-Center Floating Interaction Pill + Quick Action Bar
  const promptWrap = document.createElement('div');
  promptWrap.className = 'pt-prompt-wrap';
  wrap.appendChild(promptWrap);

  const interactBtn = document.createElement('button');
  interactBtn.type = 'button';
  interactBtn.className = 'pt-interact-pill';
  setElHidden(interactBtn, true);
  promptWrap.appendChild(interactBtn);

  const actionBar = document.createElement('div');
  actionBar.className = 'pt-action-bar';
  promptWrap.appendChild(actionBar);

  const toastEl = document.createElement('div');
  toastEl.className = 'pt-mini-toast';
  toastEl.setAttribute('role', 'status');
  toastEl.setAttribute('aria-live', 'polite');
  toastEl.setAttribute('aria-atomic', 'true');
  toastEl.hidden = true;
  promptWrap.appendChild(toastEl);

  const controlsHint = document.createElement('div');
  controlsHint.className = 'pt-walk-hint';
  promptWrap.appendChild(controlsHint);

  // 3. Compact Dialogue / Mini-Game / Bystander / Landmark Inspect Card (bottom-start)
  const card = document.createElement('aside');
  card.className = 'pt-card';
  setElHidden(card, true);
  card.setAttribute('role', 'region');
  card.setAttribute('aria-label', baseLang(initialLang) === 'he' ? 'כרטיס מסלול חוויה' : 'Interactive playthrough card');
  wrap.appendChild(card);

  const announcer = document.createElement('div');
  announcer.className = 'sr-only';
  announcer.dataset.ptAnnouncer = '';
  announcer.setAttribute('role', 'status');
  announcer.setAttribute('aria-live', 'polite');
  announcer.setAttribute('aria-atomic', 'true');
  wrap.appendChild(announcer);
  let lastAnnounced = '';
  const announce = (msg: string): void => {
    const clean = msg.trim();
    if (!clean || clean === lastAnnounced) return;
    lastAnnounced = clean;
    announcer.textContent = clean;
  };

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
  /** The layout of the step in view, and the way that is left to its station from where the walker last was. */
  let stepLayout: StepWorldLayout | null = null;
  let route: readonly Waypoint[] = [];
  let routeFrom: readonly [number, number] = [NaN, NaN];
  const syncRoute = (): void => {
    if (!stepLayout) return;
    const [x, , z] = lastFeet;
    if (Math.hypot(x - routeFrom[0], z - routeFrom[1]) < 0.2) return;
    routeFrom = [x, z];
    route = routeToStation(stepLayout, x, z);
  };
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

  /** The mini-game of the step in view. It is kept while its card is closed, and nothing in it runs then. */
  let gameUi: MinigameUi | null = null;
  /** What the player chose at the stations with a mini-game. Without a choice the game opens while walking, and the question in Story mode. */
  let gameView: 'game' | 'question' | null = null;
  let calmGames = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** When the last game was finished, so that a quick player's next tap does not land on "Continue". */
  let solvedAt = -Infinity;
  /** Goes up whenever the way to a station starts or ends, so an older walk of several legs cannot go on. */
  let walkToken = 0;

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

  const locPt = () => getLocalePlaythroughs(lang);
  const ptUi = () => locPt()?.ptUi;
  const locSpec = () => (spec ? locPt()?.playthroughs[spec.id] : undefined);
  const locStep = (stepId: string) => locSpec()?.steps[stepId];
  const locInter = (idx = stepIdx) => (spec ? locPt()?.stepInteractions[spec.id]?.[idx] : undefined);
  const eraLabel = (e: TempleEraId): string => locPt()?.eraShortLabels[e] ?? ERA_SHORT_LABELS[e][baseLang(lang)];
  const roleBadgeText = (): string => locSpec()?.roleBadge ?? spec!.roleBadge[baseLang(lang)];
  const completionTitleText = (): string => locSpec()?.completionTitle ?? current().completion.title[baseLang(lang)];
  const givonStudy = () => era === 'givon' && spec?.id === 'yom_kippur_kohen_gadol'
    ? getLocaleEra(lang, 'givon')?.highlights?.['givon-empty'] : undefined;
  const completionSummaryText = (): string => givonStudy()?.detail ?? locSpec()?.completionSummary ?? current().completion.summary[baseLang(lang)];
  const stepText = (step: PlaythroughStep) => {
    const eff = baseLang(lang);
    const ov = locStep(step.id);
    const study = step.id === 'yk_devir' ? givonStudy() : undefined;
    if (study) return { location: eraLabel('givon'), title: study.label, narrative: study.detail, prompt: ov?.prompt ?? step.prompt[eff] };
    return {
      location: ov?.location ?? step.location[eff],
      title: ov?.title ?? step.title[eff],
      narrative: ov?.narrative ?? step.narrative[eff],
      prompt: ov?.prompt ?? step.prompt[eff],
    };
  };
  const choiceText = (stepId: string, c: PlaythroughChoice) => {
    const eff = baseLang(lang);
    const ov = locStep(stepId)?.choices[c.id];
    return {
      label: ov?.label ?? c.label[eff],
      feedback: ov?.feedback ?? c.feedback[eff],
      badge: ov?.badge ?? c.badge?.[eff],
    };
  };
  const badgeText = (b: BilingualText): string => {
    if (locPt() && spec) {
      for (const s of spec.steps) {
        const res = resolvePlaythroughStep(spec.id, s.id, era, reading);
        const found = res.step.choices.find((c) => c.badge?.en === b.en);
        const ovBadge = found ? locStep(s.id)?.choices[found.id]?.badge : undefined;
        if (ovBadge) return ovBadge;
      }
    }
    return b[baseLang(lang)];
  };
  const actorNameText = (): string => locInter()?.actorName ?? current().interaction.actorName[baseLang(lang)];
  const actionVerbText = (): string => locInter()?.actionVerb ?? current().interaction.actionVerb[baseLang(lang)];
  const greetingText = (): string => (stepIdx === 2 ? givonStudy()?.detail : undefined) ?? locInter()?.greeting ?? current().interaction.greeting[baseLang(lang)];
  // The callout and the prompt read this in every frame, so the text of each bystander is kept until the language, its pack or the era changes.
  const bystanderTexts = new Map<JourneyBystander, LocalizedBystander>();
  let bystanderTextsLang: Lang | null = null;
  let bystanderTextsEra: TempleEraId | null = null;
  let bystanderTextsPack: ReturnType<typeof locPt> = null;
  const bystanderText = (b: JourneyBystander): LocalizedBystander => {
    const pack = locPt();
    if (bystanderTextsLang !== lang || bystanderTextsEra !== era || bystanderTextsPack !== pack) {
      bystanderTexts.clear();
      bystanderTextsLang = lang;
      bystanderTextsEra = era;
      bystanderTextsPack = pack;
    }
    let text = bystanderTexts.get(b);
    if (!text) bystanderTexts.set(b, text = localizeBystander(b, lang, era));
    return text;
  };
  const directionText = (dir: BystanderDirection): string =>
    localizeBystanderDirection(dir, lang, actorNameText(), actionVerbText());
  const targetNameText = (info: InteractableInfo): string =>
    info.kind === 'station' ? actorNameText() : info.bystander ? bystanderText(info.bystander).name : info.name[baseLang(lang)];
  const targetVerbText = (info: InteractableInfo): string =>
    info.kind === 'station' ? actionVerbText() : info.bystander ? bystanderText(info.bystander).verb : info.verb[baseLang(lang)];
  const landmarkTitleText = (entry: SourceEntry): string =>
    (isExtraLang(lang) ? getLocaleSourceTitle(lang, entry.id) : undefined) ?? (baseLang(lang) === 'he' ? entry.titleHe : entry.titleEn);

  const currentSpokenEntry = (): { text: string; lang: Lang } => {
    if (!spec) return { text: '', lang };
    const eff = baseLang(lang);
    if (completed) {
      const hasLoc = Boolean(locSpec()?.completionTitle && locSpec()?.completionSummary);
      return { text: `${completionTitleText()}. ${completionSummaryText()}`, lang: hasLoc ? lang : eff };
    }
    if (inspectedLandmark && !stationOpen && !openBystander && mode !== 'story') {
      const loc = getLocalizedSource(inspectedLandmark.id, lang);
      const hasLocTitle = isExtraLang(lang) ? Boolean(getLocaleSourceTitle(lang, inspectedLandmark.id)) : true;
      const hasLocSummary = isExtraLang(lang) ? loc.summary !== inspectedLandmark.summary : true;
      return { text: `${landmarkTitleText(inspectedLandmark)}. ${loc.summary}`, lang: hasLocTitle && hasLocSummary ? lang : eff };
    }
    if (openBystander && !stationOpen && mode !== 'story') {
      const b = bystanderText(openBystander);
      return { text: `${b.name}. ${b.speech}`, lang: b.spokenLang };
    }
    if (mode === 'story' || stationOpen) {
      const { step } = current();
      const st = stepText(step);
      const hasLoc = Boolean(locStep(step.id)?.title && (mode === 'story' ? locStep(step.id)?.narrative : locInter()?.greeting));
      return { text: `${st.title}. ${mode === 'story' ? st.narrative : greetingText()}`, lang: hasLoc ? lang : eff };
    }
    return { text: '', lang };
  };

  const speakBtnHtml = (): string => {
    const isHe = baseLang(lang) === 'he';
    const ui = ptUi();
    const speaking = Boolean(narrator?.speaking);
    return `<button type="button" class="pt-mini-btn${speaking ? ' is-sfx-on' : ''}" data-pt-speak aria-pressed="${speaking}">${esc(speaking ? (ui?.stop ?? (isHe ? 'עצור' : 'Stop')) : (ui?.listen ?? (isHe ? 'האזנה' : 'Listen')))}</button>`;
  };

  const toggleSpeak = (): void => {
    if (!spec) return;
    if (narrator?.speaking) {
      stopSpeech();
      renderCard();
      return;
    }
    const spoken = currentSpokenEntry();
    if (!spoken.text) return;
    narrator ??= createNarrator({
      onSpeakingChange: (speaking) => {
        host.onSpeakingChange?.(speaking);
        if (spec) renderCard();
      },
    });
    narrator.setMuted(false);
    if (!narrator.canSpeak(spoken.lang)) {
      showToast(formatNoVoiceNotice(lang, spoken.lang));
    }
    narrator.speak(spoken.text, spoken.lang, () => {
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

  const dropGame = (): void => {
    gameUi?.dispose();
    gameUi = null;
  };

  const resetStation = (): void => {
    dropGame();
    solvedAt = -Infinity;
    activeTopicReply = null;
    bystanderTactileDone = false;
  };

  const stepGame = (): MinigameId | undefined => (spec && !completed ? STEP_MINIGAMES[spec.steps[stepIdx]!.id] : undefined);
  /** The card shows the game and not the question. A step that was solved by the question does not start its game by itself. */
  const showsGame = (): boolean => stepGame() !== undefined
    && (gameView ?? (mode === 'story' ? 'question' : 'game')) === 'game'
    && !(picked?.correct && !gameUi);

  const openGame = (): MinigameUi => {
    const id = stepGame()!;
    if (gameUi?.id === id) return gameUi;
    dropGame();
    const eff = (): 'en' | 'he' => baseLang(lang);
    const ui = createMinigameUi({
      id,
      lang: () => lang,
      calm: calmGames,
      candidate: (candidateId) => {
        const cand = SHEEP_CANDIDATES.find((c) => c.id === candidateId)!;
        const own = locPt()?.sheepCandidates[candidateId];
        return {
          name: own?.name ?? cand.name[eff()],
          checks: Object.fromEntries(cand.checks.map((ch) => [ch.id, {
            label: own?.checks[ch.id]?.label ?? ch.label[eff()],
            finding: own?.checks[ch.id]?.finding ?? ch.finding[eff()],
          }])),
          reject: own?.rejectReason ?? cand.rejectReason[eff()],
          cite: cand.citation[eff()],
        };
      },
      fruit: (fruitId) => {
        const item = BIKKURIM_ORCHARD_ITEMS.find((f) => f.id === fruitId)!;
        return locPt()?.bikkurimItems[fruitId] ?? { label: item.label[eff()], note: item.note[eff()] };
      },
      sfx: (kind) => host.playSfx(kind),
      effect: (kind) => host.triggerEffect(kind, lastStationPos ?? lastFeet),
      onCalm: (on) => { calmGames = on; },
      onDraw: () => scheduleCardScrollCue(),
      onDone: () => {
        const byKeys = ui.root.contains(document.activeElement);
        solvedAt = performance.now();
        solveCurrentStep();
        card.scrollTop = 0;
        if (byKeys) focusAction();
      },
    });
    gameUi = ui;
    return ui;
  };

  const chooseView = (view: 'game' | 'question'): void => {
    if (!stepGame()) return;
    gameView = view;
    if (view === 'game') openGame();
    host.playSfx('interact');
    renderCard();
    card.scrollTop = 0;
    focusAction();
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
    lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
  };

  const renderControlsHint = (): void => {
    if (!spec || mode === 'story' || stationOpen || completed) {
      controlsHint.hidden = true;
      return;
    }
    controlsHint.hidden = false;
    controlsHint.classList.toggle('is-dismissed', hintDismissed);
    const touch = showTouchHints();
    if (!hintDismissed) scheduleHintDismiss(5000);
    const ui = ptUi();
    controlsHint.textContent = ui
      ? (mode === 'overhead'
        ? (touch ? ui.hintOhTouch : ui.hintOhDesk)
        : (touch ? ui.hintFpTouch : ui.hintFpDesk))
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
    const ui = ptUi();
    const touch = showTouchHints();
    const hasUsableProp = props.has('lamb') || props.has('bikkurim_basket') || props.has('shiloach_flask') || props.has('machtah');
    const propLabel = props.has('lamb')
      ? (ui?.petLamb ?? (isHe ? 'לטף את השה' : 'Pet Lamb'))
      : props.has('bikkurim_basket')
        ? (ui?.liftBasket ?? (isHe ? 'הנף הטנא' : 'Lift Basket'))
        : props.has('shiloach_flask')
          ? (ui?.raiseFlask ?? (isHe ? 'הגבה הצלוחית' : 'Raise Flask'))
          : (ui?.liftShovel ?? (isHe ? 'הרם מחתה' : 'Lift Shovel'));

    actionBar.innerHTML = `
      <button type="button" class="pt-act-btn" data-pt-act="greet">${esc(ui?.greet ?? (isHe ? 'ברך לשלום' : (touch ? 'Greet' : 'Greet (G)')))}</button>
      <button type="button" class="pt-act-btn" data-pt-act="bow">${esc(ui?.bow ?? (isHe ? 'השתחווה' : (touch ? 'Bow' : 'Bow (B)')))}</button>
      <button type="button" class="pt-act-btn" data-pt-act="ask_dir">${esc(ui?.askWay ?? (isHe ? 'שאל לדרך' : (touch ? 'Ask Way' : 'Ask Way (R)')))}</button>
      ${hasUsableProp ? `<button type="button" class="pt-act-btn pt-act-gold" data-pt-act="use_item">${esc(propLabel)}</button>` : ''}
      <span class="pt-act-sep" aria-hidden="true"></span>
      <span class="pt-rot-pair" dir="ltr">
        <button type="button" class="pt-act-btn" data-pt-rot="left" title="${esc(ui?.rotLeft ?? (isHe ? 'סובב מבט שמאלה' : 'Rotate view left'))}" aria-label="${esc(ui?.rotLeft ?? (isHe ? 'סובב מבט שמאלה' : 'Rotate view left'))}">${ROT_LEFT_SVG}</button>
        <button type="button" class="pt-act-btn" data-pt-rot="right" title="${esc(ui?.rotRight ?? (isHe ? 'סובב מבט ימינה' : 'Rotate view right'))}" aria-label="${esc(ui?.rotRight ?? (isHe ? 'סובב מבט ימינה' : 'Rotate view right'))}">${ROT_RIGHT_SVG}</button>
      </span>
      ${mode === 'overhead' ? `
        <button type="button" class="pt-act-btn${overheadPreset === 'shoulder' ? ' is-on' : ''}" data-pt-angle="shoulder">${esc(ui?.shoulder ?? (isHe ? 'כתף' : 'Low'))}</button>
        <button type="button" class="pt-act-btn${overheadPreset === 'angled' ? ' is-on' : ''}" data-pt-angle="angled">${esc(ui?.angled ?? (isHe ? 'אלכסוני' : 'Mid'))}</button>
        <button type="button" class="pt-act-btn${overheadPreset === 'topdown' ? ' is-on' : ''}" data-pt-angle="topdown">${esc(ui?.topdown ?? (isHe ? 'ממעוף' : 'Top'))}</button>
      ` : ''}
    `;
  };

  const renderCompass = (): void => {
    if (!spec) {
      setElHidden(compass, true);
      compass.innerHTML = '';
      compassDistEl = null;
      compassAutoBtn = null;
      return;
    }
    setElHidden(compass, false);
    const isHe = baseLang(lang) === 'he';
    const ui = ptUi();
    const eff = baseLang(lang);
    const meta = PLAYTHROUGH_META[spec.id];
    const { step } = current();
    const total = spec.steps.length;
    const dress = getDressNote(playerRoleForStep(spec.id, stepIdx), era, props.has('bigdei_lavan'));

    const eraOptions = meta.availableEras.map((e) =>
      `<option value="${e}"${e === era ? ' selected' : ''}>${esc(eraLabel(e))}</option>`,
    ).join('');

    const stepLabel = completed
      ? (ui?.completeBanner ?? (isHe ? 'המסע הושלם!' : 'Journey Complete!'))
      : `${actionVerbText()} — ${actorNameText()}`;

    const modeBtn = (m: PlaythroughPlayMode, en: string, he: string, locTxt?: string) =>
      `<button type="button" class="pt-mode-btn${mode === m ? ' is-active' : ''}" data-pt-mode="${m}" aria-pressed="${mode === m}">${esc(locTxt ?? (isHe ? he : en))}</button>`;

    compass.innerHTML = `
      <div class="pt-compass-row">
        <div class="pt-compass-left">
          <span class="pt-role">${esc(roleBadgeText())}</span>
          <span class="pt-progress" dir="ltr">${stepIdx + 1}/${total}</span>
          <select class="pt-era-select" data-pt-era aria-label="${esc(ui?.chooseEra ?? (isHe ? 'בחר תקופה' : 'Choose Era'))}">${eraOptions}</select>
        </div>
        <div class="pt-compass-mid">
          ${mode !== 'story' ? `<span class="pt-compass-dist" data-pt-dist>${lastDistHtml || `${TARGET_DOT_SVG}<span>${esc(ui?.nearby ?? (isHe ? 'קרוב' : 'Nearby'))}</span>`}</span>` : ''}
          <span class="pt-compass-obj" title="${esc(stepLabel)}">${esc(stepLabel)}</span>
        </div>
        <div class="pt-compass-right">
          <div class="pt-mode-group" role="group" aria-label="${esc(ui?.playMode ?? (isHe ? 'מצב תצוגה' : 'Play Mode'))}">
            ${modeBtn('first_person', '1st Person', 'גוף ראשון', ui?.modeFp)}
            ${modeBtn('overhead', 'Overhead', 'מבט על', ui?.modeOh)}
            ${modeBtn('story', 'Story', 'סיפור', ui?.modeStory)}
          </div>
          ${mode !== 'story' && !completed ? `
            <button type="button" class="pt-mini-btn pt-auto-btn${isAutoWalking ? ' is-walking' : ''}" data-pt-autowalk>
              ${esc(isAutoWalking ? (ui?.stop ?? (isHe ? 'עצור' : 'Stop')) : (ui?.walkThere ?? (isHe ? 'הלך ליעד' : 'Walk There')))}
            </button>
          ` : ''}
          <button type="button" class="pt-mini-btn${sfxOn ? ' is-sfx-on' : ''}" data-pt-sfx aria-pressed="${sfxOn}" title="${esc(ui?.sfxTitle ?? (isHe ? 'צלילי הליכה ואינטראקציה' : 'Toggle walkthrough sounds'))}">
            ${esc(sfxOn ? (ui?.sfx ?? (isHe ? 'צליל' : 'SFX')) : (ui?.muted ?? (isHe ? 'מושתק' : 'Muted')))}
          </button>
          <button type="button" class="pt-mini-btn" data-pt-details aria-expanded="${showCompassDetails}" aria-label="${esc(ui?.detailsTitle ?? (isHe ? 'לבוש והלכה' : 'Attire & Halachah'))}" title="${esc(ui?.detailsTitle ?? (isHe ? 'לבוש והלכה' : 'Attire & Halachah'))}">${INFO_SVG}</button>
        </div>
        <button type="button" class="pt-mini-btn pt-compass-exit" data-pt-close>${esc(ui?.exit ?? (isHe ? 'סיום' : 'Exit'))}</button>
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

  const focusAction = (): void => {
    if (card.hidden || sceneKeysBlocked()) return;
    if (collapsed) {
      card.querySelector<HTMLElement>('[data-pt-toggle]')?.focus({ preventScroll: true });
      return;
    }
    const action = card.querySelector<HTMLElement>('[data-pt-advance], [data-pt-next-journey]')
      ?? card.querySelector<HTMLElement>('.mg-actions button:enabled')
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
    const inGame = active instanceof HTMLElement && gameUi !== null && gameUi.root.contains(active);
    const key = active && !inGame && card.contains(active) ? active.getAttributeNames().find(name => name.startsWith('data-pt-')) : null;
    const value = key && active?.getAttribute(key);
    const about = card.querySelector<HTMLDetailsElement>('[data-pt-about]')?.open ?? false;
    const scroll = card.scrollTop;
    const shown = drawCard();
    card.classList.toggle('is-minigame', shown !== null);
    wrap.classList.toggle('has-minigame', shown !== null);
    gameUi?.setActive(shown !== null);
    if (shown) {
      const details = card.querySelector<HTMLDetailsElement>('[data-pt-about]');
      if (details) details.open = about;
      card.scrollTop = scroll;
    }
    scheduleCardScrollCue();
    if (card.hidden) return;
    if (inGame) {
      if (card.contains(active)) active.focus({ preventScroll: true });
      else focusAction();
      return;
    }
    if (!key) return;
    const replacement = [...card.querySelectorAll<HTMLElement>('button:enabled')].find(el => el.getAttribute(key) === value);
    if (replacement) replacement.focus({ preventScroll: true });
    else focusAction();
  };

  /** Draws the card. Returns the mini-game when the card shows it. */
  const drawCard = (): MinigameUi | null => {
    if (!spec) {
      setElHidden(card, true);
      card.innerHTML = '';
      return null;
    }
    const isHe = baseLang(lang) === 'he';
    const ui = ptUi();
    const lp = locPt();
    const eff = baseLang(lang);

    card.classList.toggle('is-collapsed', collapsed);
    card.setAttribute('aria-label', isHe ? 'כרטיס מסלול חוויה' : 'Interactive playthrough card');
    const toggle = `<button type="button" class="pt-mini-btn" data-pt-toggle aria-expanded="${!collapsed}">${esc(collapsed ? (ui?.expand ?? (isHe ? 'הרחב' : 'Expand')) : (ui?.hide ?? (isHe ? 'מזער' : 'Hide')))}</button>`;

    // Completion card
    if (completed) {
      setElHidden(card, false);
      announce(completionTitleText());
      const nextIdx = (PLAYTHROUGH_SUMMARIES.findIndex((s) => s.id === spec!.id) + 1) % PLAYTHROUGH_SUMMARIES.length;
      const nextSummary = PLAYTHROUGH_SUMMARIES[nextIdx]!;
      const nextTitle = lp?.playthroughs[nextSummary.id]?.title ?? nextSummary[eff].title;
      card.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(roleBadgeText())}</span>
            <span class="pt-progress">${esc(ui?.complete ?? (isHe ? 'הושלם' : 'Complete'))}</span>
          </div>
          <div class="pt-head-btns">
            ${speakBtnHtml()}
            ${toggle}
            <button type="button" class="pt-mini-btn" data-pt-close>${esc(ui?.exit ?? (isHe ? 'סיום' : 'Exit'))}</button>
          </div>
        </div>
        <h3 class="pt-title pt-done-title">${esc(completionTitleText())}</h3>
        <p class="pt-body">${esc(completionSummaryText())}</p>
        ${badges.length ? `<div class="pt-badges">${badges.map((b) => `<span class="pt-badge">• ${esc(badgeText(b))}</span>`).join('')}</div>` : ''}
        <div class="pt-footer">
          <button type="button" class="pt-btn pt-btn-primary" data-pt-next-journey="${nextSummary.id}">
            ${esc(ui?.nextPrefix ?? (isHe ? 'המסלול הבא: ' : 'Next: '))}${esc(nextTitle)}
          </button>
          <button type="button" class="pt-btn" data-pt-replay>${esc(ui?.replay ?? (isHe ? 'שחק שוב' : 'Replay'))}</button>
        </div>
      `;
      return null;
    }

    // Non-intrusive Temple Landmark inspection card (clicking buildings/vessels while walking!)
    if (inspectedLandmark && !stationOpen && !openBystander && mode !== 'story') {
      const entry = inspectedLandmark;
      const loc = getLocalizedSource(entry.id, lang);
      setElHidden(card, false);
      announce(landmarkTitleText(entry));
      card.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(ui?.templeSurroundings ?? (isHe ? 'סביבת המקדש' : 'Temple Surroundings'))}</span>
          </div>
          <div class="pt-head-btns">
            ${speakBtnHtml()}
            ${toggle}
            <button type="button" class="pt-mini-btn" data-pt-dismiss>${esc(ui?.close ?? (isHe ? 'סגור' : 'Close'))}</button>
          </div>
        </div>
        <h3 class="pt-title">${esc(landmarkTitleText(entry))}</h3>
        <p class="pt-body">${esc(loc.summary)}</p>
        <div class="pt-fb-foot">
          <span class="pt-cite">${esc(loc.dimension ? formatHalachicMetric(loc.dimension, reading.amahStandard, { isArchaeology: entry.category === 'archaeology' }) : '')}</span>
          <button type="button" class="pt-src-link" data-pt-src="${entry.id}">${esc(ui?.fullSources ?? (isHe ? 'פתח מקורות מלאים' : 'Full Sources'))}</button>
        </div>
      `;
      return null;
    }

    // Bystander / Tactile Surroundings conversation & live directions card
    if (openBystander && !stationOpen && mode !== 'story') {
      const b = bystanderText(openBystander);
      const { sourceId } = openBystander;
      const dir = getBystanderDirection(openBystander, spec.id, stepIdx, era, lastFeet, lastStationPos, current().interaction);
      setElHidden(card, false);
      announce(b.name);
      card.innerHTML = `
        <div class="pt-head">
          <div class="pt-head-meta">
            <span class="pt-role">${esc(b.role)}</span>
          </div>
          <div class="pt-head-btns">
            ${speakBtnHtml()}
            ${toggle}
            <button type="button" class="pt-mini-btn" data-pt-dismiss>${esc(ui?.keepWalking ?? (isHe ? 'חזור להליכה' : 'Keep Walking'))}</button>
          </div>
        </div>
        <h3 class="pt-title">${esc(b.name)}</h3>
        <p class="pt-body">${esc(b.speech)}</p>
        ${b.tactileLabel && b.tactileResult ? (
          bystanderTactileDone
            ? `<div class="pt-feedback is-ok"><p class="pt-fb-text">${esc(b.tactileResult)}</p></div>`
            : `<div class="pt-footer" style="margin-bottom:8px"><button type="button" class="pt-btn pt-btn-primary" data-pt-tactile>${esc(b.tactileLabel)}</button></div>`
        ) : ''}
        ${dir ? `<p class="pt-dir-box">${esc(directionText(dir))}</p>` : ''}
        <div class="pt-fb-foot">
          <span class="pt-cite">${esc(b.citation)}</span>
          <div class="pt-head-btns">
            ${sourceId ? `<button type="button" class="pt-src-link" data-pt-src="${sourceId}">${esc(ui?.sources ?? (isHe ? 'למקורות' : 'Sources'))}</button>` : ''}
            ${dir ? `<button type="button" class="pt-btn pt-btn-primary pt-btn-sm" data-pt-follow-dir>${esc(ui?.followDir ?? (isHe ? 'צעד לפי ההכוונה' : 'Follow Directions'))}</button>` : ''}
          </div>
        </div>
      `;
      return null;
    }

    if (mode !== 'story' && !stationOpen) {
      setElHidden(card, true);
      card.innerHTML = '';
      return null;
    }

    setElHidden(card, false);
    const { step, interaction: interact } = current();
    const st = stepText(step);
    announce(st.title);
    const eraNote = step.note;
    const topics = interact.topics;
    const total = spec.steps.length;
    const canAdvance = picked?.correct === true;
    const nextBtnLabel = stepIdx + 1 < total
      ? (mode === 'story' ? (ui?.continueStory ?? (isHe ? 'המשך לשלב הבא' : 'Continue')) : (ui?.continueWalk ?? (isHe ? 'המשך ללכת לשלב הבא' : 'Continue Walking')))
      : (ui?.completeJourney ?? (isHe ? 'סיום המסע' : 'Complete Journey'));

    const withGame = stepGame() !== undefined;
    const game = !collapsed && showsGame() ? openGame() : null;
    const words = minigameText(lang).ui;
    const sourceLink = picked?.sourceId ? `<button type="button" class="pt-src-link" data-pt-src="${picked.sourceId}">${esc(ui?.sources ?? (isHe ? 'למקורות' : 'Sources'))}</button>` : '';
    const topicsHtml = topics.length && (game || !canAdvance) ? `
      <div class="pt-convo-wrap">
        ${topics.map((tp) => `<button type="button" class="pt-convo-btn" data-pt-topic="${tp.id}">• ${esc(tp.ask[eff])}</button>`).join('')}
      </div>
      ${activeTopicReply ? `
        <div class="pt-convo-reply">
          <p>${esc(activeTopicReply.reply[eff])}</p>
          ${activeTopicReply.citation ? `<span class="pt-cite">${esc(activeTopicReply.citation[eff])}</span>` : ''}
        </div>
      ` : ''}
    ` : '';
    const momentHtml = `
      <div class="pt-loc">${esc(`${st.location} · ${eraLabel(era)}`)}</div>
      <h3 class="pt-title">${esc(st.title)}</h3>
      <p class="pt-body">${esc(mode === 'story' ? st.narrative : greetingText())}</p>
      ${eraNote ? `<p class="pt-dir-box">${esc(eraNote[eff])}</p>` : ''}
      ${topicsHtml}
    `;
    const advanceHtml = canAdvance ? `
      <div class="pt-footer">
        <button type="button" class="pt-btn pt-btn-primary" data-pt-advance>${esc(nextBtnLabel)}</button>
      </div>
    ` : '';
    const gameHtml = (): string => `
      <div data-pt-game></div>
      ${canAdvance && picked ? `
        <div class="pt-lesson pt-feedback is-ok">
          <h4>${esc(words.lesson)}</h4>
          <p class="pt-fb-text"><b>${esc(choiceText(step.id, picked).label)}</b>${esc(choiceText(step.id, picked).feedback)}</p>
          <div class="pt-fb-foot"><span class="pt-cite">${esc(picked.citation[eff])}</span>${sourceLink}</div>
        </div>
      ` : ''}
      <details class="pt-about" data-pt-about>
        <summary>${esc(words.about)}</summary>
        ${momentHtml}
        ${step.id === 'pesach_acquire' ? `<ul class="pt-guide-list">${(lp?.sheepGuide ?? SHEEP_INSPECTION_GUIDE.map((g) => g[eff])).map((g) => `<li>${esc(g)}</li>`).join('')}</ul>` : ''}
      </details>
      ${advanceHtml}
    `;
    const questionHtml = (): string => `
      ${momentHtml}
      ${withGame ? `<button type="button" class="pt-btn pt-game-offer" data-pt-gameview="game">${esc(words.play)}</button>` : ''}
      <div class="pt-prompt">${esc(st.prompt)}</div>
      <div class="pt-choices">
        ${step.choices.map((c) => {
          const isPicked = picked?.id === c.id;
          const cls = isPicked ? (c.correct ? ' is-correct' : ' is-wrong') : (canAdvance && c.correct ? ' is-correct' : '');
          return `<button type="button" class="pt-choice${cls}" data-pt-choice="${c.id}" ${canAdvance && !isPicked ? 'disabled' : ''}>${esc(choiceText(step.id, c).label)}</button>`;
        }).join('')}
      </div>
      ${picked ? `
        <div class="pt-feedback ${picked.correct ? 'is-ok' : 'is-try'}">
          <p class="pt-fb-text">${esc(choiceText(step.id, picked).feedback)}</p>
          <div class="pt-fb-foot"><span class="pt-cite">${esc(picked.citation[eff])}</span>${sourceLink}</div>
        </div>
      ` : ''}
      ${advanceHtml}
    `;

    card.innerHTML = `
      <div class="pt-head">
        <div class="pt-head-meta">
          <span class="pt-role">${esc(actorNameText())}</span>
          <span class="pt-progress">${esc(ui?.stepOf(stepIdx + 1, total) ?? (isHe ? `שלב ${stepIdx + 1} מתוך ${total}` : `Step ${stepIdx + 1} / ${total}`))}</span>
        </div>
        <div class="pt-head-btns">
          ${speakBtnHtml()}
          ${toggle}
          ${mode === 'story' ? '' : `<button type="button" class="pt-mini-btn" data-pt-dismiss>${esc(ui?.keepWalking ?? (isHe ? 'חזור להליכה' : 'Keep Walking'))}</button>`}
        </div>
      </div>
      <div class="pt-bar"><i style="width:${((stepIdx + (canAdvance ? 1 : 0.2)) / total) * 100}%"></i></div>
      ${collapsed ? `<div class="pt-collapsed-title">${esc(st.title)}</div>` : game ? gameHtml() : questionHtml()}
    `;
    if (game) card.querySelector('[data-pt-game]')!.replaceWith(game.root);
    return game;
  };

  const syncWalkBodyClass = (): void => {
    const walkingPt = !!spec && mode !== 'story' && !completed;
    const modalOpen = !!spec && (completed || stationOpen || !!openBystander || !!inspectedLandmark);
    document.body.classList.toggle('has-playthrough-walk', walkingPt);
    document.body.classList.toggle('has-pt-modal', walkingPt && modalOpen);
  };

  const renderAll = (): void => {
    setElHidden(wrap, !spec);
    document.body.classList.toggle('pt-active', spec !== null);
    syncWalkBodyClass();
    renderCompass();
    renderCard();
    renderActionBar();
    renderControlsHint();
    setElHidden(interactBtn, !spec || mode === 'story' || stationOpen || completed || !nearestTarget);
    if (!spec || mode === 'story') {
      for (const el of calloutEls) el.hidden = true;
    }
  };

  const applyCurrentScene = (repositionWalker: boolean): void => {
    if (!spec) return;
    if (syncReading().layoutChanged) refreshSelection();
    const { step } = current();
    const layout = resolveStepLayout(spec.id, stepIdx, era);
    stepLayout = layout;
    routeFrom = [NaN, NaN];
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
    walkToken++;
    resetStation();
    applyCurrentScene(repositionWalker);
    lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
  };

  /** The words of the games come with the pack of the language. Until it is here the card shows English, or Hebrew in Yiddish. */
  const loadGameWords = (): void => {
    const wanted = lang;
    void ensureMinigameText(wanted).then(() => { if (spec && lang === wanted && !card.hidden) renderCard(); }, () => { /* the stand-in words stay */ });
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
    gameView = null;
    enterStep(0, true);
    syncWalkBodyClass();
    loadGameWords();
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
    walkToken++;
    resetStation();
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
    lastAnnounced = '';
    announcer.textContent = '';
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
    lastAnnounced = '';
    announcer.textContent = '';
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
    walkToken++;
    resetStation();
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
    lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
  };

  let detailOpener: HTMLElement | null = null;
  const rememberTrigger = (): void => {
    const active = document.activeElement;
    detailOpener = active instanceof HTMLElement && active !== document.body && !card.contains(active) ? active : null;
  };

  /** `byPointer`: the card was closed by a click, so Space and the arrows go back to the walker and no button takes the focus. */
  const dismissDetails = (byPointer = false): void => {
    stopSpeech();
    stationOpen = false;
    openBystander = null;
    inspectedLandmark = null;
    lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
    const back = detailOpener?.isConnected && detailOpener.getClientRects().length ? detailOpener
      : !interactBtn.hidden ? interactBtn : compass.querySelector<HTMLElement>('[data-pt-autowalk], [data-pt-close]');
    detailOpener = null;
    if (!byPointer) back?.focus({ preventScroll: true });
    else if (document.activeElement instanceof HTMLElement && wrap.contains(document.activeElement)) document.activeElement.blur();
  };

  const triggerAutoWalkToStation = (): void => {
    if (!spec || completed || mode === 'story') return;
    rememberTrigger();
    const layout = resolveStepLayout(spec.id, stepIdx, era);
    stationOpen = false;
    openBystander = null;
    inspectedLandmark = null;
    const legs = autoWalkLegs(routeToStation(layout, lastFeet[0], lastFeet[2]), Math.min(4.2, layout.interactRadius * 0.6));
    const token = ++walkToken;
    const walkLeg = (i: number): void => {
      const { points, stopRadius } = legs[i]!;
      host.startAutoWalk(points, stopRadius, () => {
        if (token !== walkToken || !spec) return;
        if (i + 1 < legs.length) { walkLeg(i + 1); return; }
        host.playSfx('interact');
        collapsed = false;
        stationOpen = true;
        lastAnnounced = '';
        announcer.textContent = '';
        renderAll();
        focusAction();
      });
    };
    walkLeg(0);
    isAutoWalking = true;
    lastAnnounced = '';
    announcer.textContent = '';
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
      lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
      focusAction();
      return;
    }
    if (chosen.kind === 'bystander' && chosen.bystander) {
      host.cancelAutoWalk();
      stationOpen = false;
      openBystander = chosen.bystander;
      bystanderTactileDone = false;
      lastAnnounced = '';
    announcer.textContent = '';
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
    lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
    focusAction();
    // The texts of the sources load with the sources drawer. Without them this card would show English, or Hebrew in Yiddish.
    const heMissing = baseLang(lang) === 'he' && !areHebrewSourcesLoaded();
    const packMissing = isExtraLang(lang) && !areLocaleSourcesLoaded(lang);
    if (heMissing || packMissing) {
      void Promise.allSettled([heMissing ? ensureHebrewSources() : null, packMissing ? ensureLocaleSources(lang) : null]).then(() => {
        if (inspectedLandmark === entry) renderCard();
      });
    }
  };

  const runQuickAction = (act: string): void => {
    if (!spec || completed) return;
    const isHe = baseLang(lang) === 'he';
    const ui = ptUi();
    if (act === 'greet') {
      host.playSfx('greet');
      host.triggerGesture('greet');
      showToast(ui?.toastGreet ?? (isHe ? 'ברכת לשלום את הסובבים אותך!' : 'You greeted nearby pilgrims & Kohanim!'));
    } else if (act === 'bow') {
      host.playSfx('bow');
      host.triggerGesture('bow');
      showToast(ui?.toastBow ?? (isHe ? 'השתחוויה במורא מקדש (מידות ב׳, ג׳)' : 'You bowed in reverence facing the Sanctuary (Middos 2:3)'));
    } else if (act === 'use_item') {
      host.playSfx(props.has('shiloach_flask') ? 'water' : 'greet');
      host.triggerGesture('use_item');
      showToast(
        props.has('lamb')
          ? (ui?.toastLamb ?? (isHe ? 'השה התמים שלך מקפץ לצדך בשמחה!' : 'Your unblemished Pesach lamb hops happily beside you!'))
          : (ui?.toastItem ?? (isHe ? 'הנפת את כלי המצווה שבידך!' : 'You raised your carried offering!')),
      );
    } else if (act === 'ask_dir') {
      host.playSfx('interact');
      const st = lastStationPos;
      if (st) {
        const { arrived, angleDeg, distM } = relativeArrow(lastFeet, lastYaw, st, reading.amahStandard, route);
        const dir = arrived
          ? (ui?.toastHere ?? (isHe ? 'כאן' : 'right here'))
          : `${dirWord(angleDeg, isHe, ui)}, ${ui?.toastDist(distM) ?? (isHe ? `כ־${distM} מ׳` : `~${distM} m away`)}`;
        showToast(ui
          ? ui.toastNext(actorNameText(), dir)
          : isHe
            ? `היעד הבא: ${current().interaction.actorName.he} (${dir}) — בחרו ״הלך ליעד״ להובלה!`
            : `Next stop: ${current().interaction.actorName.en} (${dir}) — follow the golden dots or choose Walk There!`);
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
        lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
      } else if (changed.amahChanged && inspectedLandmark) {
        renderCard();
      }
    }
    lastFeet = feetAmos;
    lastYaw = yaw;
    lastStationPos = stationPos;
    syncRoute();
    if (nearest?.info.kind === 'station') {
      const { actorName, actionVerb } = current().interaction;
      nearest = { ...nearest, info: { ...nearest.info, name: actorName, verb: actionVerb } };
    }
    nearestTarget = nearest;

    const ui = ptUi();
    if (autoWalking !== isAutoWalking) {
      isAutoWalking = autoWalking;
      if (compassAutoBtn) {
        compassAutoBtn.classList.toggle('is-walking', isAutoWalking);
        compassAutoBtn.textContent = isAutoWalking
          ? (ui?.stop ?? (baseLang(lang) === 'he' ? 'עצור' : 'Stop'))
          : (ui?.walkThere ?? (baseLang(lang) === 'he' ? 'הלך ליעד' : 'Walk There'));
      }
    }

    if (compassDistEl && stationPos && !completed && mode !== 'story') {
      const { arrived, angleDeg, distM } = relativeArrow(feetAmos, yaw, stationPos, reading.amahStandard, route);
      const isArrived = arrived || distM <= 3;
      const distKey = `${lang}:${reading.amahStandard}:${isArrived ? 'arrived' : `${angleDeg}:${distM}`}`;
      if (distKey !== lastDistKey) {
        lastDistKey = distKey;
        const unit = ui?.metersUnit ?? (baseLang(lang) === 'he' ? 'מ׳' : 'm');
        const html = isArrived
          ? `${TARGET_DOT_SVG}<span>${esc(ui?.arrived ?? (baseLang(lang) === 'he' ? 'הגעת!' : 'Arrived!'))}</span>`
          : `${navArrowSvg(angleDeg)}<span>${esc(`${distM} ${unit}`)}</span>`;
        lastDistHtml = html;
        compassDistEl.innerHTML = html;
      }
    }

    const showPill = mode !== 'story' && !stationOpen && !completed && nearest !== null;
    setElHidden(interactBtn, !showPill);
    if (showPill && nearest) {
      const { info } = nearest;
      const pillVerb = targetVerbText(info);
      const pillName = targetNameText(info);
      const pillText = ui
        ? (showTouchHints() || !ui.pressEToPrefix
          ? `• ${pillVerb} — ${pillName}`
          : `${ui.pressEToPrefix}${pillVerb} — ${pillName}`)
        : baseLang(lang) === 'he'
          ? `• ${formatInteractHe(info.verb.he, info.name.he)}`
          : (showTouchHints() ? `• ${info.verb.en} — ${info.name.en}` : `[E] ${info.verb.en} — ${info.name.en}`);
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
      const own = c.bystander && bystanderText(c.bystander);
      const reply = c.greetReplyIdx === undefined ? undefined : ptUi()?.greetReplies[c.greetReplyIdx];
      const txt = station ? greetingText() : (reply ?? (c.greetReplyIdx === undefined ? own?.ambientCallout : undefined) ?? c.text[eff]);
      const spk = station ? actorNameText() : (own?.name ?? c.speaker[eff]);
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
    for (const prop of PROPS_LAID_DOWN[spec.steps[stepIdx]!.id] ?? []) props.delete(prop);
    if (stepIdx + 1 < spec.steps.length) {
      enterStep(stepIdx + 1, mode === 'story');
    } else {
      completed = true;
      resetStation();
      recordPlaythroughCompleted(spec.id, badges);
      collapsed = false;
      stationOpen = true;
      applyCurrentScene(false);
      lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
      syncWalkBodyClass();
      host.onFinish?.();
    }
  };

  wrap.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('button');
    if (!btn || !spec) return;
    if (btn === interactBtn) return;

    if ('ptClose' in btn.dataset) { close(); return; }
    if ('ptDismiss' in btn.dataset) {
      dismissDetails(ev.detail > 0);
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

    if (btn.dataset.ptGameview) { chooseView(btn.dataset.ptGameview === 'game' ? 'game' : 'question'); return; }

    if ('ptReplay' in btn.dataset) {
      badges.length = 0;
      props.clear();
      enterStep(0, true);
      return;
    }
    if (btn.dataset.ptNextJourney) { start(btn.dataset.ptNextJourney as PlaythroughId); return; }
    if (btn.dataset.ptSrc) { host.openSource(btn.dataset.ptSrc); return; }
    if ('ptAdvance' in btn.dataset) {
      if (performance.now() - solvedAt > 450) advanceOrCompleteStep();
      return;
    }
    const choiceId = btn.dataset.ptChoice;
    if (choiceId) {
      solveCurrentStep(choiceId);
    }
  });

  const onKeyDown = (ev: KeyboardEvent): void => {
    // The first key on a tablet: the hints change from the thumb pad to the keys. The new hint gets its full time, so this
    // press does not dismiss it, however long it is held.
    const wasTouch = showTouchHints();
    const keysAreNew = noteKeyboard(ev) && wasTouch;
    if (keysAreNew && spec) {
      hintDismissed = false;
      renderControlsHint();
      renderActionBar();
    }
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
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.code) && !keysAreNew && !ev.repeat) {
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
    } else if (ev.code === 'KeyR' && mode !== 'story' && !stationOpen && !completed) {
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
    const ui = ptUi();
    const lp = locPt();
    const eff = baseLang(lang);
    const meta = PLAYTHROUGH_META[spec.id];
    const { step, interaction: interactMeta } = current();
    const st = stepText(step);
    const total = spec.steps.length;
    const availableEras = meta.availableEras.map((e) => ({ id: e, label: eraLabel(e) }));
    const distInfo = lastStationPos ? relativeArrow(lastFeet, 0, lastStationPos, undefined, route) : null;
    const distText = distInfo
      ? (distInfo.arrived || distInfo.distM <= 3 ? (ui?.arrived ?? (isHe ? 'הגעת!' : 'Arrived!')) : (ui?.vrDist(distInfo.distM) ?? (isHe ? `${distInfo.distM} מ׳ מהיעד` : `${distInfo.distM} m away`)))
      : (ui?.nearby ?? (isHe ? 'קרוב' : 'Nearby'));
    const title = locSpec()?.title ?? current().title[eff];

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
      const nextTitle = lp?.playthroughs[nextSummary.id]?.title ?? nextSummary[eff].title;
      buttons.push(
        { action: `next_journey:${nextSummary.id}`, label: `${ui?.nextPrefix ?? (isHe ? 'המסלול הבא: ' : 'Next: ')}${nextTitle}`, accent: 'gold' },
        { action: 'replay', label: ui?.replay ?? (isHe ? 'שחק שוב' : 'Replay'), accent: 'green' },
        { action: 'close', label: ui?.exit ?? (isHe ? 'סיום' : 'Exit Journey'), accent: 'red' },
      );
    } else if (openBystander && !stationOpen) {
      panelMode = 'bystander';
      const b = bystanderText(openBystander);
      const dir = getBystanderDirection(openBystander, spec.id, stepIdx, era, lastFeet, lastStationPos, current().interaction);
      heading = `${b.name} · ${b.role}`;
      body = b.speech;
      extraNote = dir ? directionText(dir) : b.citation;
      if (b.tactileResult && bystanderTactileDone) {
        feedback = { ok: true, text: b.tactileResult, citation: b.citation };
      }
      if (b.tactileLabel && !bystanderTactileDone) {
        buttons.push({ action: 'tactile', label: b.tactileLabel, accent: 'gold' });
      }
      if (dir) {
        buttons.push({ action: 'teleport_station', label: ui?.vrTeleport ?? (isHe ? 'השתגר ליעד הבא' : 'Teleport to Station'), accent: 'green' });
      }
      buttons.push({ action: 'dismiss', label: ui?.keepWalking ?? (isHe ? 'חזור להליכה' : 'Keep Walking') });
    } else if (stationOpen) {
      panelMode = 'station';
      const eraNote = step.note;
      const topics = interactMeta.topics;
      const canAdvance = picked?.correct === true;
      // The panel has no picture, so a game that is played by eye gives way to the question of the step.
      const game = !canAdvance && gameUi && showsGame() && !gameUi.game.byEye ? gameUi.game : null;

      heading = `${actorNameText()} — ${st.title}`;
      body = game ? game.goal() : mode === 'story' ? st.narrative : greetingText();
      if (activeTopicReply) extraNote = activeTopicReply.reply[eff];
      else if (game) extraNote = game.note() || undefined;
      else if (eraNote) extraNote = eraNote[eff];

      if (game) {
        const { message } = game;
        if (message) feedback = { ok: message.ok !== false, text: message.text(), citation: citeText(message, lang) || undefined };
        for (const a of game.actions()) {
          buttons.push({
            action: `mg:${a.id}`,
            label: a.row ? a.aria ?? a.label : a.label,
            active: a.look === 'on' || a.look === 'ok',
            accent: a.look === 'primary' ? 'gold' : a.look === 'ok' ? 'green' : a.look === 'bad' ? 'red' : undefined,
            disabled: a.disabled,
          });
        }
        buttons.push({ action: 'gameview:question', label: minigameText(lang).ui.question });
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
        if (stepGame() && !canAdvance && !showsGame()) buttons.push({ action: 'gameview:game', label: minigameText(lang).ui.play });
      }

      if (!canAdvance && !game) {
        for (const tp of topics.slice(0, 2)) {
          buttons.push({ action: `topic:${tp.id}`, label: tp.ask[eff], active: activeTopicReply?.ask.en === tp.ask.en });
        }
      }
      if (canAdvance) {
        buttons.push({
          action: 'advance',
          label: stepIdx + 1 < total ? (ui?.vrNextStep ?? (isHe ? 'המשך לשלב הבא' : 'Next Step')) : (ui?.completeJourney ?? (isHe ? 'סיום המסע' : 'Complete Journey')),
          accent: 'gold',
        });
      }
      buttons.push({ action: 'dismiss', label: ui?.keepWalking ?? (isHe ? 'חזור להליכה' : 'Keep Walking') });
    } else {
      panelMode = 'objective';
      heading = `${actionVerbText()} — ${actorNameText()}`;
      body = st.title;
      extraNote = nearestTarget
        ? `${ui?.vrNearby ?? (isHe ? 'קרוב ליעד: ' : 'Nearby: ')}${targetNameText(nearestTarget.info)}`
        : `${st.location} · ${distText}`;
      if (nearestTarget) {
        buttons.push({
          action: 'interact_nearest',
          label: ui
            ? `${targetVerbText(nearestTarget.info)} — ${targetNameText(nearestTarget.info)}`
            : isHe
              ? formatInteractHe(nearestTarget.info.verb.he, nearestTarget.info.name.he)
              : `${nearestTarget.info.verb.en} — ${nearestTarget.info.name.en}`,
          accent: 'gold',
        });
      }
      buttons.push(
        { action: 'open_station', label: ui?.vrOpenStation ?? (isHe ? 'דבר עם דמות השלב' : 'Open Station Dialogue'), accent: nearestTarget ? undefined : 'gold' },
        { action: 'teleport_station', label: ui?.vrTeleport ?? (isHe ? 'השתגר אל מול היעד' : 'Teleport to Station'), accent: 'green' },
        { action: 'gesture:greet', label: ui?.greet ?? (isHe ? 'ברך לשלום' : 'Greet') },
        { action: 'gesture:bow', label: ui?.bow ?? (isHe ? 'השתחווה' : 'Bow') },
        { action: 'close', label: ui?.completeJourney ?? (isHe ? 'סיום המסע' : 'Exit Journey'), accent: 'red' },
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
      stationOpen && showsGame(),
      gameUi?.revision ?? 0,
      bystanderTactileDone,
      activeTopicReply?.ask.en ?? '',
      nearestTarget?.info.id ?? '',
      completed,
    ].join('|');

    return {
      id: spec.id,
      title,
      roleBadge: roleBadgeText(),
      stepLabel: ui?.stepShort(stepIdx + 1, total) ?? (isHe ? `שלב ${stepIdx + 1}/${total}` : `Step ${stepIdx + 1}/${total}`),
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
      lastAnnounced = '';
    announcer.textContent = '';
    renderAll();
      return;
    }
    if (action === 'interact_nearest') { interact(); return; }
    if (action === 'teleport_station') {
      stationOpen = false;
      openBystander = null;
      host.teleportToStation?.();
      lastAnnounced = '';
    announcer.textContent = '';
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
    if (action.startsWith('gameview:')) { chooseView(action.slice(9) === 'game' ? 'game' : 'question'); return; }
    if (action.startsWith('mg:')) {
      // A panel in the headset has no clock to follow and no finger to hold down, so the game is played in turns.
      gameUi?.setCalm(true);
      gameUi?.act(action.slice(3));
      return;
    }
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
      if (!spec) return;
      renderAll();
      gameUi?.refresh();
      loadGameWords();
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
      dropGame();
      narrator?.dispose();
      narrator = null;
      if (cardCueRaf) window.cancelAnimationFrame(cardCueRaf);
      card.removeEventListener('scroll', syncCardScrollCue);
      window.removeEventListener('resize', scheduleCardScrollCue);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointermove', onPointerDrag);
      document.body.classList.remove('pt-active', 'has-playthrough-walk', 'has-pt-modal');
      wrap.remove();
    },
  };
}

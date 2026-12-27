/**
 * The hands-free guided tours: a picker, and a floating cinema bar that plays the tour.
 *
 * The narrator (engine/narrator.ts) sets the pace. It reads a stop chunk by chunk, and each chunk is the caption on the
 * bar. When the stop is finished the view rests for `TOUR_DWELL_MS`, and the next stop begins. With the sound off, the
 * narrator moves through the same chunks on a timer, so there is one autopilot for both.
 *
 * Loaded on demand with its own stylesheet. It never touches the scene: `GuidedTourCallbacks` does.
 */
import '../styles/guidedTour.css';
import type { InspectableKliId } from '../builders/keilimInspector';
import { TEMPLE_ERA_MAP, type EraCamera, type TempleEraId } from '../data/eras';
import {
  GUIDED_TOUR_MAP,
  GUIDED_TOURS,
  TOUR_DWELL_MS,
  formatGuidedTourText,
  guidedTourMs,
  shotForChunk,
  type GuidedTour,
  type GuidedTourId,
  type GuidedTourStop,
  type TourTextLevel,
} from '../data/guidedTours';
import { baseLang, getLocaleContent, getLocaleKedushahLevel, getLocaleMisc, getLocaleTours, localizeEraName, localizeGuidedTourTitle } from '../data/i18n';
import type { BaseLang, Lang } from '../data/i18n';
import { worldMetersToTempleAmos, type AmahStandardId } from '../data/units';
import { NARRATOR_RATES, createNarrator, formatNoVoiceNotice, getSharedNarratorPreferences, setSharedNarratorCaptions, type NarratorRate } from '../engine/narrator';
import { getKedushahZone } from './minimap';

import type { CloudTourSummary } from '../data/accountClient';

export interface GuidedTourCallbacks {
  /**
   * A stop begins. Set its era and lighting, and start its `sequence` or leave the one that is open. Do not move the
   * camera here: `onMoveCamera` follows at once, and its pose wins over the pose of a sequence.
   */
  onEnterStop(stop: GuidedTourStop, index: number, tour: GuidedTour): Promise<void> | void;
  /** Fly to a pose in amos. Called at the start of a stop, and again during it when the stop has more views. */
  onMoveCamera(camera: EraCamera): void;
  /** Open the source card. The tour is already paused. */
  onInspectSource(sourceId: string): void;
  /** Open a vessel in the Keilim Studio. The tour is already paused. Without this callback there is no button for it. */
  onInspectVessel?(vesselId: InspectableKliId): void;
  /** True while a voice is sounding. Duck the ambient and music buses. */
  onSpeakingChange?(speaking: boolean): void;
  /** The autopilot started or stopped. */
  onPlayingChange?(playing: boolean): void;
  /** The tour was closed. Leave its sequence. Not called by `dispose()`. */
  onExit?(): void;
  /** Optional cloud-saved custom tours surfaced inside the Guided Tour picker. */
  getCustomTours?(): readonly CloudTourSummary[];
  onStartCustomTour?(tourId: string): void;
  onOpenCustomBuilder?(): void;
}

/** What a VR panel needs to draw the tour. `signature` changes when the panel must be drawn again. */
export interface VRGuidedTourView {
  readonly id: GuidedTourId;
  readonly tourTitle: string;
  readonly stopTitle: string;
  readonly caption: string;
  readonly citation: string;
  readonly stopIdx: number;
  readonly totalStops: number;
  readonly playing: boolean;
  readonly readAloud: boolean;
  readonly signature: string;
}

export interface GuidedTourController {
  openPicker(): void;
  closePicker(): void;
  /** Call it inside a tap or click, because browsers allow speech only after one. */
  startTour(tourId: GuidedTourId, stopIndex?: number): void;
  /** Close the tour, its speech and the picker. Safe to call at any time. */
  stop(): void;
  play(): void;
  pause(): void;
  next(): void;
  prev(): void;
  setReadAloud(on: boolean): void;
  setLanguage(lang: Lang): void;
  setAmahStandard(id: AmahStandardId): void;
  setViewer?(position: { x: number; y: number; z: number }, yaw: number, era: TempleEraId, amahScale?: number): void;
  getVrView(): VRGuidedTourView | null;
  runVrAction(action: 'prev' | 'next' | 'toggle_play' | 'toggle_sound' | 'close'): void;
  /** A tour is on the screen, playing or paused. */
  readonly active: boolean;
  readonly playing: boolean;
  readonly pickerOpen: boolean;
  dispose(): void;
}

const LABELS = {
  en: {
    region: 'Guided tour',
    play: 'Play tour',
    pause: 'Pause tour',
    replay: 'Play the tour again',
    prev: 'Previous stop',
    next: 'Next stop',
    stops: 'Stops of the tour',
    goTo: 'Go to stop',
    readOn: 'Read aloud: On',
    readOff: 'Read aloud: Muted',
    captionsOn: 'Captions: On',
    captionsOff: 'Captions: Off',
    details: 'Details',
    subtitles: 'Subtitles',
    noVoice: 'This device has no English voice. The captions move on by themselves.',
    speed: 'Reading speed',
    style: 'Caption style',
    full: 'Standard',
    simple: 'Quick Read',
    source: 'Source',
    vessel: 'View in 3D',
    tours: 'All Tours',
    exit: 'Exit Tour',
    done: 'The tour is complete',
    pickTitle: 'Choose a guided tour',
    pickLead: 'Sit back. The tour moves by itself, and a voice reads every stop aloud.',
    close: 'Close',
    start: 'Start',
    stopCount: 'stops',
    minutes: 'min',
    simpleHint: 'Quick Read has short captions for ages 6 to 11.',
  },
  he: {
    region: 'סיור מודרך',
    play: 'הפעלת הסיור',
    pause: 'השהיית הסיור',
    replay: 'הסיור מההתחלה',
    prev: 'התחנה הקודמת',
    next: 'התחנה הבאה',
    stops: 'תחנות הסיור',
    goTo: 'מעבר לתחנה',
    readOn: 'הקראה: פועלת',
    readOff: 'הקראה: מושתקת',
    captionsOn: 'כתוביות: פועל',
    captionsOff: 'כתוביות: כבוי',
    details: 'פרטים',
    subtitles: 'כתוביות',
    noVoice: 'אין במכשיר הזה קול בעברית. הכתוביות מתקדמות מעצמן.',
    speed: 'מהירות ההקראה',
    style: 'סגנון הכתוביות',
    full: 'רגיל',
    simple: 'קריאה קלה',
    source: 'מקור',
    vessel: 'צפייה בכלי',
    tours: 'כל הסיורים',
    exit: 'יציאה מהסיור',
    done: 'הסיור הושלם',
    pickTitle: 'בחירת סיור מודרך',
    pickLead: 'אפשר לשבת בנוחות. הסיור מתקדם מעצמו, וקול מקריא כל תחנה.',
    close: 'סגירה',
    start: 'התחלה',
    stopCount: 'תחנות',
    minutes: 'דק׳',
    simpleHint: 'בקריאה קלה הכתוביות קצרות ומתאימות לגילאי 6 עד 11.',
  },
} as const satisfies Record<BaseLang, Record<string, string>>;

const svg = (path: string): string =>
  `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="${path}"/></svg>`;
const ICONS = {
  play: svg('M6 3.5v13l10.5-6.5z'),
  pause: svg('M5.5 3.5h3v13h-3zM11.5 3.5h3v13h-3z'),
  prev: svg('M4 4h2v12H4zM16 4v12L7 10z'),
  next: svg('M14 4h2v12h-2zM4 4v12l9-6z'),
  close: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" style="display:inline-block;vertical-align:middle" aria-hidden="true" focusable="false"><path d="M3.5 3.5 12.5 12.5M12.5 3.5 3.5 12.5"/></svg>',
} as const;

const LEVELS: readonly TourTextLevel[] = ['full', 'simple'];

const BAR_HTML = `
  <div class="gt-top">
    <div class="gt-meta">
      <h3 class="gt-title" data-gt="title"></h3>
      <span class="gt-loc" data-gt="loc" hidden></span>
      <span class="gt-badge" data-gt="done"></span>
      <span class="gt-cite" data-gt="cite"></span>
    </div>
    <div class="gt-ends">
      <button type="button" class="gt-btn gt-link" data-gt="source"></button>
      <button type="button" class="gt-btn gt-link" data-gt="vessel"></button>
      <button type="button" class="gt-btn" data-gt="tours"></button>
      <button type="button" class="gt-btn" data-gt="toggle"></button>
      <button type="button" class="gt-btn" data-gt="exit"></button>
    </div>
  </div>
  <p class="gt-caption" tabindex="0" data-gt="caption"></p>
  <p class="gt-no-voice" data-gt="noVoice" role="status" hidden></p>
  <div class="gt-controls">
    <div class="gt-transport">
      <button type="button" class="gt-icon" data-gt="prev">${ICONS.prev}</button>
      <button type="button" class="gt-icon gt-play" data-gt="play"></button>
      <button type="button" class="gt-icon" data-gt="next">${ICONS.next}</button>
      <div class="gt-dots" data-gt="dots" role="group"></div>
    </div>
    <div class="gt-options">
      <button type="button" class="gt-btn gt-read" data-gt="read"></button>
      <button type="button" class="gt-btn gt-captions" data-gt="captions"></button>
      <button type="button" class="gt-btn gt-rate" data-gt="rate"></button>
      <div class="gt-seg" data-gt="style" role="group">
        <button type="button" data-gt-level="full"></button>
        <button type="button" data-gt-level="simple"></button>
      </div>
    </div>
  </div>`;

const PICKER_HTML = `
  <div class="gt-dialog" role="dialog" aria-modal="true" aria-labelledby="gt-pick-title" tabindex="-1">
    <div class="gt-pick-head">
      <h2 id="gt-pick-title" data-gt="pickTitle"></h2>
      <button type="button" class="gt-btn" data-gt="pickClose"></button>
    </div>
    <p class="gt-pick-lead" data-gt="pickLead"></p>
    <div class="gt-cards" data-gt="cards"></div>
    <div class="gt-custom" data-gt="custom" hidden></div>
    <div class="gt-pick-foot">
      <div class="gt-seg" data-gt="pickStyle" role="group">
        <button type="button" data-gt-level="full"></button>
        <button type="button" data-gt-level="simple"></button>
      </div>
      <span data-gt="pickHint"></span>
    </div>
  </div>`;

/** Looks up the `data-gt` parts of a fixed piece of markup. */
const partsOf = (root: HTMLElement) => <T extends HTMLElement = HTMLElement>(name: string): T => {
  const found = root.querySelector<T>(`[data-gt="${name}"]`);
  if (!found) throw new Error(`Guided tour: no part ${name}`);
  return found;
};

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** An icon button has no text, so its name goes into the label and the tooltip. */
function setName(el: HTMLElement, name: string): void {
  el.setAttribute('aria-label', name);
  el.title = name;
}

/** `display: none` through the stylesheet, and out of the Tab order in any case. */
function setShown(el: HTMLElement, shown: boolean): void {
  el.hidden = !shown;
  el.inert = !shown;
}

const isVisible = (el: Element): boolean => el.getClientRects().length > 0;

export function createGuidedTourController(
  container: HTMLElement,
  callbacks: GuidedTourCallbacks,
  initialLang: Lang = 'en',
  initialAmahStandard: AmahStandardId = 'rav_chaim_naeh',
): GuidedTourController {
  const bar = document.createElement('section');
  bar.className = 'guided-tour-bar';
  bar.innerHTML = BAR_HTML;
  const picker = document.createElement('div');
  picker.className = 'guided-tour-picker';
  picker.innerHTML = PICKER_HTML;
  setShown(bar, false);
  setShown(picker, false);
  container.append(bar, picker);

  const ui = partsOf(bar);
  const pick = partsOf(picker);
  const dots = ui('dots');
  const cards = pick('cards');
  const customBox = pick('custom');

  let lang: Lang = initialLang;
  let amahStandard: AmahStandardId = initialAmahStandard;
  let lastLocSig = '';
  const locBadge = ui('loc');
  let level: TourTextLevel = 'full';
  let readAloud = true;
  let subtitleMode = true;
  const initialPrefs = getSharedNarratorPreferences();
  let showCaptions = initialPrefs.captions;
  let rate: NarratorRate = initialPrefs.rate;

  let tour: GuidedTour | null = null;
  let stopIdx = 0;
  let caption = '';
  /** Part of the stop that has been read, from 0 to 1. */
  let progress = 0;
  let shotIdx = -1;
  let playing = false;
  /** The narration of this stop is over. */
  let read = false;
  let dwell = 0;
  let enterToken = 0;
  /** The scene of this stop is still loading, as when the tour moves to another era. Nothing is read until it is there. */
  let entering = false;

  let pickerOpen = false;
  let resumeAfterPicker = false;
  let returnFocus: HTMLElement | null = null;
  let disposed = false;

  const narrator = createNarrator({
    onSpeakingChange(speaking) {
      callbacks.onSpeakingChange?.(speaking);
      syncLive();
    },
    onChunk(text, index, total) {
      caption = text;
      progress = index / total;
      moveToShot(index, total);
      syncProgress();
    },
    onVoicesChange: () => sync(),
  });
  narrator.setRate(rate);

  const stopNow = (): GuidedTourStop => tour!.stops[stopIdx]!;
  const isLast = (): boolean => tour !== null && stopIdx === tour.stops.length - 1;
  const finished = (): boolean => read && isLast() && !playing;

  // -------------------------------------------------------------------------
  // Drawing
  // -------------------------------------------------------------------------

  /** A screen reader announces the captions only while no voice is reading them. */
  function syncLive(): void {
    ui('caption').setAttribute('aria-live', narrator.speaking ? 'off' : 'polite');
  }

  function syncProgress(): void {
    const text = ui('caption');
    if (text.textContent !== caption) {
      text.textContent = caption;
      text.scrollTo({ top: 0, behavior: 'instant' });
    }
    const current = dots.children[stopIdx] as HTMLElement | undefined;
    current?.style.setProperty('--gt-progress', `${Math.round((read ? 1 : progress) * 100)}%`);
  }

  function tourLabels(): Record<keyof (typeof LABELS)['en'], string> {
    const base = LABELS[baseLang(lang)];
    const yi = getLocaleContent(lang)?.tourBarLabels;
    return yi ? ({ ...base, ...yi } as Record<keyof (typeof LABELS)['en'], string>) : base;
  }
  function syncLevels(root: HTMLElement): void {
    const t = tourLabels();
    for (const key of LEVELS) {
      const button = root.querySelector<HTMLButtonElement>(`[data-gt-level="${key}"]`)!;
      setText(button, t[key]);
      button.setAttribute('aria-pressed', String(level === key));
    }
    root.setAttribute('aria-label', t.style);
  }

  function sync(): void {
    if (disposed) return;
    const eff = baseLang(lang);
    const t = tourLabels();
    const dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    for (const root of [bar, picker]) {
      root.lang = lang;
      root.dir = dir;
    }
    if (pickerOpen) syncPicker();
    if (!tour) return;

    const stop = stopNow();
    const yiTour = getLocaleTours(lang)?.[tour.id];
    const yiStop = yiTour?.stops[stop.id];
    bar.setAttribute('aria-label', `${t.region}: ${yiTour?.title ?? localizeGuidedTourTitle(lang, tour.id, tour.title[eff])}`);
    setText(ui('done'), t.done);
    setShown(ui('done'), finished());
    setText(ui('title'), yiStop?.title ?? stop.title[eff]);
    setText(ui('cite'), stop.citation[eff]);
    setText(ui('source'), t.source);
    setText(ui('vessel'), t.vessel);
    setShown(ui('vessel'), Boolean(stop.vesselId && callbacks.onInspectVessel));
    setText(ui('tours'), t.tours);
    const compact = bar.classList.contains('is-compact');
    bar.classList.toggle('is-subtitle', subtitleMode && !compact);
    const hideCaptions = !showCaptions && readAloud && narrator.canSpeak(lang);
    bar.classList.toggle('is-captions-off', hideCaptions);
    setText(ui('toggle'), compact ? (getLocaleMisc(lang)?.read ?? (baseLang(lang) === 'he' ? 'קרא' : 'Read')) : (subtitleMode ? t.details : t.subtitles));
    ui('toggle').setAttribute('aria-expanded', String(!compact && !subtitleMode));
    const exitButton = ui('exit');
    const exitMode = compact ? 'icon' : 'text';
    if (exitButton.dataset.exitMode !== exitMode) {
      exitButton.dataset.exitMode = exitMode;
      if (compact) exitButton.innerHTML = ICONS.close;
      else exitButton.textContent = t.exit;
    } else if (!compact) {
      setText(exitButton, t.exit);
    }
    setName(exitButton, t.exit);

    const playButton = ui('play');
    const icon = playing ? 'pause' : 'play';
    if (playButton.dataset.icon !== icon) {
      playButton.dataset.icon = icon;
      playButton.innerHTML = ICONS[icon];
    }
    setName(playButton, playing ? t.pause : finished() ? t.replay : t.play);
    setName(ui('prev'), t.prev);
    setName(ui('next'), t.next);
    ui<HTMLButtonElement>('prev').disabled = stopIdx === 0;
    ui<HTMLButtonElement>('next').disabled = isLast();

    const readButton = ui('read');
    const activeLocStopText = level === 'full' ? yiStop?.full : yiStop?.concise;
    const activeSpokenLang: Lang = activeLocStopText ? lang : baseLang(lang);
    const noVoice = readAloud && !narrator.canSpeak(activeSpokenLang);
    const noVoiceMsg = noVoice ? formatNoVoiceNotice(lang, activeSpokenLang) : '';
    setText(readButton, readAloud ? t.readOn : t.readOff);
    readButton.setAttribute('aria-pressed', String(readAloud));
    readButton.classList.toggle('is-warn', noVoice);
    readButton.title = noVoiceMsg;
    setText(ui('noVoice'), noVoiceMsg);
    setShown(ui('noVoice'), noVoice);
    const captionsButton = ui('captions');
    setText(captionsButton, showCaptions ? t.captionsOn : t.captionsOff);
    captionsButton.setAttribute('aria-pressed', String(showCaptions));
    const rateButton = ui('rate');
    setText(rateButton, `${rate}×`);
    rateButton.dir = 'ltr';
    setName(rateButton, `${t.speed}: ${rate}×`);
    syncLevels(ui('style'));

    dots.setAttribute('aria-label', t.stops);
    while (dots.children.length > tour.stops.length) dots.lastElementChild!.remove();
    while (dots.children.length < tour.stops.length) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'gt-dot';
      dot.dataset.gtStop = String(dots.children.length);
      dots.append(dot);
    }
    tour.stops.forEach((item, i) => {
      const dot = dots.children[i] as HTMLElement;
      setName(dot, `${t.goTo} ${i + 1}: ${yiTour?.stops[item.id]?.title ?? item.title[baseLang(lang)]}`);
      dot.classList.toggle('is-past', i < stopIdx);
      if (i === stopIdx) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });
    syncLive();
    syncProgress();
  }

  function syncPicker(): void {
    const t = tourLabels();
    setText(pick('pickTitle'), t.pickTitle);
    setText(pick('pickLead'), t.pickLead);
    setText(pick('pickClose'), t.close);
    setText(pick('pickHint'), t.simpleHint);
    syncLevels(pick('pickStyle'));
    if (!cards.children.length) {
      for (const { id } of GUIDED_TOURS) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'gt-card';
        card.dataset.gtTour = id;
        card.innerHTML = '<strong></strong><span></span><small></small><em></em>';
        cards.append(card);
      }
    }
    GUIDED_TOURS.forEach((item, i) => {
      const [title, subtitle, facts, start] = cards.children[i]!.children as unknown as HTMLElement[];
      const minutes = Math.max(1, Math.round(guidedTourMs(item, lang, level, rate, amahStandard) / 60000));
      const yiItem = getLocaleTours(lang)?.[item.id];
      setText(title!, yiItem?.title ?? localizeGuidedTourTitle(lang, item.id, item.title[baseLang(lang)]));
      setText(subtitle!, yiItem?.subtitle ?? item.subtitle[baseLang(lang)]);
      setText(facts!, `${item.stops.length} ${t.stopCount} · ${minutes} ${t.minutes}`);
      setText(start!, t.start);
    });

    const customTours = callbacks.getCustomTours?.() ?? [];
    if (customTours.length > 0 || callbacks.onOpenCustomBuilder) {
      const headingText: Record<Lang, string> = {
        en: 'My Saved Tours',
        he: 'הסיורים השמורים שלי',
        yi: 'מיינע געהאַלטענע שפּאַצירן',
        fr: 'Mes visites enregistrées',
        ru: 'Мои сохранённые экскурсии',
        es: 'Mis recorridos guardados',
      };
      const buildText: Record<Lang, string> = {
        en: '+ Create Custom Tour',
        he: '+ יצירת סיור אישי',
        yi: '+ מאַכן אַן אייגענעם שפּאַציר',
        fr: '+ Créer une visite',
        ru: '+ Создать экскурсию',
        es: '+ Crear recorrido',
      };
      customBox.hidden = false;
      const nodes: Node[] = [];
      const headRow = document.createElement('div');
      headRow.className = 'gt-custom-head';
      const h3 = document.createElement('h3');
      h3.textContent = headingText[lang];
      headRow.append(h3);
      if (callbacks.onOpenCustomBuilder) {
        const createBtn = document.createElement('button');
        createBtn.type = 'button';
        createBtn.className = 'gt-btn';
        createBtn.textContent = buildText[lang];
        createBtn.onclick = () => { closePicker(); callbacks.onOpenCustomBuilder?.(); };
        headRow.append(createBtn);
      }
      nodes.push(headRow);
      if (customTours.length > 0) {
        const grid = document.createElement('div');
        grid.className = 'gt-cards';
        for (const ct of customTours) {
          const card = document.createElement('button');
          card.type = 'button';
          card.className = 'gt-card';
          const titleEl = document.createElement('strong');
          titleEl.textContent = baseLang(lang) === 'he' && ct.title.he ? ct.title.he : ct.title.en;
          const descEl = document.createElement('span');
          descEl.textContent = ct.description ? (baseLang(lang) === 'he' && ct.description.he ? ct.description.he : ct.description.en) : '';
          const factEl = document.createElement('small');
          factEl.textContent = `${ct.stopCount} ${t.stopCount}`;
          const startEl = document.createElement('em');
          startEl.textContent = t.start;
          card.append(titleEl, descEl, factEl, startEl);
          card.onclick = () => { closePicker(); callbacks.onStartCustomTour?.(ct.id); };
          grid.append(card);
        }
        nodes.push(grid);
      }
      customBox.replaceChildren(...nodes);
    } else {
      customBox.hidden = true;
      customBox.replaceChildren();
    }
  }

  // -------------------------------------------------------------------------
  // Autopilot
  // -------------------------------------------------------------------------

  function moveToShot(index: number, total: number): void {
    if (!tour) return;
    const { shots } = stopNow();
    const wanted = shotForChunk(shots, index, total);
    if (wanted === shotIdx) return;
    shotIdx = wanted;
    callbacks.onMoveCamera(shots[wanted]!.camera);
  }

  const setPlaying = (next: boolean): void => {
    if (playing === next) return;
    playing = next;
    callbacks.onPlayingChange?.(next);
  };

  const clearDwell = (): void => {
    window.clearTimeout(dwell);
    dwell = 0;
  };

  const rest = (): void => {
    clearDwell();
    dwell = window.setTimeout(() => {
      if (!tour || !playing) return;
      if (isLast()) {
        setPlaying(false);
        sync();
      } else enterStop(stopIdx + 1);
    }, TOUR_DWELL_MS);
  };

  /** Read the present stop from its beginning. While the tour is paused this only shows the first caption. */
  const narrate = (): void => {
    if (entering) return;
    clearDwell();
    read = false;
    progress = 0;
    if (playing) narrator.resume();
    else narrator.pause();
    const curStop = stopNow();
    const yiStop = getLocaleTours(lang)?.[tour?.id ?? '']?.stops[curStop.id];
    const locStopText = level === 'full' ? yiStop?.full : yiStop?.concise;
    const stopText = locStopText ?? curStop[level][baseLang(lang)];
    const spokenLang: Lang = locStopText ? lang : baseLang(lang);
    narrator.speak(formatGuidedTourText(stopText, spokenLang, amahStandard), spokenLang, () => {
      read = true;
      syncProgress();
      rest();
    });
  };

  function enterStop(index: number, revealBar = false): void {
    if (!tour) return;
    const token = ++enterToken;
    clearDwell();
    entering = false;
    stopIdx = Math.max(0, Math.min(tour.stops.length - 1, index));
    shotIdx = -1;
    const finish = (): void => {
      // The app may have closed the tour or moved on to another stop while switching eras.
      if (token !== enterToken || !tour || disposed) return;
      entering = false;
      if (revealBar) {
        document.body.classList.add('guided-tour-active');
        setShown(bar, true);
      }
      narrate();
      sync();
    };
    const pending = callbacks.onEnterStop(stopNow(), stopIdx, tour);
    if (pending && typeof pending.then === 'function') {
      // Silence the stop before this one. Its last words would move the camera of this stop, and then skip it.
      entering = true;
      narrator.stop();
      caption = '';
      progress = 0;
      read = false;
      sync();
      void pending.then(finish, (error: unknown) => {
        console.error('Guided tour stop failed:', error);
        finish();
      });
      return;
    }
    finish();
  }

  const play = (): void => {
    if (!tour || playing) return;
    const again = finished();
    setPlaying(true);
    if (again) enterStop(0);
    else {
      if (read) rest();
      narrator.resume();
      sync();
    }
  };

  const pause = (): void => {
    if (!tour || !playing) return;
    setPlaying(false);
    clearDwell();
    narrator.pause();
    sync();
  };

  const goTo = (index: number): void => {
    if (tour && index >= 0 && index < tour.stops.length) enterStop(index);
  };

  const startTour = (tourId: GuidedTourId, stopIndex = 0): void => {
    if (disposed) return;
    resumeAfterPicker = false;
    closePicker();
    clearDwell();
    const sharedPrefs = getSharedNarratorPreferences();
    showCaptions = sharedPrefs.captions;
    rate = sharedPrefs.rate;
    narrator.setRate(rate);
    tour = GUIDED_TOUR_MAP[tourId];
    setPlaying(true);
    enterStop(stopIndex, true);
  };

  const stop = (): void => {
    resumeAfterPicker = false;
    closePicker();
    if (!tour) return;
    enterToken++;
    entering = false;
    clearDwell();
    narrator.stop();
    tour = null;
    caption = '';
    read = false;
    setPlaying(false);
    document.body.classList.remove('guided-tour-active');
    setShown(bar, false);
    callbacks.onExit?.();
  };

  const setLevel = (next: TourTextLevel): void => {
    if (level === next) return;
    level = next;
    if (tour) narrate();
    sync();
  };

  const setReadAloud = (on: boolean): void => {
    if (readAloud === on) return;
    readAloud = on;
    narrator.setMuted(!on);
    sync();
  };

  const setRate = (next: NarratorRate): void => {
    rate = next;
    narrator.setRate(next);
    sync();
  };

  // -------------------------------------------------------------------------
  // Picker
  // -------------------------------------------------------------------------

  function openPicker(): void {
    if (disposed || pickerOpen) return;
    const active = document.activeElement;
    returnFocus = active instanceof HTMLElement && active !== document.body ? active : null;
    resumeAfterPicker = playing;
    pause();
    pickerOpen = true;
    setShown(picker, true);
    sync();
    (cards.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
  }

  function closePicker(): void {
    if (!pickerOpen) return;
    pickerOpen = false;
    setShown(picker, false);
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    if (resumeAfterPicker) play();
    resumeAfterPicker = false;
  }

  // -------------------------------------------------------------------------
  // Input
  // -------------------------------------------------------------------------

  const onBarClick = (event: MouseEvent): void => {
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button');
    if (!button || !tour) return;
    const { gt, gtStop, gtLevel } = button.dataset;
    if (gtStop !== undefined) goTo(Number(gtStop));
    else if (gtLevel) setLevel(gtLevel as TourTextLevel);
    else if (gt === 'toggle') {
      if (bar.classList.contains('is-compact')) {
        bar.classList.remove('is-compact');
        subtitleMode = false;
      } else {
        subtitleMode = !subtitleMode;
      }
      sync();
    } else if (gt === 'captions') {
      showCaptions = !showCaptions;
      setSharedNarratorCaptions(showCaptions);
      sync();
    } else if (gt === 'play') (playing ? pause : play)();
    else if (gt === 'prev') goTo(stopIdx - 1);
    else if (gt === 'next') goTo(stopIdx + 1);
    else if (gt === 'read') setReadAloud(!readAloud);
    else if (gt === 'rate') setRate(NARRATOR_RATES[(NARRATOR_RATES.indexOf(rate) + 1) % NARRATOR_RATES.length]!);
    else if (gt === 'tours') openPicker();
    else if (gt === 'exit') stop();
    else if (gt === 'source') {
      pause();
      callbacks.onInspectSource(stopNow().sourceId);
    } else if (gt === 'vessel') {
      const { vesselId } = stopNow();
      pause();
      if (vesselId) callbacks.onInspectVessel?.(vesselId);
    }
  };

  const onPickerClick = (event: MouseEvent): void => {
    if (event.target === picker) {
      closePicker();
      return;
    }
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button');
    if (!button) return;
    const { gt, gtTour, gtLevel } = button.dataset;
    if (gtTour) startTour(gtTour as GuidedTourId);
    else if (gtLevel) setLevel(gtLevel as TourTextLevel);
    else if (gt === 'pickClose') closePicker();
  };

  /** Something above the bar has the keyboard: the studio, a drawer, or another dialog. */
  const isCovered = (): boolean =>
    document.body.classList.contains('keilim-studio-active')
    || document.querySelector('.hud.has-drawer, .hud.has-more') !== null
    || [...document.querySelectorAll('[aria-modal="true"]')].some((el) => !picker.contains(el) && isVisible(el));

  const trapTab = (event: KeyboardEvent): void => {
    const buttons = [...picker.querySelectorAll<HTMLElement>('button')].filter(isVisible);
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    const outside = !picker.contains(active);
    if (event.shiftKey ? active === first || outside : active === last || outside) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus({ preventScroll: true });
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (pickerOpen) {
      // The film and the HUD must not see the keys of the dialog. Enter and Space still press its buttons.
      event.stopImmediatePropagation();
      if (event.code === 'Escape') {
        event.preventDefault();
        closePicker();
      } else if (event.code === 'Tab') trapTab(event);
      return;
    }
    if (!tour || isCovered()) return;
    const target = event.target as Element | null;
    if (target?.closest?.('input, select, textarea, [contenteditable="true"]')) return;
    if (event.code === 'Space') {
      if (target?.closest?.('button, summary, a')) return;
      (playing ? pause : play)();
    } else if (event.code === 'ArrowRight' || event.code === 'ArrowLeft') {
      // On foot the arrows belong to the walker.
      if (document.querySelector('.hud.is-walking')) return;
      const rtl = document.documentElement.dir === 'rtl';
      const advance = rtl ? event.code === 'ArrowLeft' : event.code === 'ArrowRight';
      goTo(stopIdx + (advance ? 1 : -1));
    } else if (event.code === 'Escape') stop();
    else return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  bar.addEventListener('click', onBarClick);
  picker.addEventListener('click', onPickerClick);
  window.addEventListener('keydown', onKeyDown, true);
  sync();

  return {
    openPicker,
    closePicker,
    startTour,
    stop,
    play,
    pause,
    next: () => goTo(stopIdx + 1),
    prev: () => goTo(stopIdx - 1),
    setReadAloud,
    setLanguage(next) {
      if (lang === next) return;
      lang = next;
      if (tour) narrate();
      sync();
    },
    setAmahStandard(next) {
      if (amahStandard === next) return;
      amahStandard = next;
      if (tour) narrate();
      sync();
    },
    setViewer(position, yaw, era, amahScale = 1) {
      if (!tour || disposed) return;
      const [xAmos, yAmos, zAmos] = worldMetersToTempleAmos(position.x, position.y, position.z, amahScale);
      const zone = getKedushahZone(xAmos, zAmos, era, yAmos);
      const deg = (((-yaw * 180) / Math.PI) % 360 + 360) % 360;
      const dirIdx = Math.round(deg / 45) % 8;
      const COMPASS_EN = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;
      const yiMisc = getLocaleMisc(lang);
      const COMPASS_HE = yiMisc?.compass ?? ['צפון', 'צפון־מזרח', 'מזרח', 'דרום־מזרח', 'דרום', 'דרום־מערב', 'מערב', 'צפון־מערב'] as const;
      const sig = `${lang}|${era}|${zone.id}|${dirIdx}`;
      if (sig === lastLocSig) return;
      lastLocSig = sig;
      const eff = baseLang(lang);
      const eraName = localizeEraName(lang, TEMPLE_ERA_MAP[era]);
      const dir = eff === 'he' ? COMPASS_HE[dirIdx]! : COMPASS_EN[dirIdx]!;
      const yiZone = getLocaleKedushahLevel(lang, zone.id);
      const zoneName = yiZone?.name ?? zone[eff].name;
      const label = eff === 'he'
        ? `${zoneName} · ${eraName} · ${yiMisc?.facing ?? 'מבט'} ${dir}`
        : `${zoneName} · ${eraName} · Facing ${dir}`;
      setText(locBadge, label);
      locBadge.title = yiZone?.rule ?? zone[eff].entryRule;
      locBadge.hidden = false;
    },
    getVrView() {
      if (!tour) return null;
      const item = stopNow();
      const yiTour = getLocaleTours(lang)?.[tour.id];
      return {
        id: tour.id,
        tourTitle: yiTour?.title ?? localizeGuidedTourTitle(lang, tour.id, tour.title[baseLang(lang)]),
        stopTitle: yiTour?.stops[item.id]?.title ?? item.title[baseLang(lang)],
        caption,
        citation: item.citation[baseLang(lang)],
        stopIdx,
        totalStops: tour.stops.length,
        playing,
        readAloud,
        signature: `${tour.id}|${stopIdx}|${caption}|${playing}|${readAloud}|${lang}|${amahStandard}`,
      };
    },
    runVrAction(action) {
      if (action === 'prev') goTo(stopIdx - 1);
      else if (action === 'next') goTo(stopIdx + 1);
      else if (action === 'toggle_play') (playing ? pause : play)();
      else if (action === 'toggle_sound') setReadAloud(!readAloud);
      else stop();
    },
    get active() { return tour !== null; },
    get playing() { return playing; },
    get pickerOpen() { return pickerOpen; },
    dispose() {
      if (disposed) return;
      disposed = true;
      enterToken++;
      clearDwell();
      tour = null;
      playing = false;
      pickerOpen = false;
      narrator.dispose();
      window.removeEventListener('keydown', onKeyDown, true);
      document.body.classList.remove('guided-tour-active');
      bar.remove();
      picker.remove();
    },
  };
}

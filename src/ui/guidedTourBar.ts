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
  DOCUMENTARY_MOVIES,
  GUIDED_TOURS,
  TOUR_DWELL_MS,
  formatGuidedTourText,
  getTourOrMovie,
  guidedTourMs,
  isDocumentaryMovieId,
  shotForChunk,
  type DocumentaryMovieId,
  type GuidedTour,
  type GuidedTourOrMovieId,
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
  readonly id: GuidedTourOrMovieId;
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
  startTour(tourId: GuidedTourOrMovieId, stopIndex?: number): void;
  /** Launch one of the three curated continuous documentary films directly in Cinema Mode. */
  startMovie(movieId?: DocumentaryMovieId): void;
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
  /** A tour or documentary movie is on the screen, playing or paused. */
  readonly active: boolean;
  /** True when a documentary film is playing in Cinema Mode. */
  readonly movieMode: boolean;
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

const MOVIE_CHROME: Record<Lang, {
  readonly region: string;
  readonly films: string;
  readonly filmsMenu: string;
  readonly moviesHeading: string;
  readonly toursHeading: string;
  readonly watchFilm: string;
  readonly chapter: string;
  readonly chapters: string;
  readonly prevChapter: string;
  readonly nextChapter: string;
  readonly subtitlesOn: string;
  readonly subtitlesOff: string;
  readonly soundOn: string;
  readonly soundOff: string;
  readonly exitMovie: string;
  readonly frameShow: string;
  readonly frameHide: string;
  readonly pickHintClick: string;
  readonly pickHintTap: string;
}> = {
  en: {
    region: 'Documentary Cinema',
    films: 'Films',
    filmsMenu: 'Choose documentary film',
    moviesHeading: 'Watch the Movie · Continuous Documentaries',
    toursHeading: 'Guided Study Tours',
    watchFilm: 'Watch Film',
    chapter: 'Chapter',
    chapters: 'chapters',
    prevChapter: 'Previous chapter',
    nextChapter: 'Next chapter',
    subtitlesOn: 'Subtitles',
    subtitlesOff: 'Subtitles Off',
    soundOn: 'Sound On',
    soundOff: 'Sound Off',
    exitMovie: 'Exit Movie',
    frameShow: 'Cinema Frame',
    frameHide: 'Full View',
    pickHintClick: 'Click any film or tour to begin.',
    pickHintTap: 'Tap any film or tour to begin.',
  },
  he: {
    region: 'הקרנת סרט תיעודי',
    films: 'סרטים',
    filmsMenu: 'בחירת סרט תיעודי',
    moviesHeading: 'צפייה בסרט · סרטים תיעודיים רציפים',
    toursHeading: 'סיורים מודרכים ללימוד',
    watchFilm: 'צפייה בסרט',
    chapter: 'פרק',
    chapters: 'פרקים',
    prevChapter: 'הפרק הקודם',
    nextChapter: 'הפרק הבא',
    subtitlesOn: 'כתוביות',
    subtitlesOff: 'ללא כתוביות',
    soundOn: 'קול פועל',
    soundOff: 'קול מושתק',
    exitMovie: 'יציאה מהסרט',
    frameShow: 'מסגרת קולנוע',
    frameHide: 'מסך מלא',
    pickHintClick: 'לחצו על סרט או סיור להתחלה.',
    pickHintTap: 'הקישו על סרט או סיור להתחלה.',
  },
  yi: {
    region: 'דאָקומענטאַר־פילם',
    films: 'פילמען',
    filmsMenu: 'אויסקלייבן אַ דאָקומענטאַר־פילם',
    moviesHeading: 'קוקן דעם פילם · צוזאַמענהענגיגע דאָקומענטאַרן',
    toursHeading: 'געפירטע לערן־שפּאַצירן',
    watchFilm: 'קוקן פילם',
    chapter: 'קאַפּיטל',
    chapters: 'קאַפּיטלען',
    prevChapter: 'פאָריגער קאַפּיטל',
    nextChapter: 'קומענדיגער קאַפּיטל',
    subtitlesOn: 'אונטערטיטלען',
    subtitlesOff: 'אָן אונטערטיטלען',
    soundOn: 'קול אָן',
    soundOff: 'קול אויס',
    exitMovie: 'אַרויסגיין פון פילם',
    frameShow: 'קינאָ־ראַם',
    frameHide: 'גאַנצער עקראַן',
    pickHintClick: 'קליקט אויף יעדן פילם אָדער שפּאַציר אָנצוהייבן.',
    pickHintTap: 'טאַפּט אויף יעדן פילם אָדער שפּאַציר אָנצוהייבן.',
  },
  fr: {
    region: 'Cinéma documentaire',
    films: 'Films',
    filmsMenu: 'Choisir un film documentaire',
    moviesHeading: 'Regarder le film · Documentaires continus',
    toursHeading: 'Visites guidées d’étude',
    watchFilm: 'Lancer le film',
    chapter: 'Chapitre',
    chapters: 'chapitres',
    prevChapter: 'Chapitre précédent',
    nextChapter: 'Chapitre suivant',
    subtitlesOn: 'Sous-titres',
    subtitlesOff: 'Sous-titres désactivés',
    soundOn: 'Son activé',
    soundOff: 'Son coupé',
    exitMovie: 'Quitter le film',
    frameShow: 'Cadre cinéma',
    frameHide: 'Plein écran',
    pickHintClick: 'Cliquez sur un film ou une visite pour commencer.',
    pickHintTap: 'Touchez un film ou une visite pour commencer.',
  },
  ru: {
    region: 'Документальное кино',
    films: 'Фильмы',
    filmsMenu: 'Выбрать документальный фильм',
    moviesHeading: 'Смотреть фильм · Непрерывные документальные фильмы',
    toursHeading: 'Учебные экскурсии',
    watchFilm: 'Смотреть фильм',
    chapter: 'Глава',
    chapters: 'глав',
    prevChapter: 'Предыдущая глава',
    nextChapter: 'Следующая глава',
    subtitlesOn: 'Субтитры',
    subtitlesOff: 'Без субтитров',
    soundOn: 'Звук вкл.',
    soundOff: 'Звук выкл.',
    exitMovie: 'Выйти из фильма',
    frameShow: 'Кинорамка',
    frameHide: 'Полный вид',
    pickHintClick: 'Нажмите на любой фильм или экскурсию, чтобы начать.',
    pickHintTap: 'Коснитесь любого фильма или экскурсии, чтобы начать.',
  },
  es: {
    region: 'Cine documental',
    films: 'Películas',
    filmsMenu: 'Elegir película documental',
    moviesHeading: 'Ver la película · Documentales continuos',
    toursHeading: 'Recorridos guiados de estudio',
    watchFilm: 'Ver película',
    chapter: 'Capítulo',
    chapters: 'capítulos',
    prevChapter: 'Capítulo anterior',
    nextChapter: 'Capítulo siguiente',
    subtitlesOn: 'Subtítulos',
    subtitlesOff: 'Sin subtítulos',
    soundOn: 'Sonido activado',
    soundOff: 'Sonido silenciado',
    exitMovie: 'Salir de la película',
    frameShow: 'Marco de cine',
    frameHide: 'Vista completa',
    pickHintClick: 'Haga clic en cualquier película o recorrido para comenzar.',
    pickHintTap: 'Toque cualquier película o recorrido para comenzar.',
  },
};

const formatChapters = (lang: Lang, count: number): string => {
  if (lang === 'ru') {
    const mod10 = count % 10;
    const mod100 = count % 100;
    const unit = mod10 === 1 && mod100 !== 11 ? 'глава'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'главы'
        : 'глав';
    return `${count} ${unit}`;
  }
  return `${count} ${MOVIE_CHROME[lang].chapters}`;
};

const isCoarsePointer = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;

const isReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const svg = (path: string): string =>
  `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path fill="currentColor" d="${path}"/></svg>`;
const ICONS = {
  play: svg('M6 3.5v13l10.5-6.5z'),
  pause: svg('M5.5 3.5h3v13h-3zM11.5 3.5h3v13h-3z'),
  prev: svg('M4 4h2v12H4zM16 4v12L7 10z'),
  next: svg('M14 4h2v12h-2zM4 4v12l9-6z'),
  film: '<svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2" y="3.5" width="14" height="11" rx="1.6"/><path d="M5.5 3.5v11M12.5 3.5v11M2 7h3.5M12.5 7H16M2 11h3.5M12.5 11H16"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m3.5 8.5 3 3 6-6.5"/></svg>',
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
      <button type="button" class="gt-btn gt-films-btn" data-gt="films" aria-haspopup="menu" aria-expanded="false" hidden></button>
      <button type="button" class="gt-btn gt-frame-btn" data-gt="frame" aria-pressed="true" hidden></button>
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
    <div class="gt-section-head" data-gt="moviesHeading"></div>
    <div class="gt-cards gt-movie-cards" data-gt="movieCards"></div>
    <div class="gt-section-head" data-gt="toursHeading"></div>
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

const CHAPTER_CARD_HTML = `
  <div class="gt-chapter-card-inner">
    <p class="gt-chapter-eyebrow" data-gt="chapterEyebrow"></p>
    <h2 class="gt-chapter-title" data-gt="chapterTitle"></h2>
    <div class="gt-chapter-rule" aria-hidden="true"></div>
    <p class="gt-chapter-cite" data-gt="chapterCite"></p>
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
  const letterboxTop = document.createElement('div');
  letterboxTop.className = 'gt-letterbox gt-letterbox-top';
  letterboxTop.setAttribute('aria-hidden', 'true');
  const letterboxBottom = document.createElement('div');
  letterboxBottom.className = 'gt-letterbox gt-letterbox-bottom';
  letterboxBottom.setAttribute('aria-hidden', 'true');
  const chapterCard = document.createElement('div');
  chapterCard.className = 'gt-chapter-card';
  chapterCard.setAttribute('aria-hidden', 'true');
  chapterCard.innerHTML = CHAPTER_CARD_HTML;
  const filmMenu = document.createElement('div');
  filmMenu.className = 'gt-film-menu';
  filmMenu.dataset.gt = 'filmMenu';
  filmMenu.setAttribute('role', 'menu');
  setShown(bar, false);
  setShown(filmMenu, false);
  setShown(picker, false);
  setShown(letterboxTop, false);
  setShown(letterboxBottom, false);
  setShown(chapterCard, false);
  container.append(letterboxTop, letterboxBottom, chapterCard, bar, filmMenu, picker);

  const ui = partsOf(bar);
  const pick = partsOf(picker);
  const cardUi = partsOf(chapterCard);
  const dots = ui('dots');
  const movieCards = pick('movieCards');
  const cards = pick('cards');
  const customBox = pick('custom');

  let lang: Lang = initialLang;
  let lastLocToursLoaded = Boolean(getLocaleTours(initialLang));
  let amahStandard: AmahStandardId = initialAmahStandard;
  let lastLocSig = '';
  const locBadge = ui('loc');
  let level: TourTextLevel = 'full';
  let readAloud = true;
  let subtitleMode = true;
  let letterboxEnabled = true;
  let filmMenuOpen = false;
  let lastFilmMenuSig = '';
  let chapterCardTimer = 0;
  let idleFadeTimer = 0;
  let movieReturnFocus: HTMLElement | null = null;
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
  const isMovie = (): boolean => tour !== null && tour.kind === 'movie';
  const isLast = (): boolean => tour !== null && stopIdx === tour.stops.length - 1;
  const finished = (): boolean => read && isLast() && !playing;

  const clearChapterCard = (): void => {
    window.clearTimeout(chapterCardTimer);
    chapterCardTimer = 0;
    chapterCard.classList.remove('is-showing');
    setShown(chapterCard, false);
  };

  const clearIdleFade = (): void => {
    window.clearTimeout(idleFadeTimer);
    idleFadeTimer = 0;
    bar.classList.remove('is-cinema-idle');
  };

  const scheduleIdleFade = (): void => {
    clearIdleFade();
    if (!isMovie() || !playing || filmMenuOpen || pickerOpen || isReducedMotion() || disposed) return;
    idleFadeTimer = window.setTimeout(() => {
      if (!isMovie() || !playing || filmMenuOpen || pickerOpen || isCovered() || disposed) return;
      if (bar.contains(document.activeElement) || filmMenu.contains(document.activeElement)) return;
      bar.classList.add('is-cinema-idle');
    }, 4200);
  };

  const wakeCinemaChrome = (): void => {
    if (!isMovie() || disposed) return;
    bar.classList.remove('is-cinema-idle');
    scheduleIdleFade();
  };

  const showChapterCard = (): void => {
    clearChapterCard();
    if (!tour || !isMovie() || disposed) return;
    const stop = stopNow();
    const eff = baseLang(lang);
    const mc = MOVIE_CHROME[lang];
    const locTour = getLocaleTours(lang)?.[tour.id];
    const locStop = locTour?.stops[stop.id];
    const filmTitle = locTour?.title ?? tour.title[eff];
    const ratio = `<span dir="ltr">${stopIdx + 1}/${tour.stops.length}</span>`;
    cardUi('chapterEyebrow').innerHTML = `${mc.chapter} ${ratio} · ${filmTitle.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]!))}`;
    setText(cardUi('chapterTitle'), locStop?.title ?? stop.title[eff]);
    setText(cardUi('chapterCite'), stop.citation[eff]);
    const dir = eff === 'he' ? 'rtl' : 'ltr';
    chapterCard.lang = lang;
    chapterCard.dir = dir;
    setShown(chapterCard, true);
    chapterCard.classList.add('is-showing');
    chapterCardTimer = window.setTimeout(() => {
      chapterCard.classList.remove('is-showing');
      chapterCardTimer = window.setTimeout(() => {
        if (!chapterCard.classList.contains('is-showing')) setShown(chapterCard, false);
      }, isReducedMotion() ? 0 : 420);
    }, 3600);
  };

  const movieFacts = (movie: GuidedTour): string => {
    const minutes = Math.max(1, Math.round(guidedTourMs(movie, lang, level, rate, amahStandard) / 60000));
    return `${minutes} ${tourLabels().minutes} · ${formatChapters(lang, movie.stops.length)}`;
  };

  const positionFilmMenu = (): void => {
    if (!filmMenuOpen || disposed) return;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const barRect = bar.getBoundingClientRect();
    const spaceAbove = barRect.top - 16;
    if (spaceAbove >= 230) {
      filmMenu.style.top = '';
      filmMenu.style.bottom = `${Math.max(12, Math.round(vh - barRect.top + 8))}px`;
      filmMenu.style.maxHeight = `${Math.max(180, Math.round(spaceAbove))}px`;
    } else {
      // Short landscape phones (e.g., 844×390): anchor cleanly from top so all 4 items stay unclipped & tappable.
      filmMenu.style.top = 'max(8px, env(safe-area-inset-top, 8px))';
      filmMenu.style.bottom = '';
      filmMenu.style.maxHeight = `${Math.max(180, Math.round(vh - 16))}px`;
    }
  };

  const syncFilmMenu = (force = false): void => {
    const sig = `${lang}|${Boolean(getLocaleTours(lang))}|${level}|${rate}|${amahStandard}|${tour?.id ?? ''}`;
    if (!force && sig === lastFilmMenuSig) {
      if (filmMenuOpen) positionFilmMenu();
      return;
    }
    lastFilmMenuSig = sig;
    const prevFocusIdx = filmMenuOpen ? [...filmMenu.children].indexOf(document.activeElement as Element) : -1;
    const mc = MOVIE_CHROME[lang];
    const eff = baseLang(lang);
    filmMenu.setAttribute('aria-label', mc.filmsMenu);
    const items: HTMLElement[] = [];
    for (const movie of DOCUMENTARY_MOVIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gt-film-item';
      btn.setAttribute('role', 'menuitemradio');
      btn.dataset.gtFilm = movie.id;
      const active = tour?.id === movie.id;
      btn.setAttribute('aria-checked', String(active));
      const locMovie = getLocaleTours(lang)?.[movie.id];
      const titleSpan = document.createElement('span');
      titleSpan.className = 'gt-film-item-title';
      titleSpan.textContent = locMovie?.title ?? movie.title[eff];
      const metaSpan = document.createElement('small');
      metaSpan.className = 'gt-film-item-meta';
      metaSpan.textContent = movieFacts(movie);
      const checkSpan = document.createElement('span');
      checkSpan.className = 'gt-film-item-check';
      checkSpan.setAttribute('aria-hidden', 'true');
      checkSpan.innerHTML = active ? ICONS.check : '';
      const textWrap = document.createElement('span');
      textWrap.className = 'gt-film-item-text';
      textWrap.append(titleSpan, metaSpan);
      btn.append(textWrap, checkSpan);
      items.push(btn);
    }
    const allToursBtn = document.createElement('button');
    allToursBtn.type = 'button';
    allToursBtn.className = 'gt-film-item gt-film-item-all';
    allToursBtn.setAttribute('role', 'menuitem');
    allToursBtn.dataset.gt = 'allTours';
    allToursBtn.textContent = `${tourLabels().tours}`;
    items.push(allToursBtn);
    filmMenu.replaceChildren(...items);
    if (filmMenuOpen) {
      positionFilmMenu();
      if (prevFocusIdx >= 0) (filmMenu.children[prevFocusIdx] as HTMLElement | undefined)?.focus({ preventScroll: true });
    }
  };

  const setFilmMenuOpen = (open: boolean, restoreFocus = false): void => {
    if (filmMenuOpen === open) return;
    filmMenuOpen = open;
    ui('films').setAttribute('aria-expanded', String(open));
    setShown(filmMenu, open);
    if (open) {
      clearIdleFade();
      syncFilmMenu();
      positionFilmMenu();
      (filmMenu.querySelector<HTMLElement>('[aria-checked="true"]') ?? filmMenu.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
    } else {
      if (restoreFocus) ui('films').focus({ preventScroll: true });
      scheduleIdleFade();
    }
  };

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
    const mc = MOVIE_CHROME[lang];
    const movie = isMovie();
    const dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    for (const root of [bar, picker, chapterCard, filmMenu]) {
      root.lang = lang;
      root.dir = dir;
    }
    document.body.classList.toggle('movie-cinema-active', movie);
    bar.classList.toggle('is-movie-mode', movie);
    setShown(letterboxTop, movie && letterboxEnabled);
    setShown(letterboxBottom, movie && letterboxEnabled);
    if (pickerOpen) syncPicker();
    if (!tour) return;

    const stop = stopNow();
    const yiTour = getLocaleTours(lang)?.[tour.id];
    const yiStop = yiTour?.stops[stop.id];
    bar.setAttribute('aria-label', `${movie ? mc.region : t.region}: ${yiTour?.title ?? localizeGuidedTourTitle(lang, tour.id, tour.title[eff])}`);
    setText(ui('done'), t.done);
    setShown(ui('done'), finished());
    setText(ui('title'), yiStop?.title ?? stop.title[eff]);
    setText(ui('cite'), stop.citation[eff]);
    setText(ui('source'), t.source);
    setText(ui('vessel'), t.vessel);
    setShown(ui('vessel'), Boolean(stop.vesselId && callbacks.onInspectVessel));
    setText(ui('tours'), t.tours);
    const filmsBtn = ui('films');
    setShown(filmsBtn, movie);
    if (movie) {
      if (filmsBtn.dataset.filmLabel !== mc.films) {
        filmsBtn.dataset.filmLabel = mc.films;
        filmsBtn.innerHTML = `${ICONS.film}<span>${mc.films}</span>`;
      }
      setName(filmsBtn, mc.filmsMenu);
      syncFilmMenu();
    }
    const frameBtn = ui('frame');
    setShown(frameBtn, movie);
    if (movie) {
      setText(frameBtn, letterboxEnabled ? mc.frameHide : mc.frameShow);
      frameBtn.setAttribute('aria-pressed', String(letterboxEnabled));
    }
    const compact = bar.classList.contains('is-compact');
    bar.classList.toggle('is-subtitle', subtitleMode && !compact);
    const hideCaptions = !showCaptions && readAloud && narrator.canSpeak(lang);
    bar.classList.toggle('is-captions-off', hideCaptions);
    setText(ui('toggle'), compact ? (getLocaleMisc(lang)?.read ?? (baseLang(lang) === 'he' ? 'קרא' : 'Read')) : (subtitleMode ? t.details : t.subtitles));
    ui('toggle').setAttribute('aria-expanded', String(!compact && !subtitleMode));
    const exitLabel = movie ? mc.exitMovie : t.exit;
    const exitButton = ui('exit');
    const exitMode = compact ? 'icon' : 'text';
    if (exitButton.dataset.exitMode !== exitMode) {
      exitButton.dataset.exitMode = exitMode;
      if (compact) exitButton.innerHTML = ICONS.close;
      else exitButton.textContent = exitLabel;
    } else if (!compact) {
      setText(exitButton, exitLabel);
    }
    setName(exitButton, exitLabel);

    const playButton = ui('play');
    const icon = playing ? 'pause' : 'play';
    if (playButton.dataset.icon !== icon) {
      playButton.dataset.icon = icon;
      playButton.innerHTML = ICONS[icon];
    }
    setName(playButton, playing ? t.pause : finished() ? t.replay : t.play);
    setName(ui('prev'), movie ? mc.prevChapter : t.prev);
    setName(ui('next'), movie ? mc.nextChapter : t.next);
    ui<HTMLButtonElement>('prev').disabled = stopIdx === 0;
    ui<HTMLButtonElement>('next').disabled = isLast();

    const readButton = ui('read');
    const activeLocStopText = level === 'full' ? yiStop?.full : yiStop?.concise;
    const activeSpokenLang: Lang = activeLocStopText ? lang : baseLang(lang);
    const noVoice = readAloud && !narrator.canSpeak(activeSpokenLang);
    const noVoiceMsg = noVoice ? formatNoVoiceNotice(lang, activeSpokenLang) : '';
    setText(readButton, movie ? (readAloud ? mc.soundOn : mc.soundOff) : (readAloud ? t.readOn : t.readOff));
    readButton.setAttribute('aria-pressed', String(readAloud));
    readButton.classList.toggle('is-warn', noVoice);
    readButton.title = noVoiceMsg;
    setText(ui('noVoice'), noVoiceMsg);
    setShown(ui('noVoice'), noVoice);
    const captionsButton = ui('captions');
    setText(captionsButton, movie ? (showCaptions ? mc.subtitlesOn : mc.subtitlesOff) : (showCaptions ? t.captionsOn : t.captionsOff));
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
    const mc = MOVIE_CHROME[lang];
    const pointerHint = isCoarsePointer() ? mc.pickHintTap : mc.pickHintClick;
    setText(pick('pickTitle'), t.pickTitle);
    setText(pick('pickLead'), `${t.pickLead} ${pointerHint}`);
    setText(pick('pickClose'), t.close);
    setText(pick('pickHint'), t.simpleHint);
    setText(pick('moviesHeading'), mc.moviesHeading);
    setText(pick('toursHeading'), mc.toursHeading);
    syncLevels(pick('pickStyle'));
    if (!movieCards.children.length) {
      for (const { id } of DOCUMENTARY_MOVIES) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'gt-card gt-card-movie';
        card.dataset.gtTour = id;
        card.innerHTML = '<strong></strong><span></span><small></small><em></em>';
        movieCards.append(card);
      }
    }
    DOCUMENTARY_MOVIES.forEach((item, i) => {
      const [title, subtitle, facts, start] = movieCards.children[i]!.children as unknown as HTMLElement[];
      const yiItem = getLocaleTours(lang)?.[item.id];
      setText(title!, yiItem?.title ?? item.title[baseLang(lang)]);
      setText(subtitle!, yiItem?.subtitle ?? item.subtitle[baseLang(lang)]);
      setText(facts!, movieFacts(item));
      setText(start!, mc.watchFilm);
    });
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
    if (revealBar) {
      // Reveal the cinema/tour chrome immediately on user click so slow era loads still give instant 0-ms feedback,
      // and move keyboard focus onto the primary Play/Pause button so focus never drops to document.body.
      document.body.classList.add('guided-tour-active');
      setShown(bar, true);
      sync();
      if (!bar.contains(document.activeElement)) ui('play').focus({ preventScroll: true });
    }
    const finish = (): void => {
      // The app may have closed the tour or moved on to another stop while switching eras.
      if (token !== enterToken || !tour || disposed) return;
      entering = false;
      if (isMovie()) showChapterCard();
      else clearChapterCard();
      narrate();
      sync();
      scheduleIdleFade();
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
      scheduleIdleFade();
    }
  };

  const pause = (): void => {
    if (!tour || !playing) return;
    setPlaying(false);
    clearDwell();
    clearIdleFade();
    narrator.pause();
    sync();
  };

  const goTo = (index: number): void => {
    if (tour && index >= 0 && index < tour.stops.length) enterStop(index);
  };

  const startTour = (tourId: GuidedTourOrMovieId, stopIndex = 0): void => {
    if (disposed) return;
    if (!tour) {
      const active = document.activeElement;
      movieReturnFocus = returnFocus ?? (active instanceof HTMLElement && active !== document.body ? active : null);
    }
    resumeAfterPicker = false;
    setFilmMenuOpen(false);
    closePicker();
    clearDwell();
    const sharedPrefs = getSharedNarratorPreferences();
    showCaptions = sharedPrefs.captions;
    rate = sharedPrefs.rate;
    narrator.setRate(rate);
    tour = getTourOrMovie(tourId);
    if (isDocumentaryMovieId(tourId)) {
      subtitleMode = true;
      letterboxEnabled = true;
    }
    setPlaying(true);
    enterStop(stopIndex, true);
  };

  const startMovie = (movieId: DocumentaryMovieId = 'movie_express'): void => {
    startTour(movieId, 0);
  };

  const stop = (): void => {
    resumeAfterPicker = false;
    setFilmMenuOpen(false);
    closePicker();
    clearChapterCard();
    clearIdleFade();
    if (!tour) return;
    enterToken++;
    entering = false;
    clearDwell();
    narrator.stop();
    tour = null;
    caption = '';
    read = false;
    setPlaying(false);
    document.body.classList.remove('guided-tour-active', 'movie-cinema-active');
    bar.classList.remove('is-movie-mode', 'is-cinema-idle');
    setShown(letterboxTop, false);
    setShown(letterboxBottom, false);
    setShown(bar, false);
    callbacks.onExit?.();
    const restore = movieReturnFocus && movieReturnFocus.isConnected && isVisible(movieReturnFocus)
      ? movieReturnFocus
      : (document.querySelector<HTMLElement>('[data-ref="watchMovie"]')
        ?? document.querySelector<HTMLElement>('[data-rail="explore"]')
        ?? document.querySelector<HTMLElement>('[data-ref="modeExplore"]'));
    movieReturnFocus = null;
    if (restore && isVisible(restore)) restore.focus({ preventScroll: true });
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
    (movieCards.firstElementChild as HTMLElement | null ?? cards.firstElementChild as HTMLElement | null)?.focus({ preventScroll: true });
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
    wakeCinemaChrome();
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button');
    if (!button || !tour) return;
    const { gt, gtStop, gtLevel, gtFilm } = button.dataset;
    if (gtFilm) {
      setFilmMenuOpen(false);
      startTour(gtFilm as DocumentaryMovieId);
    } else if (gtStop !== undefined) goTo(Number(gtStop));
    else if (gtLevel) setLevel(gtLevel as TourTextLevel);
    else if (gt === 'films') setFilmMenuOpen(!filmMenuOpen);
    else if (gt === 'frame') {
      letterboxEnabled = !letterboxEnabled;
      sync();
    } else if (gt === 'toggle') {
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
    else if (gt === 'tours') {
      setFilmMenuOpen(false);
      openPicker();
    } else if (gt === 'exit') stop();
    else if (gt === 'source') {
      setFilmMenuOpen(false);
      pause();
      callbacks.onInspectSource(stopNow().sourceId);
    } else if (gt === 'vessel') {
      const { vesselId } = stopNow();
      setFilmMenuOpen(false);
      pause();
      if (vesselId) callbacks.onInspectVessel?.(vesselId);
    }
  };

  const onFilmMenuClick = (event: MouseEvent): void => {
    wakeCinemaChrome();
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button');
    if (!button || !tour) return;
    const { gt, gtFilm } = button.dataset;
    if (gtFilm) {
      setFilmMenuOpen(false);
      startTour(gtFilm as DocumentaryMovieId);
    } else if (gt === 'allTours') {
      setFilmMenuOpen(false, true);
      openPicker();
    }
  };

  const onDocPointerDown = (event: PointerEvent): void => {
    const target = event.target as Node;
    if (filmMenuOpen && !bar.contains(target) && !filmMenu.contains(target)) setFilmMenuOpen(false);
    wakeCinemaChrome();
  };

  const onPickerClick = (event: MouseEvent): void => {
    if (event.target === picker) {
      closePicker();
      return;
    }
    const button = (event.target as Element | null)?.closest<HTMLButtonElement>('button');
    if (!button) return;
    const { gt, gtTour, gtLevel } = button.dataset;
    if (gtTour) startTour(gtTour as GuidedTourOrMovieId);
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
    if (filmMenuOpen) {
      const items = [...filmMenu.querySelectorAll<HTMLElement>('button')].filter(isVisible);
      if (event.code === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        setFilmMenuOpen(false, true);
      } else if (event.code === 'ArrowDown' || event.code === 'ArrowUp') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (items.length) {
          const cur = items.indexOf(document.activeElement as HTMLElement);
          const step = event.code === 'ArrowDown' ? 1 : -1;
          const nextIdx = cur < 0 ? (step > 0 ? 0 : items.length - 1) : (cur + step + items.length) % items.length;
          items[nextIdx]!.focus({ preventScroll: true });
        }
      } else if (event.code === 'Home' || event.code === 'End') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (items.length) (event.code === 'Home' ? items[0] : items[items.length - 1])!.focus({ preventScroll: true });
      } else if (event.code === 'Tab') {
        setFilmMenuOpen(false, true);
      }
      return;
    }
    if (!tour || isCovered()) return;
    wakeCinemaChrome();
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
  bar.addEventListener('focusin', wakeCinemaChrome);
  bar.addEventListener('focusout', scheduleIdleFade);
  filmMenu.addEventListener('click', onFilmMenuClick);
  picker.addEventListener('click', onPickerClick);
  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('pointermove', wakeCinemaChrome, { passive: true });
  window.addEventListener('pointerdown', onDocPointerDown, { passive: true });
  window.addEventListener('resize', positionFilmMenu, { passive: true });
  sync();

  return {
    openPicker,
    closePicker,
    startTour,
    startMovie,
    stop,
    play,
    pause,
    next: () => goTo(stopIdx + 1),
    prev: () => goTo(stopIdx - 1),
    setReadAloud,
    setLanguage(next) {
      const locLoaded = Boolean(getLocaleTours(next));
      if (lang === next && locLoaded === lastLocToursLoaded) return;
      lang = next;
      lastLocToursLoaded = locLoaded;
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
    get movieMode() { return isMovie(); },
    get playing() { return playing; },
    get pickerOpen() { return pickerOpen; },
    dispose() {
      if (disposed) return;
      disposed = true;
      enterToken++;
      clearDwell();
      clearChapterCard();
      clearIdleFade();
      tour = null;
      playing = false;
      pickerOpen = false;
      filmMenuOpen = false;
      narrator.dispose();
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('pointermove', wakeCinemaChrome);
      window.removeEventListener('pointerdown', onDocPointerDown);
      window.removeEventListener('resize', positionFilmMenu);
      document.body.classList.remove('guided-tour-active', 'movie-cinema-active');
      letterboxTop.remove();
      letterboxBottom.remove();
      chapterCard.remove();
      filmMenu.remove();
      bar.remove();
      picker.remove();
    },
  };
}

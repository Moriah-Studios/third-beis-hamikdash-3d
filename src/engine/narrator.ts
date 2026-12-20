/**
 * Read-aloud narrator for the guided tours: a defensive wrapper over `window.speechSynthesis`.
 *
 * One code path for the caller, with or without a voice. `speak()` splits the text into short chunks, reports each one
 * through `onChunk` (for captions) and calls `onDone` exactly once. Where no voice can be used (muted, unsupported, no
 * voice for the language, or blocked by the browser) a reading timer moves through the same chunks.
 *
 * Browser faults that this module works around:
 *  - Chrome stops long utterances without an `end` event: the text goes out in chunks, under a watchdog.
 *  - `cancel()` still fires `end` or `error` on the old utterance: every callback carries a serial number.
 *  - `pause()` does nothing, or ends the speech, on Android: a pause cancels, and `resume()` repeats the current chunk.
 *  - `getVoices()` is empty until `voiceschanged`, which some browsers never fire: the first call waits for a short time.
 */
import type { Lang } from '../data/i18n';

export type NarratorRate = 0.85 | 1 | 1.15;
export const NARRATOR_RATES: readonly NarratorRate[] = [0.85, 1, 1.15];

export interface NarratorOptions {
  /** True while a voice is sounding, and held across the gaps between chunks. Use it to duck the music and ambience. */
  onSpeakingChange?(speaking: boolean): void;
  /** The chunk that is now being read. Also called in timer mode, and again when a chunk is repeated. */
  onChunk?(text: string, index: number, total: number): void;
  /** The list of voices changed, so `canSpeak()` may give another answer. */
  onVoicesChange?(): void;
}

export interface Narrator {
  /** Replaces whatever is being read. The `onDone` of replaced or stopped text is never called. */
  speak(text: string, lang: Lang, onDone?: () => void): void;
  pause(): void;
  /** Goes on from the start of the chunk that was interrupted. */
  resume(): void;
  stop(): void;
  /** Muted text is paced by the reading timer, so captions and the tour still move on. */
  setMuted(muted: boolean): void;
  setRate(rate: NarratorRate): void;
  /** False when this device is known to have no voice for the language. */
  canSpeak(lang: Lang): boolean;
  readonly speaking: boolean;
  readonly paused: boolean;
  readonly muted: boolean;
  readonly rate: NarratorRate;
  dispose(): void;
}

/** Chrome cuts a network voice after about 15 seconds. This is about 11 seconds at the slowest rate. */
const CHUNK_LIMIT = 140;
const VOICE_WAIT_MS = 1200;
const START_LIMIT_MS = 4000;
/** Characters per second at rate 1. Hebrew is written without vowels, so it has fewer letters for the same speech. */
const CHARS_PER_SECOND: Readonly<Record<Lang, number>> = { en: 14.5, he: 11, fr: 15, ru: 14, es: 15 };

/** Split text at sentence ends, then join short sentences up to `limit` characters. A long sentence stays whole. */
export function splitNarration(text: string, limit = CHUNK_LIMIT): string[] {
  const sentences = text.replace(/\s+/g, ' ').trim().match(/.+?[.!?]+["”״’)]*(?=\s|$)|.+$/g) ?? [];
  const chunks: string[] = [];
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    const last = chunks[chunks.length - 1];
    if (last !== undefined && last.length + sentence.length + 1 <= limit) chunks[chunks.length - 1] = `${last} ${sentence}`;
    else chunks.push(sentence);
  }
  return chunks;
}

const chunkMs = (chunk: string, lang: Lang, rate: number): number =>
  Math.max(1500, (chunk.length / CHARS_PER_SECOND[lang] / rate) * 1000 + 350);

/** How long a text takes to read, in milliseconds. */
export function estimateNarrationMs(text: string, lang: Lang, rate: number = 1): number {
  return splitNarration(text).reduce((sum, chunk) => sum + chunkMs(chunk, lang, rate), 0);
}

/** What the voice should say. The caption keeps its own spelling. */
function spoken(text: string, lang: Lang): string {
  const clean = text.replace(/\s*·\s*/g, ', ');
  // A voice spells ה׳ as a letter. Read it as השם, also after a prefix.
  return lang === 'he' ? clean.replace(/(^|[^א-ת])([ובלמשכ]?)ה׳(?![א-ת])/g, '$1$2השם') : clean;
}

const tagOf = (voice: SpeechSynthesisVoice): string => voice.lang.replace('_', '-').toLowerCase();
const VOICE_MATCH: Readonly<Record<Lang, RegExp>> = {
  en: /^en(-|$)/,
  // `iw` is the old code for Hebrew, still used by Android.
  he: /^(he|iw)(-|$)/,
  fr: /^fr(-|$)/,
  ru: /^ru(-|$)/,
  es: /^es(-|$)/,
};
const DEFAULT_VOICE_LANG: Readonly<Record<Lang, string>> = {
  en: 'en-US',
  he: 'he-IL',
  fr: 'fr-FR',
  ru: 'ru-RU',
  es: 'es-ES',
};
const matches = (voice: SpeechSynthesisVoice, lang: Lang): boolean => VOICE_MATCH[lang].test(tagOf(voice));

const CLEAR_VOICE = /natural|neural|premium|enhanced|google|samantha|daniel|aria|jenny|carmit/i;
/** Sound-effect voices that macOS lists beside its real ones. */
const NOVELTY_VOICE = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eloquence)\b/i;

function scoreVoice(voice: SpeechSynthesisVoice, lang: Lang): number {
  const tag = tagOf(voice);
  let score = voice.default ? 2 : 0;
  if (lang === 'en') score += tag === 'en-us' ? 12 : tag === 'en-gb' ? 11 : 0;
  if (CLEAR_VOICE.test(voice.name)) score += 8;
  if (NOVELTY_VOICE.test(voice.name)) score -= 40;
  // A network voice is silent without a connection.
  if (!voice.localService && navigator.onLine === false) score -= 60;
  return score;
}

interface Job {
  readonly chunks: readonly string[];
  readonly lang: Lang;
  readonly onDone: (() => void) | undefined;
  index: number;
}

export function createNarrator(options: NarratorOptions = {}): Narrator {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function'
    ? window.speechSynthesis
    : null;

  let voices: readonly SpeechSynthesisVoice[] = [];
  let waitedForVoices = synth === null;
  let muted = false;
  let paused = false;
  let hidden = typeof document !== 'undefined' && document.hidden;
  let disposed = false;
  let rate: NarratorRate = 1;
  let speaking = false;

  let job: Job | null = null;
  /** Changes with every chunk and every cancel. A callback that holds an older number is ignored. */
  let serial = 0;
  let timer = 0;
  /** Chrome may collect an utterance that nothing refers to, and then never fires `end`. */
  let current: SpeechSynthesisUtterance | null = null;
  let cancelledAt = -Infinity;
  let failures = 0;
  /** The browser refused to speak. Tried again after the next action of the user. */
  let refused = false;
  const unavailable = new Set<Lang>();

  const setSpeaking = (next: boolean): void => {
    if (speaking === next) return;
    speaking = next;
    options.onSpeakingChange?.(next);
  };

  const readVoices = (): void => {
    if (!synth) return;
    try {
      voices = synth.getVoices();
    } catch {
      voices = [];
    }
  };

  const voiceFor = (lang: Lang): SpeechSynthesisVoice | null => {
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -Infinity;
    for (const voice of voices) {
      if (!matches(voice, lang)) continue;
      const score = scoreVoice(voice, lang);
      if (score > bestScore) [best, bestScore] = [voice, score];
    }
    return best;
  };

  const canSpeak = (lang: Lang): boolean => {
    if (!synth || unavailable.has(lang)) return false;
    if (!voices.length) readVoices();
    if (voices.length) return voiceFor(lang) !== null;
    // Nothing is listed. The default voice can be trusted with English, but would garble Hebrew.
    return !waitedForVoices || lang === 'en';
  };

  /** End the present chunk without finishing it. */
  const silence = (): void => {
    serial++;
    window.clearTimeout(timer);
    if (!current) return;
    current = null;
    cancelledAt = performance.now();
    try {
      synth?.cancel();
    } catch { /* The engine is gone, and so is its sound. */ }
  };

  const finish = (): void => {
    const done = job?.onDone;
    job = null;
    done?.();
    // `done` may have started the next text. The music then stays down.
    if (!job) setSpeaking(false);
  };

  const advance = (of: number): void => {
    if (of !== serial || !job) return;
    serial++;
    window.clearTimeout(timer);
    current = null;
    job.index++;
    if (job.index < job.chunks.length) runChunk();
    else finish();
  };

  const runTimer = (chunk: string, lang: Lang): void => {
    const own = serial;
    setSpeaking(false);
    timer = window.setTimeout(() => advance(own), chunkMs(chunk, lang, rate));
  };

  const runVoice = (engine: SpeechSynthesis, chunk: string, lang: Lang): void => {
    const own = serial;
    const utterance = new SpeechSynthesisUtterance(spoken(chunk, lang));
    const voice = voiceFor(lang);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang.replace('_', '-') ?? DEFAULT_VOICE_LANG[lang];
    utterance.rate = rate;
    current = utterance;

    const toTimer = (): void => {
      if (own !== serial) return;
      silence();
      runTimer(chunk, lang);
    };
    const fail = (): void => {
      if (++failures >= 2) refused = true;
      toTimer();
    };
    const expected = chunkMs(chunk, lang, rate);
    const watch = (wait: number, again: boolean): void => {
      timer = window.setTimeout(() => {
        if (own !== serial) return;
        // A slow voice gets a little longer.
        if (again && engine.speaking) {
          watch(expected * 0.7, false);
          return;
        }
        // The `end` event was lost. Silence a stuck voice before the next chunk.
        const stuck = engine.speaking;
        if (stuck) silence();
        advance(serial);
      }, wait);
    };

    utterance.onstart = () => {
      if (own !== serial) return;
      failures = 0;
      window.clearTimeout(timer);
      watch(expected * 1.5 + 3000, true);
    };
    utterance.onend = () => advance(own);
    utterance.onerror = (event) => {
      if (own !== serial) return;
      if (event.error === 'canceled' || event.error === 'interrupted') return;
      if (event.error === 'not-allowed') refused = true;
      else if (event.error === 'language-unavailable' || event.error === 'voice-unavailable') {
        unavailable.add(lang);
        options.onVoicesChange?.();
      }
      fail();
    };

    setSpeaking(true);
    const start = (): void => {
      if (own !== serial) return;
      timer = window.setTimeout(() => {
        if (own === serial) fail();
      }, START_LIMIT_MS);
      try {
        // Chrome can stay paused from an earlier page.
        engine.resume();
        engine.speak(utterance);
      } catch {
        fail();
      }
    };
    // An utterance sent right after a cancel can be lost. Otherwise start at once: Safari wants the first one inside the tap.
    if (performance.now() - cancelledAt < 80) timer = window.setTimeout(start, 80);
    else start();
  };

  function runChunk(announce = true): void {
    if (!job) return;
    const { chunks, lang, index } = job;
    const chunk = chunks[index]!;
    const own = ++serial;
    if (announce) {
      options.onChunk?.(chunk, index, chunks.length);
      // The listener may have stopped the narrator, or given it another text.
      if (own !== serial) return;
    }
    if (paused || hidden) {
      setSpeaking(false);
      return;
    }
    if (!synth || muted || refused) {
      runTimer(chunk, lang);
      return;
    }
    if (!voices.length) readVoices();
    if (!voices.length && !waitedForVoices) {
      // `onVoices` goes on sooner when the list arrives.
      timer = window.setTimeout(() => {
        waitedForVoices = true;
        if (own === serial) runChunk(false);
        options.onVoicesChange?.();
      }, VOICE_WAIT_MS);
      return;
    }
    if (canSpeak(lang)) runVoice(synth, chunk, lang);
    else runTimer(chunk, lang);
  }

  /** Start the present chunk again, after a change of rate, sound or visibility. */
  const rerun = (): void => {
    if (!job) return;
    silence();
    runChunk(false);
  };

  const onVoices = (): void => {
    const waiting = !voices.length && !waitedForVoices;
    readVoices();
    if (!voices.length) return;
    waitedForVoices = true;
    unavailable.clear();
    if (waiting && job && !current) rerun();
    options.onVoicesChange?.();
  };

  /** A page that nobody sees makes no sound. It goes on from the same chunk when it is seen again. */
  const setHidden = (next: boolean): void => {
    if (hidden === next) return;
    hidden = next;
    if (next) {
      silence();
      setSpeaking(false);
    } else rerun();
  };
  const onVisibility = (): void => setHidden(document.hidden);
  const onPageHide = (): void => setHidden(true);
  const onPageShow = (): void => setHidden(document.hidden);

  readVoices();
  // Old Safari has no addEventListener here.
  synth?.addEventListener?.('voiceschanged', onVoices);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('pageshow', onPageShow);

  const stop = (): void => {
    silence();
    job = null;
    paused = false;
    setSpeaking(false);
  };

  return {
    speak(text, lang, onDone) {
      if (disposed) return;
      silence();
      const chunks = splitNarration(text);
      job = { chunks, lang, onDone, index: 0 };
      if (chunks.length) runChunk();
      else finish();
    },
    pause() {
      if (paused) return;
      paused = true;
      silence();
      setSpeaking(false);
    },
    resume() {
      refused = false;
      if (!paused) return;
      paused = false;
      rerun();
    },
    stop,
    setMuted(next) {
      if (muted === next) return;
      muted = next;
      refused = false;
      if (!paused) rerun();
    },
    setRate(next) {
      if (rate === next) return;
      rate = next;
      if (!paused) rerun();
    },
    canSpeak,
    get speaking() { return speaking; },
    get paused() { return paused; },
    get muted() { return muted; },
    get rate() { return rate; },
    dispose() {
      if (disposed) return;
      stop();
      disposed = true;
      synth?.removeEventListener?.('voiceschanged', onVoices);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    },
  };
}

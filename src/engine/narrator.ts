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
 *  - The WebView of the Android app has no `speechSynthesis` at all: the app reads with the voices of the device instead.
 */
import type { Lang } from '../data/i18n';
import { canSpeakNative, hasNativeSpeech, onNativeSpeechChange, speakNative, stopNativeSpeech } from '../platform';

export type NarratorRate = 0.85 | 1 | 1.15;
export const NARRATOR_RATES: readonly NarratorRate[] = [0.85, 1, 1.15];

export interface NarratorOptions {
  /** Optional recording for a whole narration. Return null to use the device voice. */
  resolveAudioUrl?(trackId: string, lang: Lang): string | null;
  /** True while a voice is sounding, and held across the gaps between chunks. Use it to duck the music and ambience. */
  onSpeakingChange?(speaking: boolean): void;
  /** The chunk that is now being read. Also called in timer mode, and again when a chunk is repeated. */
  onChunk?(text: string, index: number, total: number): void;
  /** The list of voices changed, so `canSpeak()` may give another answer. */
  onVoicesChange?(): void;
}

export interface Narrator {
  /** Replaces whatever is being read. The `onDone` of replaced or stopped text is never called. */
  speak(text: string, lang: Lang, onDone?: () => void, trackId?: string): void;
  pause(): void;
  /** Resumes a recording in place or repeats the interrupted speech chunk. */
  resume(): void;
  stop(): void;
  /** Muted captions follow the current recording or the reading timer. */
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
const CHARS_PER_SECOND: Readonly<Record<Lang, number>> = { en: 14.5, he: 11, yi: 12.5, fr: 15, ru: 14, es: 15 };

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

// Match once so that a pronunciation cannot itself trigger another substitution.
const pronunciations: Record<string, string> = {
  "g-d's": "Hashem's", 'g-d': 'Hashem',
  'beis hamikdash': 'Bays hah-mik-dahsh', 'kodesh hakodashim': 'Koh-desh hah-koh-dah-sheem',
  'kohen gadol': 'Koh-hen gah-dohl', 'lechem hapanim': 'Leh-khem hah-pah-neem',
  'ezras nashim': 'Ez-rahs nah-sheem', 'har habayis': 'Hahr hah-bah-yis',
  'lishkas hagazis': 'Lish-kahs hah-gah-zees', "sha'ar nikanor": 'Shah-ahr nee-kah-nohr',
  'even hashtiyah': 'Eh-ven hah-shtee-yah', 'parah adumah': 'Pah-rah ah-doo-mah',
  'birkas kohanim': 'Beer-kahs koh-hah-neem', "simchas beis hasho'evah": 'Sim-khas bays hah-shoh-eh-vah',
  'terumas hadeshen': 'Teh-roo-mahs hah-deh-shen', 'terumas halishkah': 'Teh-roo-mahs hah-lish-kah',
  'machatzis hashekel': 'Mah-khah-tzees hah-sheh-kel', 'shemen hamishchah': 'Sheh-men hah-mish-khah',
  'minchas chinuch': 'Min-khas khee-nookh', 'urim vetumim': 'Oo-reem veh-too-meem',
  'yom kippur': 'Yohm kee-poor', 'rosh hashanah': 'Rohsh hah-shah-nah',
  'shemini atzeres': 'Sheh-mee-nee ah-tzeh-res', 'pesach sheni': 'Peh-sakh sheh-nee',
  'shalosh regalim': 'Shah-lohsh reh-gah-leem', 'taharas hametzora': 'Tah-hah-rahs hah-meh-tzoh-rah',
  'tiglachas hanazir': 'Teeg-lah-khas hah-nah-zeer', 'seder hasotah': 'Say-der hah-soh-tah',
  'beis avtinas': 'Bays ahv-tee-nahs', 'beis garmu': 'Bays gahr-moo', 'beis hamoked': 'Bays hah-moh-ked',
  'lishkas hanezirim': 'Lish-kahs hah-neh-zee-reem', "lishkas hametzora'im": 'Lish-kahs hah-meh-tzoh-rah-eem',
  'lishkas osei chavitin': 'Lish-kahs oh-say khah-vee-teen', 'lishkas pinchas': 'Lish-kahs peen-khas',
  'mechusrei kapparah': 'Meh-khoo-sray kah-pah-rah', 'oleh veyored': 'Oh-leh veh-yoh-red',
  'hotzaas hadeshen': 'Hoh-tzah-ahs hah-deh-shen', 'bedek habayis': 'Beh-dek hah-bah-yis',
  'tevul yom': 'Teh-vool yohm', 'siyud hamizbeach': 'See-yood hah-miz-bay-akh',
  'ein eitam': 'Ayn ay-tahm', 'maseches middos': 'Mah-seh-khes mee-dohs',
  'mizbeach hazahav': 'Miz-bay-akh hah-zah-hahv', 'mizbeach haolah': 'Miz-bay-akh hah-oh-lah',
  mikdash: 'Mik-dahsh', mishkan: 'Mish-kahn', shiloh: 'Shee-loh', rishon: 'Ree-shohn',
  sheni: 'Sheh-nee', shlishi: 'Shlee-shee', azarah: 'Ah-zah-rah', heichal: 'Hay-khahl',
  devir: 'Deh-veer', ulam: 'Oo-lahm', paroches: 'Pah-roh-khes', menorah: 'Meh-noh-rah',
  shulchan: 'Shool-khahn', kiyor: 'Kee-yohr', mizbeach: 'Miz-bay-akh', kevesh: 'Keh-vesh',
  sovev: 'Soh-vev', yesod: 'Yeh-sohd', soreg: 'Soh-reg', chel: 'Khayl', chuldah: 'Khool-dah',
  nikanor: 'Nee-kah-nohr', ketores: 'Keh-toh-res', choshen: 'Khoh-shen', efod: 'Ay-fohd',
  "me'il": 'Meh-eel', tzitz: 'Tzeets', avnet: 'Ahv-net', kohanim: 'Koh-hah-neem',
  kohen: 'Koh-hen', "levi'im": 'Leh-vee-eem', levi: 'Leh-vee', duchan: 'Doo-khahn',
  korbanos: 'Kohr-bah-nohs', korban: 'Kohr-bahn', olah: 'Oh-lah', chatas: 'Khah-tahs',
  asham: 'Ah-shahm', shelamim: 'Sheh-lah-meem', minchah: 'Min-khah', todah: 'Toh-dah',
  tamid: 'Tah-meed', musaf: 'Moo-sahf', hallel: 'Hah-lel', shofar: 'Shoh-fahr',
  shofaros: 'Shoh-fah-rohs', amah: 'Ah-mah', amos: 'Ah-mohs', tefach: 'Teh-fakh',
  tefachim: 'Teh-fah-kheem', yechezkel: 'Yeh-khez-kel', shlomo: 'Shloh-moh',
  aharon: 'Ah-hah-rohn', moshe: 'Moh-sheh', rambam: 'Rahm-bahm', rashi: 'Rah-shee',
  "ra'avad": 'Rah-ah-vahd', ramban: 'Rahm-bahn', ramchal: 'Rahm-khahl', chazal: 'Khah-zahl',
  sotah: 'Soh-tah', metzora: 'Meh-tzoh-rah', nazir: 'Nah-zeer', shekalim: 'Sheh-kah-leem',
  yoledes: 'Yoh-leh-des', zav: 'Zahv', zavah: 'Zah-vah', kinnim: 'Kee-neem',
  nesachim: 'Neh-sah-kheem', chosamos: 'Khoh-sah-mohs', tapuach: 'Tah-poo-akh',
  arachin: 'Ah-rah-kheen', hekdesh: 'Hek-desh', chomesh: 'Khoh-mesh',
  teivos: 'Tay-vohs', shitin: 'Shee-teen', sefel: 'Seh-fel', sefalim: 'Seh-fah-leem',
  chofinah: 'Khoh-fee-nah', "k'matzlif": 'Keh-mahtz-leef', memares: 'Meh-mah-res',
  palhedrin: 'Pahl-hed-reen',
  chavitin: 'Khah-vee-teen', bikkurim: 'Bee-koo-reem', sukkos: 'Soo-kohs', shavuos: 'Shah-voo-ohs',
  pesach: 'Peh-sakh', hakhel: 'Hahk-hel', yovel: 'Yoh-vel', omer: 'Oh-mer', chanukah: 'Khah-noo-kah',
};
const terms = Object.keys(pronunciations).sort((a, b) => b.length - a.length)
  .join('|').replaceAll("'", "['’‘]").replaceAll(' ', '\\s+');
const englishTerms = new RegExp(`\\b(?:${terms})\\b`, 'gi');

const expansions: Record<string, string> = {
  'ה׳': 'השם', 'הקב״ה': 'הקדוש ברוך הוא', 'חז״ל': 'חכמינו זיכרונם לברכה', 'א־ל': 'אל',
  'רמב״ם': 'רמבם', 'רש״י': 'רשי', 'ראב״ד': 'ראבד', 'רמב״ן': 'רמבן', 'רמח״ל': 'רמחל',
  'רד״ק': 'רדק', 'גר״א': 'גרא', 'רי״ף': 'ריף', 'רא״ש': 'ראש',
  'ט״ו': 'חמש עשרה', 'י״ב': 'שתים עשרה', 'י״ג': 'שלוש עשרה',
  'כ״ד': 'עשרים וארבע', 'ל״ח': 'שלושים ושמונה', 'י״א': 'אחת עשרה',
};
const hebrewTerms = new RegExp(`(?<![א-ת])([ובלמשכה]*?)(${Object.keys(expansions).join('|')})(?![א-ת])`, 'g');

/** What the voice should say. The caption keeps its own spelling. */
export function formatSpokenText(text: string, lang: Lang): string {
  const clean = text.replace(/\s*[·—]\s*/g, ', ');
  if (lang === 'he' || lang === 'yi') return clean.replace(hebrewTerms, (_, prefix, term) => prefix + expansions[term]);
  if (lang === 'en') return clean.replace(englishTerms, word =>
    pronunciations[word.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ')]);
  return clean;
}

const tagOf = (voice: SpeechSynthesisVoice): string => voice.lang.replace('_', '-').toLowerCase();
const VOICE_MATCH: Readonly<Record<Lang, RegExp>> = {
  en: /^en(-|$)/,
  // `iw` is the old code for Hebrew, still used by Android.
  he: /^(he|iw)(-|$)/,
  // `ji` is the legacy code for Yiddish.
  yi: /^(yi|ji)(-|$)/,
  fr: /^fr(-|$)/,
  ru: /^ru(-|$)/,
  es: /^es(-|$)/,
};
const DEFAULT_VOICE_LANG: Readonly<Record<Lang, string>> = {
  en: 'en-US',
  he: 'he-IL',
  yi: 'yi',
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
  trackId?: string;
  index: number;
}

const NARRATOR_PREFS_KEY = 'beis-hamikdash:narrator-prefs:v1';
const VOICE_LANG_NAMES: Readonly<Record<Lang, Readonly<Record<Lang, string>>>> = {
  en: { en: 'English', he: 'Hebrew', yi: 'Yiddish', fr: 'French', ru: 'Russian', es: 'Spanish' },
  he: { en: 'אנגלית', he: 'עברית', yi: 'אידיש', fr: 'צרפתית', ru: 'רוסית', es: 'ספרדית' },
  yi: { en: 'ענגליש', he: 'עברית', yi: 'אידיש', fr: 'פראַנצויזיש', ru: 'רוסיש', es: 'שפּאַניש' },
  fr: { en: 'anglaise', he: 'hébraïque', yi: 'yiddish', fr: 'française', ru: 'russe', es: 'espagnole' },
  ru: { en: 'английский', he: 'иврит', yi: 'идиш', fr: 'французский', ru: 'русский', es: 'испанский' },
  es: { en: 'inglés', he: 'hebreo', yi: 'yidis', fr: 'francés', ru: 'ruso', es: 'español' },
};
const NO_VOICE_TEMPLATES: Readonly<Record<Lang, string>> = {
  en: 'This device has no {0} voice available right now. Captions continue automatically.',
  he: 'אין במכשיר זה קול זמין בשפה {0} כעת. הכתוביות מתקדמות מעצמן.',
  yi: 'אויף דעם מכשיר איז איצט ניט פאַראַן קיין קול אויף {0}. די אונטערשריפטן גייען אַליין ווייטער.',
  fr: 'Aucune voix {0} n’est disponible sur cet appareil pour le moment. Les sous-titres continuent automatiquement.',
  ru: 'На этом устройстве сейчас нет доступного голоса ({0}). Субтитры продолжаются автоматически.',
  es: 'Este dispositivo no tiene una voz disponible en {0} ahora mismo. Los subtítulos continúan automáticamente.',
};

export function formatNoVoiceNotice(uiLang: Lang, spokenLang: Lang = uiLang): string {
  const name = VOICE_LANG_NAMES[uiLang][spokenLang];
  return NO_VOICE_TEMPLATES[uiLang].replace('{0}', name);
}

interface NarratorPrefs {
  rate: NarratorRate;
  captions: boolean;
}

const VALID_RATES: readonly NarratorRate[] = NARRATOR_RATES;
function loadNarratorPrefs(): NarratorPrefs {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return { rate: 1, captions: true };
    const raw = window.localStorage.getItem(NARRATOR_PREFS_KEY);
    if (!raw) return { rate: 1, captions: true };
    const parsed = JSON.parse(raw) as Partial<NarratorPrefs>;
    const rate = VALID_RATES.find((r) => r === parsed.rate) ?? 1;
    const captions = typeof parsed.captions === 'boolean' ? parsed.captions : true;
    return { rate, captions };
  } catch {
    return { rate: 1, captions: true };
  }
}
function saveNarratorPrefs(prefs: NarratorPrefs): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(NARRATOR_PREFS_KEY, JSON.stringify(prefs));
    }
  } catch { /* ignore */ }
}

let sharedPrefs: NarratorPrefs | null = null;
const prefsNow = (): NarratorPrefs => (sharedPrefs ??= loadNarratorPrefs());
export function getSharedNarratorPreferences(): Readonly<NarratorPrefs> {
  return { ...prefsNow() };
}
export function setSharedNarratorCaptions(captions: boolean): void {
  const cur = prefsNow();
  if (cur.captions === captions) return;
  cur.captions = captions;
  saveNarratorPrefs(cur);
}

interface SharedClient {
  readonly id: symbol;
  options: NarratorOptions;
  speaking: boolean;
  muted: boolean;
  paused: boolean;
}

let sharedRaw: Narrator | null = null;
let sharedOwner: SharedClient | null = null;
const sharedClients = new Set<SharedClient>();

function ensureSharedRaw(): Narrator {
  if (sharedRaw) return sharedRaw;
  sharedRaw = createRawNarrator({
    onSpeakingChange: (next) => {
      const owner = sharedOwner;
      if (!owner) return;
      if (owner.speaking === next) return;
      owner.speaking = next;
      owner.options.onSpeakingChange?.(next);
    },
    onChunk: (text, index, total) => sharedOwner?.options.onChunk?.(text, index, total),
    onVoicesChange: () => {
      for (const client of sharedClients) client.options.onVoicesChange?.();
    },
  });
  sharedRaw.setRate(prefsNow().rate);
  return sharedRaw;
}

export function createNarrator(options: NarratorOptions = {}): Narrator {
  const raw = ensureSharedRaw();
  const client: SharedClient = {
    id: Symbol('narrator-client'),
    options,
    speaking: false,
    muted: false,
    paused: false,
  };
  sharedClients.add(client);

  const releasePrevOwner = (): void => {
    if (sharedOwner && sharedOwner !== client) {
      const prev = sharedOwner;
      sharedOwner = null;
      if (prev.speaking) {
        prev.speaking = false;
        prev.options.onSpeakingChange?.(false);
      }
      prev.paused = false;
    }
  };

  return {
    speak(text, lang, onDone, trackId) {
      if (!sharedClients.has(client)) return;
      releasePrevOwner();
      sharedOwner = client;
      client.paused = false;
      raw.setMuted(client.muted);
      raw.setRate(prefsNow().rate);
      raw.speak(text, lang, () => {
        if (sharedOwner === client) onDone?.();
      }, trackId);
    },
    pause() {
      if (sharedOwner !== client || client.paused) return;
      client.paused = true;
      raw.pause();
    },
    resume() {
      if (sharedOwner !== client) return;
      client.paused = false;
      raw.resume();
    },
    stop() {
      if (sharedOwner !== client) return;
      client.paused = false;
      raw.stop();
      if (client.speaking) {
        client.speaking = false;
        client.options.onSpeakingChange?.(false);
      }
      sharedOwner = null;
    },
    setMuted(next) {
      client.muted = next;
      if (sharedOwner === client) raw.setMuted(next);
    },
    setRate(next) {
      const cur = prefsNow();
      cur.rate = next;
      saveNarratorPrefs(cur);
      raw.setRate(next);
    },
    canSpeak: (lang) => raw.canSpeak(lang),
    get speaking() { return sharedOwner === client && client.speaking; },
    get paused() { return sharedOwner === client && client.paused; },
    get muted() { return client.muted; },
    get rate() { return prefsNow().rate; },
    dispose() {
      if (!sharedClients.delete(client)) return;
      if (sharedOwner === client) {
        raw.stop();
        if (client.speaking) {
          client.speaking = false;
          client.options.onSpeakingChange?.(false);
        }
        sharedOwner = null;
      }
    },
  };
}

function createRawNarrator(options: NarratorOptions = {}): Narrator {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance === 'function'
    ? window.speechSynthesis
    : null;
  const nativeVoice = synth === null && hasNativeSpeech();
  let nativeSpeaking = false;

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
  let recording: { audio: HTMLAudioElement; play(): void; release(): void } | null = null;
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
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    let best: SpeechSynthesisVoice | null = null;
    let bestScore = -Infinity;
    for (const voice of voices) {
      if (!matches(voice, lang)) continue;
      // Offline network voices hang for 2 x 4 s before failing; skip them immediately.
      if (offline && !voice.localService) continue;
      const score = scoreVoice(voice, lang);
      if (score > bestScore) [best, bestScore] = [voice, score];
    }
    return best;
  };

  const canSpeak = (lang: Lang): boolean => {
    if (nativeVoice) return !unavailable.has(lang) && canSpeakNative(lang);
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
    recording?.release();
    recording = null;
    if (nativeSpeaking) {
      nativeSpeaking = false;
      stopNativeSpeech();
    }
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
    nativeSpeaking = false;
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
    const utterance = new SpeechSynthesisUtterance(formatSpokenText(chunk, lang));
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

  const runNativeVoice = (chunk: string, lang: Lang): void => {
    const own = serial;
    const toTimer = (): void => {
      if (own !== serial) return;
      silence();
      runTimer(chunk, lang);
    };
    nativeSpeaking = true;
    setSpeaking(true);
    if (own !== serial) return;
    // The device reports the end of every text. This is for an engine that stops working without a word.
    timer = window.setTimeout(toTimer, chunkMs(chunk, lang, rate) * 2.2 + START_LIMIT_MS + 3000);
    void speakNative(formatSpokenText(chunk, lang), lang, rate).then((outcome) => {
      if (own !== serial) return;
      if (outcome === 'done') {
        failures = 0;
        advance(own);
        return;
      }
      nativeSpeaking = false;
      if (outcome === 'unavailable') {
        unavailable.add(lang);
        options.onVoicesChange?.();
      } else if (outcome === 'failed' && ++failures >= 2) refused = true;
      toTimer();
    });
  };

  function runRecording(active: Job, url: string): void {
    const audio = new Audio();
    const { chunks } = active;
    // Approximate cue points by reading time. The media clock tracks buffering and rate changes.
    let duration = 0;
    const ends = chunks.map(chunk => duration += chunkMs(chunk, active.lang, 1));
    // A stalled request can leave play() pending without ever firing an error.
    const watchProgress = (): void => {
      window.clearTimeout(timer);
      const own = serial;
      timer = window.setTimeout(() => {
        if (own === serial) fallback();
      }, START_LIMIT_MS);
    };
    const sync = (): void => {
      if (recording?.audio !== audio || paused || hidden) return;
      watchProgress();
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const position = audio.currentTime / audio.duration * duration;
      while (active.index + 1 < chunks.length && position >= ends[active.index]) {
        const index = ++active.index;
        options.onChunk?.(chunks[index], index, chunks.length);
        if (recording?.audio !== audio || paused || hidden) return;
      }
    };
    const ended = (): void => {
      if (recording?.audio !== audio) return;
      silence();
      finish();
    };
    const fallback = (): void => {
      if (recording?.audio !== audio) return;
      silence();
      runChunk(false);
    };
    const play = (): void => {
      const own = ++serial;
      setSpeaking(!muted);
      if (own !== serial) return;
      try {
        watchProgress();
        audio.play().catch(() => {
          if (own === serial) fallback();
        });
      } catch {
        fallback();
      }
    };
    const release = (): void => {
      audio.removeEventListener('timeupdate', sync);
      audio.removeEventListener('ended', ended);
      audio.removeEventListener('error', fallback);
      audio.pause();
      audio.src = '';
      audio.load();
    };
    recording = { audio, play, release };
    audio.addEventListener('timeupdate', sync);
    audio.addEventListener('ended', ended);
    audio.addEventListener('error', fallback);
    audio.preload = 'auto';
    audio.src = url;
    if (recording?.audio !== audio) return;
    audio.playbackRate = rate;
    play();
  }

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
    if (job.trackId !== undefined) {
      const id = job.trackId;
      job.trackId = undefined;
      try {
        const url = !muted && options.resolveAudioUrl?.(id, lang);
        if (own !== serial) return;
        if (url) {
          runRecording(job, url);
          return;
        }
      } catch {
        // Resolver or media setup failed. Continue with the original caption.
        if (own !== serial) return;
        silence();
        runChunk(false);
        return;
      }
    }
    if (nativeVoice && !muted && !refused && canSpeak(lang)) {
      runNativeVoice(chunk, lang);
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

  const suspend = (): void => {
    if (recording) {
      serial++; // Ignore the interrupted play promise.
      window.clearTimeout(timer);
      recording.audio.pause();
    } else silence();
    setSpeaking(false);
  };

  /** Start the present chunk again, after a change of rate, sound or visibility. */
  const rerun = (): void => {
    if (!job) return;
    if (recording) {
      if (!paused && !hidden) recording.play();
      return;
    }
    silence();
    runChunk(false);
  };

  const onVoices = (): void => {
    const waiting = !voices.length && !waitedForVoices;
    readVoices();
    if (!voices.length) return;
    waitedForVoices = true;
    unavailable.clear();
    if (waiting && job && !current && !recording) rerun();
    options.onVoicesChange?.();
  };

  /** A page that nobody sees makes no sound. It goes on from the same chunk when it is seen again. */
  const setHidden = (next: boolean): void => {
    if (hidden === next) return;
    hidden = next;
    if (next) suspend();
    else rerun();
  };
  const onVisibility = (): void => setHidden(document.hidden);
  const onPageHide = (): void => setHidden(true);
  const onPageShow = (): void => setHidden(document.hidden);
  const onOnline = (): void => {
    refused = false;
    unavailable.clear();
    readVoices();
    options.onVoicesChange?.();
  };
  const onOffline = (): void => {
    options.onVoicesChange?.();
  };

  readVoices();
  if (nativeVoice) onNativeSpeechChange(() => { if (!disposed) options.onVoicesChange?.(); });
  // Old Safari has no addEventListener here.
  synth?.addEventListener?.('voiceschanged', onVoices);
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility);
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
  }

  const stop = (): void => {
    silence();
    job = null;
    paused = false;
    setSpeaking(false);
  };

  return {
    speak(text, lang, onDone, trackId) {
      if (disposed) return;
      silence();
      const chunks = splitNarration(text);
      job = { chunks, lang, onDone, trackId, index: 0 };
      if (chunks.length) runChunk();
      else finish();
    },
    pause() {
      if (paused) return;
      paused = true;
      suspend();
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
      if (recording) {
        recording.audio.muted = next;
        setSpeaking(!next && !hidden && !paused);
      } else if (!paused) rerun();
    },
    setRate(next) {
      if (rate === next) return;
      rate = next;
      if (recording) recording.audio.playbackRate = rate;
      else if (!paused) rerun();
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
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility);
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', onPageHide);
        window.removeEventListener('pageshow', onPageShow);
        window.removeEventListener('online', onOnline);
        window.removeEventListener('offline', onOffline);
      }
    },
  };
}

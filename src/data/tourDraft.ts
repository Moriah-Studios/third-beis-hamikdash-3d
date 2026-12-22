/**
 * The tour builder's draft on this device, and the copy a visitor asked for before signing in.
 *
 * There is one draft, under one key, written by one function. It keeps what a finished tour may not
 * have yet: stops without a title or note, half-written questions, and text with a trailing space.
 * No DOM here, so tests can run it with a plain storage object.
 */
import {
  SHIUR_CLOUD_LIMITS,
  SHIUR_LIMITS,
  blankShiurStop,
  isShiurEra,
  isShiurSource,
  newShiurId,
  sanitizeShiurLesson,
  type ShiurChallenge,
  type ShiurLesson,
  type ShiurStop,
  type ShiurText,
} from './lessonSchema';

export const TOUR_DRAFT_KEY = 'mikdash-shiur-draft-v1';
/** Older versions kept a second copy of the draft here. */
export const OLD_TOUR_DRAFT_KEY = 'mikdash-tour-draft-v1';
const PENDING_COPY_KEY = 'mikdash-pending-tour-copy-v1';
const PENDING_COPY_MS = 60 * 60 * 1000;

export type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface TourDraft {
  lesson: ShiurLesson;
  /** Changed since it was last saved to an account. */
  dirty: boolean;
  /** The saved tour this draft belongs to, so that saving after a reload updates it instead of making a second one. */
  editingTourId: string | null;
  shareUrl: string | null;
  visibility: 'private' | 'unlisted';
}

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

const draftText = (value: unknown, max: number): string => (typeof value === 'string' ? value.slice(0, max) : '');

function draftPair(value: unknown, max: number): ShiurText {
  if (!isFields(value)) return { en: '' };
  const he = draftText(value.he, max);
  return { en: draftText(value.en, max), ...(he ? { he } : {}) };
}

const isEmptyPair = (text: ShiurText): boolean => text.en === '' && !text.he;

function draftChallenge(value: unknown): ShiurChallenge | undefined {
  if (!isFields(value)) return undefined;
  const prompt = draftPair(value.prompt, SHIUR_LIMITS.prompt);
  const explanation = draftPair(value.explanation, SHIUR_LIMITS.explanation);
  if (value.kind === 'mc') {
    const choices = (Array.isArray(value.choices) ? value.choices : [])
      .slice(0, SHIUR_LIMITS.maxChoices)
      .map((choice) => draftPair(choice, SHIUR_LIMITS.choice));
    while (choices.length < SHIUR_LIMITS.minChoices) choices.push({ en: '' });
    const at = value.correctIndex;
    const correctIndex = typeof at === 'number' && Number.isInteger(at) && at >= 0 && at < choices.length ? at : 0;
    return { kind: 'mc', prompt, choices, correctIndex, explanation, ...(isShiurSource(value.sourceId) ? { sourceId: value.sourceId } : {}) };
  }
  if (value.kind === 'find3d') {
    const targets = (Array.isArray(value.targetSourceIds) ? value.targetSourceIds : []).filter(isShiurSource);
    const hint = draftPair(value.hint, SHIUR_LIMITS.hint);
    return {
      kind: 'find3d',
      prompt,
      targetSourceIds: [...new Set(targets)].slice(0, SHIUR_LIMITS.maxTargets),
      ...(isEmptyPair(hint) ? {} : { hint }),
      explanation,
    };
  }
  return undefined;
}

/** The strict lesson reader refuses a stop without text. Give it stand-in text, so it still checks everything else. */
const STAND_IN = { en: 'x' };

function draftStop(value: unknown): ShiurStop {
  const raw = isFields(value) ? value : {};
  const era = isShiurEra(raw.era) ? raw.era : 'bayis_sheni';
  const checked = sanitizeShiurLesson({
    v: 1, id: 'draft', title: STAND_IN, stops: [{ ...raw, era, title: STAND_IN, note: STAND_IN, challenge: undefined }],
  })?.stops[0] ?? blankShiurStop(era);
  const challenge = draftChallenge(raw.challenge);
  return {
    ...checked,
    title: draftPair(raw.title, SHIUR_LIMITS.title),
    note: draftPair(raw.note, SHIUR_LIMITS.note),
    ...(challenge ? { challenge } : {}),
  };
}

/** A draft lesson from storage, or null when the value is not one. Incomplete stops are kept as they are. */
export function readDraftLesson(value: unknown): ShiurLesson | null {
  if (!isFields(value) || !Array.isArray(value.stops) || value.stops.length === 0) return null;
  const author = draftText(value.author, SHIUR_LIMITS.author);
  const description = draftPair(value.description, SHIUR_LIMITS.description);
  return {
    v: 1,
    id: typeof value.id === 'string' && /^[a-z0-9][a-z0-9_-]{0,47}$/.test(value.id) ? value.id : newShiurId(),
    title: draftPair(value.title, SHIUR_LIMITS.title),
    ...(author ? { author } : {}),
    ...(isEmptyPair(description) ? {} : { description }),
    ...(value.playMode === 'guided' || value.playMode === 'shiur' ? { playMode: value.playMode } : {}),
    stops: value.stops.slice(0, SHIUR_CLOUD_LIMITS.stops).map(draftStop),
  };
}

function readKey(storage: DraftStorage, key: string): { draft: TourDraft; savedAt: number } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(storage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
  if (!isFields(raw)) return null;
  // Older versions stored the bare lesson, without a time and without the tour it belonged to.
  const wrapped = isFields(raw.lesson);
  const lesson = readDraftLesson(wrapped ? raw.lesson : raw);
  if (!lesson) return null;
  const savedAt = typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : 0;
  const editingTourId = wrapped && typeof raw.editingTourId === 'string' && raw.editingTourId ? raw.editingTourId : null;
  const unlisted = editingTourId !== null && raw.visibility === 'unlisted' && typeof raw.shareUrl === 'string';
  return {
    savedAt,
    draft: {
      lesson,
      dirty: !wrapped || raw.dirty !== false,
      editingTourId,
      shareUrl: unlisted ? raw.shareUrl as string : null,
      visibility: unlisted ? 'unlisted' : 'private',
    },
  };
}

/**
 * The draft kept on this device, or null. If an older version left a draft under both keys, the newer one wins
 * and the second key is removed. Without times to compare, that is the first key: every change was written there.
 */
export function readTourDraft(storage: DraftStorage): TourDraft | null {
  const main = readKey(storage, TOUR_DRAFT_KEY);
  const old = readKey(storage, OLD_TOUR_DRAFT_KEY);
  if (!old) return main?.draft ?? null;
  const newest = main && main.savedAt >= old.savedAt ? main.draft : old.draft;
  // The old key goes only after the draft is safe under the one that stays.
  if (writeTourDraft(storage, newest)) {
    try { storage.removeItem(OLD_TOUR_DRAFT_KEY); } catch { /* it is read again next time */ }
  }
  return newest;
}

/** Keep the draft on this device. Null removes it. Returns false when the browser did not store it. */
export function writeTourDraft(storage: DraftStorage, draft: TourDraft | null, now: number = Date.now()): boolean {
  try {
    if (!draft) {
      storage.removeItem(TOUR_DRAFT_KEY);
      storage.removeItem(OLD_TOUR_DRAFT_KEY);
      return true;
    }
    const text = JSON.stringify({ v: 2, savedAt: now, ...draft });
    storage.setItem(TOUR_DRAFT_KEY, text);
    return storage.getItem(TOUR_DRAFT_KEY) === text;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// "Save a Copy" before signing in
// ---------------------------------------------------------------------------

/** Remember the shared tour a signed-out visitor wants to keep. It survives the trip to Google and back. */
export function rememberPendingCopy(storage: DraftStorage, lesson: ShiurLesson, now: number = Date.now()): boolean {
  try {
    storage.setItem(PENDING_COPY_KEY, JSON.stringify({ at: now, lesson }));
    return true;
  } catch {
    return false;
  }
}

/** The remembered tour, once. Null when there is none or the request is more than an hour old. */
export function takePendingCopy(storage: DraftStorage, now: number = Date.now()): ShiurLesson | null {
  try {
    const raw: unknown = JSON.parse(storage.getItem(PENDING_COPY_KEY) ?? 'null');
    storage.removeItem(PENDING_COPY_KEY);
    if (!isFields(raw) || typeof raw.at !== 'number' || now - raw.at > PENDING_COPY_MS) return null;
    return sanitizeShiurLesson(raw.lesson, { maxStops: SHIUR_CLOUD_LIMITS.stops });
  } catch {
    return null;
  }
}

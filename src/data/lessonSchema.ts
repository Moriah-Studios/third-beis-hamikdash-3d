/**
 * Zero-backend Shiur lesson schema and URL codec.
 *
 * A teacher builds a lesson of one to eight stops in the Shiur Studio, and the whole lesson
 * travels inside the URL hash (`#shiur=...`). Nothing is stored on a server.
 *
 * A hash is untrusted input. `decodeShiurHash` never throws: it caps the size before decoding,
 * rebuilds every object from known keys only, and drops or trims anything it cannot validate.
 *
 * Every `he` string is pure Hebrew.
 */
import type { InspectableKliId } from '../builders/keilimInspector';
import { PASSPORT_CATALOG } from './progressStore';
import { TEMPLE_ERA_MAP, type TempleEraId } from './eras';
import { SOURCE_MAP } from './sourcesIndex';
import { SHITTAH_CONTROLS, type ShittahOptions } from './shittos';
import { getPublicHref } from '../platform';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ShiurText {
  en: string;
  he?: string;
}

export interface ShiurCameraAmos {
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
}

export interface ShiurChoice {
  en: string;
  he?: string;
}

export type ShiurChallenge =
  | {
      kind: 'mc';
      prompt: ShiurText;
      choices: ShiurChoice[];
      correctIndex: number;
      explanation: ShiurText;
      sourceId?: string;
    }
  | {
      kind: 'find3d';
      prompt: ShiurText;
      targetSourceIds: string[];
      hint?: ShiurText;
      explanation: ShiurText;
    };

export type ShiurLighting = 'dawn' | 'morning' | 'noon' | 'afternoon' | 'sunset' | 'night';
export type ShiurPlayMode = 'shiur' | 'guided';

export interface ShiurStop {
  title: ShiurText;
  note: ShiurText;
  era: TempleEraId;
  cameraAmos?: ShiurCameraAmos;
  /** Optional time-of-day preset for this stop (cloud tours & custom Shiurim). */
  lighting?: ShiurLighting;
  /** Optional solar clock hour (0–24) for this stop. */
  solarHour?: number;
  /** A vessel of the Keilim Studio to inspect on this stop. */
  keilimId?: string;
  /** Highlight the Kedushah zones on this stop. */
  kedushahOverlay?: boolean;
  shittah?: Partial<ShittahOptions>;
  /** A primary source of `SOURCE_MAP`. */
  sourceId?: string;
  challenge?: ShiurChallenge;
}

export interface ShiurLesson {
  v: 1;
  id: string;
  title: ShiurText;
  author?: string;
  description?: ShiurText;
  /** Optional default playback style (`'shiur'` interactive stop-by-stop or `'guided'` read-aloud autopilot). */
  playMode?: ShiurPlayMode;
  stops: ShiurStop[];
}

// ---------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------

export const SHIUR_LIMITS = {
  stops: 8,
  id: 48,
  title: 120,
  author: 60,
  description: 400,
  note: 800,
  prompt: 360,
  choice: 160,
  explanation: 600,
  hint: 240,
  minChoices: 2,
  maxChoices: 5,
  maxTargets: 6,
  /** Longest hash payload that `decodeShiurHash` will even try to read. */
  maxHashChars: 64_000,
  /** A link longer than this may not survive chat apps and QR codes. */
  warnUrlChars: 12_000,
} as const;

export const SHIUR_CLOUD_LIMITS = {
  stops: 24,
  maxJsonBytes: 128_000,
} as const;

export const SHIUR_LIGHTINGS: readonly ShiurLighting[] = ['dawn', 'morning', 'noon', 'afternoon', 'sunset', 'night'];
const SHIUR_LIGHTING_SET: ReadonlySet<string> = new Set(SHIUR_LIGHTINGS);

export const SHIUR_HASH_KEY = 'shiur';

// Reuse the passport labels so lessons can list every vessel without importing the 3D builders.
const sourceAliases: Partial<Record<InspectableKliId, string>> = {
  yam_shel_shlomo: 'rishon_yam_shel_shlomo',
  bigdei_kehunah: 'kohen_gadol',
  chatzotzros_instruments: 'musical_instruments',
  ketores_machtah: 'avodah_ketores',
  solomon_mechonah: 'rishon_ten_mechonot',
  nisuch_sefalim: 'shitin',
  double_paroches: 'paroches',
  thirteen_shofaros: 'har_thirteen_shofaros',
  lechem_defusim: 'shulchan',
  avtinas_machtesh: 'avodah_ketores',
  chavitin_pans: 'service_vessels_93',
  magdala_stone_studio: 'magdala_stone',
  trumpeting_stone_studio: 'trumpeting_place_stone',
  upper_city_menorah_graffito: 'menorah_graffito',
  ketef_hinnom_scrolls: 'ketef_hinnom_scrolls',
  mishkan_yarns_specimen_tray: 'cave_of_skulls_tolaas_shani',
  lb_copper_mirror: 'bronze_age_copper_mirrors',
  qeiyafa_limestone_shrine: 'khirbet_qeiyafa_shrine_and_ostracon',
  shiloh_limestone_altar_horn: 'shiloh_altar_horns_context',
  shiloh_collared_rim_pithos: 'shiloh_collared_rim_pithoi',
  tmsp_immer_yedayah_bullae: 'tmsp_immer_priestly_bulla',
  first_temple_weights_set: 'first_temple_judean_weights_pack',
  armon_hanatziv_capital: 'armon_hanatziv_proto_aeolic',
  givati_ivory_plaque: 'givati_ivory_inlays_vanilla_wine',
  mattityahu_antigonus_coin: 'mattityahu_antigonus_menorah_coin',
  yehud_yrslm_stamp_handles: 'yehud_yrslm_stamp_impressions',
  kelei_even_studio: 'jerusalem_stone_vessels',
  great_revolt_shekel_set: 'great_revolt_shekels_2025_coin',
  nikanor_ossuary: 'nikanor_ossuary_inscription',
  theodotus_inscription: 'theodotus_synagogue_inscription',
};
export const KELI_TABLE = PASSPORT_CATALOG.keilim.map((item) => ({
  ...item, sourceId: sourceAliases[item.id] ?? item.id,
}));
export const SHIUR_KEILIM_IDS: readonly string[] = KELI_TABLE.map(({ id }) => id);

export const SHIUR_ERA_IDS: readonly TempleEraId[] = Object.keys(TEMPLE_ERA_MAP) as TempleEraId[];

export const isShiurEra = (value: unknown): value is TempleEraId =>
  typeof value === 'string' && Object.hasOwn(TEMPLE_ERA_MAP, value);
export const isShiurKeli = (value: unknown): value is InspectableKliId => typeof value === 'string' && SHIUR_KEILIM_IDS.includes(value);
export const isShiurSource = (value: unknown): value is string => typeof value === 'string' && Object.hasOwn(SOURCE_MAP, value);

// ---------------------------------------------------------------------------
// Sanitising helpers
// ---------------------------------------------------------------------------

type Json = unknown;
const isRecord = (value: Json): value is Record<string, Json> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

// Control characters other than tab and newline, bidi overrides and the byte order mark.
// eslint-disable-next-line no-control-regex
const UNSAFE_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F‪-‮⁦-⁩﻿]/g;

/** Trim, remove unsafe characters and cut to `max` UTF-16 units without splitting a surrogate pair. */
export function cleanText(value: Json, max: number, multiline = false): string {
  if (typeof value !== 'string') return '';
  let text = value.replace(UNSAFE_CHARS, '');
  if (!multiline) text = text.replace(/[\t\r\n]+/g, ' ');
  text = text.trim();
  if (text.length > max) {
    text = text.slice(0, max);
    const last = text.charCodeAt(text.length - 1);
    if (last >= 0xd800 && last <= 0xdbff) text = text.slice(0, -1);
    text = text.trimEnd();
  }
  return text;
}

function cleanNumber(value: Json, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(max, Math.max(min, value));
}

const round = (n: number): number => Math.round(n * 100) / 100;

function cleanVec3(value: Json): [number, number, number] | null {
  if (!Array.isArray(value) || value.length !== 3) return null;
  const out: number[] = [];
  for (const item of value) {
    const n = cleanNumber(item, -5000, 5000);
    if (n === null) return null;
    out.push(round(n));
  }
  return out as [number, number, number];
}

function cleanText2(value: Json, max: number, multiline = false): ShiurText | null {
  // The wire format accepts a bare string or `[en, he?]`; the in-memory format is `{ en, he? }`.
  let en: string;
  let he = '';
  if (typeof value === 'string') en = cleanText(value, max, multiline);
  else if (Array.isArray(value)) {
    en = cleanText(value[0], max, multiline);
    he = cleanText(value[1], max, multiline);
  } else if (isRecord(value)) {
    en = cleanText(value.en, max, multiline);
    he = cleanText(value.he, max, multiline);
  } else return null;
  if (!en) return null;
  return he ? { en, he } : { en };
}

function cleanId(value: Json, fallback: string): string {
  const raw = typeof value === 'string' ? value.toLowerCase() : '';
  const id = raw.replace(/[^a-z0-9_-]+/g, '_').replace(/^[_-]+/, '').slice(0, SHIUR_LIMITS.id);
  return id || fallback;
}

function cleanSource(value: Json): string | undefined {
  return isShiurSource(value) ? value : undefined;
}

function cleanShittah(value: Json): Partial<ShittahOptions> | undefined {
  if (!isRecord(value)) return undefined;
  const out: Record<string, unknown> = {};
  for (const control of SHITTAH_CONTROLS) {
    if (!Object.hasOwn(value, control.key)) continue;
    const picked = value[control.key];
    if ((control.values as readonly unknown[]).includes(picked)) out[control.key] = picked;
  }
  return Object.keys(out).length ? (out as Partial<ShittahOptions>) : undefined;
}

function cleanCamera(value: Json): ShiurCameraAmos | undefined {
  if (!isRecord(value)) return undefined;
  const pos = cleanVec3(value.pos);
  const target = cleanVec3(value.target);
  if (!pos || !target) return undefined;
  const fov = cleanNumber(value.fov, 15, 110);
  return fov === null ? { pos, target } : { pos, target, fov: round(fov) };
}

function cleanChallenge(value: Json): ShiurChallenge | undefined {
  if (!isRecord(value)) return undefined;
  const prompt = cleanText2(value.prompt, SHIUR_LIMITS.prompt);
  const explanation = cleanText2(value.explanation, SHIUR_LIMITS.explanation, true);
  if (!prompt || !explanation) return undefined;
  if (value.kind === 'mc') {
    if (!Array.isArray(value.choices)) return undefined;
    const choices: ShiurChoice[] = [];
    for (const item of value.choices.slice(0, SHIUR_LIMITS.maxChoices)) {
      const choice = cleanText2(item, SHIUR_LIMITS.choice);
      if (choice) choices.push(choice);
    }
    const index = value.correctIndex;
    if (choices.length < SHIUR_LIMITS.minChoices || typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= choices.length) return undefined;
    const sourceId = cleanSource(value.sourceId);
    return { kind: 'mc', prompt, choices, correctIndex: index, explanation, ...(sourceId ? { sourceId } : {}) };
  }
  if (value.kind === 'find3d') {
    if (!Array.isArray(value.targetSourceIds)) return undefined;
    const targets: string[] = [];
    for (const id of value.targetSourceIds) {
      if (isShiurSource(id) && !targets.includes(id)) targets.push(id);
      if (targets.length >= SHIUR_LIMITS.maxTargets) break;
    }
    if (!targets.length) return undefined;
    const hint = cleanText2(value.hint, SHIUR_LIMITS.hint);
    return { kind: 'find3d', prompt, targetSourceIds: targets, ...(hint ? { hint } : {}), explanation };
  }
  return undefined;
}

function cleanStop(value: Json): ShiurStop | null {
  if (!isRecord(value)) return null;
  const title = cleanText2(value.title, SHIUR_LIMITS.title);
  const note = cleanText2(value.note, SHIUR_LIMITS.note, true);
  if (!title || !note || !isShiurEra(value.era)) return null;
  const stop: ShiurStop = { title, note, era: value.era };
  const cameraAmos = cleanCamera(value.cameraAmos);
  if (cameraAmos) stop.cameraAmos = cameraAmos;
  if (typeof value.lighting === 'string' && SHIUR_LIGHTING_SET.has(value.lighting)) {
    stop.lighting = value.lighting as ShiurLighting;
  }
  const solarHour = cleanNumber(value.solarHour, 0, 24);
  if (solarHour !== null) stop.solarHour = round(solarHour);
  if (isShiurKeli(value.keilimId)) stop.keilimId = value.keilimId;
  if (value.kedushahOverlay === true) stop.kedushahOverlay = true;
  const shittah = cleanShittah(value.shittah);
  if (shittah) stop.shittah = shittah;
  const sourceId = cleanSource(value.sourceId);
  if (sourceId) stop.sourceId = sourceId;
  const challenge = cleanChallenge(value.challenge);
  if (challenge) stop.challenge = challenge;
  return stop;
}

/**
 * Rebuild a lesson from untrusted data. Returns `null` when no usable stop remains.
 * Invalid stops are dropped, stops past the limit are cut, and unknown ids are removed.
 */
export function sanitizeShiurLesson(value: Json, options: { maxStops?: number } = {}): ShiurLesson | null {
  if (!isRecord(value) || value.v !== 1) return null;
  const title = cleanText2(value.title, SHIUR_LIMITS.title);
  if (!title || !Array.isArray(value.stops)) return null;
  const maxStops = Math.max(1, Math.min(SHIUR_CLOUD_LIMITS.stops, options.maxStops ?? SHIUR_LIMITS.stops));
  const stops: ShiurStop[] = [];
  for (const raw of value.stops.slice(0, maxStops)) {
    const stop = cleanStop(raw);
    if (stop) stops.push(stop);
  }
  if (!stops.length) return null;
  const lesson: ShiurLesson = { v: 1, id: cleanId(value.id, 'shiur_' + hashString(title.en)), title, stops };
  const author = cleanText(value.author, SHIUR_LIMITS.author);
  if (author) lesson.author = author;
  const description = cleanText2(value.description, SHIUR_LIMITS.description, true);
  if (description) lesson.description = description;
  if (value.playMode === 'guided' || value.playMode === 'shiur') lesson.playMode = value.playMode;
  return lesson;
}

/** A short stable hash of a string, base 36. Used only to name a lesson that arrived without a usable id. */
function hashString(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

// ---------------------------------------------------------------------------
// Authoring helpers
// ---------------------------------------------------------------------------

export function newShiurId(): string {
  const random = typeof crypto !== 'undefined' && 'getRandomValues' in crypto
    ? Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('')
    : Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');
  return 'shiur_' + random;
}

export function blankShiurStop(era: TempleEraId = 'bayis_sheni'): ShiurStop {
  return { title: { en: '' }, note: { en: '' }, era };
}

export function blankShiurLesson(): ShiurLesson {
  return { v: 1, id: newShiurId(), title: { en: '' }, stops: [blankShiurStop()] };
}

/** A deep copy that no later edit can reach back into. */
export function cloneShiurLesson(lesson: ShiurLesson): ShiurLesson {
  return JSON.parse(JSON.stringify(lesson)) as ShiurLesson;
}

export interface ShiurIssue {
  /** The stop (1-based) it concerns, or null for the lesson itself. */
  readonly stop: number | null;
  /** The `data-field` of the control to correct in the builder, or null when no one control is at fault. */
  readonly field: 'titleEn' | 'stopTitleEn' | 'noteEn' | 'promptEn' | 'explainEn' | 'choiceEn' | 'addTarget' | null;
  /** Which answer choice (0-based), for `choiceEn`. */
  readonly choice?: number;
  readonly message: string;
}

/** Human-readable problems that keep a draft from being previewed or shared, in reading order. Empty when the draft is sound. */
export function shiurIssues(
  lesson: ShiurLesson,
  lang: 'en' | 'he' = 'en',
  options: { maxStops?: number } = {},
): ShiurIssue[] {
  const issues: ShiurIssue[] = [];
  const he = lang === 'he';
  const maxStops = options.maxStops ?? SHIUR_LIMITS.stops;
  const add = (stop: number | null, field: ShiurIssue['field'], en: string, heMsg: string, choice?: number) =>
    issues.push({ stop, field, message: he ? heMsg : en, ...(choice !== undefined ? { choice } : {}) });
  if (!lesson.title.en.trim()) add(null, 'titleEn', 'Give the tour an English title.', 'יש להזין כותרת באנגלית לסיור.');
  if (!lesson.stops.length) add(null, null, 'Add at least one stop.', 'יש להוסיף לפחות תחנה אחת.');
  if (lesson.stops.length > maxStops) add(null, null, `This format holds at most ${maxStops} stops.`, `ניתן לכלול לכל היותר ${maxStops} תחנות.`);
  lesson.stops.forEach((stop, i) => {
    const at = i + 1;
    if (!stop.title.en.trim()) add(at, 'stopTitleEn', 'Give the stop an English title.', 'יש להזין כותרת באנגלית לתחנה.');
    if (!stop.note.en.trim()) add(at, 'noteEn', 'Write the teacher note in English.', 'יש לכתוב את הערת המורה באנגלית.');
    const c = stop.challenge;
    if (!c) return;
    if (!c.prompt.en.trim()) add(at, 'promptEn', 'The challenge needs an English prompt.', 'יש להזין שאלה באנגלית לאתגר.');
    if (!c.explanation.en.trim()) add(at, 'explainEn', 'The challenge needs an English explanation.', 'יש להזין הסבר באנגלית לאתגר.');
    if (c.kind === 'mc') {
      if (c.choices.length < SHIUR_LIMITS.minChoices) add(at, null, 'A multiple-choice question needs at least two choices.', 'שאלת בחירה צריכה לפחות שתי אפשרויות.');
      const empty = c.choices.findIndex((choice) => !choice.en.trim());
      if (empty >= 0) add(at, 'choiceEn', 'Fill in every choice in English.', 'יש למלא כל אפשרות באנגלית.', empty);
      if (!Number.isInteger(c.correctIndex) || c.correctIndex < 0 || c.correctIndex >= c.choices.length) add(at, null, 'Mark one choice as correct.', 'יש לסמן תשובה אחת כנכונה.');
    } else if (!c.targetSourceIds.some(isShiurSource)) add(at, 'addTarget', 'Pick at least one target for the "Find It in 3D!" challenge.', 'יש לבחור לפחות מבנה אחד לאתגר ״מצאו אותו בתלת־ממד״.');
  });
  return issues;
}

// ---------------------------------------------------------------------------
// URL codec: JSON with short keys, UTF-8, base64url
// ---------------------------------------------------------------------------

const pair = (text: ShiurText): string | [string, string] => (text.he ? [text.en, text.he] : text.en);

function toWire(lesson: ShiurLesson): Json {
  return {
    v: 1,
    i: lesson.id,
    t: pair(lesson.title),
    ...(lesson.author ? { a: lesson.author } : {}),
    ...(lesson.description ? { d: pair(lesson.description) } : {}),
    ...(lesson.playMode ? { m: lesson.playMode } : {}),
    s: lesson.stops.map((stop) => ({
      t: pair(stop.title),
      n: pair(stop.note),
      e: stop.era,
      ...(stop.cameraAmos
        ? { c: { p: stop.cameraAmos.pos.map(round), g: stop.cameraAmos.target.map(round), ...(stop.cameraAmos.fov !== undefined ? { f: round(stop.cameraAmos.fov) } : {}) } }
        : {}),
      ...(stop.lighting ? { l: stop.lighting } : {}),
      ...(stop.solarHour !== undefined ? { o: round(stop.solarHour) } : {}),
      ...(stop.keilimId ? { k: stop.keilimId } : {}),
      ...(stop.kedushahOverlay ? { z: 1 } : {}),
      ...(stop.shittah && Object.keys(stop.shittah).length ? { h: stop.shittah } : {}),
      ...(stop.sourceId ? { r: stop.sourceId } : {}),
      ...(stop.challenge ? { q: challengeToWire(stop.challenge) } : {}),
    })),
  };
}

function challengeToWire(c: ShiurChallenge): Json {
  if (c.kind === 'mc') {
    return { k: 'm', p: pair(c.prompt), c: c.choices.map(pair), i: c.correctIndex, x: pair(c.explanation), ...(c.sourceId ? { r: c.sourceId } : {}) };
  }
  return { k: 'f', p: pair(c.prompt), t: c.targetSourceIds, ...(c.hint ? { h: pair(c.hint) } : {}), x: pair(c.explanation) };
}

function challengeFromWire(value: Json): Json {
  if (!isRecord(value)) return null;
  if (value.k === 'm') {
    return { kind: 'mc', prompt: value.p, choices: value.c, correctIndex: value.i, explanation: value.x, sourceId: value.r };
  }
  if (value.k === 'f') {
    return { kind: 'find3d', prompt: value.p, targetSourceIds: value.t, hint: value.h, explanation: value.x };
  }
  return null;
}

function fromWire(value: Json): Json {
  if (!isRecord(value)) return null;
  return {
    v: value.v,
    id: value.i,
    title: value.t,
    author: value.a,
    description: value.d,
    playMode: value.m,
    stops: Array.isArray(value.s)
      ? value.s.slice(0, SHIUR_LIMITS.stops).map((raw: Json) => {
          if (!isRecord(raw)) return null;
          const cam = isRecord(raw.c) ? { pos: raw.c.p, target: raw.c.g, fov: raw.c.f } : undefined;
          return {
            title: raw.t,
            note: raw.n,
            era: raw.e,
            cameraAmos: cam,
            lighting: raw.l,
            solarHour: raw.o,
            keilimId: raw.k,
            kedushahOverlay: raw.z === 1,
            shittah: raw.h,
            sourceId: raw.r,
            challenge: challengeFromWire(raw.q),
          };
        })
      : null,
  };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(text: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1) return null;
  const padded = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** `#shiur=...` for a lesson. The lesson is cleaned first, so what is shared is what a reader will see. */
export function encodeShiurHash(lesson: ShiurLesson): string {
  const clean = sanitizeShiurLesson(lesson);
  if (!clean) throw new RangeError('The Shiur has no complete stop to share.');
  const bytes = new TextEncoder().encode(JSON.stringify(toWire(clean)));
  return `#${SHIUR_HASH_KEY}=${bytesToBase64Url(bytes)}`;
}

/** Pull the `shiur` payload out of a hash such as `#shiur=abc` or `#foo=1&shiur=abc`. */
function payloadOf(hash: string): string | null {
  if (typeof hash !== 'string') return null;
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  for (const part of body.split('&')) {
    if (part.startsWith(SHIUR_HASH_KEY + '=')) return part.slice(SHIUR_HASH_KEY.length + 1);
  }
  return null;
}

export const hasShiurHash = (hash: string): boolean => payloadOf(hash) !== null;

/** The lesson in a hash, or `null` when the hash holds none or a damaged one. Never throws. */
export function decodeShiurHash(hash: string): ShiurLesson | null {
  try {
    const payload = payloadOf(hash);
    if (!payload || payload.length > SHIUR_LIMITS.maxHashChars) return null;
    const bytes = base64UrlToBytes(payload);
    if (!bytes) return null;
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return sanitizeShiurLesson(fromWire(JSON.parse(text)));
  } catch {
    return null;
  }
}

/**
 * The full link to a lesson: this page, the language and the lesson. Nothing else of the address goes along, so that a
 * teacher's own `?quality=`, `?live=` or open tour never reaches the students.
 */
export function shiurShareUrl(lesson: ShiurLesson, base: string = getPublicHref(), lang?: string): string {
  const hash = encodeShiurHash(lesson);
  if (!URL.canParse(base)) return hash;
  const from = new URL(base);
  const page = new URL(from.pathname, from.origin);
  const language = lang ?? from.searchParams.get('lang');
  if (language) page.searchParams.set('lang', language);
  return page.href + hash;
}

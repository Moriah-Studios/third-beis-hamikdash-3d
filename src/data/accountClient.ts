/**
 * Lightweight client for optional user accounts, cloud-saved custom tours/Shiurim,
 * saved 3D views & Torah source bookmarks, custom Shittah presets, and Learning Passport sync.
 *
 * Zero DOM/UI dependencies so startup stays tiny and tests can import cleanly.
 */
import type { ShiurLesson, ShiurPlayMode, ShiurText } from './lessonSchema';
import {
  getPassportState,
  isApplyingRemoteMerge,
  mergePassportState,
  resetPassport,
  subscribePassport,
  type PassportState,
} from './progressStore';
import type { TempleEraId } from './eras';
import type { Lang } from './i18n';
import type { AmahStandardId } from './units';
import { apiFetch, clearAuthToken, getApiBaseUrl, isNativeApp, openExternalAuthUrl, readSecret, setAuthToken, writeSecret } from '../platform';

export interface AccountUser {
  readonly id?: number;
  readonly sub: string;
  readonly hasGoogle: boolean;
  readonly email: string;
  readonly name: string;
  readonly role?: 'user' | 'admin';
  readonly createdAt?: string;
}

export interface CloudTourSummary {
  readonly id: string;
  readonly title: ShiurText;
  readonly description?: ShiurText;
  readonly playMode: ShiurPlayMode;
  readonly visibility: 'private' | 'unlisted';
  readonly shareToken: string | null;
  readonly shareUrl: string | null;
  readonly stopCount: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CloudTourRecord extends CloudTourSummary {
  readonly lesson: ShiurLesson;
}

export interface SharedTourRecord {
  readonly id: string;
  readonly title: ShiurText;
  readonly description?: ShiurText;
  readonly author?: string;
  readonly playMode: ShiurPlayMode;
  readonly stopCount: number;
  readonly updatedAt: string;
  readonly lesson: ShiurLesson;
}

export interface ViewBookmarkPayload {
  readonly cameraAmos: {
    readonly pos: [number, number, number];
    readonly target: [number, number, number];
    readonly fov?: number;
  };
  readonly solarHour?: number;
  readonly shittah?: Record<string, string>;
  readonly overlays?: {
    readonly kedushah?: boolean;
    readonly sanctuaryCutaway?: boolean;
    readonly matmoniyos?: boolean;
    readonly existingPlatform?: boolean;
  };
  readonly today?: 'off' | 'overlay' | 'present_only';
}

export interface UserBookmark {
  readonly id: string;
  readonly kind: 'view' | 'source';
  readonly title: string;
  readonly note: string;
  readonly eraId: TempleEraId | '';
  readonly sourceId: string;
  readonly payload: ViewBookmarkPayload | Record<string, unknown>;
  readonly createdAt?: string;
  readonly updatedAt: string;
}

export interface UserShittahPreset {
  readonly id: string;
  readonly name: string;
  readonly note: string;
  readonly options: Record<string, string>;
  readonly createdAt?: string;
  readonly updatedAt: string;
}

export interface UserPrefs {
  readonly lang?: Lang;
  readonly amahStandard?: AmahStandardId;
  readonly shittahQuery?: string;
  readonly realismMode?: 'classroom' | 'realistic';
  readonly overheardVoices?: boolean;
}

export interface AccountSnapshot {
  readonly status: 'loading' | 'signed_out' | 'signed_in' | 'unavailable';
  readonly authConfigured: boolean;
  readonly emailConfigured: boolean;
  readonly providers: { readonly password: boolean; readonly google: boolean };
  readonly user: AccountUser | null;
  readonly authProvider: string | null;
  /** The account has a password, whichever way this session signed in. */
  readonly hasPassword: boolean;
  readonly emailVerified: boolean;
  readonly marketingEmailsOptIn: boolean;
  readonly emailConsentAt: string;
  readonly mustChangePassword: boolean;
  readonly tours: readonly CloudTourSummary[];
  readonly bookmarks: readonly UserBookmark[];
  readonly presets: readonly UserShittahPreset[];
  /** Why saved tours, views or presets could not be loaded, so an empty list is not taken for "none saved". */
  readonly loadError: string | null;
  readonly syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  readonly syncError: string | null;
  /** The last sync that succeeded. A later failure does not change it. */
  readonly lastSyncedAt: string | null;
  /** Set while this device holds progress that is not in the account and the user has not said what to do with it. Nothing syncs until then. */
  readonly passportMerge: { readonly localOnly: number } | null;
}

export type AccountListener = (snap: AccountSnapshot) => void;

type ApiResult<T> = { readonly ok: true } & T | { readonly ok: false; readonly error: string; readonly status: number };

const EMPTY_SNAPSHOT: AccountSnapshot = {
  status: 'loading',
  authConfigured: false,
  emailConfigured: false,
  providers: { password: false, google: false },
  user: null,
  authProvider: null,
  hasPassword: false,
  emailVerified: false,
  marketingEmailsOptIn: false,
  emailConsentAt: '',
  mustChangePassword: false,
  tours: [],
  bookmarks: [],
  presets: [],
  loadError: null,
  syncStatus: 'idle',
  syncError: null,
  lastSyncedAt: null,
  passportMerge: null,
};

/** Everything that belongs to a signed-in user, cleared. What the site offers (providers, email) is left as it is. */
const NO_USER = {
  user: null,
  authProvider: null,
  hasPassword: false,
  emailVerified: false,
  marketingEmailsOptIn: false,
  emailConsentAt: '',
  mustChangePassword: false,
  tours: [],
  bookmarks: [],
  presets: [],
  loadError: null,
  syncStatus: 'idle',
  syncError: null,
  lastSyncedAt: null,
  passportMerge: null,
} as const satisfies Partial<AccountSnapshot>;

/** The account whose progress this device's Learning Passport holds. */
const PASSPORT_LINK_KEY = 'mikdash-passport-account-v1';
/** Progress made on this device by someone who chose to keep it out of the account. Put back at sign-out. */
const GUEST_PASSPORT_KEY = 'mikdash-passport-guest-v1';

let snapshot: AccountSnapshot = { ...EMPTY_SNAPSHOT };
let lastError: string | null = null;
let pendingRemotePassport: PassportState | null = null;
const listeners = new Set<AccountListener>();
let passportUnsub: (() => void) | null = null;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let onRemotePrefs: ((prefs: UserPrefs) => void) | null = null;

function setSnapshot(patch: Partial<AccountSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const fn of listeners) {
    try {
      fn(snapshot);
    } catch {
      // Never break sibling subscribers.
    }
  }
}

export function getAccountSnapshot(): AccountSnapshot {
  return snapshot;
}

export function subscribeAccount(fn: AccountListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function setRemotePrefsHandler(handler: ((prefs: UserPrefs) => void) | null): void {
  onRemotePrefs = handler;
}

/** The code of the most recent failed request. For callers that are told only that something failed. */
export function lastAccountError(): string | null {
  return lastError;
}

function readStored(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Returns false when this browser does not keep the value. */
function writeStored(key: string, value: string | null): boolean {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
    return value === null || globalThis.localStorage?.getItem(key) === value;
  } catch {
    return false;
  }
}

function readGuestPassport(): Partial<PassportState> | null {
  const raw = readStored(GUEST_PASSPORT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Partial<PassportState>;
  } catch {
    return null;
  }
}

/** After sign-out: put back the progress that was kept out of the account and forget which account was here. */
function releasePassport(): void {
  const guest = readGuestPassport();
  if (guest) mergePassportState(guest);
  writeStored(GUEST_PASSPORT_KEY, null);
  writeStored(PASSPORT_LINK_KEY, null);
  pendingRemotePassport = null;
}

const accountKeyOf = (user: AccountUser | null): string => (user ? String(user.id ?? user.sub) : '');

async function apiJson<T extends Record<string, unknown>>(
  url: string,
  init?: RequestInit,
): Promise<ApiResult<T>> {
  try {
    const resp = await apiFetch(url, {
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
      ...init,
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || data.ok === false) {
      lastError = typeof data.error === 'string' ? data.error : `http_${resp.status}`;
      return { ok: false, error: lastError, status: resp.status };
    }
    // An app gets its session here, on sign-in and again when the password or the name changes. The website has a cookie.
    if (isNativeApp() && typeof data.token === 'string') {
      await setAuthToken(data.token);
      delete data.token;
    }
    return { ...(data as T), ok: true };
  } catch {
    lastError = 'network_error';
    return { ok: false, error: lastError, status: 0 };
  }
}

function stopPassportAutoSync(): void {
  if (syncTimer !== null) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  passportUnsub?.();
  passportUnsub = null;
}

function ensurePassportAutoSync(): void {
  if (passportUnsub) return;
  passportUnsub = subscribePassport(() => {
    if (snapshot.status !== 'signed_in' || snapshot.passportMerge || isApplyingRemoteMerge()) return;
    if (syncTimer !== null) clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      syncTimer = null;
      if (snapshot.status === 'signed_in') {
        void syncPassportNow();
      }
    }, 2000);
  });
}

function passportSignature(p: Partial<PassportState>): string {
  return JSON.stringify({
    e: [...(p.erasVisited ?? [])].sort(),
    k: [...(p.keilimInspected ?? [])].sort(),
    p: [...(p.playthroughsCompleted ?? [])].sort(),
    b: [...(p.mitzvahBadges ?? [])].sort(),
    s: [...(p.storiesWatched ?? [])].sort(),
    sh: [...(p.shittosExplored ?? [])].sort(),
    src: [...(p.sourcesRead ?? [])].sort(),
    q: [...(p.shiurimCompleted ?? [])].map((x) => `${x.id}:${x.score}/${x.total}`).sort(),
  });
}

/** How many passport entries, or better Shiur scores, are on this device but not in the account. */
export function countLocalOnlyProgress(local: Partial<PassportState>, remote: Partial<PassportState> | null | undefined): number {
  const missing = (mine: readonly string[] | undefined, theirs: readonly string[] | undefined): number => {
    const known = new Set(theirs ?? []);
    return (mine ?? []).filter((id) => !known.has(id)).length;
  };
  const scores = new Map((remote?.shiurimCompleted ?? []).map((s) => [s.id, s.score]));
  return missing(local.erasVisited, remote?.erasVisited)
    + missing(local.keilimInspected, remote?.keilimInspected)
    + missing(local.playthroughsCompleted, remote?.playthroughsCompleted)
    + missing(local.mitzvahBadges, remote?.mitzvahBadges)
    + missing(local.storiesWatched, remote?.storiesWatched)
    + missing(local.shittosExplored, remote?.shittosExplored)
    + missing(local.sourcesRead, remote?.sourcesRead)
    + (local.shiurimCompleted ?? []).filter((s) => s.score > (scores.get(s.id) ?? -1)).length;
}

/** Opening the page records the era it opens in, for every visitor. That alone is not progress to ask about. */
function onlyOpenedPage(local: Partial<PassportState>): boolean {
  return (local.erasVisited ?? []).length === 1 && countLocalOnlyProgress(local, null) === 1;
}

export async function syncPassportNow(prefs?: UserPrefs): Promise<boolean> {
  if (snapshot.status !== 'signed_in' || snapshot.mustChangePassword || snapshot.passportMerge) return false;
  setSnapshot({ syncStatus: 'syncing' });
  const local = getPassportState();
  const res = await apiJson<{ passport: PassportState; passportUpdatedAt: string }>('/api/account/state', {
    method: 'PUT',
    body: JSON.stringify({ passport: local, ...(prefs ? { prefs } : {}) }),
  });
  if (!res.ok) {
    setSnapshot({ syncStatus: 'error', syncError: res.error });
    return false;
  }
  if (res.passport) mergePassportState(res.passport);
  setSnapshot({ syncStatus: 'synced', syncError: null, lastSyncedAt: res.passportUpdatedAt || new Date().toISOString() });
  return true;
}

/**
 * Answer to `passportMerge`. `merge` adds this device's progress to the account. `separate` sets it aside
 * until sign-out and shows the account's own progress. Returns true when the account is in sync afterwards.
 */
export async function resolvePassportMerge(choice: 'merge' | 'separate'): Promise<boolean> {
  if (snapshot.status !== 'signed_in' || !snapshot.passportMerge) return false;
  if (choice === 'separate') {
    const earlier = readGuestPassport();
    if (earlier) mergePassportState(earlier);
    // Nothing is removed from this device unless the copy was really stored.
    if (!writeStored(GUEST_PASSPORT_KEY, JSON.stringify(getPassportState()))) return false;
    resetPassport();
  }
  const remote = pendingRemotePassport;
  pendingRemotePassport = null;
  writeStored(PASSPORT_LINK_KEY, accountKeyOf(snapshot.user));
  mergePassportState(remote);
  setSnapshot({ passportMerge: null });
  return syncPassportNow();
}

export async function savePrefs(prefs: UserPrefs): Promise<boolean> {
  if (snapshot.status !== 'signed_in' || snapshot.mustChangePassword) return false;
  const res = await apiJson<{ prefs: UserPrefs }>('/api/account/state', {
    method: 'PUT',
    body: JSON.stringify({ prefs }),
  });
  return res.ok;
}

export async function refreshAccountData(applyRemotePrefs = false): Promise<void> {
  if (snapshot.status !== 'signed_in' || snapshot.mustChangePassword) return;
  const [stateRes, toursRes, bmRes, presetsRes] = await Promise.all([
    apiJson<{ passport: PassportState; passportUpdatedAt: string; prefs: UserPrefs }>('/api/account/state'),
    apiJson<{ tours: CloudTourSummary[] }>('/api/tours'),
    apiJson<{ bookmarks: UserBookmark[] }>('/api/bookmarks'),
    apiJson<{ presets: UserShittahPreset[] }>('/api/shittah-presets'),
  ]);
  const patch: { -readonly [K in keyof AccountSnapshot]?: AccountSnapshot[K] } = {};
  if (toursRes.ok && Array.isArray(toursRes.tours)) patch.tours = toursRes.tours;
  if (bmRes.ok && Array.isArray(bmRes.bookmarks)) patch.bookmarks = bmRes.bookmarks;
  if (presetsRes.ok && Array.isArray(presetsRes.presets)) patch.presets = presetsRes.presets;
  const failedList = [toursRes, bmRes, presetsRes].find((r) => !r.ok);
  patch.loadError = failedList && !failedList.ok ? failedList.error : null;
  if (snapshot.status !== 'signed_in') return;
  if (!stateRes.ok) {
    patch.syncStatus = 'error';
    patch.syncError = stateRes.error;
  } else {
    const localBefore = getPassportState();
    const remotePassport = stateRes.passport;
    const localOnly = countLocalOnlyProgress(localBefore, remotePassport);
    const accountKey = accountKeyOf(snapshot.user);
    if (localOnly > 0 && !onlyOpenedPage(localBefore) && readStored(PASSPORT_LINK_KEY) !== accountKey) {
      // First sign-in with progress already on this device. It may be someone else's, so ask before sending it.
      pendingRemotePassport = remotePassport;
      patch.passportMerge = { localOnly };
      patch.syncStatus = 'idle';
      patch.syncError = null;
    } else {
      pendingRemotePassport = null;
      patch.passportMerge = null;
      writeStored(PASSPORT_LINK_KEY, accountKey);
      mergePassportState(remotePassport);
      const localAfter = getPassportState();
      if (passportSignature(localAfter) !== passportSignature(remotePassport)) {
        setSnapshot({ passportMerge: null });
        void syncPassportNow();
      } else {
        patch.syncStatus = 'synced';
        patch.syncError = null;
        patch.lastSyncedAt = stateRes.passportUpdatedAt || localBefore.updatedAtIso || new Date().toISOString();
      }
    }
    if (applyRemotePrefs && stateRes.prefs && Object.keys(stateRes.prefs).length > 0) {
      onRemotePrefs?.(stateRes.prefs);
    }
  }
  setSnapshot(patch);
}

/**
 * Single shared `/auth/me` session probe for the entire app (replaces ad-hoc fetches).
 * Safe when offline or unconfigured: never throws.
 */
export async function initAccountSession(opts: { loadData?: boolean; applyRemotePrefs?: boolean } = {}): Promise<AccountSnapshot> {
  const res = await apiJson<{
    signedIn: boolean;
    user: AccountUser | null;
    authProvider?: string;
    hasPassword?: boolean;
    mustChangePassword?: boolean;
    emailVerified?: boolean;
    marketingEmailsOptIn?: boolean;
    emailConsentAt?: string;
    authConfigured?: boolean;
    emailConfigured?: boolean;
    providers?: { password: boolean; google: boolean };
  }>('/auth/me');

  if (!res.ok) {
    stopPassportAutoSync();
    setSnapshot({
      status: 'unavailable',
      authConfigured: false,
      emailConfigured: false,
      providers: { password: false, google: false },
      ...NO_USER,
    });
    return snapshot;
  }

  const providers = res.providers ?? { password: false, google: false };
  if (!res.signedIn || !res.user) {
    stopPassportAutoSync();
    if (isNativeApp()) await clearAuthToken();
    setSnapshot({
      status: 'signed_out',
      authConfigured: Boolean(res.authConfigured),
      emailConfigured: Boolean(res.emailConfigured),
      providers,
      ...NO_USER,
    });
    return snapshot;
  }

  setSnapshot({
    status: 'signed_in',
    authConfigured: Boolean(res.authConfigured),
    emailConfigured: Boolean(res.emailConfigured),
    providers,
    user: res.user,
    authProvider: res.authProvider ?? null,
    hasPassword: res.hasPassword ?? res.authProvider === 'password',
    emailVerified: Boolean(res.emailVerified),
    marketingEmailsOptIn: Boolean(res.marketingEmailsOptIn),
    emailConsentAt: typeof res.emailConsentAt === 'string' ? res.emailConsentAt : '',
    mustChangePassword: Boolean(res.mustChangePassword),
  });
  ensurePassportAutoSync();
  if (opts.loadData !== false && !res.mustChangePassword) {
    await refreshAccountData(Boolean(opts.applyRemotePrefs));
  }
  return snapshot;
}

export async function loginAccount(email: string, password: string): Promise<ApiResult<{ user: AccountUser; mustChangePassword?: boolean }>> {
  const res = await apiJson<{ user: AccountUser; mustChangePassword?: boolean }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (res.ok) {
    await initAccountSession({ loadData: !res.mustChangePassword, applyRemotePrefs: true });
  }
  return res;
}

type GooglePopupResult = { ok: boolean; fallback?: boolean; redirect?: string; error?: string };
type GoogleMode = 'login' | 'link';
interface GoogleAttempt {
  id: string;
  mode: GoogleMode;
  popup: Window;
  finish(result: GooglePopupResult): void;
  cancel(): void;
}

const GOOGLE_TIMEOUT = 600_000;
let activeGoogle: GoogleAttempt | null = null;
let googleChannel: BroadcastChannel | undefined;
const detached = new Map<string, { mode: GoogleMode; expires: number }>();

export function focusGooglePopup(): boolean {
  if (!activeGoogle) return false;
  try { activeGoogle.popup.focus(); } catch { /* Browser isolation can detach this handle. */ }
  return true;
}

export function cancelGooglePopup(): void {
  activeGoogle?.cancel();
}

export function disposeGoogleSignIn(): void {
  cancelGooglePopup();
  googleChannel?.close();
  googleChannel = undefined;
  detached.clear();
  window.removeEventListener('pagehide', disposeGoogleSignIn);
}

const refreshAfterGoogle = () => initAccountSession({ loadData: true, applyRemotePrefs: false });

function receiveGoogle({ data }: MessageEvent): void {
  if (data?.type !== 'mikdash-auth-complete' || typeof data.ok !== 'boolean') return;
  if (activeGoogle && data.attemptId === activeGoogle.id && data.mode === activeGoogle.mode) {
    activeGoogle.finish(data.ok ? { ok: true } : { ok: false, error: typeof data.error === 'string' ? data.error : 'oauth_failed' });
    return;
  }
  // A provider's COOP can make a still-open popup look closed. Only accept a
  // late result for a transaction that this tab actually started.
  const pending = detached.get(data.attemptId);
  if (!pending || pending.mode !== data.mode) return;
  detached.delete(data.attemptId);
  if (pending.expires > Date.now() && data.ok) void refreshAfterGoogle();
}

function listenForGoogle(): void {
  if (googleChannel) return;
  try {
    googleChannel = new window.BroadcastChannel('mikdash-auth');
    googleChannel.onmessage = receiveGoogle;
    window.addEventListener('pagehide', disposeGoogleSignIn);
  } catch { /* The same-origin opener still works without BroadcastChannel. */ }
}

export async function unlinkGoogle(currentPassword: string): Promise<GooglePopupResult> {
  const res = await apiJson('/auth/google/unlink', { method: 'POST', body: JSON.stringify({ currentPassword }) });
  if (!res.ok) return { ok: false, error: res.error };
  const current = await refreshAfterGoogle();
  return current.user && !current.user.hasGoogle ? { ok: true } : { ok: false, error: lastAccountError() ?? 'not_authenticated' };
}

/** Open in the click gesture. For links, reserve the window while the Worker checks the current password. */
export async function startWebGooglePopup(
  { mode = 'login', emailConsent, signal, currentPassword, lang = 'en' }: {
    mode?: GoogleMode; emailConsent?: boolean; signal?: AbortSignal; currentPassword?: string; lang?: Lang;
  } = {},
  onOpened?: () => void,
): Promise<GooglePopupResult> {
  if (focusGooglePopup()) {
    onOpened?.();
    return { ok: false, error: 'oauth_cancelled' };
  }
  const attemptId = randomText();
  const query = new URLSearchParams({ popup: '1', mode, attemptId, lang });
  if (emailConsent && mode === 'login') query.set('email_consent', '1');
  const target = `/auth/google/login?${query}`;
  const authorize = () => apiJson('/auth/google/link-auth', {
    method: 'POST', body: JSON.stringify({ currentPassword, attemptId }), signal,
  });
  const left = Math.round((window.screenX || 0) + (window.innerWidth - 500) / 2);
  const top = Math.round((window.screenY || 0) + (window.innerHeight - 640) / 2);
  let popup: Window | null;
  try {
    popup = window.open(mode === 'link' ? 'about:blank' : target, '_blank', `popup=yes,width=500,height=640,left=${left},top=${top}`);
  } catch {
    popup = null;
  }
  if (!popup || popup.closed) {
    if (mode === 'login') return { ok: false, fallback: true };
    const auth = await authorize();
    if (!auth.ok) return { ok: false, error: auth.error };
    query.delete('popup');
    query.set('next', window.location.pathname + window.location.search);
    return { ok: false, fallback: true, redirect: `/auth/google/login?${query}` };
  }
  onOpened?.();
  listenForGoogle();
  const originalUser = snapshot.user?.id;
  const expires = Date.now() + GOOGLE_TIMEOUT;
  for (const [id, pending] of detached) if (pending.expires <= Date.now()) detached.delete(id);
  const result = await new Promise<GooglePopupResult>((resolve) => {
    let grace: number | undefined;
    const finish = (answer: GooglePopupResult): void => {
      if (activeGoogle?.id !== attemptId) return;
      window.clearInterval(poll);
      window.clearTimeout(grace);
      window.clearTimeout(deadline);
      window.removeEventListener('message', fromPopup);
      window.removeEventListener('pagehide', cancel);
      signal?.removeEventListener('abort', cancel);
      activeGoogle = null;
      resolve(answer);
    };
    const cancel = (): void => {
      finish({ ok: false, error: 'oauth_cancelled' });
      try { popup.close(); } catch { /* The browser may have detached the popup. */ }
    };
    const fromPopup = (event: MessageEvent): void => {
      if (event.origin === window.location.origin && event.source === popup) receiveGoogle(event);
    };
    const checkClosed = async () => {
      const me = await apiJson<{ signedIn: boolean; user: AccountUser | null }>('/auth/me');
      if (activeGoogle?.id !== attemptId) return;
      if (me.ok && me.signedIn && me.user && (mode === 'login' ? me.user.id !== originalUser : me.user.id === originalUser && me.user.hasGoogle)) {
        finish({ ok: true });
      } else {
        if (googleChannel) detached.set(attemptId, { mode, expires });
        finish({ ok: false, error: 'oauth_cancelled' });
      }
    };
    activeGoogle = { popup, id: attemptId, mode, finish, cancel };
    window.addEventListener('message', fromPopup);
    window.addEventListener('pagehide', cancel);
    const deadline = window.setTimeout(cancel, GOOGLE_TIMEOUT);
    const poll = window.setInterval(() => {
      if (popup.closed && document.hasFocus?.() !== false && grace === undefined) {
        grace = window.setTimeout(() => { void checkClosed(); }, 500);
      }
    }, 250);
    if (signal?.aborted) { cancel(); return; }
    signal?.addEventListener('abort', cancel);
    if (mode === 'link') void authorize().then((auth) => {
      if (activeGoogle?.id !== attemptId) return;
      if (auth.ok) {
        try { popup.location.replace(target); return; } catch { /* Closed before authorization. */ }
      }
      finish({ ok: false, error: auth.ok ? 'oauth_cancelled' : auth.error });
      popup.close();
    });
  });
  if (!result.ok) return result;
  // Messages carry no identity. Only the HttpOnly session can supply one.
  const current = await refreshAfterGoogle();
  if (current.status === 'unavailable') return { ok: false, error: lastAccountError() ?? 'network_error' };
  if (!current.user || (mode === 'link' && (current.user.id !== originalUser || !current.user.hasGoogle))) {
    return { ok: false, error: 'not_authenticated' };
  }
  return result;
}

// ---- Google sign-in in the apps (OAuth with PKCE, in the browser of the phone) ------------------------------------

const NATIVE_REDIRECT_URI = 'app.mikdash:/auth/callback';
const NATIVE_REDIRECT_PAGE = 'https://mikdash.app/auth/native/done';
/** The app may be closed while the browser is in front, so what it must remember is in the secure store. */
const NATIVE_SIGN_IN_KEY = 'google-sign-in';
const NATIVE_SIGN_IN_LIMIT_MS = 15 * 60 * 1000;

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const randomText = (): string => base64Url(crypto.getRandomValues(new Uint8Array(32)));

/** Opens Google sign-in in the browser. The answer comes back through `completeNativeAuthCallback`. False when no browser opened. */
export async function startNativeGoogleSignIn(): Promise<boolean> {
  if (!isNativeApp()) return false;
  const state = randomText();
  const verifier = randomText();
  const challenge = base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  await writeSecret(NATIVE_SIGN_IN_KEY, JSON.stringify({ state, verifier, startedAt: Date.now() }));
  const query = new URLSearchParams({
    state, code_challenge: challenge, code_challenge_method: 'S256', redirect_uri: NATIVE_REDIRECT_URI, email_consent: '1',
  });
  return openExternalAuthUrl(`${getApiBaseUrl()}/auth/native/start?${query.toString()}`);
}

/**
 * Finishes the sign-in with the link that opened the app. Null when the link has nothing to do with a sign-in that this
 * device started: another link, an old one, or one that somebody else sent.
 */
export async function completeNativeAuthCallback(link: string): Promise<{ readonly ok: true } | { readonly ok: false; readonly error: string } | null> {
  if (!isNativeApp()) return null;
  let url: URL;
  try { url = new URL(link); } catch { return null; }
  const isScheme = url.protocol === 'app.mikdash:' && url.pathname === '/auth/callback';
  if (!isScheme && `${url.origin}${url.pathname}` !== NATIVE_REDIRECT_PAGE) return null;
  let pending: { state?: unknown; verifier?: unknown; startedAt?: unknown } = {};
  try { pending = JSON.parse((await readSecret(NATIVE_SIGN_IN_KEY)) ?? '{}') as typeof pending; } catch { /* Nothing was started. */ }
  const { state, verifier, startedAt } = pending;
  if (typeof state !== 'string' || typeof verifier !== 'string' || typeof startedAt !== 'number') return null;
  if (url.searchParams.get('state') !== state || Date.now() - startedAt > NATIVE_SIGN_IN_LIMIT_MS) return null;
  await writeSecret(NATIVE_SIGN_IN_KEY, null);
  const code = url.searchParams.get('code');
  if (!code) return { ok: false, error: url.searchParams.get('error') ?? 'oauth_failed' };
  const res = await apiJson<{ user: AccountUser }>('/auth/native/token', {
    method: 'POST',
    body: JSON.stringify({ code, code_verifier: verifier, redirect_uri: NATIVE_REDIRECT_URI }),
  });
  if (!res.ok) return { ok: false, error: res.error };
  await initAccountSession({ loadData: true, applyRemotePrefs: true });
  return { ok: true };
}

export async function registerAccount(
  email: string,
  password: string,
  name: string,
  emailConsent: boolean,
): Promise<ApiResult<{ user: AccountUser; emailVerified: boolean; verificationEmailSent?: boolean }>> {
  const res = await apiJson<{ user: AccountUser; emailVerified: boolean; verificationEmailSent?: boolean }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name, emailConsent }),
  });
  if (res.ok) {
    await initAccountSession({ loadData: true, applyRemotePrefs: false });
  }
  return res;
}

/**
 * Sign out. The session on this device ends only when the server confirms it, because the sign-in
 * cookie is out of reach of this page. After any error the user is still signed in.
 *
 * `clearPassport` also removes the account's progress from this device, once it is safely in the account.
 */
export async function logoutAccount(
  allSessions = false,
  opts: { clearPassport?: boolean } = {},
): Promise<ApiResult<{ revokedAll?: boolean }>> {
  // While the merge question is open, the progress on this device is not the account's and stays.
  const clearPassport = Boolean(opts.clearPassport) && !snapshot.passportMerge;
  if (clearPassport && !(await syncPassportNow())) {
    return { ok: false, error: 'passport_not_synced', status: 0 };
  }
  const res = await apiJson<{ revokedAll?: boolean }>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ allSessions }),
  });
  if (!res.ok) return res;
  stopPassportAutoSync();
  if (isNativeApp()) await clearAuthToken();
  setSnapshot({ status: 'signed_out', ...NO_USER });
  if (clearPassport) resetPassport();
  releasePassport();
  return res;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<ApiResult<{ mustChangePassword: boolean }>> {
  const res = await apiJson<{ mustChangePassword: boolean }>('/auth/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (res.ok) {
    setSnapshot({ mustChangePassword: false, hasPassword: true });
    await refreshAccountData(false);
  }
  return res;
}

export async function verifyEmailToken(token: string): Promise<ApiResult<{ email: string; emailVerified: boolean }>> {
  const res = await apiJson<{ email: string; emailVerified: boolean }>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
  if (res.ok && snapshot.status === 'signed_in') {
    setSnapshot({ emailVerified: true });
  }
  return res;
}

export async function resendVerificationEmail(): Promise<ApiResult<{ sent?: boolean; alreadyVerified?: boolean }>> {
  const res = await apiJson<{ sent?: boolean; alreadyVerified?: boolean }>('/auth/verify-email/resend', {
    method: 'POST',
  });
  if (res.ok && res.alreadyVerified) {
    setSnapshot({ emailVerified: true });
  }
  return res;
}

export async function requestPasswordReset(email: string, next = '/'): Promise<ApiResult<Record<string, never>>> {
  return apiJson('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email, next }),
  });
}

export async function resetPasswordWithToken(token: string, newPassword: string): Promise<ApiResult<{ user: AccountUser }>> {
  const res = await apiJson<{ user: AccountUser }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  });
  if (res.ok) {
    await initAccountSession({ loadData: true, applyRemotePrefs: true });
  }
  return res;
}

export async function updateAccountProfile(
  patch: { name?: string; marketingEmailsOptIn?: boolean },
): Promise<ApiResult<{ user: AccountUser & { marketingEmailsOptIn?: boolean; emailConsentAt?: string } }>> {
  const res = await apiJson<{ user: AccountUser & { marketingEmailsOptIn?: boolean; emailConsentAt?: string } }>('/api/account/profile', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
  if (res.ok && snapshot.user) {
    setSnapshot({
      user: { ...snapshot.user, name: res.user.name || snapshot.user.name },
      ...(res.user.marketingEmailsOptIn !== undefined ? { marketingEmailsOptIn: Boolean(res.user.marketingEmailsOptIn) } : {}),
      ...(res.user.emailConsentAt !== undefined ? { emailConsentAt: res.user.emailConsentAt } : {}),
    });
  }
  return res;
}

export async function exportAccountData(): Promise<ApiResult<Record<string, unknown>>> {
  return apiJson<Record<string, unknown>>('/api/account/export');
}

export async function deleteAccount(payload: { password?: string; confirm?: 'DELETE' }): Promise<ApiResult<{ deleted: boolean }>> {
  const res = await apiJson<{ deleted: boolean }>('/api/account', {
    method: 'DELETE',
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    stopPassportAutoSync();
    if (isNativeApp()) await clearAuthToken();
    setSnapshot({ status: 'signed_out', ...NO_USER });
    releasePassport();
  }
  return res;
}

export async function listMyTours(): Promise<ApiResult<{ tours: CloudTourSummary[] }>> {
  const res = await apiJson<{ tours: CloudTourSummary[] }>('/api/tours');
  if (res.ok) setSnapshot({ tours: res.tours });
  return res;
}

export async function getMyTour(id: string): Promise<ApiResult<{ tour: CloudTourRecord }>> {
  return apiJson<{ tour: CloudTourRecord }>(`/api/tours/${encodeURIComponent(id)}`);
}

export async function saveMyTour(lesson: ShiurLesson, existingId?: string | null): Promise<ApiResult<{ tour: CloudTourRecord }>> {
  const url = existingId ? `/api/tours/${encodeURIComponent(existingId)}` : '/api/tours';
  const method = existingId ? 'PUT' : 'POST';
  const res = await apiJson<{ tour: CloudTourRecord }>(url, {
    method,
    body: JSON.stringify(lesson),
  });
  if (res.ok && res.tour) {
    const next = snapshot.tours.filter((t) => t.id !== res.tour.id);
    setSnapshot({ tours: [res.tour, ...next] });
  }
  return res;
}

export async function deleteMyTour(id: string): Promise<ApiResult<{ id: string }>> {
  const res = await apiJson<{ id: string }>(`/api/tours/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (res.ok) {
    setSnapshot({ tours: snapshot.tours.filter((t) => t.id !== id) });
  }
  return res;
}

export async function shareMyTour(
  id: string,
  visibility: 'private' | 'unlisted',
  rotateToken = false,
): Promise<ApiResult<{ id: string; visibility: 'private' | 'unlisted'; shareToken: string | null; shareUrl: string | null }>> {
  const res = await apiJson<{ id: string; visibility: 'private' | 'unlisted'; shareToken: string | null; shareUrl: string | null }>(
    `/api/tours/${encodeURIComponent(id)}/share`,
    {
      method: 'POST',
      body: JSON.stringify({ visibility, rotateToken }),
    },
  );
  if (res.ok) {
    setSnapshot({
      tours: snapshot.tours.map((t) =>
        t.id === id
          ? { ...t, visibility: res.visibility, shareToken: res.shareToken, shareUrl: res.shareUrl }
          : t,
      ),
    });
  }
  return res;
}

/** The share token in a pasted `https://…/?tour=…` link, or null. */
export function sharedTourToken(text: string): string | null {
  const raw = /[?&]tour=([^&#\s]+)/.exec(text.trim())?.[1];
  if (!raw) return null;
  let token = raw;
  try { token = decodeURIComponent(raw); } catch { /* keep the raw text */ }
  return /^[A-Za-z0-9_-]{6,64}$/.test(token) ? token : null;
}

export async function getSharedTour(token: string): Promise<ApiResult<{ tour: SharedTourRecord }>> {
  const res = await apiJson<{ tour: SharedTourRecord }>(`/api/tours/shared/${encodeURIComponent(token)}`);
  // A link that was turned off never works again. Take it out of the address bar so a reload or a copied address does not repeat the error.
  if (!res.ok && res.status === 404 && typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    if (url.searchParams.get('tour') === token) {
      url.searchParams.delete('tour');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
  }
  return res;
}

export async function saveBookmark(input: {
  kind: 'view' | 'source';
  title: string;
  note?: string;
  eraId?: TempleEraId | '';
  sourceId?: string;
  payload?: ViewBookmarkPayload;
}): Promise<ApiResult<{ bookmark: UserBookmark }>> {
  const res = await apiJson<{ bookmark: UserBookmark }>('/api/bookmarks', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (res.ok && res.bookmark) {
    const rest = snapshot.bookmarks.filter((b) => b.id !== res.bookmark.id);
    setSnapshot({ bookmarks: [res.bookmark, ...rest] });
  }
  return res;
}

export async function updateBookmark(id: string, input: { title?: string; note?: string }): Promise<ApiResult<{ bookmark: UserBookmark }>> {
  const res = await apiJson<{ bookmark: UserBookmark }>(`/api/bookmarks/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  if (res.ok && res.bookmark) {
    setSnapshot({
      bookmarks: snapshot.bookmarks.map((b) => (b.id === id ? res.bookmark : b)),
    });
  }
  return res;
}

export async function deleteBookmark(id: string): Promise<ApiResult<{ id: string }>> {
  const res = await apiJson<{ id: string }>(`/api/bookmarks/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (res.ok) {
    setSnapshot({ bookmarks: snapshot.bookmarks.filter((b) => b.id !== id) });
  }
  return res;
}

export async function saveShittahPreset(input: {
  name: string;
  note?: string;
  options: Record<string, string>;
}): Promise<ApiResult<{ preset: UserShittahPreset }>> {
  const res = await apiJson<{ preset: UserShittahPreset }>('/api/shittah-presets', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (res.ok && res.preset) {
    setSnapshot({ presets: [res.preset, ...snapshot.presets] });
  }
  return res;
}

export async function deleteShittahPreset(id: string): Promise<ApiResult<{ id: string }>> {
  const res = await apiJson<{ id: string }>(`/api/shittah-presets/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (res.ok) {
    setSnapshot({ presets: snapshot.presets.filter((p) => p.id !== id) });
  }
  return res;
}

export function userInitials(user: AccountUser | null): string {
  if (!user) return '';
  const source = (user.name || user.email).trim();
  const parts = source.split(/[\s.@_-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

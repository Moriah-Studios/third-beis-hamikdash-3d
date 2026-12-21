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
  subscribePassport,
  type PassportState,
} from './progressStore';
import type { TempleEraId } from './eras';
import type { Lang } from './i18n';
import type { AmahStandardId } from './units';

export interface AccountUser {
  readonly id?: number;
  readonly sub: string;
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
  readonly emailVerified: boolean;
  readonly marketingEmailsOptIn: boolean;
  readonly emailConsentAt: string;
  readonly mustChangePassword: boolean;
  readonly tours: readonly CloudTourSummary[];
  readonly bookmarks: readonly UserBookmark[];
  readonly presets: readonly UserShittahPreset[];
  readonly syncStatus: 'idle' | 'syncing' | 'synced' | 'error';
  readonly lastSyncedAt: string | null;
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
  emailVerified: false,
  marketingEmailsOptIn: false,
  emailConsentAt: '',
  mustChangePassword: false,
  tours: [],
  bookmarks: [],
  presets: [],
  syncStatus: 'idle',
  lastSyncedAt: null,
};

let snapshot: AccountSnapshot = { ...EMPTY_SNAPSHOT };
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

async function apiJson<T extends Record<string, unknown>>(
  url: string,
  init?: RequestInit,
): Promise<ApiResult<T>> {
  try {
    const resp = await fetch(url, {
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers ?? {}),
      },
      ...init,
    });
    const data = (await resp.json().catch(() => ({}))) as Record<string, unknown>;
    if (!resp.ok || data.ok === false) {
      return {
        ok: false,
        error: typeof data.error === 'string' ? data.error : `http_${resp.status}`,
        status: resp.status,
      };
    }
    return { ...(data as T), ok: true };
  } catch {
    return { ok: false, error: 'network_error', status: 0 };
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
    if (snapshot.status !== 'signed_in' || isApplyingRemoteMerge()) return;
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

export async function syncPassportNow(prefs?: UserPrefs): Promise<boolean> {
  if (snapshot.status !== 'signed_in' || snapshot.mustChangePassword) return false;
  setSnapshot({ syncStatus: 'syncing' });
  const local = getPassportState();
  const res = await apiJson<{ passport: PassportState; passportUpdatedAt: string }>('/api/account/state', {
    method: 'PUT',
    body: JSON.stringify({ passport: local, ...(prefs ? { prefs } : {}) }),
  });
  if (!res.ok) {
    setSnapshot({ syncStatus: 'error' });
    return false;
  }
  if (res.passport) mergePassportState(res.passport);
  setSnapshot({ syncStatus: 'synced', lastSyncedAt: res.passportUpdatedAt || new Date().toISOString() });
  return true;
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
  if (stateRes.ok) {
    const localBefore = getPassportState();
    const remotePassport = stateRes.passport;
    mergePassportState(remotePassport);
    const localAfter = getPassportState();
    if (passportSignature(localAfter) !== passportSignature(remotePassport)) {
      void syncPassportNow();
    } else {
      patch.syncStatus = 'synced';
      patch.lastSyncedAt = stateRes.passportUpdatedAt || localBefore.updatedAtIso || new Date().toISOString();
    }
    if (applyRemotePrefs && stateRes.prefs && Object.keys(stateRes.prefs).length > 0) {
      onRemotePrefs?.(stateRes.prefs);
    }
  }
  if (Object.keys(patch).length > 0) setSnapshot(patch);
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
      user: null,
      authProvider: null,
      emailVerified: false,
      marketingEmailsOptIn: false,
      emailConsentAt: '',
      mustChangePassword: false,
      tours: [],
      bookmarks: [],
      presets: [],
    });
    return snapshot;
  }

  const providers = res.providers ?? { password: false, google: false };
  if (!res.signedIn || !res.user) {
    stopPassportAutoSync();
    setSnapshot({
      status: 'signed_out',
      authConfigured: Boolean(res.authConfigured),
      emailConfigured: Boolean(res.emailConfigured),
      providers,
      user: null,
      authProvider: null,
      emailVerified: false,
      marketingEmailsOptIn: false,
      emailConsentAt: '',
      mustChangePassword: false,
      tours: [],
      bookmarks: [],
      presets: [],
      syncStatus: 'idle',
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

export async function logoutAccount(allSessions = false): Promise<ApiResult<{ revokedAll?: boolean }>> {
  const res = await apiJson<{ revokedAll?: boolean }>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ allSessions }),
  });
  stopPassportAutoSync();
  setSnapshot({
    status: 'signed_out',
    user: null,
    authProvider: null,
    emailVerified: false,
    marketingEmailsOptIn: false,
    emailConsentAt: '',
    mustChangePassword: false,
    tours: [],
    bookmarks: [],
    presets: [],
    syncStatus: 'idle',
    lastSyncedAt: null,
  });
  return res;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<ApiResult<{ mustChangePassword: boolean }>> {
  const res = await apiJson<{ mustChangePassword: boolean }>('/auth/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (res.ok) {
    setSnapshot({ mustChangePassword: false });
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
    setSnapshot({
      status: 'signed_out',
      user: null,
      authProvider: null,
      emailVerified: false,
      mustChangePassword: false,
      tours: [],
      bookmarks: [],
      presets: [],
      syncStatus: 'idle',
      lastSyncedAt: null,
    });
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

export async function getSharedTour(token: string): Promise<ApiResult<{ tour: SharedTourRecord }>> {
  return apiJson<{ tour: SharedTourRecord }>(`/api/tours/shared/${encodeURIComponent(token)}`);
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

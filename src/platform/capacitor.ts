/**
 * The Android and iOS apps (Capacitor). Talks to `window.Capacitor`, which the app injects, and to our own plugin
 * `MikdashNative` (native/mobile/android/app/src/main/java/app/mikdash/MikdashNativePlugin.java).
 */
import type { Lang } from '../data/i18n';
import { guardLegalPageKeys, openLegalPage } from './legalPage';
import type { HapticKind, Platform, ThermalLevel } from './types';

export const NATIVE_API_ORIGIN = 'https://mikdash.app';

type PluginMethod = (options?: Record<string, unknown>) => Promise<Record<string, unknown> | undefined>;
interface BridgePlugin {
  addListener?(event: string, fn: (data: Record<string, unknown>) => void): unknown;
  [method: string]: unknown;
}
interface CapacitorBridge {
  isNativePlatform?(): boolean;
  getPlatform?(): string;
  readonly Plugins?: Readonly<Record<string, BridgePlugin | undefined>>;
}

const bridge = (): CapacitorBridge | undefined =>
  (typeof window === 'undefined' ? undefined : (window as unknown as { Capacitor?: CapacitorBridge }).Capacitor);
export const isCapacitorNative = (): boolean => bridge()?.isNativePlatform?.() === true;
const plugin = (name: string): BridgePlugin | undefined => bridge()?.Plugins?.[name];

/** Calls a method of a plugin. Rejects when the app does not have it. */
function call(name: string, method: string, options: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  const target = plugin(name);
  const fn = target?.[method];
  if (typeof fn !== 'function') return Promise.reject(new Error(`${name}.${method} is not available`));
  return Promise.resolve((fn as PluginMethod).call(target, options)).then((result) => result ?? {});
}
const hasMethod = (name: string, method: string): boolean => typeof plugin(name)?.[method] === 'function';

/** Kept in memory too, so that a device whose key store fails stays signed in until the app closes. */
const secrets = new Map<string, string | null>();

/** Null until the device has answered. */
let voiceLanguages: ReadonlySet<string> | null = null;
let voicesAsked = false;
const voiceListeners = new Set<() => void>();
const hasSpeech = (): boolean => hasMethod('MikdashNative', 'speak');

function askForVoices(): void {
  if (voicesAsked || !hasSpeech()) return;
  voicesAsked = true;
  call('MikdashNative', 'isAvailable').then(({ available, languages }) => {
    voiceLanguages = new Set(available === true && Array.isArray(languages) ? languages.map(String) : []);
  }, () => {
    voiceLanguages = new Set();
  }).then(() => {
    // A voice can be installed while the app is open.
    if (!voiceLanguages?.size) voicesAsked = false;
    for (const fn of voiceListeners) fn();
  });
}

function base64Of(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
/** One message to the app. Divisible by 3, so that the pieces of base64 join without padding. */
const FILE_PIECE_BYTES = 3 * 256 * 1024;

const THERMAL_LEVELS: readonly ThermalLevel[] = ['nominal', 'light', 'moderate', 'severe', 'critical'];
/** An app that is older than the page, or a phone that does not tell, counts as cool. */
const thermalLevelOf = (status: unknown): ThermalLevel => THERMAL_LEVELS.find((level) => level === status) ?? 'nominal';

const HAPTICS: Readonly<Record<HapticKind, readonly [method: string, options: Record<string, string>]>> = {
  light: ['impact', { style: 'LIGHT' }],
  medium: ['impact', { style: 'MEDIUM' }],
  success: ['notification', { type: 'SUCCESS' }],
  error: ['notification', { type: 'ERROR' }],
};

/** The local server of the app has no `/privacy`, `/terms` and `/LICENSE`. */
export const LOCAL_LEGAL_PAGES: Readonly<Record<string, string>> = {
  '/privacy': '/privacy.html', '/privacy.html': '/privacy.html',
  '/terms': '/terms.html', '/terms.html': '/terms.html',
  '/LICENSE': '/license.txt', '/license.txt': '/license.txt',
};

const openInBrowser = async (url: string): Promise<boolean> => {
  try {
    await call('Browser', 'open', { url });
    return true;
  } catch {
    return false;
  }
};

/** Links that the website server would answer. Other sites and mailto: links are opened by Capacitor itself. */
function onLinkClick(event: MouseEvent): void {
  if (event.defaultPrevented || event.button !== 0) return;
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null;
  if (!link || link.hasAttribute('download')) return;
  const url = new URL(link.href, window.location.href);
  if (url.origin !== window.location.origin) return;
  const legal = LOCAL_LEGAL_PAGES[url.pathname];
  if (legal) {
    event.preventDefault();
    openLegalPage(legal, link);
  } else if (url.pathname !== '/' && url.pathname !== window.location.pathname) {
    event.preventDefault();
    void openInBrowser(`${NATIVE_API_ORIGIN}${url.pathname}${url.search}${url.hash}`);
  }
}

const createPlatform = (): Platform => ({
  get name() { return bridge()?.getPlatform?.() === 'ios' ? 'ios' : 'android'; },
  apiBaseUrl: NATIVE_API_ORIGIN,
  publicOrigin: NATIVE_API_ORIGIN,
  publicPageUrl: `${NATIVE_API_ORIGIN}/`,

  async apiFetch(path, init) {
    // An address of another host, such as a separate feedback endpoint, must never get the token.
    if (!path.startsWith('/') || path.startsWith('//')) return fetch(path, { ...init, credentials: 'omit' });
    const headers = new Headers(init?.headers);
    headers.set('X-Mikdash-Native', '1');
    const token = await capacitorPlatform.readSecret('session');
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(`${NATIVE_API_ORIGIN}${path}`, { ...init, headers, credentials: 'omit' });
  },

  async share({ title, text, url }) {
    try {
      await call('Share', 'share', { ...(title ? { title, dialogTitle: title } : {}), ...(text ? { text } : {}), ...(url ? { url } : {}) });
      return 'shared';
    } catch (error) {
      return /cancel/i.test(error instanceof Error ? error.message : String(error)) ? 'cancelled' : 'failed';
    }
  },

  async saveFile(blob, filename, mimeType) {
    try {
      // In pieces: one message with a whole 3D model would need several times its size in memory.
      for (let start = 0; start === 0 || start < blob.size; start += FILE_PIECE_BYTES) {
        const data = base64Of(new Uint8Array(await blob.slice(start, start + FILE_PIECE_BYTES).arrayBuffer()));
        await call('MikdashNative', 'writeFile', { name: filename, data, append: start > 0 });
      }
      await call('MikdashNative', 'saveOrShareFile', { name: filename, mimeType: mimeType || 'application/octet-stream' });
      return true;
    } catch (error) {
      console.error('native: the file could not be handed over', error);
      return false;
    }
  },

  async print(title, html) {
    try {
      await call('MikdashNative', 'print', { title, ...(html === undefined ? {} : { html }) });
      return true;
    } catch (error) {
      console.error('native: printing failed', error);
      return false;
    }
  },

  haptic(kind) {
    const [method, options] = HAPTICS[kind];
    call('Haptics', method, options).catch(() => {});
  },

  hasSpeech,
  canSpeak(lang) {
    askForVoices();
    return hasSpeech() && (voiceLanguages === null || voiceLanguages.has(lang));
  },
  onSpeechChange(fn) {
    voiceListeners.add(fn);
    askForVoices();
  },
  async speak(text: string, lang: Lang, rate: number) {
    try {
      const { outcome } = await call('MikdashNative', 'speak', { text, lang, rate });
      return outcome === 'done' || outcome === 'stopped' || outcome === 'unavailable' ? outcome : 'failed';
    } catch {
      return 'failed';
    }
  },
  stopSpeech() { call('MikdashNative', 'stop').catch(() => {}); },

  openAuthUrl: openInBrowser,

  async readSecret(key) {
    const known = secrets.get(key);
    if (known !== undefined) return known;
    let value: string | null = null;
    try {
      const stored = (await call('MikdashNative', 'getSecureItem', { key })).value;
      if (typeof stored === 'string' && stored) value = stored;
    } catch (error) {
      console.error('native: the secure store could not be read', error);
    }
    // A sign-in may have finished in the meantime.
    const newer = secrets.get(key);
    if (newer !== undefined) return newer;
    secrets.set(key, value);
    return value;
  },
  async writeSecret(key, value) {
    secrets.set(key, value);
    try {
      if (value === null) await call('MikdashNative', 'removeSecureItem', { key });
      else await call('MikdashNative', 'setSecureItem', { key, value });
      return true;
    } catch (error) {
      console.error('native: the secure store could not be written', error);
      return false;
    }
  },

  thermalLevel: () => call('MikdashNative', 'getThermalStatus').then(({ status }) => thermalLevelOf(status), () => 'nominal' as const),
  onThermalChange(fn) {
    let told = false;
    plugin('MikdashNative')?.addListener?.('thermalStatusChange', ({ status }) => {
      told = true;
      fn(thermalLevelOf(status));
    });
    // The app only tells of changes. An answer that comes after the first change is out of date.
    void capacitorPlatform.thermalLevel().then((level) => { if (!told) fn(level); });
  },

  onBack(fn) {
    plugin('App')?.addListener?.('backButton', () => {
      if (!fn()) call('App', 'minimizeApp').catch(() => {});
    });
  },
  onAppUrl(fn) {
    plugin('App')?.addListener?.('appUrlOpen', ({ url }) => { if (typeof url === 'string') fn(url); });
  },

  start() {
    guardLegalPageKeys();
    document.addEventListener('click', onLinkClick);
    // The WebView ignores window.print().
    if (hasMethod('MikdashNative', 'print')) {
      window.print = () => {
        void capacitorPlatform.print(document.title).then(() => window.dispatchEvent(new Event('afterprint')));
      };
    }
  },
});

/** Marked as free of side effects, so that the website build can leave it out. */
export const capacitorPlatform: Platform = /* @__PURE__ */ createPlatform();

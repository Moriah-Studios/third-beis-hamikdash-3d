/**
 * The one place that knows whether this is the website or an app.
 *
 * The website build sets `__MIKDASH_NATIVE__` to false, and `capacitor.ts` then falls out of the bundle. Nothing here
 * imports a `@capacitor/*` package: the app puts `window.Capacitor` on the page before the first script runs.
 */
import type { Lang } from '../data/i18n';
import { capacitorPlatform, isCapacitorNative } from './capacitor';
import type { HapticKind, NativeShareOutcome, Platform, PlatformName, ShareContent, SpeechOutcome, ThermalLevel } from './types';
import { webPlatform } from './web';

export type { HapticKind, NativeShareOutcome, PlatformName, ShareContent, SpeechOutcome, ThermalLevel } from './types';

declare const __MIKDASH_NATIVE__: boolean | undefined;
/** Unset in the dev server and in the tests, where the bridge alone decides. Code behind it falls out of the website build. */
export const NATIVE_BUILD = typeof __MIKDASH_NATIVE__ === 'undefined' || __MIKDASH_NATIVE__;

const AUTH_TOKEN_KEY = 'session';

export const isNativeApp = (): boolean => NATIVE_BUILD && isCapacitorNative();
const platform = (): Platform => (NATIVE_BUILD && isCapacitorNative() ? capacitorPlatform : webPlatform);

export const getPlatform = (): PlatformName => platform().name;
export const getApiBaseUrl = (): string => platform().apiBaseUrl;
export const getPublicOrigin = (): string => platform().publicOrigin;
export const getPublicPageUrl = (): string => platform().publicPageUrl;
/** The present page as others can open it: `location.href` on the website. */
export const getPublicHref = (): string =>
  (typeof window === 'undefined' ? '' : `${getPublicPageUrl()}${window.location.search}${window.location.hash}`);

/** `fetch` for our own API. The website sends its cookie, an app sends its Bearer token to mikdash.app and no cookie. */
export const apiFetch = (path: string, init?: RequestInit): Promise<Response> => platform().apiFetch(path, init);

export const shareContent = (content: ShareContent): Promise<NativeShareOutcome> => platform().share(content);
export const saveOrShareFile = (blob: Blob, filename: string, mimeType: string = blob.type): Promise<boolean> =>
  platform().saveFile(blob, filename, mimeType);
/** Prints `html` as a document of its own, or this page. */
export const printDocument = (title: string, html?: string): Promise<boolean> => platform().print(title, html);
export const triggerHaptic = (kind: HapticKind): void => platform().haptic(kind);

/** Android WebView has no `speechSynthesis`. These use the voices of the device through the app. */
export const hasNativeSpeech = (): boolean => platform().hasSpeech();
export const canSpeakNative = (lang: Lang): boolean => platform().canSpeak(lang);
/** Runs `fn` when it becomes known which languages the device can speak. */
export const onNativeSpeechChange = (fn: () => void): void => platform().onSpeechChange(fn);
export const speakNative = (text: string, lang: Lang, rate: number): Promise<SpeechOutcome> => platform().speak(text, lang, rate);
export const stopNativeSpeech = (): void => platform().stopSpeech();

/** How hot the device is. Always `nominal` on the website. */
export const getThermalLevel = (): Promise<ThermalLevel> => platform().thermalLevel();
/** Runs `fn` with the level of now and with every later one, while the app is in front. */
export const onThermalLevelChange = (fn: (level: ThermalLevel) => void): void => platform().onThermalChange(fn);

export const openExternalAuthUrl = (url: string): Promise<boolean> => platform().openAuthUrl(url);
export const getAuthToken = (): Promise<string | null> => platform().readSecret(AUTH_TOKEN_KEY);
export const setAuthToken = (token: string): Promise<boolean> => platform().writeSecret(AUTH_TOKEN_KEY, token);
export const clearAuthToken = (): Promise<boolean> => platform().writeSecret(AUTH_TOKEN_KEY, null);
export const readSecret = (key: string): Promise<string | null> => platform().readSecret(key);
export const writeSecret = (key: string, value: string | null): Promise<boolean> => platform().writeSecret(key, value);

/** `fn` closes one layer and returns true, or returns false when nothing is open. The app then goes to the background. */
export const registerBackButtonHandler = (fn: () => boolean): void => platform().onBack(fn);
/** Links that open the app: `https://mikdash.app/…` and `app.mikdash:/auth/callback?…`. */
export const registerAppUrlOpenHandler = (fn: (url: string) => void): void => platform().onAppUrl(fn);
export const startPlatform = (): void => platform().start();

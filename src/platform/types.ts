import type { Lang } from '../data/i18n';

export type PlatformName = 'web' | 'android' | 'ios';
export type HapticKind = 'light' | 'medium' | 'success' | 'error';
/** `done`: read to the end. `stopped`: ended by `stopNativeSpeech()` or by newer text. `unavailable`: the device has no such voice. */
export type SpeechOutcome = 'done' | 'stopped' | 'unavailable' | 'failed';
/** How hot the device is, as Android tells it. From `moderate` on it asks apps to do less, from `severe` on it slows down. */
export type ThermalLevel = 'nominal' | 'light' | 'moderate' | 'severe' | 'critical';
export type NativeShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export interface ShareContent {
  readonly title?: string;
  readonly text?: string;
  readonly url?: string;
}

/** What differs between the website and the apps. `web.ts` and `capacitor.ts` each hold one. */
export interface Platform {
  readonly name: PlatformName;
  /** Goes before `/api/…` and `/auth/…`. */
  readonly apiBaseUrl: string;
  /** The site in links that leave this device. */
  readonly publicOrigin: string;
  /** The address of the site without query and hash. */
  readonly publicPageUrl: string;
  apiFetch(path: string, init?: RequestInit): Promise<Response>;
  share(content: ShareContent): Promise<NativeShareOutcome>;
  /** False when the file reached neither the device nor another app. */
  saveFile(blob: Blob, filename: string, mimeType: string): Promise<boolean>;
  print(title: string, html?: string): Promise<boolean>;
  haptic(kind: HapticKind): void;
  hasSpeech(): boolean;
  canSpeak(lang: Lang): boolean;
  onSpeechChange(fn: () => void): void;
  speak(text: string, lang: Lang, rate: number): Promise<SpeechOutcome>;
  stopSpeech(): void;
  openAuthUrl(url: string): Promise<boolean>;
  readSecret(key: string): Promise<string | null>;
  /** False when the value is kept only until the app closes. */
  writeSecret(key: string, value: string | null): Promise<boolean>;
  /** `nominal` where nobody can tell. */
  thermalLevel(): Promise<ThermalLevel>;
  onThermalChange(fn: (level: ThermalLevel) => void): void;
  onBack(fn: () => boolean): void;
  onAppUrl(fn: (url: string) => void): void;
  /** Links, printing and other habits of a browser that a WebView does not have. */
  start(): void;
}

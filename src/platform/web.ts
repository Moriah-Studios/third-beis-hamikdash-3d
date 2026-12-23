import type { Platform } from './types';

/** Starts a download. */
function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export const webPlatform: Platform = {
  name: 'web',
  apiBaseUrl: '',
  get publicOrigin() { return typeof window === 'undefined' ? '' : window.location.origin; },
  get publicPageUrl() { return typeof window === 'undefined' ? '' : `${window.location.origin}${window.location.pathname}`; },
  apiFetch: (path, init) => fetch(path, { credentials: 'same-origin', ...init }),
  async share({ title, text, url }) {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ ...(title ? { title } : {}), ...(text ? { text } : {}), ...(url ? { url } : {}) });
        return 'shared';
      } catch (error) {
        if ((error as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
      }
    }
    try {
      await navigator.clipboard.writeText(url ?? text ?? '');
      return 'copied';
    } catch {
      return 'failed';
    }
  },
  async saveFile(blob, filename) {
    download(blob, filename);
    return true;
  },
  async print() {
    window.print();
    return true;
  },
  haptic() {},
  hasSpeech: () => false,
  canSpeak: () => false,
  onSpeechChange() {},
  speak: async () => 'unavailable',
  stopSpeech() {},
  async openAuthUrl(url) {
    window.location.assign(url);
    return true;
  },
  // The session of the website is a cookie that no script can read.
  readSecret: async () => null,
  writeSecret: async () => false,
  // No browser tells how hot the device is.
  thermalLevel: async () => 'nominal',
  onThermalChange() {},
  onBack() {},
  onAppUrl() {},
  start() {},
};

import { matchesScreenshot, MAX_SCREENSHOT_BYTES } from '../src/engine/feedbackImage';
import { redactConsoleLine } from '../src/engine/consoleCapture';

const MAX_LOG = 24 * 1024;

export function decodeScreenshot(mime: string, data: string): Uint8Array<ArrayBuffer> | 'invalid_screenshot' | 'screenshot_too_large' {
  if (data.length > Math.ceil(MAX_SCREENSHOT_BYTES / 3) * 4) return 'screenshot_too_large';
  if (!data.length || data.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return 'invalid_screenshot';
  try {
    const binary = atob(data);
    if (binary.length > MAX_SCREENSHOT_BYTES) return 'screenshot_too_large';
    if (btoa(binary) !== data) return 'invalid_screenshot';
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return matchesScreenshot(mime, bytes) ? bytes : 'invalid_screenshot';
  } catch {
    return 'invalid_screenshot';
  }
}

/** Reject malformed shapes. Limit by UTF-8 bytes without splitting a code point. */
export function parseConsoleLogs(value: unknown): string | null {
  if (value === undefined) return '';
  if (Array.isArray(value) && value.every(entry => typeof entry === 'string')) value = value.join('\n');
  if (typeof value !== 'string') return null;
  const logs = value.slice(0, MAX_LOG + 1024).split(/\r\n?|\n/)
    .map(redactConsoleLine).filter(line => line.trim()).join('\n');
  const buffer = new Uint8Array(MAX_LOG);
  const { read } = new TextEncoder().encodeInto(logs, buffer);
  return logs.slice(0, read).trimEnd();
}

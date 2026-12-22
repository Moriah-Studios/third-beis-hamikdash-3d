/** Date and message helpers for the Admin Console, kept free of the DOM so tests can load them. */

/**
 * D1 writes `datetime('now')` as `YYYY-MM-DD HH:MM:SS` in UTC with no zone marker, and browsers read
 * that form as local time. Mark it as UTC first; ISO strings with a zone pass through unchanged.
 */
export function parseServerDate(raw: string): Date | null {
  const text = raw.trim();
  if (!text) return null;
  const bare = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(text);
  const date = new Date(bare ? text.replace(' ', 'T') + 'Z' : text);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function fmtDate(raw: string): string {
  if (!raw) return '—';
  const date = parseServerDate(raw);
  return date ? date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : raw;
}

export function fmtDateTime(raw: string): string {
  if (!raw) return '—';
  const date = parseServerDate(raw);
  return date
    ? date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : raw;
}

/** The exact stored moment, with its zone, for a cell's tooltip. */
export function utcTitle(raw: string): string {
  const date = parseServerDate(raw);
  return date ? `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC` : raw;
}

export function replyErrorText(code: string | undefined, status: number): string {
  if (code === 'email_not_configured') {
    return 'Email sending is not enabled on this Cloudflare Worker yet. Use "Open in Mail App" below, or enable Email Sending in Wrangler.';
  }
  if (code === 'too_large' || status === 413) return 'This reply is too long to send. Shorten it and try again.';
  return code ? `Could not send reply (${code}).` : `Could not send reply (HTTP ${status}).`;
}

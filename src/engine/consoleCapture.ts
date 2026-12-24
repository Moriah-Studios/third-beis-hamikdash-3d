/** Shared by the browser and the Worker. Redact before clipping a line, including
 * quoted JSON, query parameters, percent-encoded separators and cookie lists. */
export function redactConsoleLine(line: string): string {
  // Discard the remainder after a credential, including quoted values with spaces,
  // cookie lists and format arguments. Scan each email-like token just once.
  // Plain “error code: 1282” is diagnostic. Keep redacting code= and quoted JSON keys.
  const text = line.replace(/[\t\r\n\u2028\u2029]/g, ' ')
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/(?:token|password|passwd|secret|cookies?|api[_-]?key|authorization|auth[_-]?code|\b(?:session|sid|sig|pwd|tour)|["']code)["']?\s*(?:[:=]|%3[ad]).*|\bcode\s*(?:=|%3d).*|\b(?:basic|bearer|cookies?)(?:\s|%20|\+).*/i, '[redacted]')
    .replace(/eyJ[\w.+/%=-]*/g, '[redacted]');
  return /@|%40/.test(text) ? text.replace(/[^\s"'<>]+/g, part => /@|%40/.test(part) ? '[redacted]' : part) : text;
}

const entries: { text: string; bytes: number }[] = [];
const encoder = new TextEncoder();
let total = 0;

export function consoleSnapshot(): string[] {
  return entries.map(entry => entry.text);
}

function record(level: string, args: unknown[]): void {
  try {
    // Never traverse objects, DOM nodes, headers or application state.
    const message = args.slice(0, 12).map(arg => {
      if (arg instanceof Error) return (arg.name + ': ' + arg.message).slice(0, 2048);
      if (arg && (typeof arg === 'object' || typeof arg === 'function')) return '[object]';
      return String(arg).slice(0, 2048);
    }).join(' ');
    const text = (`${new Date().toISOString()} [${level}] ` + redactConsoleLine(message.slice(0, 2048)))
      .trimEnd().slice(0, 400).replace(/[\uD800-\uDBFF]$/, '');
    const bytes = encoder.encode(text).length + 1;
    entries.push({ text, bytes });
    total += bytes;
    while (entries.length > 60 || total > 16 * 1024) total -= entries.shift()!.bytes;
  } catch { /* Diagnostics must never interfere with the original call. */ }
}

/** Install once at bootstrap, with no timers, storage or network activity. */
export function installConsoleCapture(target: Window, output: Pick<Console, 'error' | 'warn' | 'info'>): () => void {
  const restore = (['error', 'warn', 'info'] as const).map(level => {
    const original = output[level];
    const wrapper = (...args: unknown[]) => {
      record(level, args);
      return original.apply(output, args);
    };
    output[level] = wrapper;
    return () => { if (output[level] === wrapper) output[level] = original; };
  });
  const error = (event: ErrorEvent) => record('error', [event.message || event.error]);
  const rejection = (event: PromiseRejectionEvent) => record('unhandledrejection', [event.reason]);
  target.addEventListener('error', error);
  target.addEventListener('unhandledrejection', rejection);
  return () => {
    restore.forEach(fn => fn());
    target.removeEventListener('error', error);
    target.removeEventListener('unhandledrejection', rejection);
    entries.length = total = 0;
  };
}

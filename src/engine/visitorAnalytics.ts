/** Loaded after the viewer paints. The Worker repeats the free-text checks at ingress. */
import { SOURCE_IDS } from '../data/sourceIds';

export type VisitMetric =
  | 'landing' | 'visit' | 'enter' | 'session' | 'country' | 'hour' | 'referrer' | 'utm' | 'lang' | 'device' | 'renderer' | 'tier'
  | 'boot_ms' | 'boot_bucket' | 'stay' | 'boot_err' | 'webgl_lost' | 'era' | 'story_start' | 'story_done'
  | 'playthrough_start' | 'playthrough_step' | 'playthrough_done' | 'avodah' | 'vessel'
  | 'shittah_preset' | 'shittah_toggle' | 'source' | 'mode' | 'search_zero';

type Dimension = 'lang' | 'device' | 'renderer' | 'tier' | 'era';
type VisitorEvent = { kind: VisitMetric; key?: string; ms?: number };
export type Track = (kind: VisitMetric, key?: string) => void;

// No arbitrary search text or campaign names. Only public vocabulary can leave the page.
// A miss outside the vocabulary still contributes to the aggregate "other" count.
const words = (s: string) => new Set(s.trim().split(/\s+/));
const searchTerms = words(`
  temple temples mikdash hamikdash beis bayis mizbeach mizbeachh menorah menora menoro ark altar
  tabernacle sanctuary templemount courtyard gate wall holy holies incense gold priest priests
  kohen kohanim avodah avoda levi leviim keilim vessels korban korbanos offerings sacrifices
  history model sources shittah shittos story stories walk tour map steps tunnel red heifer
  בית המקדש מקדש משכן כלי כלים מנורה מזבח ארון כהן גדול קדש קודש הקדשים עזרה לויים עבודה
  הר הבית קרבן קרבנות קטורת היכל כיור ירושלים שער פרוכת חצר מקורות
  храм менора алтарь жертвенник templo altar santuario autel sanctuaire בית־המקדש
`);
for (const id of SOURCE_IDS) for (const term of id.split('_')) if (/^[a-z]{3,}$/.test(term)) searchTerms.add(term);
const campaignTerms = words(`
  google bing yahoo duckduckgo facebook instagram youtube reddit whatsapp telegram twitter x
  school schools education yeshiva yeshivah teacher teachers student students classroom community
  newsletter email mailing list weekly daily monthly digest update updates news link links qr
  social web site website search organic paid display cpc ppc ads referral share direct campaign
  spring summer fall autumn winter launch new year holiday chanukah pesach sukkos shavuos
  mikdash app demo test promo banner partner blog video print other
`);

export function visitorKey(kind: string, raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const value = raw.trim().toLowerCase();
  if (!value || value.length > 64 || /[\p{C}@%?#\\=]/u.test(value)) return '';
  if (kind === 'search_zero') {
    const parts = value.split(/ +/);
    return parts.length <= 5 && parts.every(word => searchTerms.has(word)) ? parts.join(' ') : 'other';
  }
  if (kind === 'utm') {
    const fields = value.split('/');
    if (fields.length > 3 || !fields.some(Boolean)) return '';
    return fields.map(field => field.split(/[-_ ]/).every(part =>
      !part || campaignTerms.has(part) || /^20\d\d$/.test(part)) ? field : 'other').join('/');
  }
  if (kind === 'referrer') {
    // Discard usernames, paths, ports, IP literals, subdomains and opaque/token-like labels.
    const name = value.replace(/\.$/, '');
    if (/(^|\.)(local|internal|localhost|lan|home\.arpa|corp|home|localdomain|intranet|test|onion)$/.test(name)) return '';
    const host = name.split('.');
    const punycode = /^xn--[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
    if (host.length < 2 || !(/^[a-z]{2,24}$/.test(host.at(-1)!) || punycode.test(host.at(-1)!))) return '';
    if (!host.every(label => punycode.test(label) ||
      (/^[a-z0-9](?:[a-z0-9-]{0,22}[a-z0-9])?$/.test(label) && !/\d{5}|--/.test(label)))) return '';
    const domain = host.slice(-(/^(?:co|com|org|net|ac|edu|gov)\.[a-z]{2}$/.test(host.slice(-2).join('.')) ? 3 : 2)).join('.');
    return domain === 'mikdash.app' ? '' : domain;
  }
  return value;
}

function optedOut(forceAutomation: boolean): boolean {
  const params = new URLSearchParams(location.search);
  // Honor explicit Do Not Track and automated test/capture runs.
  // Sec-GPC ("do not sell/share personal data") does not apply to cookieless, IP-free aggregate counters.
  return navigator.doNotTrack === '1'
    || (navigator.webdriver && !forceAutomation)
    || ['deterministic', 'test', 'capture'].some(flag => params.getAll(flag).includes('1'));
}

function send(body: Blob): void {
  // Beacon always sends same-origin cookies. Keepalive fetch lets us omit even a sign-in cookie.
  try {
    void fetch('/api/t', { method: 'POST', body, keepalive: true, credentials: 'omit', referrerPolicy: 'origin', mode: 'same-origin' })
      .catch(() => {});
  } catch { /* Delivery is best effort. */ }
}

export function reportBootError(): void {
  if (!optedOut(false)) send(new Blob(['{"events":[{"kind":"boot_err"}]}'], { type: 'text/plain' }));
}

interface Frame {
  lang: string;
  renderer: string;
  tier: string;
  era: string;
  bootMs: number;
  backgroundBoot?: boolean;
}

function bootBucketOf(bootMs: number, backgroundBoot?: boolean): string {
  if (backgroundBoot) return 'bg_tab';
  if (bootMs < 2000) return 'lt_2s';
  if (bootMs < 5000) return '2_5s';
  if (bootMs < 10_000) return '5_10s';
  if (bootMs < 20_000) return '10_20s';
  return '20s_plus';
}

function stayBucketOf(elapsedMs: number): string {
  if (elapsedMs < 15_000) return 'lt_15s';
  if (elapsedMs < 60_000) return '15_60s';
  if (elapsedMs < 300_000) return '1_5m';
  return '5m_plus';
}

/** The second parameter is for in-process tests only. No URL can enable collection. */
export function startVisitorAnalytics(frame: Frame, forceAutomation = false): Track | undefined {
  if (optedOut(forceAutomation)) return;
  const startedAt = Date.now();
  const shortEdge = Math.min(window.innerWidth, window.innerHeight);
  const initial: Record<Dimension, string> = {
    lang: frame.lang, renderer: frame.renderer, tier: frame.tier, era: frame.era,
    device: shortEdge < 600 ? 'phone' : shortEdge < 1024 && navigator.maxTouchPoints > 0 ? 'tablet' : 'desktop',
  };
  const queue: VisitorEvent[] = [];
  const flush = () => {
    while (queue.length) {
      let size = Math.min(25, queue.length);
      const batch = () => new Blob([JSON.stringify({ events: queue.slice(0, size) })], { type: 'text/plain' });
      let body = batch();
      while (body.size > 4096 && size > 1) { size = Math.floor(size / 2); body = batch(); }
      queue.splice(0, size);
      if (body.size <= 4096) send(body);
    }
  };
  let step = '';
  let enterSent = false;
  let staySent = false;
  const track: Track = (kind, key) => {
    if (kind === 'enter') {
      if (enterSent) return;
      enterSent = true;
      queue.push({ kind: 'enter' });
      flush();
      return;
    }
    if (kind === 'playthrough_start') step = '';
    if (kind === 'playthrough_step') {
      if (!key || step === key) return;
      step = key;
    }
    if (kind === 'utm' || kind === 'referrer' || kind === 'search_zero') {
      key = visitorKey(kind, key);
      if (!key) return;
    }
    queue.push({ kind, key });
    if (queue.length >= 25) flush();
  };

  track('visit');
  try {
    if (sessionStorage.getItem('mikdash_s') !== '1') {
      sessionStorage.setItem('mikdash_s', '1');
      track('session');
    }
  } catch { /* Storage denied. Count visits only. */ }
  for (const kind of Object.keys(initial) as Dimension[]) track(kind, initial[kind]);
  if (!frame.backgroundBoot && Number.isFinite(frame.bootMs) && frame.bootMs > 0) {
    queue.push({ kind: 'boot_ms', ms: Math.round(frame.bootMs) });
  }
  queue.push({ kind: 'boot_bucket', key: bootBucketOf(frame.bootMs, frame.backgroundBoot) });
  try {
    const ref = new URL(document.referrer);
    if (/^https?:$/.test(ref.protocol) && ref.hostname !== location.hostname) track('referrer', ref.hostname);
  } catch { /* Direct navigation. */ }
  const params = new URLSearchParams(location.search);
  const tags = ['utm_source', 'utm_medium', 'utm_campaign'].map(key => params.get(key) || '');
  if (tags.some(Boolean)) track('utm', tags.join('/'));

  const stopObserving = observeViewer(track);
  // Flush the initial visit/session/dimensions batch right away so quick mobile exits are never lost.
  flush();
  const timer = window.setInterval(flush, 10_000);
  const recordStayOnce = () => {
    if (staySent) return;
    staySent = true;
    queue.push({ kind: 'stay', key: stayBucketOf(Math.max(0, Date.now() - startedAt)) });
  };
  const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
  const onHide = (event: PageTransitionEvent) => {
    recordStayOnce();
    flush();
    if (event.persisted) return;
    window.clearInterval(timer);
    stopObserving();
    window.removeEventListener('pagehide', onHide);
    document.removeEventListener('visibilitychange', onVisibility);
  };
  window.addEventListener('pagehide', onHide);
  document.addEventListener('visibilitychange', onVisibility);
  return track;
}

// The HUD also changes from keyboard shortcuts, deep links and VR. Observe only the
// attributes that reflect its settled state, without polling or touching the frame loop.
function observeViewer(track: Track): () => void {
  const hud = document.querySelector<HTMLElement>('.hud');
  let mode = '';
  let source: string | undefined;
  const sync = () => {
    if (!hud) return;
    const nextMode = hud.dataset.camera === 'cinematic' ? 'film' : hud.classList.contains('is-walking') ? 'walk' : 'explore';
    if (mode !== nextMode) track('mode', mode = nextMode);
    const nextSource = hud.querySelector<HTMLElement>(
      '[data-ref="drawer"]:not([inert])[data-view="detail"] [data-ref="sourceDetail"]',
    )?.dataset.sourceId;
    if (nextSource && nextSource !== source) track('source', nextSource);
    source = nextSource;
  };
  const observer = new MutationObserver(sync);
  if (hud) observer.observe(hud, { attributeFilter: ['class', 'data-camera'] });
  // Switching language remounts the entire drawer inside the same HUD.
  const cards = new MutationObserver(sync);
  if (hud) cards.observe(hud, { subtree: true, attributeFilter: ['data-source-id', 'data-view', 'inert'] });
  sync();

  // Only a settled, empty result list counts. While the index is loading or failed,
  // the palette renders a blank count. Never inspect unrelated inputs.
  let debounce: number | undefined;
  const onInput = (event: Event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches('.cmdp-input, [data-ref="sourceSearch"]')) return;
    window.clearTimeout(debounce);
    debounce = window.setTimeout(() => {
      const panel = input.closest('.cmdp-backdrop:not([hidden])');
      const sources = input.closest('[data-ref="drawer"]:not([inert])[data-view="sources"]');
      const empty = panel?.querySelector('.cmdp-count')?.textContent === '0'
        || sources?.querySelector('[data-ref="sourceList"] .src-empty');
      if (empty && input.value.trim().length >= 2) track('search_zero', input.value);
    }, 900);
  };
  document.addEventListener('input', onInput);
  return () => {
    observer.disconnect();
    cards.disconnect();
    document.removeEventListener('input', onInput);
    window.clearTimeout(debounce);
  };
}

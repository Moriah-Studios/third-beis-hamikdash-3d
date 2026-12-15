/**
 * Feedback, issue and suggestion reporter. English and Hebrew, no backend.
 *
 * The report is plain Markdown. It leaves the page in one of two ways: a new
 * GitHub issue that is filled in already, or the clipboard. Nothing is sent from
 * here, and the reader reviews the text before anything is posted.
 *
 * Every word is written once for each language. In Hebrew no Latin letter is
 * shown in the interface or written into the report text. The only Latin text
 * is data that cannot be translated: the link back to the view, the browser
 * string and the technical id of a source.
 */

export type FeedbackCategory = 'torah' | 'visual' | 'bug' | 'suggestion';

export interface FeedbackContext {
  /** A link that opens the exact camera view and scene. */
  shareUrl: string;
  era: string;
  shittahSummary: string;
  sequenceSummary: string;
  quality: string;
  lang: 'en' | 'he';
  sourceId?: string | null;
  sourceTitle?: string | null;
}

type Lang = FeedbackContext['lang'];

// ---------------------------------------------------------------------------
// Words: [English, Hebrew]
// ---------------------------------------------------------------------------

const WORDS = {
  heading: ['Feedback, Issues & Suggestions', 'משוב, דיווח על תקלות והצעות'],
  kicker: ['Third Beis HaMikdash', 'בית המקדש השלישי'],
  lede: [
    'Help us make the model more accurate and more beautiful. Nothing is sent from this page. You read the report first, then choose where it goes.',
    'עזרו לנו לדייק את הדגם ולשפר אותו. דבר אינו נשלח מהדף הזה. קודם קוראים את הדיווח, ואחר כך בוחרים לאן לשלוח אותו.',
  ],
  close: ['Close', 'סגירה'],
  type: ['Type of report', 'סוג הפנייה'],
  torah: ['Torah / Halachic Accuracy', 'דיוק תורני והלכתי'],
  visual: ['3D Visual / Realism', 'נראות ומודל תלת־ממד'],
  bug: ['Bug / Performance', 'תקלה או ביצועים'],
  suggestion: ['Feature Suggestion', 'הצעה לשיפור ורעיון'],
  torahHint: [
    'A measure, source, shittah or halachic detail that looks wrong or is missing.',
    'מידה, מקור, שיטה או פרט הלכתי שנראים שגויים או חסרים.',
  ],
  visualHint: [
    'Materials, lighting, proportions or anything that does not look real.',
    'חומרים, תאורה, יחסים או כל דבר שאינו נראה מציאותי.',
  ],
  bugHint: [
    'Something broken, slow or not working on your device.',
    'משהו שבור, איטי או שאינו פועל במכשיר שלכם.',
  ],
  suggestionHint: [
    'An idea for a new view, source, shittah or feature.',
    'רעיון לתצוגה, למקור, לשיטה או ליכולת חדשה.',
  ],
  shortTitle: ['Short title', 'כותרת קצרה'],
  required: ['required', 'חובה'],
  titlePlaceholder: ['In one line: what is this about?', 'בשורה אחת: על מה הפנייה?'],
  titleError: ['Please add a short title.', 'נא להוסיף כותרת קצרה.'],
  details: ['Details', 'פרטים'],
  detailsPlaceholder: ['What did you see, and what did you expect to see?', 'מה ראיתם, ומה ציפיתם לראות?'],
  source: ['Torah source (mareh makom)', 'מראה מקום'],
  optional: ['optional', 'לא חובה'],
  sourcePlaceholder: ['For example: Rambam, Hilchos Beis HaBechirah 1:5', 'לדוגמה: רמב״ם, הלכות בית הבחירה א, ה'],
  sourceFeatured: ['Most helpful for this type of report', 'הכי מועיל בסוג פנייה זה'],
  regarding: ['About this detail', 'בנוגע לפרט'],
  removeSubject: ['Remove', 'הסרה'],
  attach: ['Include current 3D view link & context', 'צירוף קישור לזווית המצלמה הנוכחית ופרטי המצב'],
  attached: ['Attached', 'מצורף'],
  nothingAttached: ['Nothing will be attached.', 'לא יצורף דבר.'],
  viewLink: ['Camera view link', 'קישור לזווית המצלמה'],
  era: ['Era', 'תקופה'],
  shittah: ['Shittah', 'שיטה'],
  sequence: ['Sequence', 'סדר עבודה'],
  quality: ['Quality', 'איכות'],
  detail: ['Detail', 'פרט'],
  submit: ['Submit via GitHub Issues', 'פתיחת פנייה בגיטהאב'],
  copy: ['Copy Report', 'העתקת הדיווח'],
  note: [
    'GitHub opens in a new tab with the report filled in. A free GitHub account is needed to post it.',
    'גיטהאב ייפתח בלשונית חדשה והדיווח יהיה מולא מראש. לפרסום נדרש חשבון גיטהאב חינמי.',
  ],
  copied: ['Copied to clipboard', 'הדיווח הועתק ללוח'],
  copyFailed: ['Copying is not available here. Use “Submit via GitHub Issues” instead.', 'ההעתקה אינה זמינה כאן. אפשר להשתמש בפתיחת פנייה בגיטהאב.'],
  opening: ['Opening GitHub in a new tab…', 'גיטהאב נפתח בלשונית חדשה…'],
  // Report text
  rTitle: ['Title', 'כותרת'],
  rCategory: ['Category', 'סוג הפנייה'],
  rDescription: ['Description', 'תיאור'],
  rSource: ['Torah source (mareh makom)', 'מראה מקום'],
  rDetail: ['Detail', 'פרט'],
  rView: ['3D view', 'זווית התלת־ממד'],
  rViewOpen: ['Open this exact view', 'פתיחת הזווית המדויקת'],
  rContext: ['Scene', 'מצב התצוגה'],
  rTech: ['Technical', 'פרטים טכניים'],
  rViewport: ['Viewport', 'גודל החלון'],
  rBrowser: ['Browser', 'דפדפן'],
  rNone: ['No description was written.', 'לא נכתב תיאור.'],
  rClipped: [
    '… (shortened to fit the link. Use “Copy Report” for the full text.)',
    '… (קוצר בגלל מגבלת אורך הקישור. להעתקת הטקסט המלא השתמשו ב״העתקת הדיווח״.)',
  ],
  tagTorah: ['Torah accuracy', 'דיוק תורני'],
  tagVisual: ['Visual', 'נראות'],
  tagBug: ['Bug', 'תקלה'],
  tagSuggestion: ['Suggestion', 'הצעה'],
} as const satisfies Record<string, readonly [string, string]>;

type Key = keyof typeof WORDS;

for (const [key, pair] of Object.entries(WORDS)) {
  if (/\p{Script=Latin}/u.test(pair[1])) throw new Error(`Latin letters in the Hebrew text of "${key}"`);
}

const word = (lang: Lang, key: Key): string => WORDS[key][lang === 'he' ? 1 : 0];

const CATEGORIES: readonly { id: FeedbackCategory; label: Key; hint: Key; tag: Key; github: string }[] = [
  { id: 'torah', label: 'torah', hint: 'torahHint', tag: 'tagTorah', github: 'torah-accuracy' },
  { id: 'visual', label: 'visual', hint: 'visualHint', tag: 'tagVisual', github: 'visual-realism' },
  { id: 'bug', label: 'bug', hint: 'bugHint', tag: 'tagBug', github: 'bug' },
  { id: 'suggestion', label: 'suggestion', hint: 'suggestionHint', tag: 'tagSuggestion', github: 'enhancement' },
];

/** Categories in which the source field is the most useful one. */
const SOURCE_FEATURED: readonly FeedbackCategory[] = ['torah', 'suggestion'];

const ISSUES_URL = 'https://github.com/shliachtx/third-beis-hamikdash-3d/issues/new';
/** Browsers and GitHub accept far more, but long links fail in chat apps and proxies. */
const MAX_URL_LENGTH = 7000;
const MAX_TITLE = 120;
const MAX_SOURCE = 300;
const MAX_LINK = 1500;
const MAX_AGENT = 180;
const MAX_FIELD = 300;

const ESCAPES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => ESCAPES[c]!);

/** Text without control characters, with plain line ends. */
const clean = (text: string): string =>
  text.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
/** One line, no longer than `max` characters, and never cut inside a surrogate pair. */
const oneLine = (text: string, max: number): string => cut(clean(text).replace(/\s+/g, ' ').trim(), max);
const cut = (text: string, max: number): string =>
  (text.length <= max ? text : text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trimEnd() + '…');
const code = (text: string): string => `\`${text.replace(/`/g, "'")}\``;

let instances = 0;

type Status = { kind: 'ok' | 'error'; key: Key } | null;

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]';

export class FeedbackModal {
  readonly element: HTMLElement;
  private readonly getContext: () => FeedbackContext;
  private readonly uid = `fb${++instances}`;
  private listeners = new AbortController();
  private lang: Lang = 'en';
  private opened = false;
  private rendered = false;
  private category: FeedbackCategory = 'torah';
  private values = { title: '', details: '', source: '' };
  private attach = true;
  private snapshot: FeedbackContext | null = null;
  private subject: { id: string; title: string } | null = null;
  private titleMissing = false;
  private status: Status = null;
  private statusTimer = 0;
  private openFrame = 0;
  private returnFocus: HTMLElement | null = null;

  constructor(getContext: () => FeedbackContext) {
    this.getContext = getContext;
    this.element = document.createElement('div');
    this.element.className = 'fb-modal';
    this.element.hidden = true;
    const { signal } = this.listeners;
    this.element.addEventListener('click', (event) => {
      // The backdrop is the element itself, outside of the dialog.
      if (event.target === this.element) this.close();
    }, { signal });
    this.element.addEventListener('keydown', (event) => this.onKey(event), { signal });
    // If the focus has left the dialog (a click on plain text), the dialog still holds the keyboard.
    window.addEventListener('keydown', (event) => {
      if (!this.opened || this.element.contains(event.target as Node | null)) return;
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        this.field('title').focus();
      }
    }, { signal, capture: true });
  }

  setLanguage(lang: Lang): void {
    if (lang === this.lang && this.rendered) return;
    this.lang = lang;
    if (!this.opened) {
      this.rendered = false;
      return;
    }
    // The link stays that of the moment the window was opened. The words come anew.
    const link = this.snapshot?.shareUrl;
    this.snapshot = { ...this.getContext(), lang, ...(link ? { shareUrl: link } : {}) };
    const field = (document.activeElement as HTMLElement | null)?.getAttribute?.('name');
    this.render();
    if (field) this.element.querySelector<HTMLElement>(`[name="${field}"]`)?.focus({ preventScroll: true });
  }

  open(prefill: { category?: FeedbackCategory; sourceId?: string; sourceTitle?: string } = {}): void {
    const context = this.getContext();
    this.lang = context.lang;
    this.snapshot = context;
    if (prefill.category) this.category = prefill.category;
    this.subject = prefill.sourceId ? { id: prefill.sourceId, title: prefill.sourceTitle ?? '' }
      : context.sourceId ? { id: context.sourceId, title: context.sourceTitle ?? '' } : null;
    this.titleMissing = false;
    this.setStatus(null);
    this.render();
    if (!this.opened) {
      const active = document.activeElement;
      // After a pointer click the HUD gives the keys back to the film, so the focus is not returned then.
      this.returnFocus = active instanceof HTMLElement && active !== document.body && active.matches(':focus-visible') ? active : null;
    }
    this.opened = true;
    this.element.hidden = false;
    window.cancelAnimationFrame(this.openFrame);
    this.openFrame = window.requestAnimationFrame(() => this.element.classList.add('is-open'));
    this.field('title').focus({ preventScroll: true });
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    window.cancelAnimationFrame(this.openFrame);
    window.clearTimeout(this.statusTimer);
    this.element.classList.remove('is-open');
    this.element.hidden = true;
    const back = this.returnFocus;
    this.returnFocus = null;
    if (back?.isConnected) back.focus({ preventScroll: true });
  }

  isOpen(): boolean {
    return this.opened;
  }

  dispose(): void {
    this.listeners.abort();
    window.cancelAnimationFrame(this.openFrame);
    window.clearTimeout(this.statusTimer);
    this.opened = false;
    this.element.remove();
  }

  // ------------------------------------------------------------------------
  // Markup
  // ------------------------------------------------------------------------

  private render(): void {
    const { lang, uid } = this;
    const w = (key: Key): string => escapeHtml(word(lang, key));
    const featured = SOURCE_FEATURED.includes(this.category);
    this.element.lang = lang;
    this.element.dir = lang === 'he' ? 'rtl' : 'ltr';
    this.element.innerHTML = `
<section class="fb-dialog" role="dialog" aria-modal="true" aria-labelledby="${uid}-heading" aria-describedby="${uid}-lede">
  <header class="fb-head">
    <div>
      <p class="fb-kicker">${w('kicker')}</p>
      <h2 id="${uid}-heading">${w('heading')}</h2>
    </div>
    <button type="button" class="fb-close" data-fb="close" title="${w('close')}" aria-label="${w('close')}">
      <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>
    </button>
  </header>
  <form class="fb-form" novalidate>
    <p class="fb-lede" id="${uid}-lede">${w('lede')}</p>

    <fieldset class="fb-types">
      <legend>${w('type')}</legend>
      <div class="fb-pills">${CATEGORIES.map(({ id, label }) => `
        <label class="fb-pill"><input type="radio" name="category" value="${id}"${id === this.category ? ' checked' : ''} /><span>${w(label)}</span></label>`).join('')}
      </div>
      <p class="fb-hint" data-fb="hint" aria-live="polite"></p>
    </fieldset>

    <div class="fb-field" data-fb="titleField">
      <label for="${uid}-title">${w('shortTitle')} <small>${w('required')}</small></label>
      <input id="${uid}-title" name="title" type="text" dir="auto" maxlength="${MAX_TITLE}" autocomplete="off"
        placeholder="${w('titlePlaceholder')}" value="${escapeHtml(this.values.title)}"
        aria-describedby="${uid}-title-error" aria-required="true" />
      <p class="fb-error" id="${uid}-title-error" data-fb="titleError" role="alert"></p>
    </div>

    <div class="fb-field">
      <label for="${uid}-details">${w('details')} <small>${w('optional')}</small></label>
      <textarea id="${uid}-details" name="details" dir="auto" rows="5" placeholder="${w('detailsPlaceholder')}">${escapeHtml(this.values.details)}</textarea>
    </div>

    <div class="fb-field fb-source${featured ? ' is-featured' : ''}" data-fb="sourceField">
      <label for="${uid}-source">${w('source')} <small>${w('optional')}</small>
        <span class="fb-featured" data-fb="featured"${featured ? '' : ' hidden'}>${w('sourceFeatured')}</span></label>
      <input id="${uid}-source" name="source" type="text" dir="auto" maxlength="${MAX_SOURCE}" autocomplete="off"
        placeholder="${w('sourcePlaceholder')}" value="${escapeHtml(this.values.source)}" />
    </div>

    <p class="fb-subject" data-fb="subject" hidden></p>

    <div class="fb-attach">
      <label class="fb-check"><input type="checkbox" name="attach"${this.attach ? ' checked' : ''} /><span>${w('attach')}</span></label>
      <p class="fb-preview" data-fb="preview"></p>
    </div>

    <div class="fb-actions">
      <button type="submit" class="fb-button fb-primary" data-fb="submit">${w('submit')}</button>
      <button type="button" class="fb-button fb-secondary" data-fb="copy">${w('copy')}</button>
    </div>
    <p class="fb-status" data-fb="status" role="status" aria-live="polite"></p>
    <p class="fb-note">${w('note')}</p>
  </form>
</section>`;
    this.rendered = true;
    this.bind();
    this.syncCategory();
    this.syncSubject();
    this.syncPreview();
    this.syncTitle();
    this.syncStatus();
  }

  private bind(): void {
    const form = this.element.querySelector('form')!;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.submit();
    });
    form.addEventListener('input', (event) => {
      const target = event.target as HTMLInputElement | HTMLTextAreaElement;
      if (target.name === 'title' || target.name === 'details' || target.name === 'source') {
        this.values[target.name] = target.value;
        if (target.name === 'title' && this.titleMissing && target.value.trim()) {
          this.titleMissing = false;
          this.syncTitle();
        }
      }
    });
    form.addEventListener('change', (event) => {
      const target = event.target as HTMLInputElement;
      if (target.name === 'category') {
        this.category = target.value as FeedbackCategory;
        this.syncCategory();
      } else if (target.name === 'attach') {
        this.attach = target.checked;
        this.syncPreview();
      }
    });
    this.element.querySelector('[data-fb="close"]')!.addEventListener('click', () => this.close());
    this.element.querySelector('[data-fb="copy"]')!.addEventListener('click', () => void this.copy());
    this.element.querySelector('[data-fb="subject"]')!.addEventListener('click', (event) => {
      if (!(event.target as Element).closest('button')) return;
      this.subject = null;
      this.syncSubject();
      this.syncPreview();
    });
  }

  private field(name: string): HTMLInputElement {
    return this.element.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
  }

  private node(name: string): HTMLElement {
    return this.element.querySelector<HTMLElement>(`[data-fb="${name}"]`)!;
  }

  private syncCategory(): void {
    const { lang, category } = this;
    const entry = CATEGORIES.find((c) => c.id === category)!;
    this.node('hint').textContent = word(lang, entry.hint);
    const featured = SOURCE_FEATURED.includes(category);
    this.node('sourceField').classList.toggle('is-featured', featured);
    this.node('featured').hidden = !featured;
  }

  /** The detail that the report is about: the one the viewer chose, with the title in the language of the page. */
  private subjectNow(): { id: string; title: string } | null {
    const { subject, snapshot } = this;
    if (!subject) return null;
    const title = snapshot?.sourceId === subject.id && snapshot.sourceTitle ? snapshot.sourceTitle : subject.title;
    // A title in the wrong language would put Latin letters on a Hebrew page.
    return { id: subject.id, title: this.lang === 'he' && /\p{Script=Latin}/u.test(title) ? '' : title };
  }

  private syncSubject(): void {
    const node = this.node('subject');
    const subject = this.subjectNow();
    node.hidden = !subject;
    if (!subject) return;
    const { lang } = this;
    node.innerHTML = `<span><b>${escapeHtml(word(lang, 'regarding'))}</b> ${escapeHtml(subject.title || '·')}</span>
      <button type="button" class="fb-link">${escapeHtml(word(lang, 'removeSubject'))}</button>`;
  }

  /** What would be attached, written in the language of the page. */
  private attachments(): [string, string][] {
    const { snapshot, lang } = this;
    if (!snapshot) return [];
    const rows: [Key, string][] = [
      ['era', snapshot.era], ['shittah', snapshot.shittahSummary], ['sequence', snapshot.sequenceSummary], ['quality', snapshot.quality],
    ];
    return rows.filter(([, value]) => value.trim()).map(([key, value]) => [word(lang, key), oneLine(value, MAX_FIELD)]);
  }

  private syncPreview(): void {
    const node = this.node('preview');
    const { lang } = this;
    if (!this.attach) {
      node.textContent = word(lang, 'nothingAttached');
      return;
    }
    const subject = this.subjectNow();
    const items = [[word(lang, 'viewLink'), ''] as [string, string], ...this.attachments(),
      ...(subject?.title ? [[word(lang, 'detail'), oneLine(subject.title, MAX_FIELD)] as [string, string]] : [])];
    node.innerHTML = `<b>${escapeHtml(word(lang, 'attached'))}:</b> ${items.map(([label, value]) =>
      `<span class="fb-chip"><i>${escapeHtml(label)}</i>${value ? ` ${escapeHtml(value)}` : ''}</span>`).join('')}`;
  }

  private syncTitle(): void {
    const input = this.field('title');
    input.setAttribute('aria-invalid', String(this.titleMissing));
    this.node('titleField').classList.toggle('has-error', this.titleMissing);
    this.node('titleError').textContent = this.titleMissing ? word(this.lang, 'titleError') : '';
  }

  private setStatus(status: Status, forMs = 0): void {
    this.status = status;
    window.clearTimeout(this.statusTimer);
    if (!this.rendered) return;
    this.syncStatus();
    if (status && forMs > 0) this.statusTimer = window.setTimeout(() => this.setStatus(null), forMs);
  }

  private syncStatus(): void {
    const node = this.element.querySelector<HTMLElement>('[data-fb="status"]');
    if (!node) return;
    node.textContent = this.status ? word(this.lang, this.status.key) : '';
    node.dataset.kind = this.status?.kind ?? '';
  }

  // ------------------------------------------------------------------------
  // Report
  // ------------------------------------------------------------------------

  /** The Markdown of the report. `limit` caps the description, for the length of a link. */
  private body(limit = Infinity, lean = false): { text: string; clipped: boolean } {
    const { lang } = this;
    const w = (key: Key): string => word(lang, key);
    const entry = CATEGORIES.find((c) => c.id === this.category)!;
    const description = clean(this.values.details).trim();
    const clipped = description.length > limit;
    const shown = clipped ? `${cut(description, limit).replace(/…$/, '')}\n\n${w('rClipped')}` : description;
    const source = oneLine(this.values.source, MAX_SOURCE);
    const subject = this.subjectNow();
    const snapshot = this.snapshot;
    const lines: string[] = [`### ${w('rCategory')}`, w(entry.label), '', `### ${w('rDescription')}`, shown || w('rNone')];
    if (source) lines.push('', `### ${w('rSource')}`, source);
    if (subject) lines.push('', `### ${w('rDetail')}`, `${subject.title ? `${oneLine(subject.title, MAX_FIELD)} ` : ''}(${code(subject.id)})`);
    if (this.attach && snapshot) {
      lines.push('', `### ${w('rView')}`, `${w('rViewOpen')}:`, cut(snapshot.shareUrl, MAX_LINK));
    }
    if (this.attach && snapshot && !lean) {
      const scene = this.attachments();
      if (scene.length) lines.push('', `### ${w('rContext')}`, ...scene.map(([label, value]) => `- ${label}: ${value}`));
      const agent = oneLine(navigator.userAgent, MAX_AGENT);
      lines.push('', `### ${w('rTech')}`,
        `- ${w('rViewport')}: ${code(`${window.innerWidth}×${window.innerHeight}`)}`,
        `- ${w('rBrowser')}: ${code(agent)}`);
    }
    return { text: lines.join('\n'), clipped };
  }

  private heading(): string {
    const entry = CATEGORIES.find((c) => c.id === this.category)!;
    return `[${word(this.lang, entry.tag)}] ${oneLine(this.values.title, MAX_TITLE)}`;
  }

  /** The address of the new issue, with the description cut as far as the link needs. */
  private issueUrl(): string {
    const { github } = CATEGORIES.find((c) => c.id === this.category)!;
    const make = (limit: number, lean = false): string => {
      const { text } = this.body(limit, lean);
      return `${ISSUES_URL}?title=${encodeURIComponent(this.heading())}&labels=${encodeURIComponent(github)}&body=${encodeURIComponent(text)}`;
    };
    let limit = clean(this.values.details).length;
    let url = make(limit);
    while (url.length > MAX_URL_LENGTH && limit > 0) {
      // Characters outside of ASCII take up to nine characters in the link. Shrink by what is over.
      limit = Math.max(0, Math.floor(limit * Math.min(0.85, (MAX_URL_LENGTH / url.length) * 0.95)) - 8);
      url = make(limit);
    }
    // Last resort, so that the cap always holds: the scene and browser lines go, the view link stays.
    return url.length > MAX_URL_LENGTH ? make(limit, true) : url;
  }

  private titleOk(): boolean {
    if (this.values.title.trim()) return true;
    this.titleMissing = true;
    this.syncTitle();
    this.field('title').focus();
    return false;
  }

  private submit(): void {
    if (!this.titleOk()) return;
    window.open(this.issueUrl(), '_blank', 'noopener,noreferrer');
    this.setStatus({ kind: 'ok', key: 'opening' }, 6000);
  }

  private async copy(): Promise<void> {
    if (!this.titleOk()) return;
    const text = `# ${this.heading()}\n\n${this.body().text}\n`;
    const button = this.node('copy');
    const done = await copyText(text, button);
    this.setStatus(done ? { kind: 'ok', key: 'copied' } : { kind: 'error', key: 'copyFailed' }, done ? 4000 : 8000);
  }

  // ------------------------------------------------------------------------
  // Keyboard
  // ------------------------------------------------------------------------

  private onKey(event: KeyboardEvent): void {
    // The film, the walker and the shortcuts of the interface stay out of the dialog.
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = [...this.element.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((node) => !node.closest('[hidden]'));
    if (!items.length) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !this.element.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !this.element.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }
}

/** The clipboard, or a hidden field when the page may not use the clipboard. */
async function copyText(text: string, returnTo: HTMLElement): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the older way.
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  returnTo.focus({ preventScroll: true });
  return ok;
}

/**
 * Lazy-loaded in-app highlight-to-suggest translation overlay for signed-in reviewers.
 *
 * Loaded ONLY when `GET /auth/me` confirms a signed-in session and `GET /translate/api/me`
 * returns a reviewer identity — zero bytes in the initial bundle for regular visitors.
 */
import { baseLang, isRtlLang, type Lang } from '../data/i18n';
import { apiFetch } from '../platform';
import { loadCoreCatalog, loadSourcesCatalog, type CatalogEntry } from '../review/catalog';
import { reviewSectionLabel, reviewValidationMessage, type ReviewUiLang } from '../review/reviewStrings';
import {
  validateTranslationSuggestion,
  type ReviewLang,
  type ReviewSection,
} from '../review/validation';

export interface InlineReviewerIdentity {
  readonly email: string;
  readonly name?: string;
  readonly isAdmin: boolean;
  readonly allowedLangs: readonly ReviewLang[];
}

export interface InlineReviewContext {
  readonly containerText?: string;
  readonly shittahKey?: string;
  readonly presetId?: string;
  readonly eraId?: string;
  readonly sourceId?: string;
}

export interface InlineMatchCandidate {
  readonly entry: CatalogEntry;
  readonly score: number;
  readonly matchKind: 'exact' | 'template' | 'substring';
}

export interface InlineReviewerOptions {
  readonly reviewer: InlineReviewerIdentity;
  readonly mustChangePassword: boolean;
  readonly dbConfigured: boolean;
  readonly getLang: () => Lang;
  readonly getEra: () => string;
  readonly onSwitchLang?: (lang: Lang) => void;
}

export interface InlineReviewerController {
  setLanguage(lang: Lang): void;
  dispose(): void;
}

const BIDI_MARKS_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g;
const PLACEHOLDER_TOKEN_RE = /\{\d+\}/g;
const MAX_SELECTION_LEN = 2000;
const SELECTION_DEBOUNCE_MS = 120;
const MAX_CANDIDATES = 6;

const LANG_BADGE: Readonly<Record<ReviewLang, { readonly short: string; readonly native: string; readonly dir: 'ltr' | 'rtl' }>> = {
  en: { short: 'EN', native: 'English', dir: 'ltr' },
  he: { short: 'HE', native: 'עברית', dir: 'rtl' },
  yi: { short: 'YI', native: 'אידיש', dir: 'rtl' },
  fr: { short: 'FR', native: 'Français', dir: 'ltr' },
  ru: { short: 'RU', native: 'Русский', dir: 'ltr' },
  es: { short: 'ES', native: 'Español', dir: 'ltr' },
};

const normText = (value: string): string =>
  value.replace(BIDI_MARKS_RE, '').replace(/\s+/g, ' ').trim();

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function templateToRegex(template: string): RegExp | null {
  const normalized = normText(template);
  if (!PLACEHOLDER_TOKEN_RE.test(normalized)) return null;
  PLACEHOLDER_TOKEN_RE.lastIndex = 0;
  let pattern = '^';
  let lastIdx = 0;
  for (const match of normalized.matchAll(PLACEHOLDER_TOKEN_RE)) {
    const idx = match.index ?? 0;
    pattern += escapeRegExp(normalized.slice(lastIdx, idx));
    pattern += '.+';
    lastIdx = idx + match[0].length;
  }
  pattern += escapeRegExp(normalized.slice(lastIdx));
  pattern += '$';
  try {
    return new RegExp(pattern, 'i');
  } catch {
    return null;
  }
}

function contextBoostFor(entry: CatalogEntry, context?: InlineReviewContext): number {
  if (!context) return 0;
  let boost = 0;
  if (context.shittahKey && entry.section === 'shittahControls' && entry.key.startsWith(`${context.shittahKey}.`)) {
    boost += 30;
  }
  if (context.presetId && entry.section === 'shittahPresets' && entry.key.startsWith(`${context.presetId}.`)) {
    boost += 30;
  }
  if (context.eraId && entry.section === 'eras' && entry.key.startsWith(`${context.eraId}.`)) {
    boost += 30;
  }
  if (context.sourceId && entry.section === 'sources' && entry.key.startsWith(`${context.sourceId}.`)) {
    boost += 30;
  }
  return Math.min(30, boost);
}

/**
 * Match a highlighted in-app string against catalog entries in `lang`, ranking exact,
 * container-exact, placeholder-template, and substring matches with optional DOM context boost.
 */
export function matchHighlightedText(
  entries: readonly CatalogEntry[],
  lang: ReviewLang,
  selectedText: string,
  context?: InlineReviewContext,
): readonly InlineMatchCandidate[] {
  const sel = normText(selectedText);
  if (!sel) return [];
  const selLower = sel.toLowerCase();
  const container = context?.containerText ? normText(context.containerText) : '';
  const containerLower = container.toLowerCase();

  const matches: InlineMatchCandidate[] = [];
  for (const entry of entries) {
    const rawVal = entry.values[lang]?.trim() || entry.values[baseLang(lang)]?.trim() || '';
    if (!rawVal) continue;
    const val = normText(rawVal);
    const valLower = val.toLowerCase();
    const boost = contextBoostFor(entry, context);

    if (valLower === selLower) {
      matches.push({ entry, score: 100 + boost, matchKind: 'exact' });
      continue;
    }

    if (container && valLower === containerLower && valLower.includes(selLower)) {
      matches.push({ entry, score: 95 + boost, matchKind: 'exact' });
      continue;
    }

    if (entry.placeholders.length > 0) {
      const re = templateToRegex(val);
      if (re && (re.test(sel) || (container && re.test(container)))) {
        matches.push({ entry, score: 90 + boost, matchKind: 'template' });
        continue;
      }
    }

    if (sel.length >= 3 && valLower.includes(selLower)) {
      const ratio = Math.min(1, sel.length / Math.max(1, val.length));
      matches.push({ entry, score: Math.round(60 + ratio * 25 + boost), matchKind: 'substring' });
    }
  }

  return matches
    .sort((a, b) => b.score - a.score || a.entry.key.localeCompare(b.entry.key))
    .slice(0, MAX_CANDIDATES);
}

/** Deterministic `REVIEW_KEY_RE`-valid key (`highlight.<8-hex-fnv1a>`) for unmatched in-app text. */
export function makeInAppKey(text: string): string {
  const normalized = normText(text);
  let hash = 0x811c9dc5;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `highlight.${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

interface CapturedSelection {
  readonly selectedText: string;
  readonly containerText: string;
  readonly shittahKey?: string;
  readonly presetId?: string;
  readonly eraId?: string;
  readonly sourceId?: string;
  readonly inSourcesArea: boolean;
  readonly rect: DOMRect;
}

const LABELS = {
  suggestBtn: { en: 'Suggest translation', he: 'הצעת תרגום', yi: 'פאָרלייגן איבערזעצונג', fr: 'Suggérer une traduction', ru: 'Предложить перевод', es: 'Sugerir traducción' },
  reviewMode: { en: 'Review', he: 'סקירה', yi: 'רעוויו', fr: 'Révision', ru: 'Проверка', es: 'Revisión' },
  pause: { en: 'Pause highlighting', he: 'השהיית סימון', yi: 'אָפּשטעלן סימון', fr: 'Suspendre la sélection', ru: 'Приостановить выделение', es: 'Pausar resaltado' },
  resume: { en: 'Resume highlighting', he: 'המשך סימון', yi: 'פאָרזעצן סימון', fr: 'Reprendre la sélection', ru: 'Возобновить выделение', es: 'Reanudar resaltado' },
  workbench: { en: 'Portal', he: 'סדנה', yi: 'פּאָרטאַל', fr: 'Portail', ru: 'Портал', es: 'Portal' },
  pwRequiredTitle: {
    en: 'Password change required before reviewing',
    he: 'יש להחליף סיסמה לפני הסקירה',
    yi: 'מען דאַרף בייטן דעם פּאַסוואָרד איידער מען קוקט איבער',
    fr: 'Changement de mot de passe requis avant de réviser',
    ru: 'Перед проверкой необходимо сменить пароль',
    es: 'Debe cambiar la contraseña antes de revisar',
  },
  pwRequiredAction: { en: 'Update password', he: 'עדכון סיסמה', yi: 'בייטן פּאַסוואָרד', fr: 'Modifier le mot de passe', ru: 'Обновить пароль', es: 'Actualizar contraseña' },
  dismiss: { en: 'Dismiss', he: 'סגירה', yi: 'פאַרמאַכן', fr: 'Fermer', ru: 'Скрыть', es: 'Cerrar' },
  dragMove: { en: 'Drag to move', he: 'גרירה להזזה', yi: 'שלעפּן צו רוקן', fr: 'Glisser pour déplacer', ru: 'Перетащить', es: 'Arrastrar para mover' },
  hideBar: { en: 'Hide review bar', he: 'הסתרת סרגל הסקירה', yi: 'באַהאַלטן רעוויו־באַר', fr: 'Masquer la barre de révision', ru: 'Скрыть панель проверки', es: 'Ocultar barra de revisión' },
  restoreBar: { en: 'Show review bar', he: 'הצגת סרגל הסקירה', yi: 'ווייזן רעוויו־באַר', fr: 'Afficher la barre de révision', ru: 'Показать панель проверки', es: 'Mostrar barra de revisión' },
  discardPrompt: { en: 'Discard your unsaved translation edit?', he: 'לבטל את עריכת התרגום שלא נשמרה?', yi: 'אויסמעקן די ניט־געשפּייכערטע ענדערונג?', fr: 'Abandonner votre modification non enregistrée ?', ru: 'Отменить несохранённую правку?', es: '¿Descartar su edición sin guardar?' },
  discardBtn: { en: 'Discard', he: 'ביטול עריכה', yi: 'אויסמעקן', fr: 'Abandonner', ru: 'Отменить', es: 'Descartar' },
  keepEditingBtn: { en: 'Keep editing', he: 'המשך עריכה', yi: 'ווייטער באַאַרבעטן', fr: 'Continuer', ru: 'Продолжить', es: 'Seguir editando' },
  modalTitle: { en: 'Suggest Translation', he: 'הצעת שיפור לתרגום', yi: 'פאָרלייגן אַן איבערזעצונג', fr: 'Suggérer une traduction', ru: 'Предложить перевод', es: 'Sugerir traducción' },
  matchedEntry: { en: 'Matched text entry', he: 'ערך תואם במאגר', yi: 'פּאַסיגע שורה', fr: 'Entrée correspondante', ru: 'Совпадающая запись', es: 'Entrada coincidente' },
  customEntry: { en: 'Custom in-app text (manual review)', he: 'טקסט חופשי ביישום (סקירה ידנית)', yi: 'פרייער טעקסט אינעם אַפּ', fr: 'Texte libre (révision manuelle)', ru: 'Свободный текст (ручная проверка)', es: 'Texto libre (revisión manual)' },
  loadingMatches: { en: 'Matching highlighted text…', he: 'מאתר ערכים תואמים…', yi: 'זוכט פּאַסיגע שורות…', fr: 'Recherche des entrées correspondantes…', ru: 'Поиск совпадающих записей…', es: 'Buscando entradas coincidentes…' },
  englishRef: { en: 'English reference', he: 'מקור באנגלית', yi: 'ענגלישער מקור', fr: 'Référence anglaise', ru: 'Английский оригинал', es: 'Referencia en inglés' },
  hebrewRef: { en: 'Hebrew reference', he: 'מקור בעברית', yi: 'העברעאישער מקור', fr: 'Référence hébraïque', ru: 'Текст на иврите', es: 'Referencia en hebreo' },
  currentLabel: { en: 'Current text', he: 'טקסט נוכחי', yi: 'איצטיגער טעקסט', fr: 'Texte actuel', ru: 'Текущий текст', es: 'Texto actual' },
  suggestedLabel: { en: 'Suggested translation', he: 'תרגום מוצע', yi: 'פאָרגעלייגטע איבערזעצונג', fr: 'Traduction proposée', ru: 'Предложенный перевод', es: 'Traducción sugerida' },
  noteLabel: { en: 'Optional note or context', he: 'הערה או הקשר (לא חובה)', yi: 'באַמערקונג (ניט קיין חוב)', fr: 'Note ou contexte (facultatif)', ru: 'Примечание или контекст (необязательно)', es: 'Nota o contexto (opcional)' },
  notePlaceholder: { en: 'Why is this wording clearer?', he: 'מדוע ניסוח זה מדויק יותר?', yi: 'פאַרוואָס איז דאָס קלאָרער?', fr: 'Pourquoi cette formulation est-elle plus claire ?', ru: 'Почему эта формулировка точнее?', es: '¿Por qué es más clara esta redacción?' },
  placeholders: { en: 'Keep placeholders', he: 'שמרו על סימני מיקום', yi: 'האַלט די זעלבע סימנים', fr: 'Conserver les balises', ru: 'Сохраните подстановки', es: 'Mantener marcadores' },
  submit: { en: 'Submit suggestion', he: 'שליחת הצעה', yi: 'אַריינשיקן פאָרשלאָג', fr: 'Envoyer la proposition', ru: 'Отправить предложение', es: 'Enviar sugerencia' },
  submitting: { en: 'Submitting…', he: 'שולח…', yi: 'שיקט…', fr: 'Envoi…', ru: 'Отправка…', es: 'Enviando…' },
  cancel: { en: 'Cancel', he: 'ביטול', yi: 'פאַרמאַכן', fr: 'Annuler', ru: 'Отмена', es: 'Cancelar' },
  submittedOk: { en: 'Submitted for approval (#{0}).', he: 'נשלח לאישור (מס׳ {0}).', yi: 'אַריינגעשיקט צו באַשטעטיגונג (#{0}).', fr: 'Envoyé pour approbation (n° {0}).', ru: 'Отправлено на утверждение (№ {0}).', es: 'Enviado para aprobación (n.º {0}).' },
  viewInPortal: { en: 'View in Portal', he: 'צפייה בסדנה', yi: 'זען אינעם פּאָרטאַל', fr: 'Voir dans le portail', ru: 'Открыть в портале', es: 'Ver en el portal' },
  errGeneric: { en: 'Could not submit suggestion. Please try again.', he: 'שליחת ההצעה נכשלה. נסו שוב.', yi: 'מען האָט ניט געקענט אַריינשיקן. פּרובירט נאָכאַמאָל.', fr: 'Impossible d’envoyer la proposition. Veuillez réessayer.', ru: 'Не удалось отправить предложение. Попробуйте снова.', es: 'No se pudo enviar la sugerencia. Inténtelo de nuevo.' },
  errPw: { en: 'Please change your temporary password in /translate first.', he: 'יש להחליף תחילה את הסיסמה הזמנית בסדנה.', yi: 'ביטע בייט ערשט דעם צייטווייליגן פּאַסוואָרד.', fr: 'Veuillez d’abord modifier votre mot de passe temporaire dans /translate.', ru: 'Сначала смените временный пароль в /translate.', es: 'Cambie primero su contraseña temporal en /translate.' },
  errLang: { en: 'You are not assigned to review this language.', he: 'אין לך הרשאת סקירה לשפה זו.', yi: 'איר האָט ניט קיין רשות איבערצוקוקן די שפּראַך.', fr: 'Vous n’êtes pas autorisé à réviser cette langue.', ru: 'У вас нет доступа к проверке этого языка.', es: 'No está asignado para revisar este idioma.' },
  errRate: { en: 'Too many submissions. Please wait a few minutes.', he: 'שליחות מרובות מדי. נא להמתין מספר דקות.', yi: 'צו פיל פאָרשלאָגן. ביטע וואַרט אַ פּאָר מינוט.', fr: 'Trop d’envois. Veuillez patienter quelques minutes.', ru: 'Слишком много отправок. Подождите несколько минут.', es: 'Demasiados envíos. Espere unos minutos.' },
  errDb: { en: 'Review storage is not configured right now.', he: 'מסד הנתונים לסקירה אינו זמין כעת.', yi: 'דער רעוויו־סערווער איז יעצט ניט גרייט.', fr: 'Le stockage des révisions n’est pas configuré actuellement.', ru: 'Хранилище проверок сейчас не настроено.', es: 'El almacenamiento de revisiones no está configurado ahora.' },
} as const;

type LabelKey = keyof typeof LABELS;
const uiLangOf = (lang: Lang): Lang => lang;
const tr = (lang: Lang, key: LabelKey, ...args: readonly (string | number)[]): string => {
  const raw = LABELS[key][uiLangOf(lang)];
  return args.reduce<string>((out, val, i) => out.replace(`{${i}}`, String(val)), raw);
};

function isEditableOrReviewer(node: Node | null, root: HTMLElement): boolean {
  const el = node instanceof Element ? node : node?.parentElement ?? null;
  if (!el) return false;
  if (root.contains(el)) return true;
  return Boolean(el.closest('input, textarea, select, [contenteditable], .ir-root'));
}

function captureFromSelection(root: HTMLElement): CapturedSelection | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  if (isEditableOrReviewer(sel.anchorNode, root) || isEditableOrReviewer(sel.focusNode, root)) return null;
  const selectedText = normText(sel.toString());
  if (!selectedText || selectedText.length > MAX_SELECTION_LEN) return null;
  const range = sel.getRangeAt(0);
  const rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return null;
  const anchorEl = range.commonAncestorContainer instanceof Element
    ? range.commonAncestorContainer
    : range.commonAncestorContainer.parentElement;
  const containerEl = anchorEl?.closest('button, a, h1, h2, h3, h4, p, li, label, dt, dd, span, strong, cite') ?? anchorEl;
  const containerText = containerEl ? normText(containerEl.textContent ?? '') : selectedText;
  const shittahKey = anchorEl?.closest<HTMLElement>('[data-shittah]')?.dataset.shittah;
  const presetId = anchorEl?.closest<HTMLElement>('[data-preset]')?.dataset.preset;
  const eraId = anchorEl?.closest<HTMLElement>('[data-era-pick]')?.dataset.eraPick;
  const srcHost = anchorEl?.closest<HTMLElement>('[data-source-id], [data-source], [data-item-shittos]');
  const sourceId = srcHost?.dataset.sourceId ?? srcHost?.dataset.source ?? srcHost?.dataset.itemShittos;
  const inSourcesArea = Boolean(anchorEl?.closest('.src-detail, .src-catalog'));
  return {
    selectedText,
    containerText: containerText.length <= MAX_SELECTION_LEN ? containerText : selectedText,
    shittahKey,
    presetId,
    eraId,
    sourceId,
    inSourcesArea,
    rect,
  };
}

const PILL_POS_STORAGE_KEY = 'mikdash-ir-pill-pos';
const DRAG_MARGIN = 8;
const GRIP_SVG = '<svg width="10" height="14" viewBox="0 0 10 14" fill="currentColor" aria-hidden="true">'
  + '<circle cx="2.5" cy="2.5" r="1.25"/><circle cx="7.5" cy="2.5" r="1.25"/>'
  + '<circle cx="2.5" cy="7" r="1.25"/><circle cx="7.5" cy="7" r="1.25"/>'
  + '<circle cx="2.5" cy="11.5" r="1.25"/><circle cx="7.5" cy="11.5" r="1.25"/>'
  + '</svg>';

function clampElementPos(el: HTMLElement, left: number, top: number): { left: number; top: number } {
  const rect = el.getBoundingClientRect();
  const w = Math.max(48, rect.width || el.offsetWidth || 160);
  const h = Math.max(36, rect.height || el.offsetHeight || 44);
  const maxLeft = Math.max(DRAG_MARGIN, window.innerWidth - w - DRAG_MARGIN);
  const maxTop = Math.max(DRAG_MARGIN, window.innerHeight - h - DRAG_MARGIN);
  return {
    left: Math.round(Math.max(DRAG_MARGIN, Math.min(maxLeft, left))),
    top: Math.round(Math.max(DRAG_MARGIN, Math.min(maxTop, top))),
  };
}

interface DraggableHandle {
  applyPosition(left: number, top: number): void;
  reclamp(): void;
  reset(): void;
}

function attachElementDrag(
  el: HTMLElement,
  opts: {
    readonly signal: AbortSignal;
    readonly isHandle: (target: Element | null) => boolean;
    readonly storageKey?: string;
  },
): DraggableHandle {
  let moved = false;
  let dragging = false;
  let activePointerId = -1;
  let startX = 0;
  let startY = 0;
  let originLeft = 0;
  let originTop = 0;
  let curLeft = 0;
  let curTop = 0;

  const applyPosition = (left: number, top: number): void => {
    const clamped = clampElementPos(el, left, top);
    curLeft = clamped.left;
    curTop = clamped.top;
    moved = true;
    el.classList.add('is-moved');
    el.style.left = `${curLeft}px`;
    el.style.top = `${curTop}px`;
  };

  const persist = (): void => {
    if (!opts.storageKey || !moved) return;
    try {
      sessionStorage.setItem(opts.storageKey, JSON.stringify({ left: curLeft, top: curTop }));
    } catch {
      // Ignore storage quota/privacy mode errors.
    }
  };

  if (opts.storageKey) {
    try {
      const raw = sessionStorage.getItem(opts.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { left?: unknown; top?: unknown } | null;
        if (parsed && typeof parsed.left === 'number' && typeof parsed.top === 'number'
          && Number.isFinite(parsed.left) && Number.isFinite(parsed.top)) {
          requestAnimationFrame(() => {
            if (!opts.signal.aborted && el.isConnected) applyPosition(parsed.left as number, parsed.top as number);
          });
        }
      }
    } catch {
      // Ignore invalid stored position.
    }
  }

  el.addEventListener('pointerdown', (ev: PointerEvent) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    const target = ev.target instanceof Element ? ev.target : null;
    if (!opts.isHandle(target)) return;
    const rect = el.getBoundingClientRect();
    dragging = true;
    activePointerId = ev.pointerId;
    startX = ev.clientX;
    startY = ev.clientY;
    originLeft = rect.left;
    originTop = rect.top;
    el.classList.add('is-dragging');
    try { el.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    ev.preventDefault();
  }, { signal: opts.signal });

  el.addEventListener('pointermove', (ev: PointerEvent) => {
    if (!dragging || ev.pointerId !== activePointerId) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (!moved && Math.hypot(dx, dy) < 3) return;
    applyPosition(originLeft + dx, originTop + dy);
  }, { signal: opts.signal });

  const endDrag = (ev: PointerEvent): void => {
    if (!dragging || ev.pointerId !== activePointerId) return;
    dragging = false;
    activePointerId = -1;
    el.classList.remove('is-dragging');
    try { if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId); } catch { /* ignore */ }
    persist();
  };

  el.addEventListener('pointerup', endDrag, { signal: opts.signal });
  el.addEventListener('pointercancel', endDrag, { signal: opts.signal });

  return {
    applyPosition,
    reclamp() {
      if (moved && el.isConnected && !el.hidden) applyPosition(curLeft, curTop);
    },
    reset() {
      moved = false;
      dragging = false;
      activePointerId = -1;
      el.classList.remove('is-moved', 'is-dragging');
      el.style.left = '';
      el.style.top = '';
    },
  };
}

export function createInlineReviewer(options: InlineReviewerOptions): InlineReviewerController {
  const { reviewer, mustChangePassword, getLang, getEra } = options;
  const listeners = new AbortController();
  const { signal } = listeners;

  let currentLang: Lang = getLang();
  let paused = false;
  let pillDismissed = false;
  let modalOpen = false;
  let disposed = false;
  let selectionTimer = 0;
  let returnFocus: HTMLElement | null = null;
  let captured: CapturedSelection | null = null;
  let candidates: readonly InlineMatchCandidate[] = [];
  let selectedCandidateId = '__custom__';
  let suggestedText = '';
  let noteText = '';
  let initialSuggested = '';
  let initialNote = '';
  let discardConfirmOpen = false;
  let matching = false;
  let submitting = false;
  let submitResult: { kind: 'ok' | 'error'; text: string; batchId?: number } | null = null;

  const canReviewLang = (lang: Lang): boolean =>
    !mustChangePassword && (reviewer.isAdmin || reviewer.allowedLangs.includes(lang));

  const root = document.createElement('div');
  root.className = 'ir-root';
  document.body.appendChild(root);

  // Forced password-change notice pill (never enables selection popup).
  if (mustChangePassword) {
    const notice = document.createElement('div');
    notice.className = 'ir-pill ir-pill-warn';
    const renderNotice = (): void => {
      const lang = currentLang;
      notice.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
      notice.lang = lang;
      notice.innerHTML = `<span class="ir-grip" data-ir="drag-handle" title="${escapeHtml(tr(lang, 'dragMove'))}" aria-label="${escapeHtml(tr(lang, 'dragMove'))}">${GRIP_SVG}</span>`
        + `<span class="ir-pill-text">${escapeHtml(tr(lang, 'pwRequiredTitle'))}</span>`
        + `<a class="ir-pill-link" href="/translate?lang=${encodeURIComponent(lang)}">${escapeHtml(tr(lang, 'pwRequiredAction'))}</a>`
        + `<button type="button" class="ir-pill-close" data-ir="dismiss-warn" aria-label="${escapeHtml(tr(lang, 'dismiss'))}" title="${escapeHtml(tr(lang, 'dismiss'))}">×</button>`;
    };
    notice.addEventListener('click', (ev) => {
      if ((ev.target as Element | null)?.closest('[data-ir="dismiss-warn"]')) {
        notice.remove();
      }
    }, { signal });
    const noticeDrag = attachElementDrag(notice, {
      signal,
      storageKey: PILL_POS_STORAGE_KEY,
      isHandle: (target) => Boolean(target && (!target.closest('button, a') || target.closest('[data-ir="drag-handle"]'))),
    });
    window.addEventListener('resize', () => noticeDrag.reclamp(), { signal });
    renderNotice();
    root.appendChild(notice);
    return {
      setLanguage(next: Lang) {
        currentLang = next;
        if (notice.isConnected) renderNotice();
      },
      dispose() {
        disposed = true;
        listeners.abort();
        root.remove();
      },
    };
  }

  if (!reviewer.isAdmin && reviewer.allowedLangs.length === 0) {
    return {
      setLanguage(next: Lang) { currentLang = next; },
      dispose() {
        disposed = true;
        listeners.abort();
        root.remove();
      },
    };
  }

  // --- DOM nodes ---
  const pill = document.createElement('div');
  pill.className = 'ir-pill';

  const floatBtn = document.createElement('button');
  floatBtn.type = 'button';
  floatBtn.className = 'ir-float';
  floatBtn.hidden = true;
  floatBtn.inert = true;

  const backdrop = document.createElement('div');
  backdrop.className = 'ir-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.hidden = true;
  backdrop.inert = true;

  const modal = document.createElement('div');
  modal.className = 'ir-modal';
  backdrop.appendChild(modal);
  root.append(pill, floatBtn, backdrop);

  const syncReviewerBodyClass = (): void => {
    document.body.classList.toggle('is-reviewer-active', !disposed && !paused && !pillDismissed && canReviewLang(currentLang));
  };

  const hideFloat = (): void => {
    floatBtn.hidden = true;
    floatBtn.inert = true;
  };

  const pillDrag = attachElementDrag(pill, {
    signal,
    storageKey: PILL_POS_STORAGE_KEY,
    isHandle: (target) => Boolean(target && (!target.closest('button, a') || target.closest('[data-ir="drag-handle"]'))),
  });

  const modalDrag = attachElementDrag(modal, {
    signal,
    isHandle: (target) => Boolean(target && target.closest('.ir-head') && !target.closest('button, a')),
  });

  const renderPill = (): void => {
    const lang = currentLang;
    const badge = LANG_BADGE[lang];
    pill.hidden = false;
    pill.inert = false;
    pill.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    pill.lang = lang;
    if (pillDismissed) {
      pill.classList.add('is-paused', 'is-collapsed');
      pill.innerHTML = `<button type="button" class="ir-pill-btn" data-ir="restore-pill" title="${escapeHtml(tr(lang, 'restoreBar'))}" aria-label="${escapeHtml(tr(lang, 'restoreBar'))}">`
        + `<span class="ir-pill-badge" dir="ltr">${badge.short}</span> ${escapeHtml(tr(lang, 'reviewMode'))}</button>`;
      syncReviewerBodyClass();
      pillDrag.reclamp();
      return;
    }
    pill.classList.remove('is-collapsed');
    const allowed = canReviewLang(lang);
    pill.classList.toggle('is-paused', paused || !allowed);
    pill.innerHTML = `<span class="ir-grip" data-ir="drag-handle" title="${escapeHtml(tr(lang, 'dragMove'))}" aria-label="${escapeHtml(tr(lang, 'dragMove'))}">${GRIP_SVG}</span>`
      + `<span class="ir-pill-badge" dir="ltr">${badge.short}</span>`
      + `<button type="button" class="ir-pill-btn" data-ir="toggle-pause" aria-pressed="${paused}" title="${escapeHtml(tr(lang, paused ? 'resume' : 'pause'))}">`
      + `${escapeHtml(tr(lang, paused ? 'resume' : 'pause'))}</button>`
      + `<a class="ir-pill-link" href="/translate?lang=${encodeURIComponent(lang)}">${escapeHtml(tr(lang, 'workbench'))}</a>`
      + `<button type="button" class="ir-pill-close" data-ir="dismiss-pill" aria-label="${escapeHtml(tr(lang, 'hideBar'))}" title="${escapeHtml(tr(lang, 'hideBar'))}">×</button>`;
    syncReviewerBodyClass();
    pillDrag.reclamp();
  };

  const positionFloat = (rect: DOMRect): void => {
    floatBtn.textContent = tr(currentLang, 'suggestBtn');
    floatBtn.dir = isRtlLang(currentLang) ? 'rtl' : 'ltr';
    floatBtn.lang = currentLang;
    floatBtn.hidden = false;
    floatBtn.inert = false;
    const margin = 12;
    const w = Math.max(150, floatBtn.offsetWidth || 168);
    const h = Math.max(44, floatBtn.offsetHeight || 44);
    const idealLeft = rect.left + rect.width / 2 - w / 2;
    const left = Math.max(margin, Math.min(window.innerWidth - w - margin, idealLeft));
    const above = rect.top - h - 8;
    const rawTop = above >= margin ? above : rect.bottom + 8;
    const top = Math.max(margin, Math.min(window.innerHeight - h - margin, rawTop));
    floatBtn.style.left = `${Math.round(left)}px`;
    floatBtn.style.top = `${Math.round(top)}px`;
  };

  const checkSelection = (): void => {
    if (disposed || paused || pillDismissed || modalOpen || !canReviewLang(currentLang)) {
      hideFloat();
      return;
    }
    const snap = captureFromSelection(root);
    if (!snap) {
      hideFloat();
      return;
    }
    captured = snap;
    positionFloat(snap.rect);
  };

  const scheduleSelectionCheck = (): void => {
    window.clearTimeout(selectionTimer);
    selectionTimer = window.setTimeout(checkSelection, SELECTION_DEBOUNCE_MS);
  };

  const activeCandidate = (): InlineMatchCandidate | null =>
    selectedCandidateId === '__custom__'
      ? null
      : (candidates.find((c) => c.entry.id === selectedCandidateId) ?? null);

  const currentItemData = (): {
    section: ReviewSection;
    key: string;
    currentText: string;
    englishText: string;
    hebrewText: string;
    placeholders: readonly string[];
  } => {
    const match = activeCandidate();
    if (match) {
      return {
        section: match.entry.section,
        key: match.entry.key,
        currentText: match.entry.values[currentLang] || '',
        englishText: match.entry.values.en || '',
        hebrewText: match.entry.values.he || '',
        placeholders: match.entry.placeholders,
      };
    }
    const fallback = captured?.selectedText ?? '';
    return {
      section: 'inApp',
      key: makeInAppKey(fallback),
      currentText: fallback,
      englishText: currentLang === 'en' ? fallback : '',
      hebrewText: currentLang === 'he' ? fallback : '',
      placeholders: [],
    };
  };

  const updateValidationUi = (): void => {
    const errEl = modal.querySelector<HTMLElement>('[data-ir="validation"]');
    const submitBtn = modal.querySelector<HTMLButtonElement>('[data-ir="submit"]');
    if (!errEl || !submitBtn) return;
    const item = currentItemData();
    const uiLang: ReviewUiLang = baseLang(currentLang) === 'he' ? 'he' : 'en';
    const issues = validateTranslationSuggestion({
      lang: currentLang,
      currentText: item.currentText,
      suggestedText,
      englishText: item.englishText,
    });
    if (issues.length > 0 && suggestedText.trim().length > 0) {
      errEl.hidden = false;
      errEl.textContent = issues.map((i) => reviewValidationMessage(uiLang, i.code, i.expected, i.actual)).join(' · ');
    } else {
      errEl.hidden = true;
      errEl.textContent = '';
    }
    submitBtn.disabled = submitting || matching || issues.length > 0 || !options.dbConfigured || Boolean(submitResult?.kind === 'ok');
  };

  const renderModal = (): void => {
    const lang = currentLang;
    const badge = LANG_BADGE[lang];
    const dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    const uiLang: ReviewUiLang = baseLang(lang) === 'he' ? 'he' : 'en';
    const item = currentItemData();

    backdrop.setAttribute('aria-label', tr(lang, 'modalTitle'));
    modal.dir = dir;
    modal.lang = lang;

    const optionsHtml = candidates.map((c) => {
      const label = `${reviewSectionLabel(uiLang, c.entry.section)} · ${c.entry.key}`;
      return `<option value="${escapeHtml(c.entry.id)}"${selectedCandidateId === c.entry.id ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    }).join('')
      + `<option value="__custom__"${selectedCandidateId === '__custom__' ? ' selected' : ''}>${escapeHtml(tr(lang, 'customEntry'))}</option>`;

    const enRefHtml = lang !== 'en' && item.englishText
      ? `<div class="ir-ref"><div class="ir-ref-label"><span>${escapeHtml(tr(lang, 'englishRef'))}</span><span dir="ltr">EN</span></div><p dir="ltr" lang="en">${escapeHtml(item.englishText)}</p></div>`
      : '';
    const heRefHtml = lang !== 'he' && lang !== 'en' && item.hebrewText
      ? `<div class="ir-ref"><div class="ir-ref-label"><span>${escapeHtml(tr(lang, 'hebrewRef'))}</span><span dir="ltr">HE</span></div><p dir="rtl" lang="he">${escapeHtml(item.hebrewText)}</p></div>`
      : '';
    const phHtml = item.placeholders.length > 0
      ? `<p class="ir-ph">${escapeHtml(tr(lang, 'placeholders'))}: <code dir="ltr">${escapeHtml(item.placeholders.join(' '))}</code></p>`
      : '';

    const statusHtml = submitResult
      ? `<div class="ir-status" data-kind="${submitResult.kind}" role="status">${escapeHtml(submitResult.text)}${
        submitResult.kind === 'ok'
          ? ` <a class="ir-status-link" href="/translate?lang=${encodeURIComponent(lang)}">${escapeHtml(tr(lang, 'viewInPortal'))}</a>`
          : ''
      }</div>`
      : (!options.dbConfigured ? `<div class="ir-status" data-kind="error" role="status">${escapeHtml(tr(lang, 'errDb'))}</div>` : '');

    modal.innerHTML = `<header class="ir-head is-draggable" title="${escapeHtml(tr(lang, 'dragMove'))}">
        <div class="ir-head-title">
          <span class="ir-grip" data-ir="drag-handle" aria-hidden="true">${GRIP_SVG}</span>
          <h2>${escapeHtml(tr(lang, 'modalTitle'))}</h2>
          <span class="ir-pill-badge" dir="ltr">${badge.short}</span>
        </div>
        <button type="button" class="ir-close" data-ir="close" aria-label="${escapeHtml(tr(lang, 'dismiss'))}">×</button>
      </header>
      <div class="ir-body">
        ${matching ? `<p class="ir-matching">${escapeHtml(tr(lang, 'loadingMatches'))}</p>` : ''}
        <div class="ir-field">
          <label for="ir-candidate">${escapeHtml(tr(lang, 'matchedEntry'))}</label>
          <select id="ir-candidate" class="ir-select" data-ir-input="candidate"${matching ? ' disabled' : ''}>${optionsHtml}</select>
        </div>
        ${enRefHtml}
        ${heRefHtml}
        <div class="ir-ref">
          <div class="ir-ref-label"><span>${escapeHtml(tr(lang, 'currentLabel'))}</span><code dir="ltr">${escapeHtml(`${item.section}:${item.key}`)}</code></div>
          <p dir="${badge.dir}" lang="${lang}">${escapeHtml(item.currentText || '—')}</p>
        </div>
        ${phHtml}
        <div class="ir-field">
          <label for="ir-suggested">${escapeHtml(tr(lang, 'suggestedLabel'))}</label>
          <textarea id="ir-suggested" class="ir-textarea" rows="3" dir="${badge.dir}" lang="${lang}" data-ir-input="suggested">${escapeHtml(suggestedText)}</textarea>
          <p class="ir-validation" data-ir="validation" role="alert" hidden></p>
        </div>
        <div class="ir-field">
          <label for="ir-note">${escapeHtml(tr(lang, 'noteLabel'))}</label>
          <input id="ir-note" type="text" class="ir-input" dir="${dir}" data-ir-input="note" placeholder="${escapeHtml(tr(lang, 'notePlaceholder'))}" value="${escapeHtml(noteText)}" />
        </div>
        ${statusHtml}
      </div>
      <footer class="ir-foot">
        ${discardConfirmOpen
          ? `<div class="ir-confirm-bar" role="alertdialog" aria-label="${escapeHtml(tr(lang, 'discardPrompt'))}">
              <span>${escapeHtml(tr(lang, 'discardPrompt'))}</span>
              <button type="button" class="ir-btn ir-btn-danger" data-ir="discard-confirm">${escapeHtml(tr(lang, 'discardBtn'))}</button>
              <button type="button" class="ir-btn" data-ir="discard-cancel">${escapeHtml(tr(lang, 'keepEditingBtn'))}</button>
            </div>`
          : `<button type="button" class="ir-btn" data-ir="close">${escapeHtml(tr(lang, 'cancel'))}</button>
            <button type="button" class="ir-btn ir-btn-primary" data-ir="submit"${submitting ? ' disabled' : ''}>${escapeHtml(tr(lang, submitting ? 'submitting' : 'submit'))}</button>`}
      </footer>`;
    updateValidationUi();
  };

  const isDirty = (): boolean =>
    submitResult?.kind !== 'ok' && (suggestedText !== initialSuggested || noteText !== initialNote);

  const closeModal = (): void => {
    if (!modalOpen) return;
    modalOpen = false;
    discardConfirmOpen = false;
    modalDrag.reset();
    backdrop.hidden = true;
    backdrop.inert = true;
    document.body.classList.remove('has-inline-review');
    const prev = returnFocus;
    returnFocus = null;
    const back = prev?.isConnected && !prev.closest('[hidden], [inert]') && prev.getClientRects().length
      ? prev
      : document.querySelector<HTMLElement>('[data-rail="explore"]');
    back?.focus({ preventScroll: true });
  };

  const requestCloseModal = (): void => {
    if (!modalOpen) return;
    if (isDirty() && !discardConfirmOpen) {
      discardConfirmOpen = true;
      renderModal();
      modal.querySelector<HTMLElement>('[data-ir="discard-cancel"]')?.focus({ preventScroll: true });
      return;
    }
    closeModal();
  };

  const openModal = async (): Promise<void> => {
    if (!captured || !canReviewLang(currentLang)) return;
    const focused = document.activeElement;
    returnFocus = focused instanceof HTMLElement && focused !== document.body ? focused : null;
    hideFloat();
    modalOpen = true;
    matching = true;
    submitting = false;
    submitResult = null;
    discardConfirmOpen = false;
    candidates = [];
    selectedCandidateId = '__custom__';
    suggestedText = captured.selectedText;
    initialSuggested = suggestedText;
    noteText = '';
    initialNote = '';
    backdrop.hidden = false;
    backdrop.inert = false;
    document.body.classList.add('has-inline-review');
    renderModal();
    modal.querySelector<HTMLElement>('[data-ir="close"]')?.focus({ preventScroll: true });

    const snap = captured;
    try {
      const core = await loadCoreCatalog();
      let pool: readonly CatalogEntry[] = core;
      let matched = matchHighlightedText(pool, currentLang, snap.selectedText, snap);
      if (snap.inSourcesArea || !matched.some((m) => m.matchKind === 'exact')) {
        const sources = await loadSourcesCatalog().catch(() => []);
        if (sources.length > 0) {
          pool = [...core, ...sources];
          matched = matchHighlightedText(pool, currentLang, snap.selectedText, snap);
        }
      }
      if (disposed || !modalOpen) return;
      candidates = matched;
      if (matched.length > 0) {
        selectedCandidateId = matched[0]!.entry.id;
        suggestedText = matched[0]!.entry.values[currentLang] || snap.selectedText;
      } else {
        selectedCandidateId = '__custom__';
        suggestedText = snap.selectedText;
      }
      initialSuggested = suggestedText;
    } catch {
      candidates = [];
      selectedCandidateId = '__custom__';
    } finally {
      if (!disposed && modalOpen) {
        matching = false;
        renderModal();
        modal.querySelector<HTMLTextAreaElement>('[data-ir-input="suggested"]')?.focus({ preventScroll: true });
      }
    }
  };

  const submitSuggestion = async (): Promise<void> => {
    if (submitting || matching) return;
    const item = currentItemData();
    const issues = validateTranslationSuggestion({
      lang: currentLang,
      currentText: item.currentText,
      suggestedText,
      englishText: item.englishText,
    });
    if (issues.length > 0) {
      updateValidationUi();
      return;
    }
    const eraTag = `[era=${getEra()}, lang=${currentLang}]`;
    const finalNote = item.section === 'inApp'
      ? (noteText.includes('era=') ? noteText.trim() : `${noteText.trim()}${noteText.trim() ? ' ' : ''}${eraTag}`)
      : noteText.trim();

    submitting = true;
    submitResult = null;
    renderModal();
    try {
      const resp = await apiFetch('/translate/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          lang: currentLang,
          summary: 'In-app highlight suggestion',
          items: [{
            section: item.section,
            key: item.key,
            currentText: item.currentText,
            suggestedText: suggestedText.trim(),
            englishText: item.englishText,
            note: finalNote,
          }],
        }),
      });
      const data = (await resp.json().catch(() => null)) as { ok?: boolean; id?: number; error?: string } | null;
      if (!resp.ok || !data?.ok) {
        const msgKey: LabelKey = data?.error === 'password_change_required'
          ? 'errPw'
          : data?.error === 'language_not_allowed'
            ? 'errLang'
            : data?.error === 'rate_limited'
              ? 'errRate'
              : data?.error === 'db_not_configured'
                ? 'errDb'
                : 'errGeneric';
        submitResult = { kind: 'error', text: tr(currentLang, msgKey) };
        return;
      }
      submitResult = {
        kind: 'ok',
        text: tr(currentLang, 'submittedOk', data.id ?? '?'),
        batchId: data.id,
      };
    } catch {
      submitResult = { kind: 'error', text: tr(currentLang, 'errGeneric') };
    } finally {
      submitting = false;
      if (!disposed && modalOpen) renderModal();
    }
  };

  // --- Events ---
  floatBtn.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
  }, { signal });
  floatBtn.addEventListener('click', () => {
    void openModal();
  }, { signal });

  pill.addEventListener('click', (ev) => {
    const target = ev.target as Element | null;
    if (target?.closest('[data-ir="restore-pill"]')) {
      pillDismissed = false;
      paused = false;
      renderPill();
      return;
    }
    if (target?.closest('[data-ir="dismiss-pill"]')) {
      pillDismissed = true;
      paused = true;
      hideFloat();
      renderPill();
      return;
    }
    if (target?.closest('[data-ir="toggle-pause"]')) {
      paused = !paused;
      if (paused) hideFloat();
      renderPill();
    }
  }, { signal });

  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) {
      requestCloseModal();
      return;
    }
    const action = (ev.target as Element | null)?.closest<HTMLElement>('[data-ir]')?.dataset.ir;
    if (action === 'close') requestCloseModal();
    else if (action === 'discard-confirm') closeModal();
    else if (action === 'discard-cancel') {
      discardConfirmOpen = false;
      renderModal();
      modal.querySelector<HTMLTextAreaElement>('[data-ir-input="suggested"]')?.focus({ preventScroll: true });
    } else if (action === 'submit') void submitSuggestion();
  }, { signal });

  modal.addEventListener('change', (ev) => {
    const target = ev.target as HTMLSelectElement | null;
    if (target?.dataset.irInput === 'candidate') {
      selectedCandidateId = target.value;
      const item = currentItemData();
      suggestedText = item.currentText || (captured?.selectedText ?? '');
      initialSuggested = suggestedText;
      discardConfirmOpen = false;
      submitResult = null;
      renderModal();
    }
  }, { signal });

  modal.addEventListener('input', (ev) => {
    const target = ev.target as HTMLInputElement | HTMLTextAreaElement | null;
    if (!target) return;
    if (target.dataset.irInput === 'suggested') {
      suggestedText = target.value;
      if (submitResult?.kind === 'error') submitResult = null;
      updateValidationUi();
    } else if (target.dataset.irInput === 'note') {
      noteText = target.value;
    }
  }, { signal });

  document.addEventListener('selectionchange', scheduleSelectionCheck, { signal });
  document.addEventListener('mouseup', scheduleSelectionCheck, { signal });
  document.addEventListener('touchend', scheduleSelectionCheck, { signal });
  const IR_FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]';
  document.addEventListener('keydown', (ev) => {
    if (!modalOpen) return;
    if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      requestCloseModal();
      return;
    }
    if (ev.key === 'Tab') {
      const items = [...modal.querySelectorAll<HTMLElement>(IR_FOCUSABLE)].filter((el) => el.getClientRects().length > 0);
      if (!items.length) {
        ev.preventDefault();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement as HTMLElement | null;
      if (ev.shiftKey) {
        if (!active || active === first || !modal.contains(active)) {
          ev.preventDefault();
          last.focus({ preventScroll: true });
        }
      } else if (!active || active === last || !modal.contains(active)) {
        ev.preventDefault();
        first.focus({ preventScroll: true });
      }
    }
  }, { capture: true, signal });
  window.addEventListener('resize', () => {
    if (!floatBtn.hidden) hideFloat();
    pillDrag.reclamp();
    if (modalOpen) modalDrag.reclamp();
  }, { signal });

  renderPill();

  return {
    setLanguage(next: Lang) {
      currentLang = next;
      if (!canReviewLang(next)) hideFloat();
      renderPill();
      if (modalOpen) renderModal();
    },
    dispose() {
      disposed = true;
      window.clearTimeout(selectionTimer);
      listeners.abort();
      document.body.classList.remove('is-reviewer-active', 'has-inline-review');
      root.remove();
    },
  };
}

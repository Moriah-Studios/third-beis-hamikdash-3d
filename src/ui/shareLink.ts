/**
 * Links that open one item of the site, and the one-tap way to share them.
 *
 * The builders below write the shortest address that main.ts turns back into the same item. The labels live here and
 * not in i18n.ts, so that this file stands on its own. No `he` or `yi` label holds a Latin letter.
 */
import type { TempleEraId } from '../data/eras';
import type { Lang } from '../data/i18n';
import { DEFAULT_SHITTAH, SHITTAH_KEYS, changedShittahKeys, getLoadedShittos } from '../data/shittahDefaults';
import type { ShittahOptions } from '../data/shittahDefaults';
import { getPublicPageUrl, isNativeApp, shareContent } from '../platform';

type ShareLabel =
  | 'share' | 'shareLink' | 'shareItem' | 'shareKli' | 'shareStory' | 'shareShittah' | 'shareReading' | 'siteName'
  | 'copied' | 'manualTitle' | 'manualHint' | 'manualField' | 'close';

export const SHARE_LABELS: Readonly<Record<Lang, Readonly<Record<ShareLabel, string>>>> = {
  en: {
    share: 'Share',
    shareLink: 'Share link',
    shareItem: 'Share a link to this item',
    shareKli: 'Share a link to this vessel',
    shareStory: 'Share a link to this story',
    shareShittah: 'Share these shittos',
    shareReading: 'Share a link to this opinion',
    siteName: 'The Third Beis HaMikdash 3D',
    copied: 'Link copied!',
    manualTitle: 'Copy this link',
    manualHint: 'This browser blocked copying. Select the link and copy it yourself.',
    manualField: 'Link',
    close: 'Close',
  },
  he: {
    share: 'שיתוף',
    shareLink: 'שיתוף קישור',
    shareItem: 'שיתוף קישור לפריט זה',
    shareKli: 'שיתוף קישור לכלי זה',
    shareStory: 'שיתוף קישור לסיפור זה',
    shareShittah: 'שיתוף השיטות שנבחרו',
    shareReading: 'שיתוף קישור לשיטה זו',
    siteName: 'בית המקדש השלישי בתלת־ממד',
    copied: 'הקישור הועתק!',
    manualTitle: 'העתקת הקישור',
    manualHint: 'הדפדפן חסם את ההעתקה. סמנו את הקישור והעתיקו אותו בעצמכם.',
    manualField: 'קישור',
    close: 'סגירה',
  },
  yi: {
    share: 'טיילן',
    shareLink: 'טיילן לינק',
    shareItem: 'טיילן אַ לינק צו דעם פּרט',
    shareKli: 'טיילן אַ לינק צו דער כלי',
    shareStory: 'טיילן אַ לינק צו דעם סיפור',
    shareShittah: 'טיילן די אויסגעקליבענע שיטות',
    shareReading: 'טיילן אַ לינק צו דער שיטה',
    siteName: 'דער דריטער בית המקדש אין 3־די',
    copied: 'דער לינק איז קאָפּירט געוואָרן!',
    manualTitle: 'קאָפּירט דעם לינק',
    manualHint: 'דער בראַוזער האָט ניט געלאָזט קאָפּירן. צייכנט אָן דעם לינק און קאָפּירט אים אַליין.',
    manualField: 'לינק',
    close: 'פאַרמאַכן',
  },
  fr: {
    share: 'Partager',
    shareLink: 'Partager le lien',
    shareItem: 'Partager un lien vers cet élément',
    shareKli: 'Partager un lien vers cet ustensile',
    shareStory: 'Partager un lien vers ce récit',
    shareShittah: 'Partager ces shittos',
    shareReading: 'Partager un lien vers cette opinion',
    siteName: 'Le Troisième Beis HaMikdash en 3D',
    copied: 'Lien copié !',
    manualTitle: 'Copiez ce lien',
    manualHint: 'Le navigateur a bloqué la copie. Sélectionnez le lien et copiez-le vous-même.',
    manualField: 'Lien',
    close: 'Fermer',
  },
  ru: {
    share: 'Поделиться',
    shareLink: 'Поделиться ссылкой',
    shareItem: 'Поделиться ссылкой на этот объект',
    shareKli: 'Поделиться ссылкой на этот сосуд',
    shareStory: 'Поделиться ссылкой на эту историю',
    shareShittah: 'Поделиться выбранными мнениями',
    shareReading: 'Поделиться ссылкой на это мнение',
    siteName: 'Третий Бейс а-Микдаш в 3D',
    copied: 'Ссылка скопирована!',
    manualTitle: 'Скопируйте ссылку',
    manualHint: 'Браузер запретил копирование. Выделите ссылку и скопируйте её сами.',
    manualField: 'Ссылка',
    close: 'Закрыть',
  },
  es: {
    share: 'Compartir',
    shareLink: 'Compartir enlace',
    shareItem: 'Compartir un enlace a este elemento',
    shareKli: 'Compartir un enlace a este utensilio',
    shareStory: 'Compartir un enlace a este relato',
    shareShittah: 'Compartir estas shittos',
    shareReading: 'Compartir un enlace a esta opinión',
    siteName: 'El Tercer Beis HaMikdash en 3D',
    copied: '¡Enlace copiado!',
    manualTitle: 'Copie este enlace',
    manualHint: 'El navegador bloqueó la copia. Seleccione el enlace y cópielo usted mismo.',
    manualField: 'Enlace',
    close: 'Cerrar',
  },
};

export const shareLabel = (lang: Lang, key: ShareLabel): string => SHARE_LABELS[lang][key];

/** Three joined points: the usual sign for sharing. It has no direction, so RTL needs no mirror. */
export const SHARE_ICON = '<svg class="share-icon" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="3.2" r="1.9"/><circle cx="4" cy="8" r="1.9"/><circle cx="12" cy="12.8" r="1.9"/><path d="m5.7 7 4.6-2.8M5.7 9l4.6 2.8"/></svg>';

// ---------------------------------------------------------------------------
// Addresses
// ---------------------------------------------------------------------------

/** The shortest text that `?shittah=` turns back into these options. Empty for the defaults. */
export function encodeShittah(options: Readonly<ShittahOptions>): string {
  const changed = changedShittahKeys(options);
  if (!changed.length) return '';
  const preset = getLoadedShittos()?.SHITTAH_PRESETS.find((p) => SHITTAH_KEYS.every((key) => p.options[key] === options[key]));
  return preset?.id ?? changed.map((key) => `${key}:${options[key]}`).join(',');
}

/** Empty and missing values are left out. Commas and colons are allowed in a query, and the link stays readable with them. */
function shareUrlOf(entries: readonly (readonly [string, string | null | undefined])[]): string {
  const query = new URLSearchParams();
  for (const [name, value] of entries) if (value) query.set(name, value);
  const text = query.toString().replace(/%2C/g, ',').replace(/%3A/g, ':');
  return `${getPublicPageUrl()}?${text}`;
}

/** The amah, unless it is the usual one or the readings name it already. */
const amahOf = (amah: string | undefined, shittah: string | undefined): string =>
  (!amah || amah === DEFAULT_SHITTAH.amahStandard || shittah?.includes('amahStandard:') ? '' : amah);

export function buildSourceShareUrl({ sourceId, era, lang, shittahParam, amah }: {
  sourceId: string; era: TempleEraId; lang: Lang; shittahParam?: string; amah?: string;
}): string {
  return shareUrlOf([
    ['source', sourceId], ['era', era], ['lang', lang], ['shittah', shittahParam], ['amah', amahOf(amah, shittahParam)],
  ]);
}

/** `explode` runs from 0, whole, to 1, taken apart. */
export function buildKeilimShareUrl({ kliId, explode = 0, lang, shittahParam }: {
  kliId: string; explode?: number; lang: Lang; shittahParam?: string;
}): string {
  const ratio = Number.isFinite(explode) ? Math.round(Math.min(1, Math.max(0, explode)) * 100) / 100 : 0;
  return shareUrlOf([['keilim', kliId], ['explode', ratio > 0 ? String(ratio) : ''], ['lang', lang], ['shittah', shittahParam]]);
}

/** `sceneIdx` counts from 0, as `?scene=` does. */
export function buildStoryShareUrl({ storyId, sceneIdx, lang }: { storyId: string; sceneIdx: number; lang: Lang }): string {
  return shareUrlOf([['story', storyId], ['scene', String(Math.max(0, Math.trunc(sceneIdx) || 0))], ['lang', lang]]);
}

/**
 * One opinion (`key` and `value`), or everything that was chosen: a preset id or a list from `encodeShittah` as `value`,
 * with no `key`. `tab=shittos` opens the drawer that explains it.
 */
export function buildShittahShareUrl({ key, value, era, lang, amah }: {
  key?: keyof ShittahOptions; value: string | number | boolean; era: TempleEraId; lang: Lang; amah?: string;
}): string {
  const shittah = key ? `${key}:${value}` : String(value) || 'default';
  return shareUrlOf([['era', era], ['shittah', shittah], ['lang', lang], ['tab', 'shittos'], ['amah', key ? amahOf(amah, shittah) : '']]);
}

// ---------------------------------------------------------------------------
// Sharing
// ---------------------------------------------------------------------------

/** Copy text. True only when the browser says that the text was copied. */
export async function writeClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Without the right to use the clipboard, try the old way with a hidden field.
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  const active = document.activeElement as HTMLElement | null;
  document.body.appendChild(area);
  try {
    area.focus({ preventScroll: true });
    area.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
    active?.focus?.({ preventScroll: true });
  }
}

let toastNode: HTMLElement | null = null;
let toastTimer = 0;
/** For the places without a toast of their own: the Keilim Studio and the Story Theater. */
function showToast(message: string, lang: Lang): void {
  if (!toastNode) {
    toastNode = document.createElement('p');
    toastNode.className = 'share-toast';
    toastNode.setAttribute('role', 'status');
    document.body.appendChild(toastNode);
  }
  const node = toastNode;
  node.lang = lang;
  window.clearTimeout(toastTimer);
  // Emptied first, so that a screen reader also speaks the second of two equal messages.
  node.textContent = '';
  window.requestAnimationFrame(() => {
    node.textContent = message;
    node.classList.add('is-shown');
  });
  toastTimer = window.setTimeout(() => node.classList.remove('is-shown'), 2600);
}

/** The last resort: the link itself, selected, for the reader to copy. */
function showManualCopy(url: string, lang: Lang): void {
  document.querySelector('.share-manual')?.remove();
  const label = SHARE_LABELS[lang];
  const opener = document.activeElement as HTMLElement | null;
  const dialog = document.createElement('dialog');
  dialog.className = 'share-manual';
  dialog.lang = lang;
  dialog.dir = lang === 'he' || lang === 'yi' ? 'rtl' : 'ltr';
  dialog.setAttribute('aria-labelledby', 'share-manual-title');
  dialog.setAttribute('aria-describedby', 'share-manual-hint');
  dialog.innerHTML = `
    <h2 id="share-manual-title">${label.manualTitle}</h2>
    <p id="share-manual-hint">${label.manualHint}</p>
    <input type="text" readonly dir="ltr" aria-label="${label.manualField}">
    <button type="button">${label.close}</button>`;
  const field = dialog.querySelector('input')!;
  field.value = url;
  field.addEventListener('focus', () => field.select());
  const close = (): void => {
    dialog.close();
    dialog.remove();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  };
  dialog.querySelector('button')!.addEventListener('click', close);
  // A tap on the backdrop has the dialog itself as its target.
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
  // The keys stay here. Escape closes this window only, not the studio, story or drawer under it.
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key !== 'Escape') return;
    event.preventDefault();
    close();
  });
  // The back gesture of Android.
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  document.body.appendChild(dialog);
  dialog.showModal();
  field.focus({ preventScroll: true });
}

export interface ShareRequest {
  readonly url: string;
  readonly title: string;
  readonly text?: string;
  readonly lang: Lang;
  /** Offer the share sheet of the system first. Left out: only where a finger is the main pointer. */
  readonly preferNativeShare?: boolean;
  /** Shows the message of success. Left out: a toast of this file. */
  readonly onToast?: (message: string) => void;
}

/** `manual`: nothing was shared or copied, and the reader has the link in a window. */
export type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'manual';

/** Share the link through the system or copy it. It says "copied" only when that is so. */
export async function shareOrCopyLink({ url, title, text, lang, preferNativeShare, onToast }: ShareRequest): Promise<ShareOutcome> {
  if (isNativeApp()) {
    const outcome = await shareContent({ url, title, text: text ?? title });
    if (outcome === 'shared' || outcome === 'cancelled') return outcome;
  }
  const native = preferNativeShare ?? window.matchMedia?.('(pointer: coarse)').matches === true;
  if (native && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text: text ?? title, url });
      return 'shared';
    } catch (error) {
      // The reader closed the share sheet. That is an answer, not a failure.
      if ((error as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
    }
  }
  if (await writeClipboard(url)) {
    const message = shareLabel(lang, 'copied');
    if (onToast) onToast(message);
    else showToast(message, lang);
    return 'copied';
  }
  showManualCopy(url, lang);
  return 'manual';
}

/** Share one named item. The name of the site follows the name of the item. */
export const shareItem = (url: string, name: string, lang: Lang, onToast?: (message: string) => void): Promise<ShareOutcome> =>
  shareOrCopyLink({ url, title: `${name} · ${shareLabel(lang, 'siteName')}`, lang, ...(onToast ? { onToast } : {}) });

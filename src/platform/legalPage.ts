/**
 * The privacy policy, the terms and the license inside the app. A link to them would replace the 3D scene, because the
 * app has one window. They open over it instead, also without a network. The documents are in English, as on the website.
 * The window around them follows the language of the page.
 */
import type { Lang } from '../data/i18n';

type Words = Readonly<Record<'privacy' | 'terms' | 'license' | 'close', string>>;
/** The words of the links to these pages. Written out here, because the website build leaves this file out. `npm test` compares them. */
export const LEGAL_WORDS: Readonly<Record<Lang, Words>> = {
  en: { privacy: 'Privacy Policy', terms: 'Terms of Service', license: 'GNU GPL v3.0 License', close: 'Close' },
  he: { privacy: 'מדיניות פרטיות', terms: 'תנאי שימוש', license: 'רישיון ציבורי כללי גנו גירסה 3', close: 'סגירה' },
  yi: { privacy: 'פּריוואַטקייט־פּאָליסי', terms: 'באַדינגונגען פון באַניץ', license: 'גנו 3 ליצענץ', close: 'פאַרמאַכן' },
  fr: { privacy: 'Politique de confidentialité', terms: 'Conditions d’utilisation', license: 'Licence GNU GPL v3.0', close: 'Fermer' },
  ru: { privacy: 'Политика конфиденциальности', terms: 'Условия использования', license: 'Лицензия GNU GPL v3.0', close: 'Закрыть' },
  es: { privacy: 'Política de privacidad', terms: 'Términos de servicio', license: 'Licencia GNU GPL v3.0', close: 'Cerrar' },
};

interface OpenPage {
  close(): void;
  /** Moves the focus between the button, the document and its links. */
  onTab(event: KeyboardEvent): void;
}
let current: OpenPage | null = null;

/** Escape closes this window only, Tab stays inside it, and no other key reaches the scene or a window below. */
function onKey(event: KeyboardEvent): void {
  if (!current) return;
  event.stopImmediatePropagation();
  if (event.isComposing) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    current.close();
  } else if (event.key === 'Tab') current.onTab(event);
}

/**
 * Call this before any other part of the page listens for keys. The feedback window, for one, takes Tab and Escape at the
 * window in the capture phase, and there the first listener wins.
 */
export function guardLegalPageKeys(): void {
  window.addEventListener('keydown', onKey, true);
}

/** `opener` gets the focus back. */
export function openLegalPage(path: string, opener: HTMLElement | null): void {
  current?.close();
  const shown = document.documentElement.lang.slice(0, 2);
  const lang = (shown in LEGAL_WORDS ? shown : 'en') as Lang;
  const words = LEGAL_WORDS[lang];
  const dialog = document.createElement('dialog');
  dialog.lang = lang;
  dialog.dir = lang === 'he' || lang === 'yi' ? 'rtl' : 'ltr';
  dialog.style.cssText = 'box-sizing:border-box;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;border:0;'
    + 'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);'
    + 'background:#0b0a0d;color:#f3ead6;overflow:hidden;overscroll-behavior:contain';
  const column = document.createElement('div');
  column.style.cssText = 'display:flex;flex-direction:column;height:100%';
  const bar = document.createElement('div');
  bar.style.cssText = 'display:flex;flex:none;align-items:center;justify-content:space-between;gap:.75rem;padding:.35rem 1rem';
  const heading = document.createElement('h2');
  heading.id = 'legal-page-title';
  heading.style.cssText = 'margin:0;min-width:0;font-family:inherit;font-size:1.05rem;font-weight:600;line-height:1.3;overflow-wrap:anywhere';
  dialog.setAttribute('aria-labelledby', heading.id);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = words.close;
  button.style.cssText = 'flex:none;min-width:44px;min-height:44px;padding:0 1.1rem;font-family:inherit;font-size:1rem;font-weight:600;line-height:1.2;'
    + 'color:inherit;background:transparent;border:1px solid currentColor;border-radius:.6rem;cursor:pointer';
  const frame = document.createElement('iframe');
  frame.style.cssText = 'flex:1;min-height:0;width:100%;border:0';

  const showTitle = (file: string): void => {
    const title = file.endsWith('.txt') ? words.license : file.startsWith('/terms') ? words.terms : words.privacy;
    heading.textContent = title;
    frame.title = title;
    // The license is plain text, black on nothing.
    frame.style.background = file.endsWith('.txt') ? '#fff' : 'transparent';
  };

  showTitle(path);
  frame.src = path;
  // The documents link to each other, so this runs for each of them. The keys inside a frame never reach the page around it.
  frame.addEventListener('load', () => {
    const { contentDocument: inner, contentWindow: view } = frame;
    if (!inner || !view) return;
    showTitle(view.location.pathname);
    inner.documentElement.style.overscrollBehavior = 'contain';
    view.addEventListener('keydown', onKey, true);
    inner.addEventListener('click', (event) => {
      const href = (event.target as Element | null)?.closest?.('a[href]')?.getAttribute('href') ?? '';
      if (href === '/') {
        // "Back to 3D Beis HaMikdash" would start a second copy of the app inside this window.
        event.preventDefault();
        dialog.close();
      } else if (/^(?:https?|mailto):/.test(href)) {
        // The app hands other addresses to the phone, but only when the main window asks.
        event.preventDefault();
        window.location.assign(href);
      }
    });
  });

  const own: OpenPage = {
    close: () => dialog.close(),
    // The order is: button, text (the arrow keys scroll it), each link, and the button again. The browser alone would leave
    // the window at both ends.
    onTab(event) {
      event.preventDefault();
      const inner = frame.contentDocument;
      const links = [...(inner?.querySelectorAll<HTMLElement>('a[href]') ?? [])];
      const reading = document.activeElement === frame;
      const at = links.indexOf(inner?.activeElement as HTMLElement);
      const next = reading ? at + (event.shiftKey ? -1 : 1) : event.shiftKey ? links.length - 1 : -1;
      if (reading && !links[next]) {
        button.focus();
        return;
      }
      frame.focus();
      if (links[next]) links[next].focus();
      else (inner?.activeElement as HTMLElement | null)?.blur();
    },
  };
  current = own;
  button.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (current === own) current = null;
    dialog.remove();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  }, { once: true });
  bar.append(heading, button);
  column.append(bar, frame);
  dialog.append(column);
  document.body.append(dialog);
  dialog.showModal();
  button.focus();
}

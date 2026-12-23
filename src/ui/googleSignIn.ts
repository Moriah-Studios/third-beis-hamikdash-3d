/**
 * "Continue with Google": one button, the same in the account window and on the sign-up card.
 *
 * The mark is drawn in the page, so nothing is loaded from Google before the visitor asks for it. The styles are
 * `.acct-btn-google` in main.css.
 */
import type { Lang } from '../data/i18n';
import { focusGooglePopup, startWebGooglePopup } from '../data/accountClient';
import { isNativeApp } from '../platform';

export const GOOGLE_BUTTON_TEXT: Readonly<Record<Lang, string>> = {
  en: 'Continue with Google',
  he: 'המשך עם חשבון גוגל',
  yi: 'ווייטער מיט גוגל',
  fr: 'Continuer avec Google',
  ru: 'Продолжить с Google',
  es: 'Continuar con Google',
};

const SVG = 'http://www.w3.org/2000/svg';
/** The "G" in the four colours of Google, in an 18 × 18 box. */
const MARK: readonly (readonly [fill: string, d: string])[] = [
  ['#4285F4', 'M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z'],
  ['#34A853', 'M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z'],
  ['#FBBC05', 'M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z'],
  ['#EA4335', 'M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z'],
];

export function googleMark(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  for (const [name, value] of Object.entries({ class: 'acct-google-mark', viewBox: '0 0 18 18', width: '20', height: '20', 'aria-hidden': 'true', focusable: 'false' })) {
    svg.setAttribute(name, value);
  }
  for (const [fill, d] of MARK) {
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('fill', fill);
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

/** Google sign-in on the website. It comes back to the present address. */
const signInHref = (lang: Lang): string =>
  `/auth/google/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}&email_consent=1&lang=${lang}`;

export interface GoogleButtonOptions {
  readonly id: string;
  readonly lang: Lang;
  /** Id of the note that says what the visitor agrees to. */
  readonly describedBy: string;
  /** In an app, instead of the link: Google does not allow its sign-in inside an app, so the app opens the browser. */
  readonly onNative: () => void;
  /** On web, only after sign-in or just before a full-page redirect. */
  readonly onLeave?: () => void;
  readonly onWaiting: (waiting: boolean) => void;
  readonly onError: (error: string) => void;
  readonly signal: AbortSignal;
  readonly run?: (work: () => Promise<void>) => Promise<void>;
}

export function createGoogleButton({ id, lang, describedBy, onNative, onLeave, onWaiting, onError, signal, run }: GoogleButtonOptions): HTMLAnchorElement {
  const link = document.createElement('a');
  link.id = id;
  link.className = 'acct-btn-google';
  link.setAttribute('href', signInHref(lang));
  link.setAttribute('aria-describedby', describedBy);
  const label = document.createElement('span');
  label.textContent = GOOGLE_BUTTON_TEXT[lang];
  link.append(googleMark(), label);
  link.addEventListener('click', (event) => {
    if (isNativeApp()) {
      event.preventDefault();
      onNative();
      return;
    }
    if (focusGooglePopup()) { event.preventDefault(); return; }
    // The address follows the era and the view, which can change while the button is on the page.
    link.setAttribute('href', signInHref(lang));
    const signIn = async (): Promise<void> => {
      // A browser decides whether to follow the link before a promise settles.
      const pending = startWebGooglePopup({ mode: 'login', emailConsent: true, signal, lang }, () => event.preventDefault());
      if (!event.defaultPrevented) { onLeave?.(); return; }
      onWaiting(true);
      const result = await pending;
      onWaiting(false);
      if (signal.aborted) return;
      if (result.ok) onLeave?.();
      else if (result.error && result.error !== 'oauth_cancelled') onError(result.error);
    };
    if (run) {
      if (link.closest('[data-busy]')) { event.preventDefault(); return; }
      void run(signIn);
    } else void signIn();
  });
  return link;
}

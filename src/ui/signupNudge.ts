/**
 * One invitation to make a free account, shown to a guest once on each device.
 *
 * It waits until the guest has something worth keeping: a stamp in the Learning Passport, a finished story or
 * playthrough, another era, or two and a half minutes of looking around. It is a small card beside the scene and not a
 * window: the scene stays bright and answers as before, the keyboard focus stays where it is, and nothing depends on
 * the answer. The card shows only where it covers no control, and makes room while anything else is open. Any answer
 * ends it for good, "Not now" and Escape included.
 *
 * main.ts loads this file after the page has opened and only for a guest, so it costs the start nothing.
 */
import { SHARED_WORDS } from './accountShared';
import { cancelGooglePopup, getAccountSnapshot, startNativeGoogleSignIn, subscribeAccount } from '../data/accountClient';
import { isRtlLang, type Lang } from '../data/i18n';
import { getPassportState, subscribePassport, type PassportState } from '../data/progressStore';
import { isNativeApp } from '../platform';
import { createGoogleButton } from './googleSignIn';

export const SIGNUP_NUDGE_KEY = 'mikdash-signup-nudge-v1';

/** This much looking around is reason enough, without any stamp. */
const EXPLORE_MS = 150_000;
/** The scene must have been free for this long, so that the card never cuts into the end of a story or a window. */
const CALM_MS = 1500;
/** After a story the camera flies home. The card waits for it, but not longer than this: on a slow device the flight is long. */
const FLIGHT_MS = 6000;
/** How often the card looks whether its place is free. Nothing runs once it is answered. */
const CHECK_MS = 500;
/** The most that one check adds to the time, so that a computer that was asleep does not count as looking around. */
const MAX_STEP_MS = 5000;

/** An address with one of these brings the visitor for something else. */
const OWN_PURPOSE = ['tour', 'verify_email', 'reset_password'] as const;

const WORDS = {
  title: {
    en: 'Save your progress & custom tours',
    he: 'שמרו את ההתקדמות והסיורים שלכם',
    yi: 'האַלט אייער פּראָגרעס און אייגענע שפּאַצירן',
    fr: 'Gardez vos progrès et vos visites',
    ru: 'Сохраните свои успехи и экскурсии',
    es: 'Guarde su progreso y sus recorridos',
  },
  body: {
    en: 'Create a free account to sync your Passport stamps, saved views, and Shittah presets across devices.',
    he: 'פתחו חשבון חינם כדי לסנכרן בין המכשירים את חותמות ספר המסעות, המבטים השמורים וערכות השיטות.',
    yi: 'מאַכט אומזיסט אַ קאָנטע, און אייערע פּאַספּאָרט־שטעמפּלען, געהאַלטענע בליקן און שיטות־סעטס וועלן זיין אויף אַלע אייערע מכשירים.',
    fr: 'Créez un compte gratuit pour retrouver sur tous vos appareils les tampons de votre passeport, vos vues et vos profils de Shittos.',
    ru: 'Создайте бесплатный аккаунт, и отметки паспорта, сохранённые виды и наборы мнений будут на всех ваших устройствах.',
    es: 'Cree una cuenta gratis para tener en todos sus dispositivos los sellos de su pasaporte, sus vistas y sus perfiles de Shittos.',
  },
  googleNote: {
    en: 'By joining with Google, you agree to account and occasional update emails from mikdash.app (opt out anytime).',
    he: 'בהצטרפות עם גוגל אתם מסכימים לקבל הודעות חשבון ועדכונים מעת לעת מאתר ״בית המקדש השלישי בתלת־ממד״ (ניתן לבטל בכל עת).',
    yi: 'מיט גוגל זענט איר מסכים צו באַקומען קאָנטע־מעסעדזשעס און פון צייט צו צייט נייעס פון ״דער דריטער בית המקדש״ (מען קען זיך אָפּזאָגן יעדע צייט).',
    fr: 'Avec Google, vous acceptez les e-mails de compte et des nouvelles occasionnelles de mikdash.app (désinscription à tout moment).',
    ru: 'Регистрируясь через Google, вы соглашаетесь на письма об аккаунте и редкие новости от mikdash.app (отписаться можно в любой момент).',
    es: 'Al registrarse con Google, acepta correos de la cuenta y novedades ocasionales de mikdash.app (puede darse de baja en cualquier momento).',
  },
  privacy: { en: 'Privacy', he: 'פרטיות', yi: 'פּריוואַטקייט', fr: 'Confidentialité', ru: 'Конфиденциальность', es: 'Privacidad' },
  terms: { en: 'Terms', he: 'תנאי שימוש', yi: 'באַדינגונגען', fr: 'Conditions', ru: 'Условия', es: 'Términos' },
  email: { en: 'Sign up with email', he: 'הרשמה בדוא״ל', yi: 'איינשרייבן זיך מיט אימעיל', fr: 'S’inscrire par e\u2011mail', ru: 'Регистрация по почте', es: 'Registrarse con correo' },
  notNow: { en: 'Not now', he: 'לא עכשיו', yi: 'ניט איצט', fr: 'Pas maintenant', ru: 'Не сейчас', es: 'Ahora no' },
  close: { en: 'Close', he: 'סגירה', yi: 'פאַרמאַכן', fr: 'Fermer', ru: 'Закрыть', es: 'Cerrar' },
} as const satisfies Record<string, Record<Lang, string>>;

export interface SignupNudgeOptions {
  readonly lang: Lang;
  readonly params: URLSearchParams;
  /** Put the node over the scene. */
  mount(node: HTMLElement): void | (() => void);
  /** True while the scene is free to explore, with nothing open over it. */
  clear(): boolean;
  /** True once the camera has come to rest. */
  settled(): boolean;
  /** Open the account window on "Create Account". */
  onEmail(): void;
  onGoogleFailed(error: string): void;
  onSignedIn(message: string): void;
}

export interface SignupNudgeController {
  readonly visible: boolean;
  /** The guest has done something worth keeping that leaves no new stamp: finished a story again, or gone to another era. */
  milestone(): void;
  setLanguage(lang: Lang): void;
  dispose(): void;
}

/** Null when this browser keeps nothing. The card would then come back at every visit, so it stays away. */
function answered(): boolean | null {
  try {
    return window.localStorage.getItem(SIGNUP_NUDGE_KEY) === '1';
  } catch {
    return null;
  }
}

/** False once the card was answered on this device, and for an address that captures the scene, teaches a class or has a purpose of its own. */
export function offersSignupNudge(params: URLSearchParams): boolean {
  if (['deterministic', 'capture', 'classroom'].some((name) => params.get(name) === '1')) return false;
  if (OWN_PURPOSE.some((name) => params.has(name))) return false;
  return answered() === false;
}

/** Only a guest who could sign in here. Without a connection there is nothing to sign in to. */
function canSignUp(): boolean {
  const { status, authConfigured, providers } = getAccountSnapshot();
  return status === 'signed_out' && authConfigured && (providers.google || providers.password) && navigator.onLine !== false;
}

/** The stamps of the Learning Passport. Source cards are left out: one tap on a wall opens one. */
const stampCount = (p: PassportState): number =>
  p.erasVisited.length + p.keilimInspected.length + p.playthroughsCompleted.length + p.mitzvahBadges.length
  + p.storiesWatched.length + p.shittosExplored.length;

/** The boxes of everything under `root` that takes the pointer. A layer that lets it through is looked into. */
function controlBoxes(root: Element, skip: Element, out: DOMRect[] = []): DOMRect[] {
  if (root === skip) return out;
  const { display, visibility, pointerEvents } = getComputedStyle(root);
  if (display === 'none') return out;
  if (pointerEvents !== 'none' && visibility !== 'hidden') {
    const box = root.getBoundingClientRect();
    if (box.width > 0 && box.height > 0) out.push(box);
    return out;
  }
  for (const child of root.children) controlBoxes(child, skip, out);
  return out;
}

/** Null when the invitation does not apply to this visit. */
export function createSignupNudge(options: SignupNudgeOptions): SignupNudgeController | null {
  if (!offersSignupNudge(options.params)) return null;

  let { lang } = options;
  let ended = false;
  let waiting = false;
  let visible = false;
  let due = false;
  let announced = false;
  let explored = 0;
  let freeSince: number | null = null;
  let lastCheck = performance.now();
  let stamps = stampCount(getPassportState());
  let drawnFor = '';
  /** A legal page opens inside the app, over the card. The focus comes back to its link. */
  let backTo: HTMLElement | null = null;

  const root = document.createElement('div');
  root.className = 'signup-nudge-layer';
  // Says once that the card is there, because it takes no focus.
  const status = document.createElement('p');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  const card = document.createElement('section');
  card.className = 'signup-nudge';
  card.id = 'signup-nudge';
  card.setAttribute('role', 'region');
  card.setAttribute('aria-labelledby', 'signup-nudge-title');
  card.hidden = true;
  root.append(status, card);

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };

  const render = (): void => {
    const { google, password } = getAccountSnapshot().providers;
    drawnFor = `${lang}|${google}|${password}`;
    root.setAttribute('lang', lang);
    root.setAttribute('dir', isRtlLang(lang) ? 'rtl' : 'ltr');
    const button = (className: string, id: string, text: string, onClick: () => void): HTMLButtonElement => {
      const node = make('button', className, text);
      node.type = 'button';
      node.id = id;
      node.addEventListener('click', onClick);
      return node;
    };
    const legal = (href: string, text: string): HTMLAnchorElement => {
      const node = make('a', '', text);
      node.setAttribute('href', href);
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener');
      // In an app, src/platform opens these pages itself.
      node.addEventListener('click', () => { if (isNativeApp()) backTo = node; });
      return node;
    };

    const title = make('h2', 'signup-nudge-title', WORDS.title[lang]);
    title.id = 'signup-nudge-title';
    const close = button('signup-nudge-close', 'signup-nudge-close', '×', dismiss);
    close.setAttribute('aria-label', WORDS.close[lang]);
    const kids: HTMLElement[] = [title, close, make('p', 'signup-nudge-body', WORDS.body[lang])];
    if (google) {
      const note = make('p', 'signup-nudge-note', WORDS.googleNote[lang]);
      note.id = 'signup-nudge-note';
      kids.push(
        createGoogleButton({
          id: 'signup-nudge-google',
          lang,
          describedBy: note.id,
          signal,
          onLeave: finish,
          onWaiting(pending) {
            waiting = pending;
            if (!ended) drawActions();
          },
          onError: options.onGoogleFailed,
          onNative: () => {
            finish();
            void startNativeGoogleSignIn().catch(() => false).then((opened) => { if (!opened) options.onGoogleFailed('oauth_failed'); });
          },
        }),
        note);
    }
    const legalRow = make('div', 'signup-nudge-legal');
    legalRow.append(legal('/privacy', WORDS.privacy[lang]), legal('/terms', WORDS.terms[lang]));
    const actions = make('div', 'signup-nudge-actions');
    const drawActions = () => {
      const restore = document.activeElement?.id === 'signup-nudge-cancel';
      actions.replaceChildren();
      if (waiting) {
        const status = make('span', 'signup-nudge-wait', SHARED_WORDS.googleWaiting[lang]);
        status.setAttribute('aria-live', 'polite');
        status.setAttribute('role', 'status');
        actions.append(status, button('signup-nudge-btn', 'signup-nudge-cancel', SHARED_WORDS.cancel[lang], cancelGooglePopup));
        return;
      }
      if (password) {
        actions.append(button(google ? 'signup-nudge-btn' : 'signup-nudge-btn is-primary', 'signup-nudge-email', WORDS.email[lang], () => {
          finish();
          options.onEmail();
        }));
      }
      actions.append(button('signup-nudge-btn is-quiet', 'signup-nudge-later', WORDS.notNow[lang], dismiss));
      if (restore) card.querySelector<HTMLElement>('#signup-nudge-google')?.focus({ preventScroll: true });
    };
    drawActions();
    kids.push(legalRow, actions);
    card.replaceChildren(...kids);
  };

  /** True when the words fit in the card, and the card is inside the window and covers no control. */
  const fits = (): boolean => {
    if (card.scrollWidth > card.clientWidth) return false;
    const box = card.getBoundingClientRect();
    if (box.width === 0 || box.left < 0 || box.top < 0 || box.right > window.innerWidth || box.bottom > window.innerHeight) return false;
    return ![...document.querySelectorAll('#ui, .sw-update-banner, .webgl-lost-banner')]
      .flatMap((layer) => controlBoxes(layer, root))
      .some((o) => box.left < o.right && box.right > o.left && box.top < o.bottom && box.bottom > o.top);
  };

  /** The style sheet knows two places in each layout. Take the first that is free. */
  const place = (): boolean => {
    const modes = document.querySelector('.hud-modes-float')?.getBoundingClientRect().width;
    if (modes) card.style.setProperty('--nudge-beside', `${Math.ceil(modes)}px`);
    return ['main', 'alt'].some((spot) => {
      card.dataset.spot = spot;
      return fits();
    });
  };

  const hide = (): void => {
    if (!visible) return;
    visible = false;
    card.hidden = true;
    status.textContent = '';
  };

  const show = (): void => {
    if (drawnFor !== `${lang}|${getAccountSnapshot().providers.google}|${getAccountSnapshot().providers.password}`) render();
    // Measured where it will stand, before it is seen.
    card.style.visibility = 'hidden';
    card.hidden = false;
    visible = place();
    card.hidden = !visible;
    card.style.visibility = '';
    if (!visible) return;
    if (!announced) {
      announced = true;
      status.textContent = WORDS.title[lang];
    }
    if (document.activeElement === document.body) backTo?.focus({ preventScroll: true });
    backTo = null;
  };

  const check = (): void => {
    if (ended) return;
    if (getAccountSnapshot().status === 'signed_in') {
      // The session subscription runs before the popup promise finishes.
      finish();
      if (waiting) {
        if (!document.querySelector('[role="dialog"][aria-modal="true"]')) {
          document.querySelector<HTMLElement>('.hud-account-btn')?.focus({ preventScroll: true });
        }
        options.onSignedIn(SHARED_WORDS.googleSignedIn[lang]);
      }
      return;
    }
    const now = performance.now();
    const step = Math.min(now - lastCheck, MAX_STEP_MS);
    lastCheck = now;
    if (document.hidden || !canSignUp() || !options.clear()) {
      freeSince = null;
      hide();
      return;
    }
    freeSince ??= now;
    explored += step;
    if (explored >= EXPLORE_MS) due = true;
    if (visible) {
      if (!fits() && !place()) hide();
    } else if (due && now - freeSince >= (options.settled() ? CALM_MS : FLIGHT_MS)) {
      // Another tab may have the answer already.
      if (answered() === false) show();
      else finish();
      // No room now. Measure again after the same wait, and not at every check.
      if (!visible) freeSince = now;
    }
  };

  let unmount: (() => void) | void;
  const dispose = (): void => {
    if (ended) return;
    ended = true;
    hide();
    window.clearInterval(timer);
    listeners.abort();
    unsubscribe.forEach((stop) => stop());
    unmount?.();
    unmount = undefined;
    root.remove();
  };

  /** The guest has answered, or no longer needs the card. It never comes back on this device. */
  function finish(): void {
    try {
      window.localStorage.setItem(SIGNUP_NUDGE_KEY, '1');
    } catch {
      // Without storage it only ends for this visit.
    }
    dispose();
  }

  function dismiss(): void {
    const active = document.activeElement;
    // Someone at the keyboard goes on from the account button, where the same offer can be found later.
    const byKeyboard = active instanceof HTMLElement && card.contains(active) && active.matches(':focus-visible');
    finish();
    if (byKeyboard) document.querySelector<HTMLElement>('.hud-account-btn')?.focus({ preventScroll: true });
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  // The first listener for Escape, which is also what Back sends on Android (src/platform/closeTopLayer.ts). Whatever
  // has just opened over the card goes first.
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !visible || event.defaultPrevented || event.isComposing || !options.clear()) return;
    event.preventDefault();
    event.stopPropagation();
    if (waiting) cancelGooglePopup();
    else dismiss();
  }, { signal, capture: true });
  // A press may open a drawer or a window. The card makes room at once, after the press has done its work.
  for (const type of ['click', 'keyup', 'resize']) {
    window.addEventListener(type, () => { if (visible) window.setTimeout(check); }, { signal });
  }
  window.addEventListener('storage', (event) => { if (event.key === SIGNUP_NUDGE_KEY && event.newValue === '1') dispose(); }, { signal });
  const unsubscribe = [
    subscribeAccount(check),
    subscribePassport((state) => {
      const count = stampCount(state);
      if (count > stamps) due = true;
      stamps = count;
    }),
  ];
  render();
  unmount = options.mount(root);
  const timer = window.setInterval(check, CHECK_MS);

  return {
    get visible() { return visible; },
    milestone() { due = true; },
    setLanguage(next) {
      if (ended || next === lang) return;
      lang = next;
      render();
    },
    dispose,
  };
}

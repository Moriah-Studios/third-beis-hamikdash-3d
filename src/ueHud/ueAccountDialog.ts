/**
 * Consistent offline/UE5-synced Account Status Dialog (H8 fix).
 *
 * When running inside UE5's local loopback HTTP bundle (`dist-ue-hud/`), there is no `/auth/me`
 * backend on the local static server. Instead of firing 404 `/auth/me` requests or showing
 * "Accounts are not available here" right after the top bar displays a synced `accountToken`
 * profile, this dialog cleanly presents the UE5-bridged account state (or offline local passport
 * option) in all 6 languages with 100% pure Hebrew & Yiddish, zero `innerHTML`, Tab focus trap,
 * Escape close, and focus restoration.
 */
import '../styles/account.css';
import { isRtlLang, type Lang } from '../data/i18n';
import { topDialog } from './shims/flythroughShim';

export interface UeAccountProfile {
  readonly token: string;
  readonly apiBaseUrl?: string;
  readonly name: string;
  readonly email: string;
  readonly syncState: 'local_bridge' | 'synced' | 'offline';
}

interface UeAccountCopy {
  readonly kicker: string;
  readonly titleSignedIn: string;
  readonly titleOffline: string;
  readonly signedInBanner: string;
  readonly syncedBanner: string;
  readonly offlineBanner: string;
  readonly openPassport: string;
  readonly signOut: string;
  readonly close: string;
  readonly guestNote: string;
}

const COPY: Readonly<Record<Lang, UeAccountCopy>> = {
  en: {
    kicker: 'Account & Sync',
    titleSignedIn: 'My Account',
    titleOffline: 'Local Offline Mode',
    signedInBanner: 'Connected through the desktop / VR host session. Your profile stays active while offline.',
    syncedBanner: 'Connected and verified with the cloud account service.',
    offlineBanner: 'Running fully offline inside the local desktop / VR host. All Torah sources, Shittos, and your local Learning Passport remain available without sign-in.',
    openPassport: 'Open Learning Passport',
    signOut: 'Disconnect Session',
    close: 'Close',
    guestNote: 'Local progress is stored on this device.',
  },
  he: {
    kicker: 'חשבון וסנכרון',
    titleSignedIn: 'החשבון שלי',
    titleOffline: 'מצב לא־מקוון מקומי',
    signedInBanner: 'מחובר דרך היישום המקומי. פרופיל המשתמש פעיל גם ללא חיבור לרשת.',
    syncedBanner: 'מחובר ומאומת מול שירות החשבון.',
    offlineBanner: 'פועל במצב לא־מקוון מלא ביישום המקומי. כל מקורות התורה, השיטות וספר המסעות המקומי זמינים ללא התחברות.',
    openPassport: 'פתיחת ספר המסעות',
    signOut: 'ניתוק הפעלה',
    close: 'סגירה',
    guestNote: 'ההתקדמות נשמרת באופן מקומי במכשיר זה.',
  },
  yi: {
    kicker: 'קאָנטע און סינכראָניזאַציע',
    titleSignedIn: 'מײַן קאָנטע',
    titleOffline: 'לאָקאַלער אָפֿלײַן־מצב',
    signedInBanner: 'פֿאַרבונדן דורך דער לאָקאַלער אַפּליקאַציע. אײַער פּראָפֿיל בלײַבט אַקטיוו אויך אָפֿלײַן.',
    syncedBanner: 'פֿאַרבונדן און באַשטעטיקט מיטן קאָנטע־דינסט.',
    offlineBanner: 'לויפֿט פֿולשטענדיק אָפֿלײַן אין דער לאָקאַלער אַפּליקאַציע. אַלע תּורה־מקורות, שיטות און דער לערן־פּאַספּאָרט זײַנען צוטריטלעך אָן אַרײַנלאָגירן זיך.',
    openPassport: 'עפֿענען לערן־פּאַספּאָרט',
    signOut: 'אָפּטיילן סעסיע',
    close: 'פֿאַרמאַכן',
    guestNote: 'פּראָגרעס ווערט געהיט לאָקאַל אויף דעם געצײַג.',
  },
  fr: {
    kicker: 'Compte et synchronisation',
    titleSignedIn: 'Mon compte',
    titleOffline: 'Mode hors ligne local',
    signedInBanner: 'Connecté via l’application locale. Votre profil reste actif hors ligne.',
    syncedBanner: 'Connecté et vérifié auprès du service de compte.',
    offlineBanner: 'Exécution 100 % hors ligne dans l’application locale. Toutes les sources, Shittos et votre passeport d’apprentissage restent accessibles sans connexion.',
    openPassport: 'Ouvrir le passeport d’apprentissage',
    signOut: 'Déconnecter la session',
    close: 'Fermer',
    guestNote: 'La progression est enregistrée localement sur cet appareil.',
  },
  ru: {
    kicker: 'Аккаунт и синхронизация',
    titleSignedIn: 'Мой аккаунт',
    titleOffline: 'Локальный автономный режим',
    signedInBanner: 'Подключено через локальное приложение. Ваш профиль активен и без сети.',
    syncedBanner: 'Подключено и подтверждено службой аккаунтов.',
    offlineBanner: 'Полностью автономный режим локального приложения. Все источники Торы, шиттот и локальный паспорт обучения доступны без входа.',
    openPassport: 'Открыть паспорт обучения',
    signOut: 'Отключить сессию',
    close: 'Закрыть',
    guestNote: 'Прогресс сохраняется локально на этом устройстве.',
  },
  es: {
    kicker: 'Cuenta y sincronización',
    titleSignedIn: 'Mi cuenta',
    titleOffline: 'Modo local sin conexión',
    signedInBanner: 'Conectado mediante la aplicación local. Tu perfil permanece activo sin conexión.',
    syncedBanner: 'Conectado y verificado con el servicio de cuentas.',
    offlineBanner: 'Funciona totalmente sin conexión en la aplicación local. Todas las fuentes de la Torá, Shittos y tu pasaporte de aprendizaje están disponibles sin iniciar sesión.',
    openPassport: 'Abrir pasaporte de aprendizaje',
    signOut: 'Desconectar sesión',
    close: 'Cerrar',
    guestNote: 'El progreso se guarda localmente en este dispositivo.',
  },
};

export interface UeAccountDialogCallbacks {
  readonly onOpenPassport: () => void;
  readonly onSignOut: () => void;
  readonly onClose: () => void;
}

export interface UeAccountDialogController {
  readonly isOpen: boolean;
  readonly element: HTMLElement;
  open(): void;
  close(): void;
  handleKeyDown(event: KeyboardEvent): boolean;
  setLanguage(lang: Lang): void;
  setProfile(profile: UeAccountProfile | null): void;
  dispose(): void;
}

const DEFAULT_MONOGRAM: Readonly<Record<Lang, string>> = {
  en: 'EX',
  he: 'ח',
  yi: 'פֿ',
  fr: 'EX',
  ru: 'ИС',
  es: 'EX',
};

function monogramOf(name: string, email: string, lang: Lang): string {
  const src = (name || email || '').trim();
  if (!src) return DEFAULT_MONOGRAM[lang];
  const parts = src.split(/[\s.@_-]+/).filter(Boolean);
  if (parts.length >= 2) {
    const a = Array.from(parts[0]!)[0] ?? '';
    const b = Array.from(parts[1]!)[0] ?? '';
    return `${a}${b}`.toUpperCase();
  }
  return Array.from(src).slice(0, 2).join('').toUpperCase();
}

export function createUeAccountDialog(
  container: HTMLElement,
  initialLang: Lang,
  callbacks: UeAccountDialogCallbacks,
): UeAccountDialogController {
  let lang: Lang = initialLang;
  let profile: UeAccountProfile | null = null;
  let opened = false;
  let returnFocus: HTMLElement | null = null;

  const backdrop = document.createElement('div');
  backdrop.className = 'acct-modal ue-acct-modal';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'ue-acct-title');
  backdrop.tabIndex = -1;
  backdrop.hidden = true;
  backdrop.inert = true;

  const dialog = document.createElement('div');
  dialog.className = 'acct-dialog';

  const head = document.createElement('header');
  head.className = 'acct-head';

  const headMain = document.createElement('div');
  headMain.className = 'acct-head-main';

  const avatar = document.createElement('span');
  avatar.className = 'acct-avatar';
  avatar.setAttribute('aria-hidden', 'true');

  const headText = document.createElement('div');
  headText.className = 'acct-head-text';
  const kicker = document.createElement('p');
  kicker.className = 'acct-kicker';
  const title = document.createElement('h2');
  title.id = 'ue-acct-title';
  title.tabIndex = -1;
  const subline = document.createElement('p');
  subline.className = 'acct-subline';
  subline.dir = 'ltr';
  headText.append(kicker, title, subline);
  headMain.append(avatar, headText);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'acct-close';
  closeBtn.textContent = '×';
  head.append(headMain, closeBtn);

  const body = document.createElement('div');
  body.className = 'acct-body';

  const banner = document.createElement('div');
  banner.className = 'acct-banner';
  const bannerP = document.createElement('p');
  banner.appendChild(bannerP);

  const note = document.createElement('p');
  note.className = 'acct-hint';

  const row = document.createElement('div');
  row.className = 'acct-row';

  const passportBtn = document.createElement('button');
  passportBtn.type = 'button';
  passportBtn.className = 'acct-btn acct-btn-primary';

  const signOutBtn = document.createElement('button');
  signOutBtn.type = 'button';
  signOutBtn.className = 'acct-btn';

  row.append(passportBtn, signOutBtn);
  body.append(banner, note, row);
  dialog.append(head, body);
  backdrop.appendChild(dialog);
  container.appendChild(backdrop);

  const render = (): void => {
    const copy = COPY[lang];
    const rtl = isRtlLang(lang);
    backdrop.lang = lang;
    backdrop.dir = rtl ? 'rtl' : 'ltr';
    kicker.textContent = copy.kicker;
    closeBtn.setAttribute('aria-label', copy.close);
    closeBtn.title = copy.close;
    passportBtn.textContent = copy.openPassport;
    signOutBtn.textContent = copy.signOut;
    note.textContent = copy.guestNote;

    if (profile) {
      avatar.hidden = false;
      avatar.textContent = monogramOf(profile.name, profile.email, lang);
      title.textContent = profile.name || copy.titleSignedIn;
      subline.hidden = !profile.email;
      subline.textContent = profile.email;
      banner.dataset.kind = 'ok';
      bannerP.textContent = profile.syncState === 'synced' ? copy.syncedBanner : copy.signedInBanner;
      signOutBtn.hidden = false;
    } else {
      avatar.hidden = true;
      title.textContent = copy.titleOffline;
      subline.hidden = true;
      subline.textContent = '';
      banner.dataset.kind = '';
      bannerP.textContent = copy.offlineBanner;
      signOutBtn.hidden = true;
    }
  };

  const getFocusable = (): HTMLElement[] =>
    [...dialog.querySelectorAll<HTMLElement>('button:not([hidden]):not(:disabled), [tabindex="0"]')]
      .filter((el) => el.getClientRects().length > 0);

  const close = (): void => {
    if (!opened) return;
    opened = false;
    backdrop.hidden = true;
    backdrop.inert = true;
    const target = returnFocus;
    returnFocus = null;
    if (target && target.isConnected && !target.closest('[hidden], [inert]') && target.getClientRects().length > 0) {
      target.focus({ preventScroll: true });
    }
    callbacks.onClose();
  };

  const open = (): void => {
    render();
    if (!opened) {
      returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
    if (container.lastElementChild !== backdrop) {
      container.appendChild(backdrop);
    }
    opened = true;
    backdrop.hidden = false;
    backdrop.inert = false;
    title.focus({ preventScroll: true });
  };

  const handleKeyDown = (event: KeyboardEvent): boolean => {
    if (!opened || event.defaultPrevented) return false;
    const top = topDialog();
    if (top && !backdrop.contains(top)) return false;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      close();
      return true;
    }

    if (event.key === 'Tab') {
      const list = getFocusable();
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      if (!list.length) {
        title.focus({ preventScroll: true });
        return true;
      }
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const idx = active ? list.indexOf(active) : -1;
      const nextIdx = idx === -1
        ? (event.shiftKey ? list.length - 1 : 0)
        : (idx + (event.shiftKey ? -1 : 1) + list.length) % list.length;
      list[nextIdx]!.focus({ preventScroll: true });
      return true;
    }

    // Prevent underlying stacked dialogs (e.g. CommandPalette) from stealing Enter/Space/Arrows/shortcuts.
    if ((event.key === 'Enter' || event.key === ' ') && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (event.repeat) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        return true;
      }
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && dialog.contains(active) && !active.disabled) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        active.click();
        return true;
      }
    }

    event.stopPropagation();
    event.stopImmediatePropagation();
    return true;
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    handleKeyDown(event);
  };

  const onBackdropClick = (event: MouseEvent): void => {
    if (event.target === backdrop) close();
  };

  closeBtn.addEventListener('click', close);
  passportBtn.addEventListener('click', () => {
    close();
    callbacks.onOpenPassport();
  });
  signOutBtn.addEventListener('click', () => {
    profile = null;
    render();
    // Move focus immediately to the dialog's Close button so keyboard Disconnect never drops focus to document.body (L-A).
    closeBtn.focus({ preventScroll: true });
    callbacks.onSignOut();
  });
  backdrop.addEventListener('click', onBackdropClick);
  window.addEventListener('keydown', onKeyDown, true);

  render();

  return {
    get isOpen() { return opened; },
    element: backdrop,
    open,
    close,
    handleKeyDown,
    setLanguage(next) {
      lang = next;
      render();
    },
    setProfile(next) {
      profile = next;
      render();
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown, true);
      backdrop.removeEventListener('click', onBackdropClick);
      backdrop.remove();
    },
  };
}

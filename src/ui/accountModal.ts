/**
 * Optional User Account Hub & Authentication Modal (lazy-loaded on demand).
 *
 * - Signed-out: Sign In, Create Account, Forgot Password, Reset Password, Google OIDC
 * - Signed-in: My Tours, Saved Views & Notes, Shittah Presets, Account & Sync
 * - Messages, password visibility and sync progress change in place. A redraw keeps typed text, focus and caret.
 * - Zero external avatar images (uses gold monogram initials to keep CSP strict)
 * - Full 6-language copy (en, he pure Hebrew, yi Chabad Yiddish, fr, ru, es)
 */
import '../styles/account.css';
import {
  changePassword,
  deleteAccount,
  deleteBookmark,
  deleteShittahPreset,
  deleteMyTour,
  exportAccountData,
  getAccountSnapshot,
  getMyTour,
  initAccountSession,
  lastAccountError,
  loginAccount,
  logoutAccount,
  refreshAccountData,
  registerAccount,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  resolvePassportMerge,
  saveShittahPreset,
  shareMyTour,
  startNativeGoogleSignIn,
  startWebGooglePopup,
  cancelGooglePopup,
  focusGooglePopup,
  unlinkGoogle,
  subscribeAccount,
  syncPassportNow,
  updateAccountProfile,
  updateBookmark,
  userInitials,
  type AccountSnapshot,
  type UserBookmark,
  type UserShittahPreset,
} from '../data/accountClient';
import { baseLang, isRtlLang, type Lang } from '../data/i18n';
import { TEMPLE_ERA_MAP, type TempleEraId } from '../data/eras';
import { topDialog } from '../cinematic/flythrough';
import { SHARED_WORDS, accountDateText, accountErrorText, copyToClipboard, stopCountText } from './accountShared';
import { createGoogleButton, googleMark } from './googleSignIn';
import { isNativeApp, saveOrShareFile } from '../platform';
import { scrollIntoContainer } from './scrollGuard';

export type AccountModalTab = 'tours' | 'views' | 'presets' | 'account';
export type AccountAuthMode = 'login' | 'register' | 'forgot' | 'reset';

export interface AccountModalCallbacks {
  readonly onPlayTour: (tourId: string) => void;
  readonly onEditTour: (tourId: string) => void;
  readonly onCreateTour: () => void;
  readonly onSaveCurrentView: (title: string, note: string) => Promise<boolean>;
  readonly onOpenView: (bookmark: UserBookmark) => void;
  readonly onAddViewToTour: (bookmark: UserBookmark) => void;
  readonly onOpenSource: (sourceId: string) => void;
  readonly onApplyPreset: (preset: UserShittahPreset) => void;
  readonly getCurrentShittahOptions: () => Record<string, string>;
  readonly onToast: (msg: string) => void;
  readonly onClose?: () => void;
}

export interface AccountModalController {
  readonly isOpen: boolean;
  open(tab?: AccountModalTab, opts?: { authMode?: AccountAuthMode; resetToken?: string }): void;
  close(): void;
  setLanguage(lang: Lang): void;
  dispose(): void;
}

const WORDS = {
  ...SHARED_WORDS,
  linkGoogle: {
    en: 'Link Google Account', he: 'קישור חשבון גוגל', yi: 'פאַרבינדן אַ גוגל־קאָנטע',
    fr: 'Associer un compte Google', ru: 'Привязать аккаунт Google', es: 'Vincular cuenta de Google',
  },
  unlinkGoogle: {
    en: 'Unlink Google', he: 'ניתוק חשבון גוגל', yi: 'אָפּטרענען גוגל',
    fr: 'Dissocier Google', ru: 'Отвязать Google', es: 'Desvincular Google',
  },
  googleUnlinked: {
    en: 'Google account unlinked.', he: 'חשבון גוגל נותק.', yi: 'די גוגל־קאָנטע איז אָפּגעטרענט.',
    fr: 'Compte Google dissocié.', ru: 'Аккаунт Google отвязан.', es: 'Cuenta de Google desvinculada.',
  },
  keepGoogle: {
    en: 'You need a password before you can unlink Google.', he: 'כדי לנתק את חשבון גוגל יש להגדיר קודם סיסמה.', yi: 'איר דאַרפט פריער באַשטימען אַ פּאַסוואָרד כּדי אָפּצוטרענען גוגל.',
    fr: 'Définissez un mot de passe avant de dissocier Google.', ru: 'Для отвязки Google сначала задайте пароль.', es: 'Cree una contraseña antes de desvincular Google.',
  },
  googleConnected: {
    en: 'Google connected', he: 'חשבון גוגל מקושר', yi: 'גוגל איז פאַרבונדן',
    fr: 'Compte Google associé', ru: 'Аккаунт Google привязан', es: 'Cuenta de Google vinculada',
  },
  linkOnWeb: {
    en: 'To link Google, sign in to this account on the website and open Account & Sync.',
    he: 'לקישור גוגל היכנסו לחשבון זה באתר ופתחו את ״חשבון וסנכרון״.',
    yi: 'כדי צו פאַרבינדן גוגל, גייט אַריין אין דער קאָנטע אויפן וועבזייטל און עפנט ״קאָנטע און סינק״.',
    fr: 'Pour associer Google, connectez-vous à ce compte sur le site et ouvrez « Compte et synchro ».',
    ru: 'Чтобы привязать Google, войдите в этот аккаунт на сайте и откройте раздел «Аккаунт и синхронизация».',
    es: 'Para vincular Google, entre en esta cuenta en el sitio web y abra «Cuenta y sincronización».',
  },
  kicker: { en: 'Optional Account', he: 'חשבון אישי (רשות)', yi: 'אייגענער קאָנטע (ניט קיין חוב)', fr: 'Compte facultatif', ru: 'Необязательный аккаунт', es: 'Cuenta opcional' },
  titleSignedOut: { en: 'Sign in', he: 'כניסה לחשבון', yi: 'אַריינגיין אין קאָנטע', fr: 'Connexion', ru: 'Вход в аккаунт', es: 'Iniciar sesión' },
  titleSignedIn: { en: 'My Account', he: 'החשבון שלי', yi: 'מיין קאָנטע', fr: 'Mon compte', ru: 'Мой аккаунт', es: 'Mi cuenta' },
  close: { en: 'Close', he: 'סגירה', yi: 'פאַרמאַכן', fr: 'Fermer', ru: 'Закрыть', es: 'Cerrar' },
  tabTours: { en: 'My Tours', he: 'הסיורים שלי', yi: 'מיינע שפּאַצירן', fr: 'Mes visites', ru: 'Мои экскурсии', es: 'Mis recorridos' },
  tabViews: { en: 'Views & Notes', he: 'מבטים והערות', yi: 'בליקן און הערות', fr: 'Vues et notes', ru: 'Виды и заметки', es: 'Vistas y notas' },
  tabPresets: { en: 'Shittah Presets', he: 'ערכות שיטות', yi: 'שיטות־סעטס', fr: 'Profils de Shittos', ru: 'Наборы мнений', es: 'Perfiles de Shittos' },
  tabAccount: { en: 'Account & Sync', he: 'חשבון וסנכרון', yi: 'קאָנטע און סינק', fr: 'Compte et synchro', ru: 'Аккаунт и синхронизация', es: 'Cuenta y sincronización' },
  signIn: { en: 'Sign In', he: 'כניסה', yi: 'אַריינגיין', fr: 'Se connecter', ru: 'Войти', es: 'Entrar' },
  createAccount: { en: 'Create Account', he: 'יצירת חשבון', yi: 'מאַכן אַ קאָנטע', fr: 'Créer un compte', ru: 'Создать аккаунт', es: 'Crear cuenta' },
  or: { en: 'or', he: 'או', yi: 'אָדער', fr: 'ou', ru: 'или', es: 'o' },
  name: { en: 'Display name', he: 'שם תצוגה', yi: 'נאָמען', fr: 'Nom affiché', ru: 'Отображаемое имя', es: 'Nombre para mostrar' },
  email: { en: 'Email', he: 'דוא״ל', yi: 'אימעיל', fr: 'E-mail', ru: 'Эл. почта', es: 'Correo electrónico' },
  password: { en: 'Password', he: 'סיסמה', yi: 'פּאַסוואָרד', fr: 'Mot de passe', ru: 'Пароль', es: 'Contraseña' },
  confirmPassword: { en: 'Confirm password', he: 'אימות סיסמה', yi: 'באַשטעטיגן פּאַסוואָרד', fr: 'Confirmer le mot de passe', ru: 'Подтвердите пароль', es: 'Confirmar contraseña' },
  newPassword: { en: 'New password', he: 'סיסמה חדשה', yi: 'נייער פּאַסוואָרד', fr: 'Nouveau mot de passe', ru: 'Новый пароль', es: 'Nueva contraseña' },
  currentPassword: { en: 'Current password', he: 'סיסמה נוכחית', yi: 'איצטיגער פּאַסוואָרד', fr: 'Mot de passe actuel', ru: 'Текущий пароль', es: 'Contraseña actual' },
  show: { en: 'Show', he: 'הצגה', yi: 'ווייזן', fr: 'Afficher', ru: 'Показать', es: 'Mostrar' },
  hide: { en: 'Hide', he: 'הסתרה', yi: 'באַהאַלטן', fr: 'Masquer', ru: 'Скрыть', es: 'Ocultar' },
  pwHint: { en: 'At least 10 characters; avoid common words or your email.', he: 'לפחות 10 תווים; הימנעו ממילים נפוצות או מכתובת הדוא״ל.', yi: 'ווייניגסטנס 10 אותיות; ניצט ניט קיין פשוטע ווערטער אָדער אייער אימעיל.', fr: 'Au moins 10 caractères ; évitez les mots courants ou votre e-mail.', ru: 'Минимум 10 символов; избегайте простых слов и вашей почты.', es: 'Al menos 10 caracteres; evite palabras comunes o su correo.' },
  forgotPassword: { en: 'Forgot password?', he: 'שכחתם סיסמה?', yi: 'פאַרגעסן דעם פּאַסוואָרד?', fr: 'Mot de passe oublié ?', ru: 'Забыли пароль?', es: '¿Olvidó su contraseña?' },
  sendReset: { en: 'Send reset link', he: 'שליחת קישור איפוס', yi: 'שיקן אַ לינק צו בייטן', fr: 'Envoyer le lien', ru: 'Отправить ссылку', es: 'Enviar enlace' },
  resetSent: { en: 'If an account matches that email, a reset link is on its way.', he: 'אם קיים חשבון התואם לכתובת זו, קישור איפוס נשלח כעת.', yi: 'אויב עס איז דאָ אַ קאָנטע מיט דעם אימעיל, קומט אַ לינק אָן באַלד.', fr: 'Si un compte correspond à cet e-mail, un lien de réinitialisation vient d’être envoyé.', ru: 'Если аккаунт с этой почтой существует, ссылка для сброса пароля уже отправлена.', es: 'Si existe una cuenta con ese correo, se ha enviado un enlace para restablecer la contraseña.' },
  backToSignIn: { en: 'Back to sign in', he: 'חזרה לכניסה', yi: 'צוריק צו אַריינגיין', fr: 'Retour à la connexion', ru: 'Назад ко входу', es: 'Volver a iniciar sesión' },
  resetSubmit: { en: 'Set new password', he: 'שמירת סיסמה חדשה', yi: 'אַוועקשטעלן נייעם פּאַסוואָרד', fr: 'Enregistrer le mot de passe', ru: 'Сохранить новый пароль', es: 'Guardar nueva contraseña' },
  guestNote: { en: 'Everything works without an account. Sign in only to save custom tours, views, Shittah presets, and sync your Learning Passport across devices.', he: 'הכול פתוח גם ללא חשבון. הכניסה מיועדת לשמירת סיורים אישיים, מבטים, ערכות שיטות וסנכרון ספר המסעות בין מכשירים.', yi: 'אַלץ אַרבעט אויך אָן אַ קאָנטע. גייט נאָר אַריין צו האַלטן אייגענע שפּאַצירן, בליקן, שיטות־סעטס און דעם לימוד־פּאַספּאָרט.', fr: 'Tout reste accessible sans compte. Connectez-vous seulement pour enregistrer vos visites, vues et profils de Shittos, et synchroniser votre passeport d’apprentissage entre appareils.', ru: 'Всё доступно и без аккаунта. Вход нужен только для сохранения экскурсий, видов и наборов мнений и для синхронизации учебного паспорта между устройствами.', es: 'Todo funciona sin cuenta. Inicie sesión solo para guardar recorridos, vistas y perfiles de Shittos, y sincronizar su pasaporte de aprendizaje entre dispositivos.' },
  verifyBanner: { en: 'Verify your email to enable unlisted share links for your custom tours.', he: 'אמתו את הדוא״ל כדי להפעיל קישורי שיתוף לסיורים האישיים שלכם.', yi: 'באַשטעטיגט אייער אימעיל כדי צו קענען טיילן לינקס פון אייערע שפּאַצירן.', fr: 'Vérifiez votre e-mail pour activer les liens de partage de vos visites personnalisées.', ru: 'Подтвердите почту, чтобы создавать ссылки на свои экскурсии.', es: 'Verifique su correo para poder crear enlaces para compartir sus recorridos.' },
  verifyGoogleWarn: {
    en: 'Verify your email before signing in with Google to keep your saved data. Until then, you can only link a Google account with this same email.',
    he: 'כדי לשמור על הנתונים שלכם, אמתו את כתובת הדואר לפני הכניסה עם גוגל. עד אז אפשר לקשר רק חשבון גוגל עם אותה כתובת.',
    yi: 'כדי צו היטן אייערע דאַטן, באַשטעטיקט אייער אימעיל איידער איר גייט אַריין מיט גוגל. ביז דעמאָלט קענט איר בלויז פאַרבינדן אַ גוגל־קאָנטע מיט דער זעלבער אַדרעס.',
    fr: 'Pour conserver vos données, vérifiez votre adresse avant de vous connecter avec Google. D’ici là, seul un compte Google avec la même adresse peut être associé.',
    ru: 'Чтобы сохранить данные, подтвердите почту перед входом через Google. До этого можно привязать только аккаунт Google с тем же адресом.',
    es: 'Para conservar sus datos, verifique el correo antes de entrar con Google. Hasta entonces solo puede vincular una cuenta de Google con la misma dirección.',
  },
  resendVerify: { en: 'Resend email', he: 'שליחה חוזרת', yi: 'שיקן נאָכאַמאָל', fr: 'Renvoyer', ru: 'Отправить ещё раз', es: 'Reenviar correo' },
  verifySent: { en: 'Verification email sent. Check your inbox.', he: 'דוא״ל אימות נשלח. בדקו את תיבת הדואר.', yi: 'מען האָט געשיקט דעם אימעיל. קוקט אינעם אינבאָקס.', fr: 'E-mail de vérification envoyé. Consultez votre boîte de réception.', ru: 'Письмо с подтверждением отправлено. Проверьте входящие.', es: 'Correo de verificación enviado. Revise su bandeja de entrada.' },
  verified: { en: 'Verified', he: 'מאומת', yi: 'באַשטעטיגט', fr: 'Vérifié', ru: 'Подтверждён', es: 'Verificado' },
  unverified: { en: 'Unverified', he: 'טרם אומת', yi: 'ניט באַשטעטיגט', fr: 'Non vérifié', ru: 'Не подтверждён', es: 'No verificado' },
  newTour: { en: '+ Create Custom Tour', he: '+ יצירת סיור אישי', yi: '+ מאַכן אַן אייגענעם שפּאַציר', fr: '+ Créer une visite', ru: '+ Создать экскурсию', es: '+ Crear recorrido' },
  noTours: { en: 'No saved tours yet. Build a custom tour or Shiur with up to 24 stops and share it with a short link.', he: 'עדיין אין סיורים שמורים. בנו סיור או שיעור אישי עם עד 24 תחנות ושתפו בקישור קצר.', yi: 'נאָך ניט קיין געהאַלטענע שפּאַצירן. בויט אַן אייגענעם שפּאַציר מיט ביז 24 פּונקטן און טיילט אים מיט אַ קורצן לינק.', fr: 'Aucune visite enregistrée. Créez une visite ou un cours jusqu’à 24 étapes et partagez-le par un lien court.', ru: 'Сохранённых экскурсий пока нет. Создайте экскурсию или урок до 24 остановок и поделитесь короткой ссылкой.', es: 'Aún no hay recorridos guardados. Cree un recorrido o Shiur de hasta 24 paradas y compártalo con un enlace corto.' },
  private: { en: 'Private', he: 'פרטי', yi: 'פּריוואַט', fr: 'Privé', ru: 'Личная', es: 'Privado' },
  unlisted: { en: 'Unlisted link', he: 'קישור לא־רשום', yi: 'אומגעליסטעטער לינק', fr: 'Lien non répertorié', ru: 'По ссылке', es: 'Enlace oculto' },
  play: { en: 'Play', he: 'הפעלה', yi: 'שפּילן', fr: 'Lancer', ru: 'Запустить', es: 'Iniciar' },
  edit: { en: 'Edit', he: 'עריכה', yi: 'ענדערן', fr: 'Modifier', ru: 'Изменить', es: 'Editar' },
  share: { en: 'Enable link', he: 'יצירת קישור', yi: 'מאַכן אַ לינק', fr: 'Créer un lien', ru: 'Открыть доступ по ссылке', es: 'Activar enlace' },
  copyLink: { en: 'Copy link', he: 'העתקת קישור', yi: 'קאָפּירן לינק', fr: 'Copier le lien', ru: 'Копировать ссылку', es: 'Copiar enlace' },
  makePrivate: { en: 'Make private', he: 'הפיכה לפרטי', yi: 'מאַכן פּריוואַט', fr: 'Rendre privé', ru: 'Скрыть', es: 'Hacer privado' },
  del: { en: 'Delete', he: 'מחיקה', yi: 'אַוועקנעמען', fr: 'Supprimer', ru: 'Удалить', es: 'Eliminar' },
  savedViews: { en: 'Saved 3D Views', he: 'מבטים שמורים', yi: 'געהאַלטענע בליקן', fr: 'Vues enregistrées', ru: 'Сохранённые виды', es: 'Vistas guardadas' },
  saveViewHere: { en: 'Save current view', he: 'שמירת המבט הנוכחי', yi: 'האַלטן דעם איצטיגן בליק', fr: 'Enregistrer la vue actuelle', ru: 'Сохранить текущий вид', es: 'Guardar vista actual' },
  viewTitlePh: { en: 'Title for this view', he: 'כותרת למבט זה', yi: 'נאָמען פאַר דעם בליק', fr: 'Titre de cette vue', ru: 'Название вида', es: 'Título de esta vista' },
  notePh: { en: 'Optional study note', he: 'הערת לימוד (לא חובה)', yi: 'הערה צום לימוד (ניט קיין חוב)', fr: 'Note d’étude (facultatif)', ru: 'Заметка (необязательно)', es: 'Nota de estudio (opcional)' },
  save: { en: 'Save', he: 'שמירה', yi: 'האַלטן', fr: 'Enregistrer', ru: 'Сохранить', es: 'Guardar' },
  noViews: { en: 'Save your favorite angles, eras, and lighting to return in one click or add them to a custom tour.', he: 'שמרו זוויות, תקופות ותאורה מועדפות לחזרה מהירה או להוספה לסיור אישי.', yi: 'האַלט אייערע ליבע ווינקלען, תקופות און ליכט צו קומען צוריק מיט איין קליק אָדער זיי צולייגן צו אַ שפּאַציר.', fr: 'Enregistrez vos angles, époques et éclairages favoris pour y revenir en un clic ou les ajouter à une visite.', ru: 'Сохраняйте любимые ракурсы, эпохи и освещение, чтобы вернуться одним нажатием или добавить их в экскурсию.', es: 'Guarde sus ángulos, épocas e iluminación favoritos para volver en un clic o añadirlos a un recorrido.' },
  openView: { en: 'Jump to view', he: 'מעבר למבט', yi: 'גיין צום בליק', fr: 'Ouvrir la vue', ru: 'Открыть вид', es: 'Ir a la vista' },
  addToTour: { en: 'Add to tour', he: 'הוספה לסיור', yi: 'צולייגן צום שפּאַציר', fr: 'Ajouter à la visite', ru: 'Добавить в экскурсию', es: 'Añadir al recorrido' },
  sourceNotes: { en: 'Bookmarked Sources & Notes', he: 'מקורות שמורים והערות', yi: 'געהאַלטענע מקורות און הערות', fr: 'Sources et notes', ru: 'Закладки источников', es: 'Fuentes y notas' },
  noSources: { en: 'Star any Torah source card while exploring to keep bookmarks and personal notes here.', he: 'סמנו כרטיס מקור תוך כדי סיור כדי לשמור כאן סימניות והערות אישיות.', yi: 'באַצייכנט יעדן תורה־מקור צו האַלטן דאָ סימנים און אייגענע הערות.', fr: 'Pendant l’exploration, ajoutez l’étoile à une fiche de source pour retrouver ici vos favoris et vos notes personnelles.', ru: 'Отмечайте карточки источников звёздочкой, чтобы хранить здесь закладки и личные заметки.', es: 'Marque con la estrella cualquier ficha de fuente mientras explora para guardar aquí marcadores y notas personales.' },
  openSource: { en: 'Open source', he: 'פתיחת המקור', yi: 'עפנען דעם מקור', fr: 'Ouvrir', ru: 'Открыть', es: 'Abrir' },
  saveShittah: { en: 'Save current Shittos', he: 'שמירת השיטות הנוכחיות', yi: 'האַלטן די איצטיגע שיטות', fr: 'Enregistrer les Shittos', ru: 'Сохранить текущие мнения', es: 'Guardar Shittos actuales' },
  presetNamePh: { en: 'Preset name', he: 'שם הערכה', yi: 'נאָמען פונעם סעט', fr: 'Nom du profil', ru: 'Название набора', es: 'Nombre del perfil' },
  noPresets: { en: 'Save your preferred combination of scholarly opinions and apply it anytime in one click.', he: 'שמרו צירוף שיטות מועדף והפעילו אותו בכל עת בלחיצה אחת.', yi: 'האַלט אייער אויסגעקליבענעם קאָמבינאַציע פון שיטות און נוצט עס מיט איין קליק.', fr: 'Enregistrez votre combinaison préférée de Shittos et appliquez-la à tout moment en un clic.', ru: 'Сохраняйте свои наборы мнений и применяйте их в любой момент одним нажатием.', es: 'Guarde su combinación preferida de Shittos y aplíquela en cualquier momento con un clic.' },
  apply: { en: 'Apply', he: 'הפעלה', yi: 'נוצן', fr: 'Appliquer', ru: 'Применить', es: 'Aplicar' },
  profileHeading: { en: 'Profile', he: 'פרטי חשבון', yi: 'פּראָפיל', fr: 'Profil', ru: 'Профиль', es: 'Perfil' },
  syncHeading: { en: 'Learning Passport Cloud Sync', he: 'סנכרון ספר המסעות', yi: 'סינק פון לימוד־פּאַספּאָרט', fr: 'Synchro du passeport', ru: 'Синхронизация паспорта', es: 'Sincronización del pasaporte' },
  syncNow: { en: 'Sync now', he: 'סנכרון עכשיו', yi: 'סינק יעצט', fr: 'Synchroniser', ru: 'Синхронизировать', es: 'Sincronizar ahora' },
  synced: { en: 'Synced', he: 'מסונכרן', yi: 'געסינקט', fr: 'Synchronisé', ru: 'Синхронизировано', es: 'Sincronizado' },
  syncing: { en: 'Syncing…', he: 'מסנכרן…', yi: 'סינקט…', fr: 'Synchronisation…', ru: 'Синхронизация…', es: 'Sincronizando…' },
  changePwHeading: { en: 'Change password', he: 'שינוי סיסמה', yi: 'בייטן פּאַסוואָרד', fr: 'Changer le mot de passe', ru: 'Смена пароля', es: 'Cambiar contraseña' },
  updatePw: { en: 'Update password', he: 'עדכון סיסמה', yi: 'דערהיינטיגן פּאַסוואָרד', fr: 'Mettre à jour', ru: 'Обновить пароль', es: 'Actualizar contraseña' },
  signOut: { en: 'Sign out', he: 'יציאה', yi: 'אַרויסגיין', fr: 'Déconnexion', ru: 'Выйти', es: 'Salir' },
  signOutAll: { en: 'Sign out all devices', he: 'יציאה מכל המכשירים', yi: 'אַרויסגיין פון אַלע מכשירים', fr: 'Déconnecter partout', ru: 'Выйти везде', es: 'Salir en todos los dispositivos' },
  exportData: { en: 'Export my data', he: 'ייצוא הנתונים שלי', yi: 'אַרויספירן מיינע דאַטן', fr: 'Exporter mes données', ru: 'Экспорт данных', es: 'Exportar mis datos' },
  deleteHeading: { en: 'Delete account', he: 'מחיקת חשבון', yi: 'אויסמעקן קאָנטע', fr: 'Supprimer le compte', ru: 'Удалить аккаунт', es: 'Eliminar cuenta' },
  deleteHint: { en: 'Permanently removes your account and all saved tours, views, presets, and synced progress.', he: 'מוחק לצמיתות את החשבון ואת כל הסיורים, המבטים, הערכות וההתקדמות המסונכרנת.', yi: 'מעקט אויס אייער קאָנטע און אַלע געהאַלטענע שפּאַצירן, בליקן, סעטס און סינק־פּראָגרעס.', fr: 'Supprime définitivement votre compte et toutes les visites, vues, profils de Shittos et progrès synchronisés.', ru: 'Навсегда удаляет аккаунт, все сохранённые экскурсии, виды, наборы мнений и синхронизированные успехи.', es: 'Elimina permanentemente su cuenta y todos los recorridos, vistas, perfiles y el progreso sincronizado.' },
  deleteConfirmWord: { en: 'Type {0} to confirm', he: 'הקלידו {0} לאישור', yi: 'שרייבט {0} צו באַשטעטיגן', fr: 'Tapez {0} pour confirmer', ru: 'Введите {0} для подтверждения', es: 'Escriba {0} para confirmar' },
  deleteWord: { en: 'DELETE', he: 'מחיקה', yi: 'אויסמעקן', fr: 'SUPPRIMER', ru: 'УДАЛИТЬ', es: 'ELIMINAR' },
  deleteBtn: { en: 'Permanently delete', he: 'מחיקה סופית', yi: 'אויסמעקן אויף אייביג', fr: 'Supprimer définitivement', ru: 'Удалить навсегда', es: 'Eliminar definitivamente' },
  unsavedText: { en: 'Not saved yet.', he: 'עדיין לא נשמר.', yi: 'נאָך ניט געהאַלטן.', fr: 'Pas encore enregistré.', ru: 'Ещё не сохранено.', es: 'Aún sin guardar.' },
  savedOk: { en: 'Saved.', he: 'נשמר.', yi: 'געהאַלטן.', fr: 'Enregistré.', ru: 'Сохранено.', es: 'Guardado.' },
  pwUpdated: { en: 'Password updated.', he: 'הסיסמה עודכנה.', yi: 'דער פּאַסוואָרד איז געביטן געוואָרן.', fr: 'Mot de passe mis à jour.', ru: 'Пароль обновлён.', es: 'Contraseña actualizada.' },
  errPwMismatch: { en: 'Passwords do not match.', he: 'הסיסמאות אינן תואמות.', yi: 'די פּאַסוואָרדן זיינען ניט גלייך.', fr: 'Les mots de passe ne correspondent pas.', ru: 'Пароли не совпадают.', es: 'Las contraseñas no coinciden.' },
  emailConsentLabel: {
    en: 'I agree to receive account and occasional project update emails from mikdash.app (you can unsubscribe anytime).',
    he: 'אני מסכים לקבל הודעות חשבון ועדכונים מעת לעת מאתר ״בית המקדש השלישי בתלת־ממד״ (ניתן לבטל בכל עת).',
    yi: 'איך בין מסכים צו באַקומען קאָנטע־מעסעדזשעס און נייעס פון צייט צו צייט פונעם וועבזייטל ״דער דריטער בית המקדש״ (מען קען זיך אָפּזאָגן יעדע צייט).',
    fr: 'J’accepte de recevoir des e-mails de compte et des mises à jour occasionnelles de mikdash.app (désinscription possible à tout moment).',
    ru: 'Я согласен получать письма об аккаунте и редкие обновления проекта от mikdash.app (можно отписаться в любой момент).',
    es: 'Acepto recibir correos de la cuenta y actualizaciones ocasionales de mikdash.app (puede darse de baja en cualquier momento).',
  },
  googleConsentNote: {
    en: 'By creating an account with Google, you agree to receive account and occasional project update emails from mikdash.app (opt out anytime in My Account).',
    he: 'יצירת חשבון באמצעות גוגל מהווה הסכמה לקבל הודעות חשבון ועדכונים מעת לעת מאתר ״בית המקדש השלישי בתלת־ממד״ (ניתן לבטל בכל עת בהגדרות החשבון).',
    yi: 'מיטן מאַכן אַ קאָנטע דורך גוגל זענט איר מסכים צו באַקומען קאָנטע־מעסעדזשעס און נייעס פון צייט צו צייט פונעם וועבזייטל ״דער דריטער בית המקדש״ (מען קען זיך אָפּזאָגן אין מיין קאָנטע).',
    fr: 'En créant un compte avec Google, vous acceptez de recevoir des e-mails de compte et des mises à jour occasionnelles de mikdash.app (désinscription possible à tout moment dans Mon compte).',
    ru: 'Создавая аккаунт через Google, вы соглашаетесь получать письма об аккаунте и редкие обновления проекта от mikdash.app (отписаться можно в любой момент в настройках аккаунта).',
    es: 'Al crear una cuenta con Google, acepta recibir correos de la cuenta y actualizaciones ocasionales de mikdash.app (puede desactivarlo en cualquier momento en Mi cuenta).',
  },
  emailPrefsHeading: {
    en: 'Email Preferences',
    he: 'העדפות דוא״ל',
    yi: 'אימעיל־ברירות',
    fr: 'Préférences e-mail',
    ru: 'Настройки почты',
    es: 'Preferencias de correo',
  },
  emailPrefsToggle: {
    en: 'Receive occasional project update emails',
    he: 'קבלת עדכוני פרויקט מעת לעת בדוא״ל',
    yi: 'באַקומען נייעס־אימעילס פון צייט צו צייט',
    fr: 'Recevoir les mises à jour occasionnelles par e-mail',
    ru: 'Получать редкие обновления проекта на почту',
    es: 'Recibir actualizaciones ocasionales por correo',
  },
  emailPrefsHint: {
    en: 'You’ll still receive security emails, including password resets and notices when Google is linked or unlinked.',
    he: 'הודעות אבטחה יישלחו גם אם תבטלו את העדכונים, כולל איפוס סיסמה וקישור או ניתוק של חשבון גוגל.',
    yi: 'איר וועט ווייטער באַקומען זיכערקייטס־אימעילס וועגן בייטן דעם פּאַסוואָרד און פאַרבינדן אָדער אָפּטרענען אַ גוגל־קאָנטע.',
    fr: 'Vous recevrez toujours les e-mails de sécurité, notamment pour la réinitialisation du mot de passe et l’association ou la dissociation de Google.',
    ru: 'Письма безопасности о сбросе пароля, привязке или отвязке Google будут приходить независимо от этой настройки.',
    es: 'Seguirá recibiendo correos de seguridad al restablecer la contraseña o al vincular o desvincular Google.',
  },
  privacyPolicy: { en: 'Privacy Policy', he: 'מדיניות הפרטיות', yi: 'פּריוואַטקייט־פּאָליטיק', fr: 'Politique de confidentialité', ru: 'Политика конфиденциальности', es: 'Política de privacidad' },
  terms: { en: 'Terms of Service', he: 'תנאי השימוש', yi: 'באַדינגונגען פון ניצן', fr: 'Conditions d’utilisation', ru: 'Условия использования', es: 'Términos del servicio' },
  showPw: { en: 'Show password', he: 'הצגה של הסיסמה', yi: 'ווייזן דעם פּאַסוואָרד', fr: 'Afficher le mot de passe', ru: 'Показать пароль', es: 'Mostrar contraseña' },
  hidePw: { en: 'Hide password', he: 'הסתרה של הסיסמה', yi: 'באַהאַלטן דעם פּאַסוואָרד', fr: 'Masquer le mot de passe', ru: 'Скрыть пароль', es: 'Ocultar contraseña' },
  titleForgot: { en: 'Forgot your password?', he: 'איפוס סיסמה', yi: 'פאַרגעסן דעם פּאַסוואָרד', fr: 'Mot de passe oublié', ru: 'Восстановление пароля', es: 'Recuperar contraseña' },
  titleReset: { en: 'Choose a new password', he: 'בחירת סיסמה חדשה', yi: 'אויסקלויבן אַ נייעם פּאַסוואָרד', fr: 'Choisir un nouveau mot de passe', ru: 'Новый пароль', es: 'Elegir una nueva contraseña' },
  backToAccount: { en: 'Back to My Account', he: 'חזרה לחשבון שלי', yi: 'צוריק צו מיין קאָנטע', fr: 'Retour à mon compte', ru: 'Назад в мой аккаунт', es: 'Volver a mi cuenta' },
  titleNeeded: { en: 'Enter a name first.', he: 'הקלידו תחילה שם.', yi: 'שרייבט צוערשט אַ נאָמען.', fr: 'Saisissez d’abord un nom.', ru: 'Сначала введите название.', es: 'Escriba primero un nombre.' },
  linkManual: { en: 'The link is ready, but this browser did not copy it. Copy it from the box below the tour.', he: 'הקישור מוכן, אך הדפדפן לא העתיק אותו. העתיקו אותו מן התיבה שמתחת לסיור.', yi: 'דער לינק איז גרייט, אָבער דער בראַוזער האָט אים ניט קאָפּירט. קאָפּירט אים פונעם קעסטל אונטערן שפּאַציר.', fr: 'Le lien est prêt, mais ce navigateur ne l’a pas copié. Copiez-le dans le champ sous la visite.', ru: 'Ссылка готова, но браузер её не скопировал. Скопируйте её из поля под экскурсией.', es: 'El enlace está listo, pero este navegador no lo copió. Cópielo del recuadro debajo del recorrido.' },
  linkBox: { en: 'Share link', he: 'קישור לשיתוף', yi: 'שער־לינק', fr: 'Lien de partage', ru: 'Ссылка для обмена', es: 'Enlace para compartir' },
  updated: { en: 'Updated {0}', he: 'עודכן ב־{0}', yi: 'דערהיינטיגט {0}', fr: 'Modifié le {0}', ru: 'Изменено {0}', es: 'Actualizado el {0}' },
  syncedAt: { en: 'Synced. Last sync: {0}', he: 'מסונכרן. סנכרון אחרון: {0}', yi: 'געסינקט. לעצטער סינק: {0}', fr: 'Synchronisé. Dernière synchro : {0}', ru: 'Синхронизировано. Последний раз: {0}', es: 'Sincronizado. Última vez: {0}' },
  syncFailed: { en: 'Not synced. {0}', he: 'לא מסונכרן. {0}', yi: 'ניט געסינקט. {0}', fr: 'Non synchronisé. {0}', ru: 'Не синхронизировано. {0}', es: 'Sin sincronizar. {0}' },
  lastSync: { en: 'Last successful sync: {0}', he: 'סנכרון מוצלח אחרון: {0}', yi: 'לעצטער געלונגענער סינק: {0}', fr: 'Dernière synchro réussie : {0}', ru: 'Последняя успешная синхронизация: {0}', es: 'Última sincronización correcta: {0}' },
  neverSynced: { en: 'Not synced yet.', he: 'טרם סונכרן.', yi: 'נאָך ניט געסינקט.', fr: 'Pas encore synchronisé.', ru: 'Ещё не синхронизировано.', es: 'Aún sin sincronizar.' },
  syncWaiting: { en: 'Sync is waiting for your answer to the question above.', he: 'הסנכרון ממתין לתשובתכם לשאלה שלמעלה.', yi: 'דער סינק וואַרט אויף אייער ענטפער צו דער פראַגע אויבן.', fr: 'La synchro attend votre réponse à la question ci-dessus.', ru: 'Синхронизация ждёт ответа на вопрос выше.', es: 'La sincronización espera su respuesta a la pregunta de arriba.' },
  clearPassport: { en: 'When I sign out, also remove my learning progress from this device (for a shared computer). It stays in my account.', he: 'ביציאה, להסיר גם את התקדמות הלימוד שלי ממכשיר זה (למחשב משותף). היא תישאר בחשבון שלי.', yi: 'ווען איך גיי אַרויס, אויך אַראָפּנעמען מיין לימוד־פּראָגרעס פון דעם מכשיר (פאַר אַ בשותפותדיגן קאָמפּיוטער). עס בלייבט אין מיין קאָנטע.', fr: 'À la déconnexion, retirer aussi mes progrès de cet appareil (ordinateur partagé). Ils restent dans mon compte.', ru: 'При выходе также убрать мои успехи с этого устройства (для общего компьютера). В аккаунте они останутся.', es: 'Al salir, quitar también mi progreso de este dispositivo (para un equipo compartido). Se conserva en mi cuenta.' },
  signedOutOk: { en: 'You are signed out on this device.', he: 'יצאתם מן החשבון במכשיר זה.', yi: 'איר זענט אַרויס פון דער קאָנטע אויף דעם מכשיר.', fr: 'Vous êtes déconnecté sur cet appareil.', ru: 'Вы вышли из аккаунта на этом устройстве.', es: 'Ha cerrado la sesión en este dispositivo.' },
  stillSignedIn: { en: 'You are still signed in on this device. {0}', he: 'עדיין לא יצאתם מן החשבון במכשיר זה. {0}', yi: 'איר זענט נאָך אַלץ אַריין אין קאָנטע אויף דעם מכשיר. {0}', fr: 'Vous êtes toujours connecté sur cet appareil. {0}', ru: 'Вы всё ещё в аккаунте на этом устройстве. {0}', es: 'Sigue con la sesión iniciada en este dispositivo. {0}' },
} as const;

type WordKey = keyof typeof WORDS;
const fmt = (tpl: string, ...args: (string | number)[]): string =>
  tpl.replace(/\{(\d)\}/g, (_, i: string) => String(args[Number(i)] ?? ''));

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, unknown> = {},
  ...kids: (Node | string | null | false | undefined)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = String(v);
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'value') (node as unknown as HTMLInputElement).value = String(v);
    else node.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids) {
    if (kid !== null && kid !== undefined && kid !== false) node.append(kid);
  }
  return node;
}

/** `DELETE` or the word shown in any of the six languages, in upper or lower case. */
export function isDeleteWord(text: string): boolean {
  const typed = text.trim().toLocaleUpperCase();
  return Object.values(WORDS.deleteWord).some((w) => w.toLocaleUpperCase() === typed);
}

/** Which field an error belongs to, by the start of the error code. */
type FieldMap = Readonly<Record<string, string>>;

const PASSWORD_CHANGE_FIELDS: FieldMap = {
  invalid_credentials: 'acct-current-password',
  invalid_current_password: 'acct-current-password',
  password_: 'acct-new-password',
};

interface FieldSpec {
  readonly id: string;
  readonly label: string;
  readonly input: HTMLInputElement | HTMLTextAreaElement;
  readonly hint?: string;
}

/** The parts of the account that a tab draws. Sync progress is left out: it updates one line in place. */
function drawnState(snap: AccountSnapshot): string {
  return JSON.stringify({ ...snap, syncStatus: null, syncError: null, lastSyncedAt: null });
}

export function createAccountModal(
  container: HTMLElement,
  callbacks: AccountModalCallbacks,
  initialLang: Lang = 'en',
): AccountModalController {
  let lang: Lang = initialLang;
  let isOpen = false;
  let tab: AccountModalTab = 'tours';
  let authMode: AccountAuthMode = 'login';
  let resetToken = '';
  let disposed = false;
  let returnFocus: HTMLElement | null = null;
  let busy = false;
  let popupLifetime = new AbortController();
  let pendingCurrentPw = '';
  let typedEmail = '';
  /** Name of the screen in `body`. Typed text and focus are carried over only while it stays the same. */
  let screen = '';
  let drawn = '';
  /** The open question ("delete this?", "share this?") and the button that asked it. */
  let question: { key: string; from: string; sharedAs?: string } | null = null;
  /** A link the browser would not copy, shown under its tour. */
  let manualLink: { tourId: string; url: string } | null = null;

  const t = (key: WordKey, ...args: (string | number)[]): string => fmt(WORDS[key][lang], ...args);
  const errorText = (code: string | null | undefined): string => accountErrorText(code, lang);

  const backdrop = el('div', {
    class: 'acct-modal',
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'acct-modal-title',
    tabindex: '-1',
  });
  backdrop.hidden = true;
  backdrop.inert = true;
  const dialog = el('div', { class: 'acct-dialog' });
  const head = el('header', { class: 'acct-head' });
  const tabsEl = el('div', { class: 'acct-tabs', role: 'tablist' });
  // Both regions stay in the page for good, outside the scrolling part, so a message is always in view and always announced.
  const alertEl = el('p', { class: 'acct-banner acct-message', 'data-kind': 'error', id: 'acct-error', role: 'alert' });
  const statusEl = el('p', { class: 'acct-banner acct-message', 'data-kind': 'ok', id: 'acct-status', role: 'status' });
  const body = el('div', { class: 'acct-body', id: 'acct-panel' });
  const waitingText = el('span', { role: 'status', 'aria-live': 'polite' });
  const cancelPopup = el('button', { type: 'button', class: 'acct-btn', id: 'acct-google-cancel', onclick: cancelGooglePopup });
  const waiting = el('div', { class: 'acct-google-wait', hidden: true }, waitingText, cancelPopup);
  const showWaiting = (pending: boolean): void => {
    const form = byId('acct-google-form');
    if (pending && form?.contains(document.activeElement)) byId('acct-google-link')?.focus({ preventScroll: true });
    if (form) form.hidden = pending;
    waiting.hidden = !pending;
    waitingText.textContent = pending ? t('googleWaiting') : '';
    cancelPopup.textContent = t('cancel');
    if (!pending && document.activeElement === cancelPopup) (byId('acct-google') ?? byId('acct-google-confirm'))?.focus();
  };
  dialog.append(head, tabsEl, alertEl, statusEl, waiting, body);
  backdrop.append(dialog);
  container.append(backdrop);

  const byId = <T extends HTMLElement = HTMLElement>(id: string): T | null =>
    (id ? backdrop.querySelector<T>(`#${CSS.escape(id)}`) : null);

  // ---- Messages -------------------------------------------------------------

  const describedBy = (node: HTMLElement, id: string, on: boolean): void => {
    const ids = new Set((node.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean));
    if (on) ids.add(id); else ids.delete(id);
    if (ids.size > 0) node.setAttribute('aria-describedby', [...ids].join(' '));
    else node.removeAttribute('aria-describedby');
  };

  const clearInvalid = (): void => {
    for (const node of body.querySelectorAll<HTMLElement>('[aria-invalid]')) {
      node.removeAttribute('aria-invalid');
      describedBy(node, 'acct-error', false);
    }
  };

  const clearMessages = (): void => {
    alertEl.textContent = '';
    statusEl.textContent = '';
    clearInvalid();
  };

  /** Show an error next to the form, without redrawing it. `fieldId` is the field to correct, if there is one. */
  const setError = (text: string, fieldId = ''): void => {
    statusEl.textContent = '';
    clearInvalid();
    alertEl.textContent = text;
    const field = byId(fieldId);
    if (!field) return;
    field.setAttribute('aria-invalid', 'true');
    describedBy(field, 'acct-error', true);
    scrollIntoContainer(field, body, { block: 'nearest', pad: 14 });
    field.focus({ preventScroll: true });
  };

  const setOk = (text: string): void => {
    clearInvalid();
    alertEl.textContent = '';
    statusEl.textContent = text;
  };

  const failWith = (code: string, fields: FieldMap = {}): void => {
    const prefix = Object.keys(fields).find((p) => code.startsWith(p));
    setError(errorText(code), prefix ? fields[prefix] : '');
  };

  /** One request at a time. A second press while the first is running does nothing. */
  const run = async (work: () => Promise<void>): Promise<void> => {
    if (busy) { if (!waiting.hidden) focusGooglePopup(); return; }
    busy = true;
    dialog.dataset.busy = 'true';
    clearMessages();
    try {
      await work();
    } finally {
      busy = false;
      delete dialog.dataset.busy;
    }
  };

  // ---- Fields ---------------------------------------------------------------

  const field = ({ id, label, input, hint }: FieldSpec, wrap?: HTMLElement): HTMLElement => {
    input.id = id;
    input.classList.add(input instanceof HTMLTextAreaElement ? 'acct-textarea' : 'acct-input');
    if (hint) describedBy(input, `${id}-hint`, true);
    return el('div', { class: 'acct-field' },
      el('label', { for: id }, label),
      wrap ?? input,
      hint ? el('p', { class: 'acct-hint', id: `${id}-hint` }, hint) : null);
  };

  const passwordField = (id: string, label: string, autocomplete: string, opts: { hint?: string; value?: string } = {}): HTMLElement => {
    const input = el('input', { type: 'password', maxlength: 128, autocomplete, required: true, dir: 'ltr', value: opts.value ?? '' });
    const toggle = el('button', {
      type: 'button',
      class: 'acct-btn',
      id: `${id}-toggle`,
      'aria-controls': id,
      'aria-label': t('showPw'),
      onclick: () => showPassword(id, input.type === 'password'),
    }, t('show'));
    return field({ id, label, input, ...(opts.hint ? { hint: opts.hint } : {}) }, el('div', { class: 'acct-pw-row' }, input, toggle));
  };

  /** Changes the field in place: the typed password and the caret stay. */
  const showPassword = (id: string, visible: boolean): void => {
    const input = byId<HTMLInputElement>(id);
    const toggle = byId(`${id}-toggle`);
    if (!input || !toggle) return;
    input.type = visible ? 'text' : 'password';
    toggle.textContent = visible ? t('hide') : t('show');
    toggle.setAttribute('aria-label', visible ? t('hidePw') : t('showPw'));
  };

  const valueOf = (id: string): string => byId<HTMLInputElement | HTMLTextAreaElement>(id)?.value ?? '';
  /**
   * Text typed in a note or a title and not saved yet, by field id. It outlives a change of tab and closing the window,
   * until it is saved or someone else signs in. Passwords are never kept here.
   */
  const noteDrafts = new Map<string, string>();
  let draftsOwner = '';
  const KEEPS_DRAFT = /^acct-(?:source-note-.+|view-title|view-note|preset-name|preset-note)$/;
  const forgetDrafts = (): void => {
    noteDrafts.clear();
    draftsOwner = '';
  };
  /** Say under a field that the text brought back to it is not in the account. */
  const markUnsaved = (node: HTMLElement): void => {
    const id = `${node.id}-unsaved`;
    if (byId(id)) return;
    node.closest('.acct-field')?.append(el('p', { class: 'acct-hint', id }, t('unsavedText')));
    describedBy(node, id, true);
  };

  /** The text is saved: from now on the field shows what the account holds. */
  const settle = (...ids: string[]): void => {
    for (const id of ids) {
      noteDrafts.delete(id);
      const node = byId(id);
      if (!node) continue;
      delete node.dataset.dirty;
      byId(`${id}-unsaved`)?.remove();
      describedBy(node, `${id}-unsaved`, false);
    }
  };
  const empty = (...ids: string[]): void => {
    settle(...ids);
    for (const id of ids) {
      const input = byId<HTMLInputElement>(id);
      if (input) input.value = '';
    }
  };

  body.addEventListener('input', (ev) => {
    const node = ev.target;
    if (!(node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement)) return;
    node.dataset.dirty = 'true';
    if (node.id === 'acct-email') typedEmail = node.value;
    if (KEEPS_DRAFT.test(node.id)) {
      // An empty note is an edit too. An empty title or a new note is just an empty form.
      if (node.value || node instanceof HTMLTextAreaElement) noteDrafts.set(node.id, node.value);
      else noteDrafts.delete(node.id);
    }
    if (node.hasAttribute('aria-invalid')) {
      node.removeAttribute('aria-invalid');
      describedBy(node, 'acct-error', false);
    }
  });

  // ---- Drawing --------------------------------------------------------------

  interface TypedField {
    readonly id: string;
    readonly value: string;
    readonly checked: boolean;
    readonly shown: boolean;
  }

  const typedFields = (): TypedField[] =>
    [...body.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-dirty][id]')].map((node) => ({
      id: node.id,
      value: node.value,
      checked: node instanceof HTMLInputElement && node.checked,
      shown: node instanceof HTMLInputElement && node.type === 'text' && byId(`${node.id}-toggle`) !== null,
    }));

  const restoreFields = (fields: readonly TypedField[]): void => {
    for (const f of fields) {
      const node = byId<HTMLInputElement | HTMLTextAreaElement>(f.id);
      if (!node) continue;
      node.dataset.dirty = 'true';
      if (node instanceof HTMLInputElement && node.type === 'checkbox') node.checked = f.checked;
      else node.value = f.value;
      if (f.shown) showPassword(f.id, true);
    }
  };

  const restoreDrafts = (): void => {
    for (const [id, value] of noteDrafts) {
      const node = byId<HTMLInputElement | HTMLTextAreaElement>(id);
      if (!node) continue;
      node.value = value;
      node.dataset.dirty = 'true';
      markUnsaved(node);
    }
  };

  /** Draw a screen. Unsaved text and scroll position survive when it is the same screen as before; notes always do. */
  const draw = (nextScreen: string, build: () => Node[]): void => {
    const same = nextScreen === screen;
    const typed = same ? typedFields() : [];
    const scroll = same ? body.scrollTop : 0;
    screen = nextScreen;
    body.replaceChildren(...build());
    if (nextScreen.startsWith('tab-')) restoreDrafts();
    restoreFields(typed);
    body.scrollTop = scroll;
  };

  /** Remember where the focus is. The returned function puts it, and the caret, back after a redraw; if the control is gone, on the heading. */
  const keepFocus = (): (() => void) => {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active === backdrop || !backdrop.contains(active)) return () => { /* nothing to put back */ };
    const caret = (active instanceof HTMLInputElement && /^(?:text|password)$/.test(active.type)) || active instanceof HTMLTextAreaElement
      ? [active.selectionStart, active.selectionEnd] as const
      : null;
    return () => {
      if (active.isConnected) return;
      const target = byId(active.id) ?? byId('acct-modal-title');
      if (target && body.contains(target)) scrollIntoContainer(target, body, { block: 'nearest', pad: 14 });
      target?.focus({ preventScroll: true });
      if (caret && target?.id === active.id && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
        target.setSelectionRange(caret[0], caret[1]);
      }
    };
  };

  const go = (change: () => void): void => {
    change();
    question = null;
    manualLink = null;
    clearMessages();
    render();
  };

  const drawHead = (title: string, opts: { kicker: string; avatar?: string; subline?: string }): void => {
    head.replaceChildren(
      el('div', { class: 'acct-head-main' },
        opts.avatar ? el('div', { class: 'acct-avatar', 'aria-hidden': 'true' }, opts.avatar) : null,
        el('div', { class: 'acct-head-text' },
          el('p', { class: 'acct-kicker' }, opts.kicker),
          el('h2', { id: 'acct-modal-title', tabindex: '-1' }, title),
          opts.subline ? el('p', { class: 'acct-subline', dir: 'ltr' }, opts.subline) : null)),
      el('button', { type: 'button', class: 'acct-close', id: 'acct-close', 'aria-label': t('close'), onclick: close }, '×'),
    );
  };

  /** Inline yes/no question. Escape or Cancel closes only the question and returns to the button that asked it. */
  const questionBar = (opts: { text: string; hint?: string; yes: string; danger?: boolean; onYes: () => Promise<void> }): HTMLElement =>
    el('div', { class: 'acct-confirm', role: 'group', 'aria-labelledby': 'acct-question' },
      el('p', { class: 'acct-confirm-text', id: 'acct-question' }, opts.text),
      opts.hint ? el('p', { class: 'acct-hint' }, opts.hint) : null,
      el('div', { class: 'acct-row' },
        el('button', {
          type: 'button',
          id: 'acct-question-yes',
          class: opts.danger ? 'acct-btn acct-btn-danger' : 'acct-btn acct-btn-primary',
          onclick: () => { void run(opts.onYes); },
        }, opts.yes),
        el('button', { type: 'button', id: 'acct-question-no', class: 'acct-btn', onclick: () => cancelQuestion() }, t('cancel'))));

  const ask = (key: string, from: string, sharedAs?: string): void => {
    question = { key, from, ...(sharedAs ? { sharedAs } : {}) };
    clearMessages();
    render();
    const first = byId('acct-google-password') ?? byId('acct-question-no');
    scrollIntoContainer(first, body, { block: 'nearest', pad: 14 });
    first?.focus({ preventScroll: true });
  };

  const cancelQuestion = (): void => {
    const from = question?.from ?? '';
    question = null;
    render();
    const back = byId(from) ?? byId('acct-modal-title');
    scrollIntoContainer(back, body, { block: 'nearest', pad: 14 });
    back?.focus({ preventScroll: true });
  };

  const deleteQuestion = (key: string, title: string, remove: () => Promise<{ ok: boolean; error?: string }>): HTMLElement | null =>
    question?.key === key
      ? questionBar({
        // Isolated, so that an English title does not disturb the punctuation of a Hebrew question.
        text: t('deletePrompt', `\u2068${title}\u2069`),
        yes: t('del'),
        danger: true,
        onYes: async () => {
          const res = await remove();
          if (!res.ok && res.error !== 'not_found') {
            setError(errorText(res.error));
            return;
          }
          question = null;
          if (!res.ok) await refreshAccountData(false);
          render();
          setOk(t('deletedOk'));
        },
      })
      : null;

  /** The item a question was about can disappear in a refresh. */
  const dropStaleQuestion = (snap: AccountSnapshot): void => {
    if (!question) return;
    if (question.key.startsWith('google-')) {
      if (!snap.providers.google || !snap.hasPassword || question.key !== (snap.user?.hasGoogle ? 'google-unlink' : 'google-link')) question = null;
      return;
    }
    const id = question.key.slice(question.key.indexOf(':') + 1);
    if (![...snap.tours, ...snap.bookmarks, ...snap.presets].some((item) => item.id === id)) question = null;
  };

  const legalLinks = (): HTMLElement =>
    el('p', { class: 'acct-legal' },
      el('a', { href: '/privacy', target: '_blank', rel: 'noopener' }, t('privacyPolicy')),
      el('a', { href: '/terms', target: '_blank', rel: 'noopener' }, t('terms')));

  // ---- Closing and keys -----------------------------------------------------

  const close = (): void => {
    if (!isOpen) return;
    popupLifetime.abort();
    isOpen = false;
    backdrop.hidden = true;
    backdrop.inert = true;
    question = null;
    manualLink = null;
    clearMessages();
    // Do not keep typed passwords in a closed window.
    body.replaceChildren();
    screen = '';
    typedEmail = '';
    pendingCurrentPw = '';
    // A press with the mouse leaves the focus nowhere, so there may be no opener to go back to.
    const opener = [returnFocus, document.querySelector<HTMLElement>('.hud-account-btn')]
      .find((n) => n && n.isConnected && n !== document.body && n.getClientRects().length > 0 && !n.closest('[hidden], [inert]'));
    opener?.focus({ preventScroll: true });
    returnFocus = null;
    callbacks.onClose?.();
  };

  const TABS: readonly [AccountModalTab, WordKey][] = [
    ['tours', 'tabTours'],
    ['views', 'tabViews'],
    ['presets', 'tabPresets'],
    ['account', 'tabAccount'],
  ];

  /** Arrow keys follow the reading direction, as the tabs do. */
  const tabForKey = (key: string): AccountModalTab | null => {
    const at = TABS.findIndex(([id]) => id === tab);
    const step = isRtlLang(lang) ? -1 : 1;
    const next = key === 'ArrowRight' ? at + step
      : key === 'ArrowLeft' ? at - step
        : key === 'Home' ? 0
          : key === 'End' ? TABS.length - 1
            : null;
    return next === null ? null : TABS[(next + TABS.length) % TABS.length]![0];
  };

  const selectTab = (next: AccountModalTab): void => {
    go(() => { tab = next; });
    byId(`acct-tab-${next}`)?.focus({ preventScroll: true });
  };

  const onKey = (ev: KeyboardEvent): void => {
    if (!isOpen || ev.defaultPrevented || topDialog() !== backdrop) return;
    ev.stopPropagation();
    if (ev.key === 'Escape') {
      ev.preventDefault();
      if (!waiting.hidden) cancelGooglePopup();
      else if (question) cancelQuestion();
      else close();
      return;
    }
    if (ev.target instanceof HTMLElement && ev.target.getAttribute('role') === 'tab' && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
      const next = tabForKey(ev.key);
      if (next) {
        ev.preventDefault();
        selectTab(next);
        return;
      }
    }
    if (ev.key === 'Tab') {
      const items = [...backdrop.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]',
      )].filter((n) => n.tabIndex >= 0 && n.getClientRects().length > 0);
      const first = items[0];
      const last = items.at(-1);
      const active = document.activeElement;
      if (!backdrop.contains(active) || active === backdrop || active === (ev.shiftKey ? first : last)) {
        ev.preventDefault();
        const next = ev.shiftKey ? last : first;
        if (next && body.contains(next)) scrollIntoContainer(next, body, { block: 'nearest', pad: 14 });
        next?.focus({ preventScroll: true });
      }
    }
  };
  document.addEventListener('keydown', onKey, true);
  backdrop.addEventListener('pointerdown', (ev) => {
    if (ev.target === backdrop) close();
  });

  // ---- Signed out, and password screens -------------------------------------

  const drawForcedPassword = (): void => {
    drawHead(t('changePwHeading'), { kicker: t('kicker') });
    draw('force-password', () => [
      el('form', {
        class: 'acct-form',
        onsubmit: (ev: Event) => {
          ev.preventDefault();
          void run(async () => {
            const next = valueOf('acct-new-password');
            if (next !== valueOf('acct-confirm-password')) { setError(t('errPwMismatch'), 'acct-confirm-password'); return; }
            const res = await changePassword(valueOf('acct-current-password'), next);
            if (!res.ok) { failWith(res.error, PASSWORD_CHANGE_FIELDS); return; }
            pendingCurrentPw = '';
            setOk(t('pwUpdated'));
          });
        },
      },
      passwordField('acct-current-password', t('currentPassword'), 'current-password', { value: pendingCurrentPw }),
      passwordField('acct-new-password', t('newPassword'), 'new-password', { hint: t('pwHint') }),
      passwordField('acct-confirm-password', t('confirmPassword'), 'new-password'),
      el('button', { type: 'submit', id: 'acct-submit', class: 'acct-btn acct-btn-primary' }, t('updatePw'))),
    ]);
  };

  const drawReset = (snap: AccountSnapshot): void => {
    drawHead(t('titleReset'), { kicker: t('kicker') });
    const signedIn = snap.status === 'signed_in';
    draw('reset', () => [
      el('form', {
        class: 'acct-form',
        onsubmit: (ev: Event) => {
          ev.preventDefault();
          void run(async () => {
            const next = valueOf('acct-new-password');
            if (next !== valueOf('acct-confirm-password')) { setError(t('errPwMismatch'), 'acct-confirm-password'); return; }
            const res = await resetPasswordWithToken(resetToken, next);
            if (!res.ok) { failWith(res.error, { password_: 'acct-new-password' }); return; }
            callbacks.onToast(t('pwUpdated'));
            go(() => { resetToken = ''; authMode = 'login'; });
            setOk(t('pwUpdated'));
          });
        },
      },
      passwordField('acct-new-password', t('newPassword'), 'new-password', { hint: t('pwHint') }),
      passwordField('acct-confirm-password', t('confirmPassword'), 'new-password'),
      el('button', { type: 'submit', id: 'acct-submit', class: 'acct-btn acct-btn-primary' }, t('resetSubmit')),
      el('div', { class: 'acct-row' },
        el('button', { type: 'button', id: 'acct-back', class: 'acct-btn-link', onclick: () => go(() => { resetToken = ''; authMode = 'login'; }) },
          signedIn ? t('backToAccount') : t('backToSignIn')),
        !signedIn && snap.emailConfigured
          ? el('button', { type: 'button', id: 'acct-forgot', class: 'acct-btn-link', onclick: () => go(() => { resetToken = ''; authMode = 'forgot'; }) }, t('sendReset'))
          : null)),
    ]);
  };

  const drawForgot = (): void => {
    drawHead(t('titleForgot'), { kicker: t('kicker') });
    draw('forgot', () => [
      el('form', {
        class: 'acct-form',
        onsubmit: (ev: Event) => {
          ev.preventDefault();
          void run(async () => {
            const res = await requestPasswordReset(valueOf('acct-email').trim(), '/');
            if (!res.ok) { failWith(res.error, { invalid_email: 'acct-email' }); return; }
            setOk(t('resetSent'));
          });
        },
      },
      emailField(),
      el('button', { type: 'submit', id: 'acct-submit', class: 'acct-btn acct-btn-primary' }, t('sendReset')),
      el('button', { type: 'button', id: 'acct-back', class: 'acct-btn-link', onclick: () => go(() => { authMode = 'login'; }) }, t('backToSignIn'))),
    ]);
  };

  const emailField = (): HTMLElement => field({
    id: 'acct-email',
    label: t('email'),
    input: el('input', { type: 'email', dir: 'ltr', maxlength: 254, autocomplete: 'email', required: true, value: typedEmail }),
  });

  /** Accounts are switched off here, or the server did not answer. Everything else in the app still works. */
  const drawUnavailable = (snap: AccountSnapshot): void => {
    drawHead(t('titleSignedOut'), { kicker: t('kicker') });
    const loading = snap.status === 'loading';
    draw(loading ? 'loading' : 'unavailable', () => [
      el('p', { class: 'acct-empty' }, loading ? t('loading') : errorText('auth_not_configured')),
      loading ? el('span', { hidden: true }) : el('div', { class: 'acct-row' },
        el('button', {
          type: 'button',
          id: 'acct-retry',
          class: 'acct-btn',
          onclick: () => {
            void run(async () => {
              const next = await initAccountSession({ loadData: true, applyRemotePrefs: false });
              if (next.status === 'unavailable' || (next.status !== 'signed_in' && !next.authConfigured)) setError(errorText('auth_not_configured'));
            });
          },
        }, t('retry'))),
    ]);
  };

  const signInOrRegister = async (reg: boolean): Promise<void> => {
    const email = valueOf('acct-email').trim();
    const pw = valueOf('acct-password');
    const consent = byId<HTMLInputElement>('acct-email-consent')?.checked ?? false;
    if (reg && pw !== valueOf('acct-confirm-password')) { setError(t('errPwMismatch'), 'acct-confirm-password'); return; }
    if (reg && !consent) { setError(errorText('email_consent_required'), 'acct-email-consent'); return; }
    // Needed if the account must choose a new password: that screen appears before the call below returns.
    pendingCurrentPw = reg ? '' : pw;
    const res = reg
      ? await registerAccount(email, pw, valueOf('acct-name').trim(), consent)
      : await loginAccount(email, pw);
    if (!res.ok) {
      pendingCurrentPw = '';
      failWith(res.error, {
        invalid_email: 'acct-email',
        invalid_name: 'acct-name',
        account_unavailable: 'acct-email',
        email_consent_required: 'acct-email-consent',
        invalid_credentials: 'acct-password',
        password_: 'acct-password',
      });
      return;
    }
    if (!('mustChangePassword' in res && res.mustChangePassword)) pendingCurrentPw = '';
    typedEmail = '';
    if ('verificationEmailSent' in res && res.verificationEmailSent) setOk(t('verifySent'));
  };

  const drawSignIn = (snap: AccountSnapshot): void => {
    const reg = authMode === 'register';
    drawHead(reg ? t('createAccount') : t('titleSignedOut'), { kicker: t('kicker') });
    draw(reg ? 'register' : 'login', () => {
      const kids: Node[] = [];
      // The quickest way in comes first, so that it is in view without scrolling, also on a phone.
      if (snap.providers.google) {
        kids.push(
          createGoogleButton({
            id: 'acct-google',
            lang,
            describedBy: 'acct-google-note',
            signal: popupLifetime.signal,
            run,
            onWaiting: showWaiting,
            onError: (code) => setError(errorText(code)),
            onNative: () => { void run(async () => { if (!(await startNativeGoogleSignIn())) setError(errorText('oauth_failed')); }); },
          }),
          el('p', { class: 'acct-hint', id: 'acct-google-note' }, t('googleConsentNote')),
          legalLinks());
        if (snap.providers.password) kids.push(el('div', { class: 'acct-divider' }, el('span', {}, t('or'))));
      }
      if (snap.providers.password) {
        kids.push(
          el('div', { class: 'acct-auth-tabs', role: 'group', 'aria-labelledby': 'acct-modal-title' },
            el('button', { type: 'button', id: 'acct-mode-login', class: 'acct-auth-tab', 'aria-pressed': String(!reg), onclick: () => go(() => { authMode = 'login'; }) }, t('signIn')),
            el('button', { type: 'button', id: 'acct-mode-register', class: 'acct-auth-tab', 'aria-pressed': String(reg), onclick: () => go(() => { authMode = 'register'; }) }, t('createAccount'))),
          el('form', {
            class: 'acct-form',
            onsubmit: (ev: Event) => {
              ev.preventDefault();
              void run(() => signInOrRegister(reg));
            },
          },
          reg ? field({ id: 'acct-name', label: t('name'), input: el('input', { type: 'text', dir: 'auto', maxlength: 120, autocomplete: 'name' }) }) : null,
          emailField(),
          passwordField('acct-password', t('password'), reg ? 'new-password' : 'current-password', reg ? { hint: t('pwHint') } : {}),
          reg ? passwordField('acct-confirm-password', t('confirmPassword'), 'new-password') : null,
          reg ? el('div', { class: 'acct-consent' },
            el('label', { class: 'acct-check', for: 'acct-email-consent' },
              el('input', { id: 'acct-email-consent', type: 'checkbox' }),
              el('span', {}, t('emailConsentLabel'))),
            legalLinks()) : null,
          el('button', { type: 'submit', id: 'acct-submit', class: 'acct-btn acct-btn-primary' }, reg ? t('createAccount') : t('signIn')),
          !reg && snap.emailConfigured
            ? el('button', { type: 'button', id: 'acct-forgot', class: 'acct-btn-link', onclick: () => go(() => { authMode = 'forgot'; }) }, t('forgotPassword'))
            : null));
      }
      kids.push(el('p', { class: 'acct-hint' }, t('guestNote')));
      return kids;
    });
  };

  // ---- Tours ----------------------------------------------------------------

  const linkBox = (url: string): HTMLElement => {
    const input = el('input', { type: 'text', readonly: true, dir: 'ltr', value: url, onfocus: () => input.select() });
    return field({ id: 'acct-link', label: t('linkBox'), input });
  };

  const copyLink = async (tourId: string, url: string): Promise<void> => {
    if (await copyToClipboard(url, dialog)) {
      manualLink = null;
      render();
      setOk(t('linkCopied'));
      return;
    }
    manualLink = { tourId, url };
    render();
    scrollIntoContainer(byId('acct-link'), body, { block: 'nearest', pad: 14 });
    byId('acct-link')?.focus({ preventScroll: true });
    setOk(t('linkManual'));
  };

  const renderToursTab = (snap: AccountSnapshot): Node[] => {
    const out: Node[] = [
      el('div', { class: 'acct-section-head' },
        el('h3', {}, t('tabTours')),
        el('button', { type: 'button', class: 'acct-btn acct-btn-primary', onclick: () => { close(); callbacks.onCreateTour(); } }, t('newTour'))),
    ];
    if (snap.tours.length === 0) {
      if (!snap.loadError) out.push(el('p', { class: 'acct-empty' }, t('noTours')));
      return out;
    }
    const list = el('div', { class: 'acct-list' });
    for (const tour of snap.tours) {
      const titleText = baseLang(lang) === 'he' && tour.title.he ? tour.title.he : tour.title.en;
      const isUnlisted = tour.visibility === 'unlisted' && Boolean(tour.shareUrl);
      const titleId = `acct-tour-title-${tour.id}`;
      const updated = accountDateText(tour.updatedAt, lang, true);
      const shareId = `acct-tour-share-${tour.id}`;
      const delId = `acct-tour-delete-${tour.id}`;
      const btn = (attrs: Record<string, unknown>, label: string): HTMLElement =>
        el('button', { type: 'button', class: 'acct-btn', 'aria-describedby': titleId, ...attrs }, label);
      list.append(el('article', { class: 'acct-card', 'aria-labelledby': titleId },
        el('div', { class: 'acct-card-head' },
          el('div', {},
            el('h4', { class: 'acct-card-title', id: titleId, dir: 'auto' }, titleText),
            el('p', { class: 'acct-card-meta' }, [stopCountText(tour.stopCount, lang), updated ? t('updated', updated) : ''].filter(Boolean).join(' · '))),
          el('span', { class: 'acct-badge', 'data-kind': isUnlisted ? 'unlisted' : 'private' }, isUnlisted ? t('unlisted') : t('private'))),
        el('div', { class: 'acct-row' },
          btn({ class: 'acct-btn acct-btn-primary', onclick: () => { close(); callbacks.onPlayTour(tour.id); } }, t('play')),
          btn({ onclick: () => { close(); callbacks.onEditTour(tour.id); } }, t('edit')),
          isUnlisted && tour.shareUrl
            ? btn({ id: shareId, onclick: () => { void run(() => copyLink(tour.id, tour.shareUrl!)); } }, t('copyLink'))
            : btn({
              id: shareId,
              onclick: () => {
                void run(async () => {
                  // The tour may carry its own author. Viewers see that name, not the account's.
                  const res = await getMyTour(tour.id);
                  if (!res.ok) { setError(errorText(res.error)); return; }
                  ask(`share:${tour.id}`, shareId, res.tour.lesson.author || snap.user?.name || '');
                });
              },
            }, t('share')),
          isUnlisted
            ? btn({
              id: `acct-tour-private-${tour.id}`,
              onclick: () => {
                void run(async () => {
                  const res = await shareMyTour(tour.id, 'private');
                  if (!res.ok) { setError(errorText(res.error)); return; }
                  manualLink = null;
                  render();
                  setOk(t('linkOff'));
                });
              },
            }, t('makePrivate'))
            : null,
          btn({ id: delId, class: 'acct-btn acct-btn-danger', onclick: () => ask(`del:${tour.id}`, delId) }, t('del'))),
        question?.key === `share:${tour.id}`
          ? questionBar({
            text: question.sharedAs ? `${t('sharePrompt')} ${t('sharedAs', question.sharedAs)}` : t('sharePrompt'),
            ...(question.sharedAs ? { hint: t('sharedAsHint') } : {}),
            yes: t('share'),
            onYes: async () => {
              const res = await shareMyTour(tour.id, 'unlisted');
              if (!res.ok || !res.shareUrl) { setError(errorText(res.ok ? null : res.error)); return; }
              question = null;
              await copyLink(tour.id, res.shareUrl);
            },
          })
          : null,
        deleteQuestion(`del:${tour.id}`, titleText, () => deleteMyTour(tour.id)),
        manualLink?.tourId === tour.id ? linkBox(manualLink.url) : null));
    }
    out.push(list);
    return out;
  };

  // ---- Views and source notes -----------------------------------------------

  const renderViewsTab = (snap: AccountSnapshot): Node[] => {
    const views = snap.bookmarks.filter((b) => b.kind === 'view');
    const sources = snap.bookmarks.filter((b) => b.kind === 'source');

    const out: Node[] = [
      el('div', { class: 'acct-section-head' }, el('h3', {}, t('savedViews'))),
      el('form', {
        class: 'acct-card',
        onsubmit: (ev: Event) => {
          ev.preventDefault();
          void run(async () => {
            const title = valueOf('acct-view-title').trim();
            if (!title) { setError(t('titleNeeded'), 'acct-view-title'); return; }
            const saved = await callbacks.onSaveCurrentView(title, valueOf('acct-view-note').trim());
            if (!saved) { setError(errorText(lastAccountError())); return; }
            empty('acct-view-title', 'acct-view-note');
            setOk(t('savedOk'));
          });
        },
      },
      field({ id: 'acct-view-title', label: t('viewTitlePh'), input: el('input', { type: 'text', dir: 'auto', maxlength: 120, 'aria-required': 'true' }) }),
      field({ id: 'acct-view-note', label: t('notePh'), input: el('input', { type: 'text', dir: 'auto', maxlength: 600 }) }),
      el('div', { class: 'acct-row' },
        el('button', { type: 'submit', id: 'acct-view-save', class: 'acct-btn acct-btn-primary' }, t('saveViewHere')))),
    ];

    if (views.length === 0) {
      if (!snap.loadError) out.push(el('p', { class: 'acct-empty' }, t('noViews')));
    } else {
      const list = el('div', { class: 'acct-list' });
      for (const bm of views) {
        const eraName = bm.eraId && TEMPLE_ERA_MAP[bm.eraId as TempleEraId]
          ? TEMPLE_ERA_MAP[bm.eraId as TempleEraId][baseLang(lang)].name
          : bm.eraId;
        const titleId = `acct-view-title-${bm.id}`;
        const delId = `acct-view-delete-${bm.id}`;
        list.append(el('article', { class: 'acct-card', 'aria-labelledby': titleId },
          el('div', { class: 'acct-card-head' },
            el('div', {},
              el('h4', { class: 'acct-card-title', id: titleId, dir: 'auto' }, bm.title),
              el('p', { class: 'acct-card-meta' }, [eraName, bm.note].filter(Boolean).join(' · ')))),
          el('div', { class: 'acct-row' },
            el('button', { type: 'button', class: 'acct-btn acct-btn-primary', 'aria-describedby': titleId, onclick: () => { close(); callbacks.onOpenView(bm); } }, t('openView')),
            el('button', { type: 'button', class: 'acct-btn', 'aria-describedby': titleId, onclick: () => { close(); callbacks.onAddViewToTour(bm); } }, t('addToTour')),
            el('button', { type: 'button', id: delId, class: 'acct-btn acct-btn-danger', 'aria-describedby': titleId, onclick: () => ask(`del:${bm.id}`, delId) }, t('del'))),
          deleteQuestion(`del:${bm.id}`, bm.title, () => deleteBookmark(bm.id))));
      }
      out.push(list);
    }

    out.push(el('div', { class: 'acct-section-head' }, el('h3', {}, t('sourceNotes'))));
    if (sources.length === 0) {
      if (!snap.loadError) out.push(el('p', { class: 'acct-empty' }, t('noSources')));
    } else {
      const list = el('div', { class: 'acct-list' });
      for (const bm of sources) {
        const titleId = `acct-source-title-${bm.id}`;
        const noteId = `acct-source-note-${bm.id}`;
        const delId = `acct-source-delete-${bm.id}`;
        list.append(el('article', { class: 'acct-card', 'aria-labelledby': titleId },
          el('h4', { class: 'acct-card-title', id: titleId, dir: 'auto' }, bm.title),
          field({ id: noteId, label: t('notePh'), input: el('textarea', { maxlength: 2000, dir: 'auto', 'aria-describedby': titleId }, bm.note) }),
          el('div', { class: 'acct-row' },
            el('button', { type: 'button', class: 'acct-btn acct-btn-primary', 'aria-describedby': titleId, onclick: () => { close(); callbacks.onOpenSource(bm.sourceId); } }, t('openSource')),
            el('button', {
              type: 'button',
              id: `acct-source-save-${bm.id}`,
              class: 'acct-btn',
              'aria-describedby': titleId,
              onclick: () => {
                void run(async () => {
                  const sent = valueOf(noteId);
                  const res = await updateBookmark(bm.id, { note: sent });
                  if (!res.ok) { failWith(res.error, { payload_too_large: noteId, content_rejected: noteId }); return; }
                  // Text typed while the request was running is not in the account yet.
                  if ((noteDrafts.get(noteId) ?? sent) === sent) settle(noteId);
                  setOk(t('savedOk'));
                });
              },
            }, t('save')),
            el('button', { type: 'button', id: delId, class: 'acct-btn acct-btn-danger', 'aria-describedby': titleId, onclick: () => ask(`del:${bm.id}`, delId) }, t('del'))),
          deleteQuestion(`del:${bm.id}`, bm.title, () => deleteBookmark(bm.id))));
      }
      out.push(list);
    }
    return out;
  };

  // ---- Shittah presets ------------------------------------------------------

  const renderPresetsTab = (snap: AccountSnapshot): Node[] => {
    const out: Node[] = [
      el('div', { class: 'acct-section-head' }, el('h3', {}, t('tabPresets'))),
      el('form', {
        class: 'acct-card',
        onsubmit: (ev: Event) => {
          ev.preventDefault();
          void run(async () => {
            const name = valueOf('acct-preset-name').trim();
            if (!name) { setError(t('titleNeeded'), 'acct-preset-name'); return; }
            const res = await saveShittahPreset({
              name,
              note: valueOf('acct-preset-note').trim(),
              options: callbacks.getCurrentShittahOptions(),
            });
            if (!res.ok) { failWith(res.error, { invalid_name: 'acct-preset-name' }); return; }
            empty('acct-preset-name', 'acct-preset-note');
            setOk(t('savedOk'));
          });
        },
      },
      field({ id: 'acct-preset-name', label: t('presetNamePh'), input: el('input', { type: 'text', dir: 'auto', maxlength: 80, 'aria-required': 'true' }) }),
      field({ id: 'acct-preset-note', label: t('notePh'), input: el('input', { type: 'text', dir: 'auto', maxlength: 300 }) }),
      el('div', { class: 'acct-row' },
        el('button', { type: 'submit', id: 'acct-preset-save', class: 'acct-btn acct-btn-primary' }, t('saveShittah')))),
    ];

    if (snap.presets.length === 0) {
      if (!snap.loadError) out.push(el('p', { class: 'acct-empty' }, t('noPresets')));
      return out;
    }
    const list = el('div', { class: 'acct-list' });
    for (const preset of snap.presets) {
      const titleId = `acct-preset-title-${preset.id}`;
      const delId = `acct-preset-delete-${preset.id}`;
      list.append(el('article', { class: 'acct-card', 'aria-labelledby': titleId },
        el('h4', { class: 'acct-card-title', id: titleId, dir: 'auto' }, preset.name),
        preset.note ? el('p', { class: 'acct-card-meta', dir: 'auto' }, preset.note) : null,
        el('div', { class: 'acct-row' },
          el('button', { type: 'button', class: 'acct-btn acct-btn-primary', 'aria-describedby': titleId, onclick: () => { close(); callbacks.onApplyPreset(preset); } }, t('apply')),
          el('button', { type: 'button', id: delId, class: 'acct-btn acct-btn-danger', 'aria-describedby': titleId, onclick: () => ask(`del:${preset.id}`, delId) }, t('del'))),
        deleteQuestion(`del:${preset.id}`, preset.name, () => deleteShittahPreset(preset.id))));
    }
    out.push(list);
    return out;
  };

  // ---- Account and sync -----------------------------------------------------

  const syncText = (snap: AccountSnapshot): string => {
    if (snap.passportMerge) return t('syncWaiting');
    const last = accountDateText(snap.lastSyncedAt, lang);
    if (snap.syncStatus === 'syncing') return t('syncing');
    if (snap.syncStatus === 'error') {
      return `${t('syncFailed', errorText(snap.syncError))} ${last ? t('lastSync', last) : t('neverSynced')}`;
    }
    return last ? t('syncedAt', last) : t('neverSynced');
  };

  /** Sync progress changes often. Update its line only, so that an open form is never touched. */
  const updateSync = (snap: AccountSnapshot): void => {
    const line = byId('acct-sync-line');
    const button = byId<HTMLButtonElement>('acct-sync-now');
    if (!line || !button) return;
    line.textContent = syncText(snap);
    line.dataset.kind = snap.syncStatus;
    button.textContent = snap.syncStatus === 'error' ? t('retry') : t('syncNow');
    button.hidden = snap.passportMerge !== null;
  };

  const syncNow = async (): Promise<void> => {
    if (await syncPassportNow()) await refreshAccountData(false);
    const snap = getAccountSnapshot();
    if (snap.syncStatus === 'error') setError(t('syncFailed', errorText(snap.syncError)));
    else if (!snap.passportMerge) setOk(t('synced'));
  };

  const signOut = async (allSessions: boolean): Promise<void> => {
    const clearPassport = byId<HTMLInputElement>('acct-clear-passport')?.checked ?? false;
    const res = await logoutAccount(allSessions, { clearPassport });
    if (!res.ok) { setError(t('stillSignedIn', errorText(res.error))); return; }
    forgetDrafts();
    go(() => { authMode = 'login'; tab = 'tours'; });
    setOk(t('signedOutOk'));
  };

  const changeGoogle = async (unlink: boolean): Promise<void> => {
    const { signal } = popupLifetime;
    const currentPassword = valueOf('acct-google-password');
    const pending = unlink ? unlinkGoogle(currentPassword) : startWebGooglePopup({ mode: 'link', currentPassword, signal, lang });
    empty('acct-google-password');
    if (!unlink) showWaiting(true);
    const result = await pending;
    if (!unlink) showWaiting(false);
    if (signal.aborted) return;
    if (result.fallback && result.redirect) {
      window.location.assign(result.redirect);
    } else if (result.ok) {
      question = null;
      const message = t(unlink ? 'googleUnlinked' : 'googleLinked');
      setOk(message);
      callbacks.onToast(message);
      if (document.activeElement === byId('acct-modal-title')) byId('acct-google-link')?.focus();
    } else if (result.error !== 'oauth_cancelled') {
      failWith(result.error ?? 'oauth_failed', { invalid_current_password: 'acct-google-password' });
    }
  };

  const googleControls = (snap: AccountSnapshot): HTMLElement => {
    const linked = Boolean(snap.user?.hasGoogle);
    const action = t(linked ? 'unlinkGoogle' : 'linkGoogle');
    const id = linked ? 'acct-google-unlink' : 'acct-google-link';
    const confirm = () => {
      if (focusGooglePopup() || busy) return;
      if (!linked && isNativeApp()) { setOk(t('linkOnWeb')); return; }
      ask(linked ? 'google-unlink' : 'google-link', id);
    };
    return el('div', { class: 'acct-google-access' },
      linked ? el('div', { class: 'acct-row' },
        el('span', { id: 'acct-google-link', class: 'acct-badge', 'data-kind': 'verified', tabindex: '-1' }, t('googleConnected')),
        el('button', { type: 'button', id, class: 'acct-btn', disabled: !snap.hasPassword, onclick: confirm }, action))
        : el('button', { type: 'button', id, class: 'acct-btn-google', onclick: confirm }, googleMark(), el('span', {}, action)),
      !snap.hasPassword && el('p', { class: 'acct-hint' }, t('keepGoogle')),
      question?.from === id && el('form', {
        id: 'acct-google-form', class: 'acct-confirm', 'aria-label': action, hidden: !waiting.hidden,
        onsubmit: (ev: Event) => {
          ev.preventDefault();
          void run(() => changeGoogle(linked));
        },
      },
      passwordField('acct-google-password', t('currentPassword'), 'current-password'),
      el('div', { class: 'acct-row' },
        el('button', { type: 'submit', id: 'acct-google-confirm', class: 'acct-btn acct-btn-primary' }, action),
        el('button', { type: 'button', id: 'acct-question-no', class: 'acct-btn', onclick: () => {
          if (!waiting.hidden) cancelGooglePopup();
          cancelQuestion();
        } }, t('cancel')))));
  };

  const renderAccountTab = (snap: AccountSnapshot): Node[] => {
    const emailOptIn = el('input', {
      id: 'acct-marketing-opt-in',
      type: 'checkbox',
      'aria-describedby': 'acct-marketing-hint',
      onchange: () => {
        const wanted = emailOptIn.checked;
        void run(async () => {
          const res = await updateAccountProfile({ marketingEmailsOptIn: wanted });
          settle('acct-marketing-opt-in');
          const box = byId<HTMLInputElement>('acct-marketing-opt-in');
          if (box) box.checked = getAccountSnapshot().marketingEmailsOptIn;
          if (!res.ok) setError(errorText(res.error));
          else setOk(t('savedOk'));
        });
      },
    });
    emailOptIn.checked = snap.marketingEmailsOptIn;

    const out: Node[] = [
      el('div', { class: 'acct-card' },
        el('form', {
          class: 'acct-profile-form',
          onsubmit: (ev: Event) => {
            ev.preventDefault();
            void run(async () => {
              const res = await updateAccountProfile({ name: valueOf('acct-name').trim() });
              if (!res.ok) { failWith(res.error, { invalid_name: 'acct-name' }); return; }
              settle('acct-name');
              render();
              setOk(t('savedOk'));
            });
          },
        },
        el('h3', { class: 'acct-card-title' }, t('profileHeading')),
        field({ id: 'acct-name', label: t('name'), input: el('input', { type: 'text', dir: 'auto', maxlength: 120, autocomplete: 'name', value: snap.user?.name ?? '' }) }),
        el('div', { class: 'acct-row' },
          el('button', { type: 'submit', id: 'acct-name-save', class: 'acct-btn acct-btn-primary' }, t('save')),
          el('span', { class: 'acct-badge', 'data-kind': snap.emailVerified ? 'verified' : 'warn' }, snap.emailVerified ? t('verified') : t('unverified')))),
        snap.providers.google && googleControls(snap)),
      el('div', { class: 'acct-card' },
        el('h3', { class: 'acct-card-title' }, t('emailPrefsHeading')),
        el('label', { class: 'acct-check', for: 'acct-marketing-opt-in' }, emailOptIn, el('span', {}, t('emailPrefsToggle'))),
        el('p', { class: 'acct-hint', id: 'acct-marketing-hint' }, t('emailPrefsHint'))),
      el('div', { class: 'acct-card' },
        el('h3', { class: 'acct-card-title' }, t('syncHeading')),
        el('p', { class: 'acct-sync-line', id: 'acct-sync-line' }),
        el('div', { class: 'acct-row' },
          el('button', { type: 'button', id: 'acct-sync-now', class: 'acct-btn', onclick: () => { void run(syncNow); } }, t('syncNow')),
          el('button', {
            type: 'button',
            id: 'acct-export',
            class: 'acct-btn',
            onclick: () => {
              void run(async () => {
                const res = await exportAccountData();
                if (!res.ok) { setError(errorText(res.error)); return; }
                const file = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
                if (!(await saveOrShareFile(file, 'mikdash-account-export.json'))) setError(errorText(null));
              });
            },
          }, t('exportData')))),
      el('div', { class: 'acct-card' },
        el('h3', { class: 'acct-card-title' }, t('signOut')),
        // While the merge question is open, the progress on this device is not the account's to remove.
        snap.passportMerge ? null : el('label', { class: 'acct-check', for: 'acct-clear-passport' },
          el('input', { id: 'acct-clear-passport', type: 'checkbox' }),
          el('span', {}, t('clearPassport'))),
        el('div', { class: 'acct-row' },
          el('button', { type: 'button', id: 'acct-sign-out', class: 'acct-btn', onclick: () => { void run(() => signOut(false)); } }, t('signOut')),
          el('button', { type: 'button', id: 'acct-sign-out-all', class: 'acct-btn', onclick: () => { void run(() => signOut(true)); } }, t('signOutAll')))),
    ];

    if (snap.hasPassword) {
      out.push(el('form', {
        class: 'acct-card',
        onsubmit: (ev: Event) => {
          ev.preventDefault();
          void run(async () => {
            const res = await changePassword(valueOf('acct-current-password'), valueOf('acct-new-password'));
            if (!res.ok) { failWith(res.error, PASSWORD_CHANGE_FIELDS); return; }
            empty('acct-current-password', 'acct-new-password');
            setOk(t('pwUpdated'));
          });
        },
      },
      el('h3', { class: 'acct-card-title' }, t('changePwHeading')),
      passwordField('acct-current-password', t('currentPassword'), 'current-password'),
      passwordField('acct-new-password', t('newPassword'), 'new-password', { hint: t('pwHint') }),
      el('div', { class: 'acct-row' },
        el('button', { type: 'submit', id: 'acct-password-save', class: 'acct-btn' }, t('updatePw')))));
    }

    out.push(el('form', {
      class: 'acct-card',
      onsubmit: (ev: Event) => {
        ev.preventDefault();
        void run(async () => {
          const typed = valueOf('acct-delete-confirm');
          if (!snap.hasPassword && !isDeleteWord(typed)) { setError(errorText('confirm_required'), 'acct-delete-confirm'); return; }
          const res = await deleteAccount(snap.hasPassword ? { password: typed } : { confirm: 'DELETE' });
          if (!res.ok) {
            // Only the password was asked for, so do not blame the email address.
            failWith(res.error === 'invalid_credentials' ? 'invalid_current_password' : res.error,
              { invalid_: 'acct-delete-confirm', confirm_required: 'acct-delete-confirm' });
            return;
          }
          callbacks.onToast(t('deletedOk'));
          close();
        });
      },
    },
    el('h3', { class: 'acct-card-title' }, t('deleteHeading')),
    el('p', { class: 'acct-hint' }, t('deleteHint')),
    snap.hasPassword
      ? passwordField('acct-delete-confirm', t('currentPassword'), 'current-password')
      : field({
        id: 'acct-delete-confirm',
        label: t('deleteConfirmWord', t('deleteWord')),
        input: el('input', { type: 'text', dir: 'auto', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false' }),
      }),
    el('div', { class: 'acct-row' },
      el('button', { type: 'submit', id: 'acct-delete', class: 'acct-btn acct-btn-danger' }, t('deleteBtn')))));

    return out;
  };

  // ---- Notices above every tab ----------------------------------------------

  const verifyNotice = (snap: AccountSnapshot): HTMLElement | null => {
    if (snap.emailVerified || !snap.emailConfigured) return null;
    return el('div', { class: 'acct-banner', 'data-kind': 'info' },
      el('div', { class: 'acct-banner-text' },
        el('p', {}, t('verifyBanner')),
        snap.providers.google && !snap.user?.hasGoogle && snap.hasPassword ? el('p', { class: 'acct-banner-warn' }, t('verifyGoogleWarn')) : null),
      el('button', {
        type: 'button',
        id: 'acct-resend',
        class: 'acct-btn',
        onclick: () => {
          void run(async () => {
            const res = await resendVerificationEmail();
            if (!res.ok) setError(errorText(res.error));
            else setOk(res.alreadyVerified ? t('verified') : t('verifySent'));
          });
        },
      }, t('resendVerify')));
  };

  const mergeNotice = (snap: AccountSnapshot): HTMLElement | null => {
    if (!snap.passportMerge) return null;
    const answer = (choice: 'merge' | 'separate') => (): void => {
      void run(async () => {
        await resolvePassportMerge(choice);
        const next = getAccountSnapshot();
        if (next.passportMerge) setError(errorText(null));
        else if (next.syncStatus === 'error') setError(t('syncFailed', errorText(next.syncError)));
        else setOk(t('synced'));
      });
    };
    return el('div', { class: 'acct-confirm', role: 'group', 'aria-labelledby': 'acct-merge-text' },
      el('p', { class: 'acct-confirm-text', id: 'acct-merge-text' }, t('mergePrompt', snap.passportMerge.localOnly)),
      el('p', { class: 'acct-hint' }, t('mergeHint')),
      el('div', { class: 'acct-row' },
        el('button', { type: 'button', id: 'acct-merge-yes', class: 'acct-btn acct-btn-primary', onclick: answer('merge') }, t('mergeYes')),
        el('button', { type: 'button', id: 'acct-merge-no', class: 'acct-btn', onclick: answer('separate') }, t('mergeNo'))));
  };

  const loadNotice = (snap: AccountSnapshot): HTMLElement | null => {
    if (!snap.loadError || tab === 'account') return null;
    return el('div', { class: 'acct-banner', 'data-kind': 'error' },
      el('div', { class: 'acct-banner-text' }, el('p', {}, `${t('loadFailed')} ${errorText(snap.loadError)}`)),
      el('button', {
        type: 'button',
        id: 'acct-reload',
        class: 'acct-btn',
        onclick: () => {
          void run(async () => {
            await refreshAccountData(false);
            const failed = getAccountSnapshot().loadError;
            if (failed) setError(errorText(failed));
          });
        },
      }, t('retry')));
  };

  const drawSignedIn = (snap: AccountSnapshot): void => {
    const owner = String(snap.user?.id ?? '');
    if (owner !== draftsOwner) { forgetDrafts(); question = null; }
    draftsOwner = owner;
    drawHead(snap.user?.name || snap.user?.email || t('titleSignedIn'), {
      kicker: t('titleSignedIn'),
      avatar: userInitials(snap.user),
      subline: snap.user?.email ?? '',
    });
    tabsEl.setAttribute('aria-label', t('titleSignedIn'));
    tabsEl.replaceChildren(...TABS.map(([id, key]) =>
      el('button', {
        type: 'button',
        role: 'tab',
        id: `acct-tab-${id}`,
        class: 'acct-tab',
        'aria-selected': String(tab === id),
        'aria-controls': 'acct-panel',
        tabindex: tab === id ? '0' : '-1',
        onclick: () => selectTab(id),
      }, t(key))));
    body.setAttribute('role', 'tabpanel');
    body.setAttribute('aria-labelledby', `acct-tab-${tab}`);
    dropStaleQuestion(snap);
    draw(`tab-${tab}`, () => [
      mergeNotice(snap),
      verifyNotice(snap),
      loadNotice(snap),
      ...(tab === 'tours' ? renderToursTab(snap)
        : tab === 'views' ? renderViewsTab(snap)
          : tab === 'presets' ? renderPresetsTab(snap)
            : renderAccountTab(snap)),
    ].filter((n): n is Node => n !== null));
    updateSync(snap);
  };

  function render(): void {
    if (disposed) return;
    const restoreFocus = keepFocus();
    drawScreen(getAccountSnapshot());
    restoreFocus();
  }

  const drawScreen = (snap: AccountSnapshot): void => {
    if (!waiting.hidden) showWaiting(true);
    backdrop.lang = lang;
    backdrop.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    drawn = drawnState(snap);
    const resetting = authMode === 'reset' && resetToken !== '';
    const signedIn = snap.status === 'signed_in' && !snap.mustChangePassword && !resetting;
    tabsEl.hidden = !signedIn;
    if (signedIn) {
      drawSignedIn(snap);
      return;
    }
    // A previous account's tabs must leave the focus order on in-place sign-out.
    tabsEl.replaceChildren();
    body.removeAttribute('role');
    body.removeAttribute('aria-labelledby');
    // A password-reset link works whoever is signed in here.
    if (resetting) drawReset(snap);
    else if (snap.status === 'signed_in') drawForcedPassword();
    else if (snap.status === 'loading' || snap.status === 'unavailable' || !snap.authConfigured) drawUnavailable(snap);
    else if (authMode === 'forgot') drawForgot();
    else drawSignIn(snap);
  };

  const unsub = subscribeAccount((snap) => {
    if (!isOpen || disposed) return;
    if (drawnState(snap) === drawn) updateSync(snap);
    else render();
  });

  return {
    get isOpen() { return isOpen; },
    open(nextTab, opts) {
      if (disposed) return;
      if (popupLifetime.signal.aborted) popupLifetime = new AbortController();
      if (nextTab) tab = nextTab;
      if (opts?.authMode) authMode = opts.authMode;
      if (opts?.resetToken) { resetToken = opts.resetToken; authMode = 'reset'; }
      if (!isOpen) {
        returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      isOpen = true;
      backdrop.hidden = false;
      backdrop.inert = false;
      render();
      backdrop.focus({ preventScroll: true });
      if (getAccountSnapshot().status === 'loading') void initAccountSession({ loadData: true, applyRemotePrefs: false });
    },
    close,
    setLanguage(next) {
      if (lang === next) return;
      lang = next;
      if (!isOpen) return;
      clearMessages();
      render();
    },
    dispose() {
      if (disposed) return;
      popupLifetime.abort();
      disposed = true;
      unsub();
      document.removeEventListener('keydown', onKey, true);
      backdrop.remove();
    },
  };
}

/**
 * Optional User Account Hub & Authentication Modal (lazy-loaded on demand).
 *
 * - Signed-out: Sign In, Create Account, Forgot Password, Reset Password, Google OIDC
 * - Signed-in: My Tours, Saved Views & Notes, Shittah Presets, Account & Sync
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
  loginAccount,
  logoutAccount,
  refreshAccountData,
  registerAccount,
  requestPasswordReset,
  resendVerificationEmail,
  resetPasswordWithToken,
  saveShittahPreset,
  shareMyTour,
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
  googleBtn: { en: 'Continue with Google', he: 'המשך עם חשבון גוגל', yi: 'ווייטער מיט גוגל', fr: 'Continuer avec Google', ru: 'Продолжить с Google', es: 'Continuar con Google' },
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
  resetSent: { en: 'If an account matches that email, a reset link is on its way.', he: 'אם קיים חשבון התואם לכתובת זו, קישור איפוס נשלח כעת.', yi: 'אויב עס איז דאָ אַ קאָנטע מיט דעם אימעיל, קומט אַ לינק אָן באַלד.', fr: 'Si un compte correspond, un lien de réinitialisation a été envoyé.', ru: 'Если аккаунт существует, ссылка для сброса отправлена.', es: 'Si existe una cuenta con ese correo, se ha enviado un enlace.' },
  backToSignIn: { en: 'Back to sign in', he: 'חזרה לכניסה', yi: 'צוריק צו אַריינגיין', fr: 'Retour à la connexion', ru: 'Назад ко входу', es: 'Volver a iniciar sesión' },
  resetSubmit: { en: 'Set new password', he: 'שמירת סיסמה חדשה', yi: 'אַוועקשטעלן נייעם פּאַסוואָרד', fr: 'Enregistrer le mot de passe', ru: 'Сохранить новый пароль', es: 'Guardar nueva contraseña' },
  guestNote: { en: 'Everything works without an account. Sign in only to save custom tours, views, Shittah presets, and sync your Learning Passport across devices.', he: 'הכול פתוח גם ללא חשבון. הכניסה מיועדת לשמירת סיורים אישיים, מבטים, ערכות שיטות וסנכרון ספר המסעות בין מכשירים.', yi: 'אַלץ אַרבעט אויך אָן אַ קאָנטע. גייט נאָר אַריין צו האַלטן אייגענע שפּאַצירן, בליקן, שיטות־סעטס און דעם לימוד־פּאַספּאָרט.', fr: 'Tout reste accessible sans compte. Connectez-vous pour enregistrer vos visites, vues et profils de Shittos.', ru: 'Всё доступно и без аккаунта. Вход нужен для сохранения экскурсий, видов, наборов и синхронизации паспорта.', es: 'Todo funciona sin cuenta. Inicie sesión para guardar recorridos, vistas, perfiles y sincronizar su pasaporte.' },
  verifyBanner: { en: 'Verify your email to enable unlisted share links for your custom tours.', he: 'אמתו את הדוא״ל כדי להפעיל קישורי שיתוף לסיורים האישיים שלכם.', yi: 'באַשטעטיגט אייער אימעיל כדי צו קענען טיילן לינקס פון אייערע שפּאַצירן.', fr: 'Vérifiez votre e-mail pour activer les liens de partage.', ru: 'Подтвердите почту, чтобы создавать ссылки для обмена.', es: 'Verifique su correo para habilitar enlaces para compartir.' },
  resendVerify: { en: 'Resend email', he: 'שליחה חוזרת', yi: 'שיקן נאָכאַמאָל', fr: 'Renvoyer', ru: 'Отправить ещё раз', es: 'Reenviar correo' },
  verifySent: { en: 'Verification email sent. Check your inbox.', he: 'דוא״ל אימות נשלח. בדקו את תיבת הדואר.', yi: 'מען האָט געשיקט דעם אימעיל. קוקט אינעם אינבאָקס.', fr: 'E-mail de vérification envoyé.', ru: 'Письмо с подтверждением отправлено.', es: 'Correo de verificación enviado.' },
  verified: { en: 'Verified', he: 'מאומת', yi: 'באַשטעטיגט', fr: 'Vérifié', ru: 'Подтверждён', es: 'Verificado' },
  unverified: { en: 'Unverified', he: 'טרם אומת', yi: 'ניט באַשטעטיגט', fr: 'Non vérifié', ru: 'Не подтверждён', es: 'No verificado' },
  newTour: { en: '+ Create Custom Tour', he: '+ יצירת סיור אישי', yi: '+ מאַכן אַן אייגענעם שפּאַציר', fr: '+ Créer une visite', ru: '+ Создать экскурсию', es: '+ Crear recorrido' },
  noTours: { en: 'No saved tours yet. Build a custom tour or Shiur with up to 24 stops and share it with a short link.', he: 'עדיין אין סיורים שמורים. בנו סיור או שיעור אישי עם עד 24 תחנות ושתפו בקישור קצר.', yi: 'נאָך ניט קיין געהאַלטענע שפּאַצירן. בויט אַן אייגענעם שפּאַציר מיט ביז 24 פּונקטן און טיילט אים מיט אַ קורצן לינק.', fr: 'Aucune visite enregistrée. Créez un parcours jusqu’à 24 étapes.', ru: 'Сохранённых экскурсий пока нет. Создайте маршрут до 24 остановок.', es: 'Aún no hay recorridos guardados. Cree uno de hasta 24 paradas.' },
  stopsCount: { en: '{0} stops', he: '{0} תחנות', yi: '{0} פּונקטן', fr: '{0} étapes', ru: '{0} ост.', es: '{0} paradas' },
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
  viewTitlePh: { en: 'Title for this view…', he: 'כותרת למבט זה…', yi: 'נאָמען פאַר דעם בליק…', fr: 'Titre de cette vue…', ru: 'Название вида…', es: 'Título de esta vista…' },
  notePh: { en: 'Optional study note…', he: 'הערת לימוד (לא חובה)…', yi: 'הערה צום לימוד (ניט קיין חוב)…', fr: 'Note d’étude (facultatif)…', ru: 'Заметка (необязательно)…', es: 'Nota de estudio (opcional)…' },
  save: { en: 'Save', he: 'שמירה', yi: 'האַלטן', fr: 'Enregistrer', ru: 'Сохранить', es: 'Guardar' },
  noViews: { en: 'Save your favorite angles, eras, and lighting to return in one click or add them to a custom tour.', he: 'שמרו זוויות, תקופות ותאורה מועדפות לחזרה מהירה או להוספה לסיור אישי.', yi: 'האַלט אייערע ליבע ווינקלען, תקופות און ליכט צו קומען צוריק מיט איין קליק.', fr: 'Enregistrez vos angles favoris pour y revenir en un clic.', ru: 'Сохраняйте любимые ракурсы для быстрого возврата.', es: 'Guarde sus ángulos favoritos para volver en un clic.' },
  openView: { en: 'Jump to view', he: 'מעבר למבט', yi: 'גיין צום בליק', fr: 'Ouvrir la vue', ru: 'Открыть вид', es: 'Ir a la vista' },
  addToTour: { en: 'Add to tour', he: 'הוספה לסיור', yi: 'צולייגן צום שפּאַציר', fr: 'Ajouter à la visite', ru: 'Добавить в экскурсию', es: 'Añadir al recorrido' },
  sourceNotes: { en: 'Bookmarked Sources & Notes', he: 'מקורות שמורים והערות', yi: 'געהאַלטענע מקורות און הערות', fr: 'Sources et notes', ru: 'Закладки источников', es: 'Fuentes y notas' },
  noSources: { en: 'Star any Torah source card while exploring to keep bookmarks and personal notes here.', he: 'סמנו כרטיס מקור תוך כדי סיור כדי לשמור כאן סימניות והערות אישיות.', yi: 'באַצייכנט יעדן תורה־מקור צו האַלטן דאָ סימנים און אייגענע הערות.', fr: 'Ajoutez un favori depuis n’importe quelle fiche source.', ru: 'Добавьте источник в закладки из любой карточки.', es: 'Guarde cualquier ficha de fuente desde el explorador.' },
  openSource: { en: 'Open source', he: 'פתיחת המקור', yi: 'עפנען דעם מקור', fr: 'Ouvrir', ru: 'Открыть', es: 'Abrir' },
  saveShittah: { en: 'Save current Shittos', he: 'שמירת השיטות הנוכחיות', yi: 'האַלטן די איצטיגע שיטות', fr: 'Enregistrer les Shittos', ru: 'Сохранить текущие мнения', es: 'Guardar Shittos actuales' },
  presetNamePh: { en: 'Preset name…', he: 'שם הערכה…', yi: 'נאָמען פונעם סעט…', fr: 'Nom du profil…', ru: 'Название набора…', es: 'Nombre del perfil…' },
  noPresets: { en: 'Save your preferred combination of scholarly opinions and apply it anytime in one click.', he: 'שמרו צירוף שיטות מועדף והפעילו אותו בכל עת בלחיצה אחת.', yi: 'האַלט אייער אויסגעקליבענעם קאָמבינאַציע פון שיטות און נוצט עס מיט איין קליק.', fr: 'Enregistrez vos combinaisons de Shittos favorites.', ru: 'Сохраняйте свои наборы мнений и применяйте их одним нажатием.', es: 'Guarde sus combinaciones favoritas de Shittos.' },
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
  deleteHint: { en: 'Permanently removes your account and all saved tours, views, presets, and synced progress.', he: 'מוחק לצמיתות את החשבון ואת כל הסיורים, המבטים, הערכות וההתקדמות המסונכרנת.', yi: 'מעקט אויס אייער קאָנטע און אַלע געהאַלטענע שפּאַצירן, בליקן, סעטס און סינק־פּראָגרעס.', fr: 'Supprime définitivement votre compte et toutes vos données.', ru: 'Навсегда удаляет аккаунт и все сохранённые данные.', es: 'Elimina permanentemente su cuenta y todos sus datos guardados.' },
  deleteConfirmWord: { en: 'Type DELETE to confirm', he: 'הקלידו מחיקה לאישור', yi: 'שרייבט אויסמעקן צו באַשטעטיגן', fr: 'Tapez DELETE pour confirmer', ru: 'Введите DELETE для подтверждения', es: 'Escriba DELETE para confirmar' },
  deleteBtn: { en: 'Permanently delete', he: 'מחיקה סופית', yi: 'אויסמעקן אויף אייביג', fr: 'Supprimer définitivement', ru: 'Удалить навсегда', es: 'Eliminar definitivamente' },
  linkCopied: { en: 'Share link copied.', he: 'קישור השיתוף הועתק.', yi: 'דער שער־לינק איז קאָפּירט געוואָרן.', fr: 'Lien copié.', ru: 'Ссылка скопирована.', es: 'Enlace copiado.' },
  savedOk: { en: 'Saved.', he: 'נשמר.', yi: 'געהאַלטן.', fr: 'Enregistré.', ru: 'Сохранено.', es: 'Guardado.' },
  deletedOk: { en: 'Deleted.', he: 'נמחק.', yi: 'אַוועקגענומען.', fr: 'Supprimé.', ru: 'Eliminado.', es: 'Eliminado.' },
  pwUpdated: { en: 'Password updated.', he: 'הסיסמה עודכנה.', yi: 'דער פּאַסוואָרד איז געביטן געוואָרן.', fr: 'Mot de passe mis à jour.', ru: 'Пароль обновлён.', es: 'Contraseña actualizada.' },
  errGeneric: { en: 'Something went wrong. Please try again.', he: 'אירעה שגיאה. נסו שוב.', yi: 'עפּעס איז ניט געגאַנגען. פּרובירט נאָכאַמאָל.', fr: 'Une erreur est survenue.', ru: 'Произошла ошибка. Попробуйте снова.', es: 'Algo salió mal. Inténtelo de nuevo.' },
  errCreds: { en: 'Incorrect email or password.', he: 'דוא״ל או סיסמה שגויים.', yi: 'פאַלשער אימעיל אָדער פּאַסוואָרד.', fr: 'E-mail ou mot de passe incorrect.', ru: 'Неверная почта или пароль.', es: 'Correo o contraseña incorrectos.' },
  errPwMismatch: { en: 'Passwords do not match.', he: 'הסיסמאות אינן תואמות.', yi: 'די פּאַסוואָרדן זיינען ניט גלייך.', fr: 'Les mots de passe ne correspondent pas.', ru: 'Пароли не совпадают.', es: 'Las contraseñas no coinciden.' },
  errEmailNeeded: { en: 'Please verify your email first before creating a share link.', he: 'יש לאמת את הדוא״ל תחילה לפני יצירת קישור שיתוף.', yi: 'באַשטעטיגט ערשט אייער אימעיל איידער איר מאַכט אַ שער־לינק.', fr: 'Vérifiez d’abord votre e-mail.', ru: 'Сначала подтвердите почту.', es: 'Verifique primero su correo.' },
  errAccountUnavail: { en: 'Unable to create an account with that email. Try signing in instead.', he: 'לא ניתן ליצור חשבון עם כתובת זו. נסו להיכנס.', yi: 'מען קען ניט מאַכן אַ קאָנטע מיט דעם אימעיל. פּרובירט אַריינצוגיין.', fr: 'Impossible de créer un compte avec cet e-mail.', ru: 'Не удалось создать аккаунт с этой почтой.', es: 'No se pudo crear una cuenta con ese correo.' },
  errHebrewLatin: { en: 'Hebrew fields cannot contain Latin letters.', he: 'שדות עבריים אינם יכולים להכיל אותיות לועזיות.', yi: 'העברעאישע פעלדער קענען ניט האָבן קיין לאַטיינישע אותיות.', fr: 'Les champs hébreux ne peuvent pas contenir de lettres latines.', ru: 'Поля на иврите не могут содержать латиницу.', es: 'Los campos hebreos no pueden contener letras latinas.' },
  emailConsentLabel: {
    en: 'I agree to receive account and occasional project update emails from mikdash.app (you can unsubscribe anytime).',
    he: 'אני מסכים לקבל הודעות חשבון ועדכונים מעת לעת מן האתר (ניתן לבטל בכל עת).',
    yi: 'איך בין מסכים צו באַקומען קאָנטע־מעסעדזשעס און נייעס פון צייט צו צייט (מען קען זיך אָפּזאָגן יעדע צייט).',
    fr: 'J’accepte de recevoir des e-mails de compte et des mises à jour occasionnelles de mikdash.app (désinscription possible à tout moment).',
    ru: 'Я согласен получать письма об аккаунте и редкие обновления проекта от mikdash.app (можно отписаться в любой момент).',
    es: 'Acepto recibir correos de la cuenta y actualizaciones ocasionales de mikdash.app (puede darse de baja en cualquier momento).',
  },
  googleConsentNote: {
    en: 'By creating an account with Google, you agree to receive account and occasional project update emails from mikdash.app (opt out anytime in My Account).',
    he: 'יצירת חשבון באמצעות גוגל מהווה הסכמה לקבל הודעות חשבון ועדכונים מעת לעת (ניתן לבטל בכל עת בהגדרות החשבון).',
    yi: 'מיטן מאַכן אַ קאָנטע דורך גוגל זענט איר מסכים צו באַקומען קאָנטע־מעסעדזשעס און נייעס פון צייט צו צייט (מען קען זיך אָפּזאָגן אין מיין קאָנטע).',
    fr: 'En créant un compte avec Google, vous acceptez de recevoir des e-mails de compte et des mises à jour occasionnelles (désinscription dans Mon compte).',
    ru: 'Создавая аккаунт через Google, вы соглашаетесь получать письма об аккаунте и редкие обновления (отписаться можно в настройках аккаунта).',
    es: 'Al crear una cuenta con Google, acepta recibir correos de la cuenta y actualizaciones ocasionales (puede desactivarlo en Mi cuenta).',
  },
  errEmailConsent: {
    en: 'Please agree to receive emails from mikdash.app to create an account.',
    he: 'יש לאשר קבלת הודעות דוא״ל כדי ליצור חשבון.',
    yi: 'ביטע באַשטעטיגט אַז איר זענט מסכים צו באַקומען אימעילס צו מאַכן אַ קאָנטע.',
    fr: 'Veuillez accepter de recevoir des e-mails de mikdash.app pour créer un compte.',
    ru: 'Подтвердите согласие на получение писем от mikdash.app для создания аккаунта.',
    es: 'Acepte recibir correos de mikdash.app para crear una cuenta.',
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
    en: 'Essential account security emails (like password resets) are sent only when requested.',
    he: 'הודעות אבטחה חיוניות לחשבון (כגון איפוס סיסמה) נשלחות רק על פי בקשתכם.',
    yi: 'וויכטיגע זיכערקייטס־אימעילס (ווי בייטן אַ פּאַסוואָרד) ווערן געשיקט נאָר ווען איר בעט.',
    fr: 'Les e-mails de sécurité essentiels sont envoyés uniquement sur demande.',
    ru: 'Обязательные письма безопасности (например, сброс пароля) отправляются только по запросу.',
    es: 'Los correos esenciales de seguridad solo se envían cuando los solicita.',
  },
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
  let banner: { kind: 'info' | 'ok' | 'error'; text: string } | null = null;
  let showPw = false;
  let disposed = false;
  let returnFocus: HTMLElement | null = null;
  let busy = false;
  let pendingCurrentPw = '';

  const t = (key: WordKey, ...args: (string | number)[]): string => fmt(WORDS[key][lang], ...args);
  const errorText = (code: string): string => {
    if (code === 'invalid_credentials') return t('errCreds');
    if (code === 'account_unavailable') return t('errAccountUnavail');
    if (code === 'email_verification_required') return t('errEmailNeeded');
    if (code === 'email_consent_required') return t('errEmailConsent');
    if (code === 'hebrew_contains_latin') return t('errHebrewLatin');
    return t('errGeneric');
  };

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
  const body = el('div', { class: 'acct-body' });
  dialog.append(head, tabsEl, body);
  backdrop.append(dialog);
  container.append(backdrop);

  const setBanner = (next: typeof banner): void => {
    banner = next;
    render();
  };

  const close = (): void => {
    if (!isOpen) return;
    isOpen = false;
    backdrop.hidden = true;
    backdrop.inert = true;
    banner = null;
    if (returnFocus?.isConnected && !returnFocus.closest('[hidden], [inert]')) {
      returnFocus.focus({ preventScroll: true });
    }
    returnFocus = null;
    callbacks.onClose?.();
  };

  const onKey = (ev: KeyboardEvent): void => {
    if (!isOpen || ev.defaultPrevented || topDialog() !== backdrop) return;
    ev.stopPropagation();
    if (ev.key === 'Escape') {
      ev.preventDefault();
      close();
    } else if (ev.key === 'Tab') {
      const items = [...backdrop.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href]',
      )].filter((n) => n.getClientRects().length > 0);
      const first = items[0];
      const last = items.at(-1);
      const active = document.activeElement;
      if (!backdrop.contains(active) || active === backdrop || active === (ev.shiftKey ? first : last)) {
        ev.preventDefault();
        (ev.shiftKey ? last : first)?.focus({ preventScroll: true });
      }
    }
  };
  document.addEventListener('keydown', onKey, true);
  backdrop.addEventListener('pointerdown', (ev) => {
    if (ev.target === backdrop) close();
  });

  const renderBanner = (): HTMLElement | null => {
    if (!banner) return null;
    return el('div', { class: 'acct-banner', 'data-kind': banner.kind, role: 'status' }, el('span', {}, banner.text));
  };

  const renderAuthView = (snap: AccountSnapshot): void => {
    tabsEl.hidden = true;
    const isForcePw = snap.status === 'signed_in' && snap.mustChangePassword;
    head.replaceChildren(
      el('div', { class: 'acct-head-main' },
        el('div', {},
          el('p', { class: 'acct-kicker' }, t('kicker')),
          el('h2', { id: 'acct-modal-title' }, isForcePw ? t('changePwHeading') : t('titleSignedOut')))),
      el('button', { type: 'button', class: 'acct-close', 'aria-label': t('close'), onclick: close }, '×'),
    );

    const kids: (Node | null)[] = [renderBanner()];

    if (isForcePw) {
      const curIn = el('input', { class: 'acct-input', type: 'password', autocomplete: 'current-password', value: pendingCurrentPw, required: true });
      const newIn = el('input', { class: 'acct-input', type: 'password', autocomplete: 'new-password', required: true });
      const cfmIn = el('input', { class: 'acct-input', type: 'password', autocomplete: 'new-password', required: true });
      kids.push(el('form', {
        class: 'acct-form',
        onsubmit: async (ev: Event) => {
          ev.preventDefault();
          if (busy) return;
          if (newIn.value !== cfmIn.value) { setBanner({ kind: 'error', text: t('errPwMismatch') }); return; }
          busy = true;
          const res = await changePassword(curIn.value, newIn.value);
          busy = false;
          if (!res.ok) { setBanner({ kind: 'error', text: errorText(res.error) }); return; }
          pendingCurrentPw = '';
          setBanner({ kind: 'ok', text: t('pwUpdated') });
        },
      },
      el('div', { class: 'acct-field' }, el('label', {}, t('currentPassword')), curIn),
      el('div', { class: 'acct-field' }, el('label', {}, t('newPassword')), newIn, el('p', { class: 'acct-hint' }, t('pwHint'))),
      el('div', { class: 'acct-field' }, el('label', {}, t('confirmPassword')), cfmIn),
      el('button', { type: 'submit', class: 'acct-btn acct-btn-primary' }, t('updatePw'))));
      body.replaceChildren(...kids.filter((n): n is Node => n !== null));
      return;
    }

    if (authMode === 'reset' && resetToken) {
      const newIn = el('input', { class: 'acct-input', type: 'password', autocomplete: 'new-password', required: true });
      const cfmIn = el('input', { class: 'acct-input', type: 'password', autocomplete: 'new-password', required: true });
      kids.push(el('form', {
        class: 'acct-form',
        onsubmit: async (ev: Event) => {
          ev.preventDefault();
          if (busy) return;
          if (newIn.value !== cfmIn.value) { setBanner({ kind: 'error', text: t('errPwMismatch') }); return; }
          busy = true;
          const res = await resetPasswordWithToken(resetToken, newIn.value);
          busy = false;
          if (!res.ok) { setBanner({ kind: 'error', text: errorText(res.error) }); return; }
          resetToken = '';
          authMode = 'login';
          callbacks.onToast(t('pwUpdated'));
          setBanner({ kind: 'ok', text: t('pwUpdated') });
        },
      },
      el('div', { class: 'acct-field' }, el('label', {}, t('newPassword')), newIn, el('p', { class: 'acct-hint' }, t('pwHint'))),
      el('div', { class: 'acct-field' }, el('label', {}, t('confirmPassword')), cfmIn),
      el('button', { type: 'submit', class: 'acct-btn acct-btn-primary' }, t('resetSubmit')),
      el('button', { type: 'button', class: 'acct-btn-link', onclick: () => { authMode = 'login'; resetToken = ''; banner = null; render(); } }, t('backToSignIn'))));
      body.replaceChildren(...kids.filter((n): n is Node => n !== null));
      return;
    }

    if (authMode === 'forgot') {
      const emailIn = el('input', { class: 'acct-input', type: 'email', dir: 'ltr', autocomplete: 'email', required: true });
      kids.push(el('form', {
        class: 'acct-form',
        onsubmit: async (ev: Event) => {
          ev.preventDefault();
          if (busy) return;
          busy = true;
          const res = await requestPasswordReset(emailIn.value.trim(), '/');
          busy = false;
          if (!res.ok) { setBanner({ kind: 'error', text: errorText(res.error) }); return; }
          setBanner({ kind: 'ok', text: t('resetSent') });
        },
      },
      el('div', { class: 'acct-field' }, el('label', {}, t('email')), emailIn),
      el('button', { type: 'submit', class: 'acct-btn acct-btn-primary' }, t('sendReset')),
      el('button', { type: 'button', class: 'acct-btn-link', onclick: () => { authMode = 'login'; banner = null; render(); } }, t('backToSignIn'))));
      body.replaceChildren(...kids.filter((n): n is Node => n !== null));
      return;
    }

    const reg = authMode === 'register';
    kids.push(el('div', { class: 'acct-auth-tabs', role: 'group' },
      el('button', { type: 'button', class: 'acct-auth-tab', 'aria-pressed': String(!reg), onclick: () => { authMode = 'login'; banner = null; render(); } }, t('signIn')),
      el('button', { type: 'button', class: 'acct-auth-tab', 'aria-pressed': String(reg), onclick: () => { authMode = 'register'; banner = null; render(); } }, t('createAccount')),
    ));

    const nameIn = el('input', { class: 'acct-input', type: 'text', maxlength: 120, autocomplete: 'name' });
    const emailIn = el('input', { class: 'acct-input', type: 'email', dir: 'ltr', maxlength: 254, autocomplete: 'email', required: true });
    const pwIn = el('input', { class: 'acct-input', type: showPw ? 'text' : 'password', maxlength: 128, autocomplete: reg ? 'new-password' : 'current-password', required: true });
    const cfmIn = el('input', { class: 'acct-input', type: showPw ? 'text' : 'password', maxlength: 128, autocomplete: 'new-password', required: true });
    const consentIn = el('input', { id: 'acct-email-consent', type: 'checkbox' });

    kids.push(el('form', {
      class: 'acct-form',
      onsubmit: async (ev: Event) => {
        ev.preventDefault();
        if (busy) return;
        const email = emailIn.value.trim();
        const pw = pwIn.value;
        if (reg && pw !== cfmIn.value) { setBanner({ kind: 'error', text: t('errPwMismatch') }); return; }
        if (reg && !consentIn.checked) { setBanner({ kind: 'error', text: t('errEmailConsent') }); return; }
        busy = true;
        const res = reg
          ? await registerAccount(email, pw, nameIn.value.trim(), consentIn.checked)
          : await loginAccount(email, pw);
        busy = false;
        if (!res.ok) { setBanner({ kind: 'error', text: errorText(res.error) }); return; }
        if (!reg && 'mustChangePassword' in res && res.mustChangePassword) {
          pendingCurrentPw = pw;
        }
        banner = null;
        if (reg && 'verificationEmailSent' in res && res.verificationEmailSent) {
          banner = { kind: 'info', text: t('verifySent') };
        }
        render();
      },
    },
    reg ? el('div', { class: 'acct-field' }, el('label', {}, t('name')), nameIn) : null,
    el('div', { class: 'acct-field' }, el('label', {}, t('email')), emailIn),
    el('div', { class: 'acct-field' },
      el('label', {}, t('password')),
      el('div', { class: 'acct-pw-row' },
        pwIn,
        el('button', { type: 'button', class: 'acct-btn', onclick: () => { showPw = !showPw; pwIn.type = showPw ? 'text' : 'password'; cfmIn.type = showPw ? 'text' : 'password'; render(); } }, showPw ? t('hide') : t('show'))),
      reg ? el('p', { class: 'acct-hint' }, t('pwHint')) : null),
    reg ? el('div', { class: 'acct-field' }, el('label', {}, t('confirmPassword')), cfmIn) : null,
    reg ? el('label', { class: 'acct-check', for: 'acct-email-consent' }, consentIn, el('span', {}, t('emailConsentLabel'))) : null,
    el('button', { type: 'submit', class: 'acct-btn acct-btn-primary' }, reg ? t('createAccount') : t('signIn')),
    !reg && snap.emailConfigured
      ? el('button', { type: 'button', class: 'acct-btn-link', onclick: () => { authMode = 'forgot'; banner = null; render(); } }, t('forgotPassword'))
      : null));

    if (snap.providers.google) {
      const nextParam = encodeURIComponent(window.location.pathname + window.location.search);
      kids.push(el('div', { class: 'acct-divider' }, el('span', {}, t('or'))));
      kids.push(el('a', { class: 'acct-btn', href: `/auth/google/login?next=${nextParam}&email_consent=1` }, t('googleBtn')));
      kids.push(el('p', { class: 'acct-hint' }, t('googleConsentNote')));
    }

    kids.push(el('p', { class: 'acct-hint' }, t('guestNote')));
    body.replaceChildren(...kids.filter((n): n is Node => n !== null));
  };

  const renderToursTab = (snap: AccountSnapshot): Node[] => {
    const out: Node[] = [
      el('div', { class: 'acct-section-head' },
        el('h3', {}, t('tabTours')),
        el('button', { type: 'button', class: 'acct-btn acct-btn-primary', onclick: () => { close(); callbacks.onCreateTour(); } }, t('newTour'))),
    ];
    if (snap.tours.length === 0) {
      out.push(el('p', { class: 'acct-empty' }, t('noTours')));
      return out;
    }
    const list = el('div', { class: 'acct-list' });
    for (const tour of snap.tours) {
      const titleText = baseLang(lang) === 'he' && tour.title.he ? tour.title.he : tour.title.en;
      const isUnlisted = tour.visibility === 'unlisted' && Boolean(tour.shareUrl);
      list.append(el('article', { class: 'acct-card' },
        el('div', { class: 'acct-card-head' },
          el('div', {},
            el('h4', { class: 'acct-card-title' }, titleText),
            el('p', { class: 'acct-card-meta' }, t('stopsCount', tour.stopCount))),
          el('span', { class: 'acct-badge', 'data-kind': isUnlisted ? 'unlisted' : 'private' }, isUnlisted ? t('unlisted') : t('private'))),
        el('div', { class: 'acct-row' },
          el('button', { type: 'button', class: 'acct-btn acct-btn-primary', onclick: () => { close(); callbacks.onPlayTour(tour.id); } }, t('play')),
          el('button', { type: 'button', class: 'acct-btn', onclick: () => { close(); callbacks.onEditTour(tour.id); } }, t('edit')),
          isUnlisted && tour.shareUrl
            ? el('button', { type: 'button', class: 'acct-btn', onclick: async () => {
              try { await navigator.clipboard.writeText(tour.shareUrl!); callbacks.onToast(t('linkCopied')); } catch { setBanner({ kind: 'info', text: tour.shareUrl! }); }
            } }, t('copyLink'))
            : el('button', { type: 'button', class: 'acct-btn', onclick: async () => {
              const res = await shareMyTour(tour.id, 'unlisted');
              if (!res.ok) { setBanner({ kind: 'error', text: errorText(res.error) }); return; }
              if (res.shareUrl) {
                try { await navigator.clipboard.writeText(res.shareUrl); } catch { /* ignore */ }
              }
              callbacks.onToast(t('linkCopied'));
              render();
            } }, t('share')),
          isUnlisted
            ? el('button', { type: 'button', class: 'acct-btn', onclick: async () => {
              await shareMyTour(tour.id, 'private');
              render();
            } }, t('makePrivate'))
            : null,
          el('button', { type: 'button', class: 'acct-btn acct-btn-danger', onclick: async () => {
            const res = await deleteMyTour(tour.id);
            if (!res.ok) setBanner({ kind: 'error', text: errorText(res.error) });
            else callbacks.onToast(t('deletedOk'));
          } }, t('del')))));
    }
    out.push(list);
    return out;
  };

  const renderViewsTab = (snap: AccountSnapshot): Node[] => {
    const viewTitle = el('input', { class: 'acct-input', type: 'text', maxlength: 120, placeholder: t('viewTitlePh') });
    const viewNote = el('input', { class: 'acct-input', type: 'text', maxlength: 600, placeholder: t('notePh') });
    const views = snap.bookmarks.filter((b) => b.kind === 'view');
    const sources = snap.bookmarks.filter((b) => b.kind === 'source');

    const out: Node[] = [
      el('div', { class: 'acct-section-head' }, el('h3', {}, t('savedViews'))),
      el('form', {
        class: 'acct-card',
        onsubmit: async (ev: Event) => {
          ev.preventDefault();
          if (!viewTitle.value.trim()) return;
          const ok = await callbacks.onSaveCurrentView(viewTitle.value.trim(), viewNote.value.trim());
          if (ok) { viewTitle.value = ''; viewNote.value = ''; setBanner({ kind: 'ok', text: t('savedOk') }); }
        },
      },
      viewTitle,
      viewNote,
      el('div', { class: 'acct-row' },
        el('button', { type: 'submit', class: 'acct-btn acct-btn-primary' }, t('saveViewHere')))),
    ];

    if (views.length === 0) {
      out.push(el('p', { class: 'acct-empty' }, t('noViews')));
    } else {
      const list = el('div', { class: 'acct-list' });
      for (const bm of views) {
        const eraName = bm.eraId && TEMPLE_ERA_MAP[bm.eraId as TempleEraId]
          ? TEMPLE_ERA_MAP[bm.eraId as TempleEraId][baseLang(lang)].name
          : bm.eraId;
        list.append(el('article', { class: 'acct-card' },
          el('div', { class: 'acct-card-head' },
            el('div', {},
              el('h4', { class: 'acct-card-title' }, bm.title),
              el('p', { class: 'acct-card-meta' }, [eraName, bm.note].filter(Boolean).join(' · ')))),
          el('div', { class: 'acct-row' },
            el('button', { type: 'button', class: 'acct-btn acct-btn-primary', onclick: () => { close(); callbacks.onOpenView(bm); } }, t('openView')),
            el('button', { type: 'button', class: 'acct-btn', onclick: () => { close(); callbacks.onAddViewToTour(bm); } }, t('addToTour')),
            el('button', { type: 'button', class: 'acct-btn acct-btn-danger', onclick: async () => { await deleteBookmark(bm.id); callbacks.onToast(t('deletedOk')); } }, t('del')))));
      }
      out.push(list);
    }

    out.push(el('div', { class: 'acct-section-head' }, el('h3', {}, t('sourceNotes'))));
    if (sources.length === 0) {
      out.push(el('p', { class: 'acct-empty' }, t('noSources')));
    } else {
      const list = el('div', { class: 'acct-list' });
      for (const bm of sources) {
        const noteIn = el('textarea', { class: 'acct-textarea', maxlength: 2000, placeholder: t('notePh') }, bm.note);
        list.append(el('article', { class: 'acct-card' },
          el('h4', { class: 'acct-card-title' }, bm.title),
          noteIn,
          el('div', { class: 'acct-row' },
            el('button', { type: 'button', class: 'acct-btn acct-btn-primary', onclick: () => { close(); callbacks.onOpenSource(bm.sourceId); } }, t('openSource')),
            el('button', { type: 'button', class: 'acct-btn', onclick: async () => {
              const res = await updateBookmark(bm.id, { note: noteIn.value });
              if (res.ok) callbacks.onToast(t('savedOk'));
            } }, t('save')),
            el('button', { type: 'button', class: 'acct-btn acct-btn-danger', onclick: async () => { await deleteBookmark(bm.id); callbacks.onToast(t('deletedOk')); } }, t('del')))));
      }
      out.push(list);
    }
    return out;
  };

  const renderPresetsTab = (snap: AccountSnapshot): Node[] => {
    const nameIn = el('input', { class: 'acct-input', type: 'text', maxlength: 80, placeholder: t('presetNamePh') });
    const noteIn = el('input', { class: 'acct-input', type: 'text', maxlength: 300, placeholder: t('notePh') });
    const out: Node[] = [
      el('div', { class: 'acct-section-head' }, el('h3', {}, t('tabPresets'))),
      el('form', {
        class: 'acct-card',
        onsubmit: async (ev: Event) => {
          ev.preventDefault();
          if (!nameIn.value.trim()) return;
          const res = await saveShittahPreset({
            name: nameIn.value.trim(),
            note: noteIn.value.trim(),
            options: callbacks.getCurrentShittahOptions(),
          });
          if (!res.ok) { setBanner({ kind: 'error', text: errorText(res.error) }); return; }
          nameIn.value = '';
          noteIn.value = '';
          setBanner({ kind: 'ok', text: t('savedOk') });
        },
      },
      nameIn,
      noteIn,
      el('div', { class: 'acct-row' },
        el('button', { type: 'submit', class: 'acct-btn acct-btn-primary' }, t('saveShittah')))),
    ];

    if (snap.presets.length === 0) {
      out.push(el('p', { class: 'acct-empty' }, t('noPresets')));
    } else {
      const list = el('div', { class: 'acct-list' });
      for (const preset of snap.presets) {
        list.append(el('article', { class: 'acct-card' },
          el('h4', { class: 'acct-card-title' }, preset.name),
          preset.note ? el('p', { class: 'acct-card-meta' }, preset.note) : null,
          el('div', { class: 'acct-row' },
            el('button', { type: 'button', class: 'acct-btn acct-btn-primary', onclick: () => { close(); callbacks.onApplyPreset(preset); } }, t('apply')),
            el('button', { type: 'button', class: 'acct-btn acct-btn-danger', onclick: async () => { await deleteShittahPreset(preset.id); callbacks.onToast(t('deletedOk')); } }, t('del')))));
      }
      out.push(list);
    }
    return out;
  };

  const renderAccountTab = (snap: AccountSnapshot): Node[] => {
    const nameIn = el('input', { class: 'acct-input', type: 'text', maxlength: 120, value: snap.user?.name ?? '' });
    const curPw = el('input', { class: 'acct-input', type: 'password', autocomplete: 'current-password' });
    const newPw = el('input', { class: 'acct-input', type: 'password', autocomplete: 'new-password' });
    const delInput = el('input', {
      class: 'acct-input',
      type: snap.authProvider === 'password' ? 'password' : 'text',
      placeholder: snap.authProvider === 'password' ? t('password') : t('deleteConfirmWord'),
    });

    const emailOptIn = el('input', {
      id: 'acct-marketing-opt-in',
      type: 'checkbox',
      ...(snap.marketingEmailsOptIn ? { checked: true } : {}),
      onchange: async () => {
        const res = await updateAccountProfile({ marketingEmailsOptIn: emailOptIn.checked });
        if (!res.ok) {
          emailOptIn.checked = !emailOptIn.checked;
          setBanner({ kind: 'error', text: errorText(res.error) });
        } else {
          callbacks.onToast(t('savedOk'));
        }
      },
    });
    if (snap.marketingEmailsOptIn) emailOptIn.checked = true;

    const out: Node[] = [
      el('form', {
        class: 'acct-card',
        onsubmit: async (ev: Event) => {
          ev.preventDefault();
          const res = await updateAccountProfile({ name: nameIn.value.trim() });
          if (!res.ok) setBanner({ kind: 'error', text: errorText(res.error) });
          else setBanner({ kind: 'ok', text: t('savedOk') });
        },
      },
      el('h3', { class: 'acct-card-title' }, t('profileHeading')),
      el('div', { class: 'acct-field' }, el('label', {}, t('name')), nameIn),
      el('div', { class: 'acct-row' },
        el('button', { type: 'submit', class: 'acct-btn acct-btn-primary' }, t('save')),
        el('span', { class: 'acct-badge', 'data-kind': snap.emailVerified ? 'verified' : 'warn' }, snap.emailVerified ? t('verified') : t('unverified')))),
      el('div', { class: 'acct-card' },
        el('h3', { class: 'acct-card-title' }, t('emailPrefsHeading')),
        el('label', { class: 'acct-check', for: 'acct-marketing-opt-in' }, emailOptIn, el('span', {}, t('emailPrefsToggle'))),
        el('p', { class: 'acct-hint' }, t('emailPrefsHint'))),
      el('div', { class: 'acct-card' },
        el('h3', { class: 'acct-card-title' }, t('syncHeading')),
        el('p', { class: 'acct-card-meta' }, snap.syncStatus === 'syncing' ? t('syncing') : t('synced')),
        el('div', { class: 'acct-row' },
          el('button', { type: 'button', class: 'acct-btn', onclick: async () => {
            await syncPassportNow();
            await refreshAccountData(false);
            callbacks.onToast(t('synced'));
          } }, t('syncNow')),
          el('button', { type: 'button', class: 'acct-btn', onclick: async () => {
            const res = await exportAccountData();
            if (!res.ok) { setBanner({ kind: 'error', text: errorText(res.error) }); return; }
            const blob = new Blob([JSON.stringify(res, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'mikdash-account-export.json';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          } }, t('exportData')),
          el('button', { type: 'button', class: 'acct-btn', onclick: async () => { await logoutAccount(false); banner = null; render(); } }, t('signOut')),
          el('button', { type: 'button', class: 'acct-btn', onclick: async () => { await logoutAccount(true); banner = null; render(); } }, t('signOutAll')))),
    ];

    if (snap.authProvider === 'password') {
      out.push(el('form', {
        class: 'acct-card',
        onsubmit: async (ev: Event) => {
          ev.preventDefault();
          const res = await changePassword(curPw.value, newPw.value);
          if (!res.ok) setBanner({ kind: 'error', text: errorText(res.error) });
          else { curPw.value = ''; newPw.value = ''; setBanner({ kind: 'ok', text: t('pwUpdated') }); }
        },
      },
      el('h3', { class: 'acct-card-title' }, t('changePwHeading')),
      el('div', { class: 'acct-field' }, el('label', {}, t('currentPassword')), curPw),
      el('div', { class: 'acct-field' }, el('label', {}, t('newPassword')), newPw, el('p', { class: 'acct-hint' }, t('pwHint'))),
      el('button', { type: 'submit', class: 'acct-btn' }, t('updatePw'))));
    }

    out.push(el('form', {
      class: 'acct-card',
      onsubmit: async (ev: Event) => {
        ev.preventDefault();
        const val = delInput.value;
        const res = snap.authProvider === 'password'
          ? await deleteAccount({ password: val })
          : await deleteAccount({ confirm: val.trim() === 'DELETE' || val.trim() === 'מחיקה' || val.trim() === 'אויסמעקן' ? 'DELETE' : undefined });
        if (!res.ok) { setBanner({ kind: 'error', text: errorText(res.error) }); return; }
        callbacks.onToast(t('deletedOk'));
        close();
      },
    },
    el('h3', { class: 'acct-card-title' }, t('deleteHeading')),
    el('p', { class: 'acct-hint' }, t('deleteHint')),
    delInput,
    el('button', { type: 'submit', class: 'acct-btn acct-btn-danger' }, t('deleteBtn'))));

    return out;
  };

  const render = (): void => {
    if (disposed) return;
    backdrop.lang = lang;
    backdrop.dir = isRtlLang(lang) ? 'rtl' : 'ltr';
    const snap = getAccountSnapshot();
    if (snap.status !== 'signed_in' || snap.mustChangePassword) {
      renderAuthView(snap);
      return;
    }
    tabsEl.hidden = false;
    head.replaceChildren(
      el('div', { class: 'acct-head-main' },
        el('div', { class: 'acct-avatar', 'aria-hidden': 'true' }, userInitials(snap.user)),
        el('div', {},
          el('p', { class: 'acct-kicker' }, t('titleSignedIn')),
          el('h2', { id: 'acct-modal-title' }, snap.user?.name || snap.user?.email || t('titleSignedIn')),
          el('p', { class: 'acct-subline', dir: 'ltr' }, snap.user?.email || ''))),
      el('button', { type: 'button', class: 'acct-close', 'aria-label': t('close'), onclick: close }, '×'),
    );
    const tabDefs: readonly [AccountModalTab, WordKey][] = [
      ['tours', 'tabTours'],
      ['views', 'tabViews'],
      ['presets', 'tabPresets'],
      ['account', 'tabAccount'],
    ];
    tabsEl.replaceChildren(...tabDefs.map(([id, key]) =>
      el('button', {
        type: 'button',
        role: 'tab',
        class: 'acct-tab',
        'aria-selected': String(tab === id),
        onclick: () => { tab = id; banner = null; render(); },
      }, t(key))));

    const kids: Node[] = [];
    const b = renderBanner();
    if (b) kids.push(b);
    if (!snap.emailVerified && snap.emailConfigured) {
      kids.push(el('div', { class: 'acct-banner', 'data-kind': 'info' },
        el('span', {}, t('verifyBanner')),
        el('button', {
          type: 'button',
          class: 'acct-btn',
          onclick: async () => {
            const res = await resendVerificationEmail();
            if (!res.ok) setBanner({ kind: 'error', text: errorText(res.error) });
            else setBanner({ kind: 'ok', text: t('verifySent') });
          },
        }, t('resendVerify'))));
    }
    if (tab === 'tours') kids.push(...renderToursTab(snap));
    else if (tab === 'views') kids.push(...renderViewsTab(snap));
    else if (tab === 'presets') kids.push(...renderPresetsTab(snap));
    else kids.push(...renderAccountTab(snap));
    body.replaceChildren(...kids);
  };

  const unsub = subscribeAccount(() => {
    if (isOpen && !disposed) render();
  });

  return {
    get isOpen() { return isOpen; },
    open(nextTab, opts) {
      if (disposed) return;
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
    },
    close,
    setLanguage(next) {
      if (lang === next) return;
      lang = next;
      if (isOpen) render();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unsub();
      document.removeEventListener('keydown', onKey, true);
      backdrop.remove();
    },
  };
}

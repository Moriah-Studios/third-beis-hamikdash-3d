/**
 * Zero-Backend 3D Shiur Studio and Player.
 *
 * Lazy-loaded on demand. A library and builder modal lets a teacher launch a starter Shiur or
 * build one. An active Shiur shows a compact player card that moves the 3D scene from stop to
 * stop, asks the stop's question, and ends with a printable summary. A whole lesson lives in the
 * `#shiur=...` URL hash, so nothing is stored on a server unless the user signs in and saves it.
 * The draft in the builder stays on this device (`mikdash-shiur-draft-v1`, see `data/tourDraft.ts`).
 *
 * Every string a lesson holds is rendered with `textContent`. A lesson from a link is untrusted.
 * Every `he` string here is pure Hebrew.
 */
import '../styles/shiur.css';
import { topDialog } from '../cinematic/flythrough';
import { STARTER_SHIURIM } from '../data/curricula';
import { TEMPLE_ERA_MAP, type TempleEraId } from '../data/eras';
import { baseLang, ensureHebrewSources, getLocaleContent, getLocaleEra, getLocaleKeliTitle, getLocaleSourceTitle, getLocalizedSource, isRtlLang, type Lang } from '../data/i18n';
import { PASSPORT_CATALOG } from '../data/progressStore';
import {
  SHIUR_CLOUD_LIMITS,
  SHIUR_ERA_IDS,
  SHIUR_KEILIM_IDS,
  SHIUR_LIGHTINGS,
  SHIUR_LIMITS,
  blankShiurLesson,
  blankShiurStop,
  cloneShiurLesson,
  decodeShiurHash,
  encodeShiurHash,
  newShiurId,
  sanitizeShiurLesson,
  shiurIssues,
  shiurShareUrl,
  type ShiurCameraAmos,
  type ShiurChallenge,
  type ShiurIssue,
  type ShiurLesson,
  type ShiurLighting,
  type ShiurPlayMode,
  type ShiurStop,
  type ShiurText,
} from '../data/lessonSchema';
import {
  getSharedTour,
  lastAccountError,
  refreshAccountData,
  sharedTourToken,
  subscribeAccount,
  type AccountSnapshot,
  type CloudTourRecord,
  type CloudTourSummary,
} from '../data/accountClient';
import { readTourDraft, rememberPendingCopy, takePendingCopy, writeTourDraft, type DraftStorage } from '../data/tourDraft';
import { createNarrator, formatNoVoiceNotice } from '../engine/narrator';
import { sharedShiurId } from '../data/progressStore';
import type { ShittahOptions } from '../data/shittos';
import { SOURCE_LIBRARY, SOURCE_MAP } from '../data/sources';
import { SHARED_WORDS, accountDateText, accountErrorText, challengeCountText, copyToClipboard, stopCountText } from './accountShared';
import { scrollIntoContainer } from './scrollGuard';

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

/** What `captureCurrentView` returns: the era, camera and Shittah choices now on screen. */
export interface ShiurCapturedView {
  era: TempleEraId;
  cameraAmos: ShiurCameraAmos;
  shittah?: Partial<ShittahOptions>;
}

export interface ShiurStopContext {
  index: number;
  total: number;
  lesson: ShiurLesson;
  preview: boolean;
  /** False once a later stop, or the end of the Shiur, has replaced this one. Check it after any await. */
  isCurrent(): boolean;
}

export interface ShiurCompletion {
  id: string;
  title: string;
  titleEn?: string;
  titleHe?: string;
  score: number;
  total: number;
}

export interface ShiurStudioCallbacks {
  /** Move the scene to the stop: era, camera, Keilim Studio vessel, Kedushah overlay and Shittah. May return a promise. */
  applyStop(stop: ShiurStop, context: ShiurStopContext): void | Promise<void>;
  /** The era, camera (in amos) and Shittah choices of the scene now on screen. */
  captureCurrentView(): ShiurCapturedView;
  /** Open a primary source in the sources drawer. */
  openSource(sourceId: string): void;
  /** A Shiur reached its summary. Not called for a builder preview. */
  onComplete?(result: ShiurCompletion): void;
  /** The Shiur ended (closed, exited, or dismissed after its summary). Restore the scene here. */
  onExit?(): void;
  /** `active` or `modalOpen` changed. Use it to guard global shortcuts and the HUD. */
  onStateChange?(state: { active: boolean; modalOpen: boolean }): void;
  /** Optional account integration for cloud-saved custom tours (up to 24 stops & short share links). */
  getAccount?(): AccountSnapshot;
  openAccount?(tab?: 'tours' | 'account'): void;
  loadMyTour?(id: string): Promise<CloudTourRecord | null>;
  saveMyTour?(lesson: ShiurLesson, existingId?: string | null): Promise<{ ok: true; tour: CloudTourRecord } | { ok: false; error: string }>;
  deleteMyTour?(id: string): Promise<boolean>;
  shareMyTour?(id: string, visibility: 'private' | 'unlisted', rotate?: boolean): Promise<{ ok: true; visibility: 'private' | 'unlisted'; shareUrl: string | null } | { ok: false; error: string }>;
  onSpeakingChange?(speaking: boolean): void;
}

export interface ShiurStudio {
  /** Open the library, saved tours, or builder modal. */
  openLibrary(tab?: 'library' | 'saved' | 'builder'): void;
  /** Load a cloud tour lesson into the builder for editing. */
  editSavedTour(tour: CloudTourRecord): void;
  /** Append a stop (e.g. from a saved 3D view) and open the builder. */
  addStopFromView(stop: ShiurStop): void;
  /**
   * Start a lesson. A `preview` run does not report completion. Unless the caller says that the lesson
   * is `builtIn`, it is marked as shared and completes under an id of its own.
   */
  startLesson(lesson: ShiurLesson, options?: { preview?: boolean; builtIn?: boolean; cloudShared?: boolean; savedTourId?: string }): void;
  /** Start the Shiur in a URL hash. Returns false, and shows a notice, when the hash holds none that can be read. */
  openFromHash(hash: string): boolean;
  /** Close the modal and end any active Shiur. */
  close(): void;
  /** Close only the modal. */
  closeLibrary(): void;
  /**
   * Forward the `sourceId` of a clicked 3D structure. Returns true when the pick answered a pending
   * "Find It in 3D!" challenge, right or wrong, so the caller should not also open the source drawer.
   */
  handleSourcePick(sourceId: string): boolean;
  readonly active: boolean;
  readonly modalOpen: boolean;
  setLanguage(lang: Lang): void;
  dispose(): void;
}

// ---------------------------------------------------------------------------
// Text
// ---------------------------------------------------------------------------

const CLOUD_S = {
  ...SHARED_WORDS,
  tabMyTours: { en: 'My Tours', he: 'הסיורים שלי', yi: 'מיינע שפּאַצירן', fr: 'Mes visites', ru: 'Мои экскурсии', es: 'Mis recorridos' },
  signInPrompt: { en: 'Sign in to save custom tours (up to 24 stops) to your account and create short unlisted share links.', he: 'היכנסו כדי לשמור סיורים אישיים (עד 24 תחנות) בחשבונכם וליצור קישורי שיתוף קצרים.', yi: 'גייט אַריין צו האַלטן אייגענע שפּאַצירן (ביז 24 פּונקטן) אינעם קאָנטע און מאַכן קורצע שער־לינקס.', fr: 'Connectez-vous pour enregistrer vos visites (jusqu’à 24 étapes) dans votre compte et créer des liens de partage courts et non répertoriés.', ru: 'Войдите, чтобы сохранять экскурсии (до 24 остановок) в аккаунте и создавать короткие ссылки, доступные только тем, кому вы их отправите.', es: 'Inicie sesión para guardar recorridos (hasta 24 paradas) en su cuenta y crear enlaces cortos no listados para compartir.' },
  signInBtn: { en: 'Sign In / Create Account', he: 'כניסה / יצירת חשבון', yi: 'אַריינגיין / מאַכן אַ קאָנטע', fr: 'Connexion / Créer un compte', ru: 'Войти / Создать аккаунт', es: 'Entrar / Crear cuenta' },
  noSaved: { en: 'You have not saved any custom tours yet. Build one in Create / Edit and save it to your account.', he: 'טרם שמרתם סיורים אישיים. בנו סיור בלשונית יצירה ועריכה ושמרו בחשבון.', yi: 'איר האָט נאָך ניט געהאַלטן קיין אייגענע שפּאַצירן. בויט איינעם אין יצירה און האַלט אים.', fr: 'Vous n’avez encore enregistré aucune visite. Créez-en une dans l’éditeur, puis enregistrez-la dans votre compte.', ru: 'У вас пока нет сохранённых экскурсий. Создайте экскурсию в редакторе и сохраните её в аккаунте.', es: 'Aún no ha guardado ningún recorrido. Cree uno en el editor y guárdelo en su cuenta.' },
  saveAccount: { en: 'Save to Account', he: 'שמירה בחשבון', yi: 'האַלטן אינעם קאָנטע', fr: 'Enregistrer dans le compte', ru: 'Сохранить в аккаунт', es: 'Guardar en cuenta' },
  saveAsNew: { en: 'Save as New', he: 'שמירה כסיור חדש', yi: 'האַלטן ווי אַ נייעם', fr: 'Enregistrer comme nouveau', ru: 'Сохранить как новый', es: 'Guardar como nuevo' },
  savedOk: { en: 'Saved to your account.', he: 'נשמר בחשבון שלכם.', yi: 'געהאַלטן אין אייער קאָנטע.', fr: 'Enregistré dans votre compte.', ru: 'Сохранено в аккаунте.', es: 'Guardado en su cuenta.' },
  saveCopy: { en: 'Save a Copy', he: 'שמירת עותק', yi: 'האַלטן אַ קאָפּיע', fr: 'Enregistrer une copie', ru: 'Сохранить копию', es: 'Guardar copia' },
  copyShortLink: { en: 'Copy Short Share Link', he: 'העתקת קישור קצר', yi: 'קאָפּירן קורצן לינק', fr: 'Copier le lien court', ru: 'Копировать короткую ссылку', es: 'Copiar enlace corto' },
  makePrivate: { en: 'Disable Share Link', he: 'ביטול קישור שיתוף', yi: 'פאַרמאַכן דעם לינק', fr: 'Désactiver le lien', ru: 'Отключить ссылку', es: 'Desactivar enlace' },
  privateBadge: { en: 'Private', he: 'פרטי', yi: 'פּריוואַט', fr: 'Privé', ru: 'Личная', es: 'Privado' },
  unlistedBadge: { en: 'Unlisted link', he: 'קישור לא־רשום', yi: 'אומגעליסטעטער לינק', fr: 'Lien non répertorié', ru: 'По ссылке', es: 'Enlace oculto' },
  playModeLabel: { en: 'Tour playback style', he: 'סגנון הפעלת הסיור', yi: 'אופן פון שפּילן דעם שפּאַציר', fr: 'Mode de lecture', ru: 'Режим воспроизведения', es: 'Modo de reproducción' },
  modeShiur: { en: 'Interactive Shiur (stop-by-stop)', he: 'שיעור אינטראקטיבי (תחנה אחר תחנה)', yi: 'אינטעראַקטיווער שיעור', fr: 'Cours interactif', ru: 'Интерактивный урок', es: 'Clase interactiva' },
  modeGuided: { en: 'Guided Tour (read-aloud & autoplay)', he: 'סיור מודרך (הקראה ומעבר אוטומטי)', yi: 'געפירטער שפּאַציר (פאָרלייענען)', fr: 'Visite guidée (lecture audio)', ru: 'Экскурсия с озвучкой', es: 'Visita guiada (audio automático)' },
  lightingLabel: { en: 'Time of day / lighting', he: 'זמן ביום ותאורה', yi: 'צייט פונעם טאָג און ליכט', fr: 'Moment de la journée', ru: 'Время суток и свет', es: 'Hora del día e iluminación' },
  lightingKeep: { en: 'Keep current lighting', he: 'לשמור על התאורה הנוכחית', yi: 'האַלטן דאָס איצטיגע ליכט', fr: 'Conserver l’éclairage', ru: 'Оставить текущий свет', es: 'Mantener iluminación' },
  lighting_dawn: { en: 'Dawn', he: 'עלות השחר', yi: 'פאַרטאָג', fr: 'Aube', ru: 'Рассвет', es: 'Amanecer' },
  lighting_morning: { en: 'Morning', he: 'בוקר', yi: 'אינדערפרי', fr: 'Matin', ru: 'Утро', es: 'Mañana' },
  lighting_noon: { en: 'Noon', he: 'צהריים', yi: 'מיטאָג', fr: 'Midi', ru: 'Полдень', es: 'Mediodía' },
  lighting_afternoon: { en: 'Afternoon', he: 'אחר הצהריים', yi: 'נאָכמיטאָג', fr: 'Après-midi', ru: 'День', es: 'Tarde' },
  lighting_sunset: { en: 'Sunset', he: 'שקיעה', yi: 'זונאונטערגאַנג', fr: 'Coucher de soleil', ru: 'Закат', es: 'Atardecer' },
  lighting_night: { en: 'Night', he: 'לילה', yi: 'נאַכט', fr: 'Nuit', ru: 'Ночь', es: 'Noche' },
  readAloudOn: { en: 'Stop Auto-Read', he: 'עצירת הקראה', yi: 'אָפּשטעלן פאָרלייענען', fr: 'Arrêter la lecture', ru: 'Стоп озвучка', es: 'Detener lectura' },
  readAloudOff: { en: 'Read Aloud & Auto', he: 'הקראה ומעבר אוטומטי', yi: 'פאָרלייענען אויטאָמאַטיש', fr: 'Lire à haute voix', ru: 'Озвучивать авто', es: 'Leer en voz alta' },
  deleteBtn: { en: 'Delete', he: 'מחיקה', yi: 'אַוועקנעמען', fr: 'Supprimer', ru: 'Удалить', es: 'Eliminar' },
  editBtn: { en: 'Edit', he: 'עריכה', yi: 'ענדערן', fr: 'Modifier', ru: 'Изменить', es: 'Editar' },
  shortLinkCopied: { en: 'Short share link copied.', he: 'קישור השיתוף הקצר הועתק.', yi: 'דער קורצער לינק איז קאָפּירט געוואָרן.', fr: 'Lien court copié.', ru: 'Короткая ссылка скопирована.', es: 'Enlace corto copiado.' },
  hashMaxWarn: { en: 'Links without an account hold at most 8 stops. Save to your account for up to 24 stops.', he: 'קישורים ללא חשבון מוגבלים ל־8 תחנות. שמרו בחשבון עבור עד 24 תחנות.', yi: 'לינקס אָן אַ קאָנטע האָבן ביז 8 פּונקטן. האַלט אינעם קאָנטע פאַר ביז 24.', fr: 'Les liens sans compte sont limités à 8 étapes. Enregistrez la visite dans votre compte pour aller jusqu’à 24.', ru: 'Ссылки без аккаунта вмещают до 8 остановок. Сохраните экскурсию в аккаунте, чтобы было до 24.', es: 'Los enlaces sin cuenta admiten hasta 8 paradas. Guarde el recorrido en su cuenta para llegar a 24.' },
  createShortLink: { en: 'Create Short Share Link', he: 'יצירת קישור קצר', yi: 'מאַכן אַ קורצן לינק', fr: 'Créer un lien court', ru: 'Создать короткую ссылку', es: 'Crear enlace corto' },
  linkIsOlder: { en: 'The short link shows the last version you saved. Save to your account to update it.', he: 'הקישור הקצר מציג את הגרסה האחרונה ששמרתם. שמרו בחשבון כדי לעדכן אותו.', yi: 'דער קורצער לינק ווייזט די לעצטע ווערסיע וואָס איר האָט געהאַלטן. האַלט אינעם קאָנטע צו דערהיינטיגן אים.', fr: 'Le lien court montre la dernière version enregistrée. Enregistrez dans votre compte pour le mettre à jour.', ru: 'Короткая ссылка показывает последнюю сохранённую версию. Сохраните экскурсию в аккаунте, чтобы обновить её.', es: 'El enlace corto muestra la última versión guardada. Guarde en su cuenta para actualizarlo.' },
  draftNotStored: { en: 'This browser does not keep drafts. Save to your account or copy the link before you leave.', he: 'הדפדפן אינו שומר טיוטות. שמרו בחשבון או העתיקו את הקישור לפני היציאה.', yi: 'דער בראַוזער האַלט ניט קיין טיוטעס. האַלט אינעם קאָנטע אָדער קאָפּירט דעם לינק איידער איר גייט אַרויס.', fr: 'Ce navigateur ne conserve pas les brouillons. Enregistrez dans votre compte ou copiez le lien avant de partir.', ru: 'Этот браузер не хранит черновики. Сохраните экскурсию в аккаунте или скопируйте ссылку перед уходом.', es: 'Este navegador no conserva borradores. Guarde en su cuenta o copie el enlace antes de salir.' },
  tourGone: { en: 'This tour is no longer in your account. Your draft is still here. Save it again to keep it.', he: 'סיור זה אינו עוד בחשבון שלכם. הטיוטה עדיין כאן. שמרו אותה שוב כדי לא לאבד אותה.', yi: 'דער שפּאַציר איז מער ניטאָ אין אייער קאָנטע. די טיוטע איז נאָך דאָ. האַלט זי נאָכאַמאָל.', fr: 'Cette visite n’est plus dans votre compte. Votre brouillon est toujours ici. Enregistrez-le de nouveau pour le garder.', ru: 'Этой экскурсии больше нет в аккаунте. Черновик остался здесь. Сохраните его ещё раз.', es: 'Este recorrido ya no está en su cuenta. El borrador sigue aquí. Guárdelo de nuevo para conservarlo.' },
  copyAfterSignIn: { en: 'Sign in, and a copy of this tour will be saved to your account.', he: 'היכנסו לחשבון, ועותק של הסיור יישמר בו.', yi: 'גייט אַריין אין קאָנטע, און אַ קאָפּיע פונעם שפּאַציר וועט געהאַלטן ווערן.', fr: 'Connectez-vous et une copie de cette visite sera enregistrée dans votre compte.', ru: 'Войдите, и копия этой экскурсии сохранится в вашем аккаунте.', es: 'Inicie sesión y se guardará una copia de este recorrido en su cuenta.' },
  waitsForAnswer: { en: 'Autoplay waits for your answer. Press Next to skip the question.', he: 'המעבר האוטומטי ממתין לתשובתכם. לחצו על הבא כדי לדלג על השאלה.', yi: 'דאָס אויטאָמאַטישע שפּילן וואַרט אויף אייער ענטפער. דריקט ווייטער צו איבערהיפּן די פראַגע.', fr: 'La lecture automatique attend votre réponse. Passez à l’étape suivante pour ignorer la question.', ru: 'Автовоспроизведение ждёт вашего ответа. Чтобы пропустить вопрос, перейдите дальше.', es: 'La reproducción automática espera su respuesta. Pase a la parada siguiente para omitir la pregunta.' },
} as const;
type CloudWordKey = keyof typeof CLOUD_S;

const S = {
  kicker: ['Build & Share in 3D', 'בנייה ושיתוף בתלת־ממד'],
  heading: ['Custom Tours & Shiurim', 'סיורים ושיעורים אישיים'],
  close: ['Close', 'סגירה'],
  tabStarter: ['Starter Shiurim', 'שיעורי יסוד'],
  tabBuilder: ['Create / Edit Shiur', 'יצירה ועריכה'],
  libraryIntro: [
    'Start a ready-made Shiur, or remix one in the builder. Every Shiur lives inside its own link, so nothing needs a sign-in.',
    'התחילו שיעור מוכן, או שנו אותו בעורך. כל שיעור נשמר בתוך הקישור שלו, ולכן אין צורך בהרשמה.',
  ],
  start: ['Start Shiur', 'התחלת השיעור'],
  remix: ['Remix in Builder', 'עריכה בעורך'],
  openLinkTitle: ['Open a shared Shiur', 'פתיחת שיעור שקיבלתם'],
  pasteLink: ['Paste a Shiur link', 'הדביקו קישור לשיעור'],
  open: ['Open', 'פתיחה'],
  badLink: ['That link does not hold a Shiur that can be read.', 'הקישור אינו מכיל שיעור שאפשר לקרוא.'],
  details: ['Shiur details', 'פרטי השיעור'],
  titleEn: ['Title (English)', 'כותרת (אנגלית)'],
  titleHe: ['Title (Hebrew, optional)', 'כותרת (עברית, לא חובה)'],
  author: ['Author or teacher', 'מחבר או מורה'],
  descEn: ['Description (English, optional)', 'תיאור (אנגלית, לא חובה)'],
  descHe: ['Description (Hebrew, optional)', 'תיאור (עברית, לא חובה)'],
  stops: ['Stops ({0} of {1})', 'תחנות ({0} מתוך {1})'],
  stopN: ['Stop {0}', 'תחנה {0}'],
  untitled: ['Untitled', 'ללא כותרת'],
  up: ['Move up', 'הזזה למעלה'],
  down: ['Move down', 'הזזה למטה'],
  remove: ['Remove stop', 'מחיקת התחנה'],
  addStop: ['Add stop', 'הוספת תחנה'],
  stopTitleEn: ['Stop title (English)', 'כותרת התחנה (אנגלית)'],
  stopTitleHe: ['Stop title (Hebrew, optional)', 'כותרת התחנה (עברית, לא חובה)'],
  noteEn: ['Teacher note (English)', 'הערת המורה (אנגלית)'],
  noteHe: ['Teacher note (Hebrew, optional)', 'הערת המורה (עברית, לא חובה)'],
  era: ['Era', 'תקופה'],
  capture: ['Capture Current 3D View', 'צילום התצוגה התלת־ממדית הנוכחית'],
  captured: ['Camera saved: {0}', 'המצלמה נשמרה: {0}'],
  captureFail: ['The 3D view could not be captured.', 'לא ניתן היה לצלם את התצוגה התלת־ממדית.'],
  noCapture: ['No camera saved. The 3D view stays where it is.', 'לא נשמרה מצלמה. התצוגה התלת־ממדית נשארת במקומה.'],
  clearView: ['Clear camera', 'ניקוי המצלמה'],
  shittahSaved: ['{0} Shittah choices saved', 'נשמרו {0} בחירות בשיטות'],
  keli: ['Keilim Studio vessel', 'כלי לעיון בסטודיו הכלים'],
  none: ['None', 'ללא'],
  kedushah: ['Highlight Kedushah zones on this stop', 'הדגשת אזורי הקדושה בתחנה זו'],
  source: ['Primary source', 'מקור ראשוני'],
  filter: ['Search sources', 'חיפוש מקורות'],
  noSource: ['No source', 'ללא מקור'],
  challenge: ['Challenge', 'אתגר'],
  chNone: ['No challenge', 'ללא אתגר'],
  chMc: ['Multiple choice', 'שאלה עם בחירה'],
  chFind: ['Find It in 3D!', 'מצאו אותו בתלת־ממד'],
  promptEn: ['Question (English)', 'שאלה (אנגלית)'],
  promptHe: ['Question (Hebrew, optional)', 'שאלה (עברית, לא חובה)'],
  choiceEn: ['Choice {0} (English)', 'תשובה {0} (אנגלית)'],
  choiceHe: ['Choice {0} (Hebrew, optional)', 'תשובה {0} (עברית, לא חובה)'],
  correctOne: ['Correct answer', 'התשובה הנכונה'],
  addChoice: ['Add choice', 'הוספת תשובה'],
  removeChoice: ['Remove choice', 'מחיקת התשובה'],
  explainEn: ['Explanation (English)', 'הסבר (אנגלית)'],
  explainHe: ['Explanation (Hebrew, optional)', 'הסבר (עברית, לא חובה)'],
  targets: ['Structures to find', 'מבנים לחיפוש'],
  addTarget: ['Add a structure', 'הוספת מבנה'],
  hintEn: ['Hint (English, optional)', 'רמז (אנגלית, לא חובה)'],
  hintHe: ['Hint (Hebrew, optional)', 'רמז (עברית, לא חובה)'],
  preview: ['Preview Shiur', 'תצוגה מקדימה של השיעור'],
  invalidHebrew: ['Hebrew fields cannot contain Latin letters. Please correct the highlighted field before sharing.', 'אין לכתוב אותיות לועזיות בשדות העברית. יש לתקן את השדה המסומן לפני השיתוף.'],
  copyLink: ['Copy Shareable Link', 'העתקת קישור לשיתוף'],
  linkCopied: ['Link copied ({0} characters).', 'הקישור הועתק ({0} תווים).'],
  linkManual: ['Copy the link from the box below.', 'העתיקו את הקישור מהתיבה שלמטה.'],
  linkLong: ['This link is long ({0} characters). Shorten the notes if a chat app cuts it.', 'הקישור ארוך ({0} תווים). קצרו את ההערות אם אפליקציית הודעות חותכת אותו.'],
  blank: ['Start a blank Shiur', 'שיעור חדש וריק'],
  confirmBlank: ['Discard the current draft?', 'למחוק את הטיוטה הנוכחית?'],
  stopOf: ['Stop {0} of {1}', 'תחנה {0} מתוך {1}'],
  prev: ['Previous', 'הקודם'],
  next: ['Next', 'הבא'],
  finish: ['Finish', 'סיום'],
  viewSource: ['View Primary Source', 'צפייה במקור'],
  collapse: ['Minimise', 'צמצום'],
  expand: ['Expand', 'הרחבה'],
  exit: ['Exit Shiur', 'יציאה מהשיעור'],
  backToBuilder: ['Back to Builder', 'חזרה לעורך'],
  previewBadge: ['Preview', 'תצוגה מקדימה'],
  sharedNotice: ['Shared lesson · not reviewed by this site', 'שיעור משותף · לא נבדק על ידי האתר'],
  sharedAuthor: ['Author named in the link:', 'שם המחבר כפי שנכתב בקישור:'],
  findPrompt: ['Select the structure in 3D…', 'בחרו את המבנה בתצוגה התלת־ממדית…'],
  showHint: ['Hint', 'רמז'],
  showAnswer: ['Show answer', 'הצגת התשובה'],
  correct: ['Correct!', 'נכון!'],
  notQuite: ['Not quite.', 'לא בדיוק.'],
  found: ['You found it: {0}.', 'מצאתם: {0}.'],
  pickedWas: ['That is the {0}.', 'זה {0}.'],
  lookDir: ['Look further {0}.', 'חפשו {0}.'],
  littleJoin: ['and a little', 'ומעט'],
  east: ['east', 'מזרחה'],
  west: ['west', 'מערבה'],
  north: ['north', 'צפונה'],
  south: ['south', 'דרומה'],
  closeBy: ['You are close. Look at the structures right around it.', 'אתם קרובים. עיינו במבנים שסביבו.'],
  otherPart: ['Try another part of the scene.', 'נסו חלק אחר בסצנה.'],
  answerWas: ['The answer: {0}.', 'התשובה: {0}.'],
  complete: ['Shiur complete', 'השיעור הושלם'],
  score: ['Score: {0} of {1}', 'ציון: {0} מתוך {1}'],
  noQuestions: ['This Shiur has no questions.', 'בשיעור זה אין שאלות.'],
  sourcesCited: ['Primary sources cited', 'מקורות שצוטטו'],
  print: ['Print Summary Sheet', 'הדפסת דף סיכום'],
  restart: ['Restart', 'התחלה מחדש'],
  stCorrect: ['Correct', 'נכון'],
  stMissed: ['Missed', 'לא נכון'],
  stSkipped: ['Not answered', 'לא נענה'],
  answerLabel: ['Answer', 'תשובה'],
  by: ['By {0}', 'מאת {0}'],
  stopsHeading: ['Stops', 'התחנות'],
  progress: ['Progress', 'התקדמות'],
} as const satisfies Record<string, readonly [string, string]>;

type StringKey = keyof typeof S;

// ---------------------------------------------------------------------------
// DOM helpers. Text always goes in as a text node.
// ---------------------------------------------------------------------------

type Child = Node | string | null | false | undefined;
type Attrs = Record<string, unknown>;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') el.className = String(value);
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    else if (key === 'value') (el as unknown as HTMLInputElement).value = String(value);
    else if (key === 'checked') (el as unknown as HTMLInputElement).checked = true;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const kid of kids) if (kid !== null && kid !== false && kid !== undefined) el.append(kid);
  return el;
}

const fmt = (template: string, ...args: (string | number)[]): string => template.replace(/\{(\d)\}/g, (_, i: string) => String(args[Number(i)] ?? ''));

const setHidden = (el: HTMLElement, hidden: boolean): void => {
  el.hidden = hidden;
  el.toggleAttribute('inert', hidden);
};

const SVG_NS = 'http://www.w3.org/2000/svg';
function svgIcon(pathD: string, size = 14): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', pathD);
  svg.append(path);
  return svg;
}

const ICON_CHEVRON_DOWN = 'M3.5 6 8 10.5 12.5 6';
const ICON_CHEVRON_UP = 'M3.5 10 8 5.5 12.5 10';
const ICON_ARROW_UP = 'M8 12.5V3.5M4.5 7 8 3.5 11.5 7';
const ICON_ARROW_DOWN = 'M8 3.5v9M4.5 9 8 12.5 11.5 9';
const HE_CHOICE_MARKS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'] as const;

const FOCUSABLE = 'summary, a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// ---------------------------------------------------------------------------
// Results of one run
// ---------------------------------------------------------------------------

interface StopResult {
  status: 'open' | 'correct' | 'wrong' | 'revealed';
  /** A multiple-choice answer that was picked. */
  picked?: number;
  /** Wrong clicks in a "Find It in 3D!" challenge. */
  misses: number;
  feedback?: string;
  hintShown: boolean;
}

const MISSES_ALLOWED = 2;

function pointOf(stop: ShiurStop, result: StopResult): number {
  const c = stop.challenge;
  if (!c) return 0;
  if (c.kind === 'mc') return result.status === 'correct' ? 1 : 0;
  return result.status === 'correct' && result.misses <= MISSES_ALLOWED ? 1 : 0;
}

function sourcesOf(lesson: ShiurLesson): string[] {
  const ids: string[] = [];
  const add = (id: string | undefined) => { if (id && !ids.includes(id)) ids.push(id); };
  for (const stop of lesson.stops) {
    add(stop.sourceId);
    const c = stop.challenge;
    if (c?.kind === 'mc') add(c.sourceId);
    if (c?.kind === 'find3d') c.targetSourceIds.forEach(add);
  }
  return ids;
}

// ---------------------------------------------------------------------------
// The studio
// ---------------------------------------------------------------------------

export function createShiurStudio(container: HTMLElement, callbacks: ShiurStudioCallbacks, initialLang: Lang = 'en'): ShiurStudio {
  /** A browser that blocks storage throws as soon as it is touched. Use a stand-in that keeps nothing. */
  const storageOf = (open: () => Storage): DraftStorage => {
    try {
      return open();
    } catch {
      return { getItem: () => null, setItem() { throw new Error('Storage is blocked.'); }, removeItem() {} };
    }
  };
  const deviceStorage = storageOf(() => window.localStorage);
  const sessionStorage = storageOf(() => window.sessionStorage);
  const saved = readTourDraft(deviceStorage);
  let lang: Lang = initialLang;
  let tab: 'library' | 'saved' | 'builder' = 'library';
  let modalOpen = false;
  let draft: ShiurLesson = saved?.lesson ?? blankShiurLesson();
  let draftDirty = saved?.dirty ?? false;
  let editingTourId: string | null = saved?.editingTourId ?? null;
  let editingTourShareUrl: string | null = saved?.shareUrl ?? null;
  let editingTourVisibility: 'private' | 'unlisted' = saved?.visibility ?? 'private';
  /** Counts edits, so that a save which was overtaken by typing does not mark the newer text as saved. */
  let draftEdits = 0;
  let toldNotStored = false;
  const openStops = new WeakSet<ShiurStop>();
  let lastLink = editingTourShareUrl ?? '';

  /** An open question. `opener` is the `data-asks` of the button that raised it, for returning the focus. */
  type Question =
    | { kind: 'blank' | 'share' }
    | { kind: 'remix'; starter: ShiurLesson }
    | { kind: 'edit'; tour: CloudTourRecord }
    | { kind: 'fix'; lesson: ShiurLesson }
    | { kind: 'deleteTour'; tourId: string }
    | { kind: 'removeStop'; stopIndex: number }
    | { kind: 'removeChoice'; stopIndex: number; choiceIndex: number };
  let pendingConfirm: Question | null = null;
  let confirmOpener = '';

  /**
   * The only writer of the draft. Call it after every change; `dirty` is false right after a save to the account.
   * `keep` is false for an empty new tour, which removes the stored draft.
   */
  const persistDraft = (dirty = true, keep = true): void => {
    if (dirty) draftEdits += 1;
    draftDirty = dirty;
    const stored = writeTourDraft(deviceStorage, keep ? {
      lesson: draft, dirty, editingTourId, shareUrl: editingTourShareUrl, visibility: editingTourVisibility,
    } : null);
    if (!stored && !toldNotStored) {
      toldNotStored = true;
      toast(tc('draftNotStored'));
    }
    showLinkAge();
  };
  /** Put another lesson in the builder. `tour` is the saved tour it belongs to. */
  const setDraft = (next: ShiurLesson, tour: Pick<CloudTourRecord, 'id' | 'shareUrl' | 'visibility'> | null, dirty: boolean): void => {
    draft = next;
    linkDraftTo(tour);
    lastLink = editingTourShareUrl ?? '';
    persistDraft(dirty);
  };
  const linkDraftTo = (tour: Pick<CloudTourRecord, 'id' | 'shareUrl' | 'visibility'> | null): void => {
    editingTourId = tour?.id ?? null;
    editingTourVisibility = tour?.visibility ?? 'private';
    editingTourShareUrl = editingTourVisibility === 'unlisted' ? tour?.shareUrl ?? null : null;
  };
  /** A shared link shows the last saved version. Say so while the draft is ahead of it. */
  const showLinkAge = (): void => {
    const note = modalBody.querySelector<HTMLElement>('.shiur-link-age');
    if (note) note.hidden = !(draftDirty && editingTourShareUrl);
  };
  const CONFIRM_WORDS: Readonly<Record<Lang, {
    blankPrompt: string; blankYes: string;
    remixPrompt: string; remixYes: string;
    removeStopPrompt: string; removeStopYes: string;
    removeChoicePrompt: string; removeChoiceYes: string;
    editPrompt: string; fixPrompt: string;
    exitPrompt: string; exitYes: string; exitNo: string;
    cancel: string;
  }>> = {
    en: {
      blankPrompt: 'Discard your current draft and start a blank lesson?',
      blankYes: 'Discard & Reset',
      remixPrompt: 'Replace your current unsaved draft with this starter lesson?',
      remixYes: 'Replace Draft',
      removeStopPrompt: 'Remove this stop from the lesson?',
      removeStopYes: 'Remove Stop',
      removeChoicePrompt: 'Remove this answer choice?',
      removeChoiceYes: 'Remove Choice',
      editPrompt: 'Your draft has changes that are not saved to your account. Replace it with this saved tour?',
      fixPrompt: 'This lesson has Latin letters in its Hebrew text. It must be corrected in the builder before it can play. Replace your current draft with it?',
      exitPrompt: 'Leave this Shiur? Your answers and your place in it will be lost.',
      exitYes: 'Leave Shiur',
      exitNo: 'Keep Learning',
      cancel: 'Cancel',
    },
    he: {
      blankPrompt: 'למחוק את הטיוטה הנוכחית ולהתחיל שיעור ריק?',
      blankYes: 'מחיקה ואיפוס',
      remixPrompt: 'להחליף את הטיוטה הנוכחית בשיעור פתיחה זה?',
      remixYes: 'החלפת טיוטה',
      removeStopPrompt: 'להסיר תחנה זו מן השיעור?',
      removeStopYes: 'הסרת תחנה',
      removeChoicePrompt: 'להסיר אפשרות תשובה זו?',
      removeChoiceYes: 'הסרת אפשרות',
      editPrompt: 'בטיוטה יש שינויים שלא נשמרו בחשבון. להחליף אותה בסיור השמור?',
      fixPrompt: 'בשיעור זה יש אותיות לועזיות בתוך העברית, ויש לתקן אותן בעורך לפני ההפעלה. להחליף בו את הטיוטה הנוכחית?',
      exitPrompt: 'לצאת מן השיעור? התשובות והמקום שבו אתם עומדים לא יישמרו.',
      exitYes: 'יציאה מן השיעור',
      exitNo: 'המשך הלימוד',
      cancel: 'ביטול',
    },
    yi: {
      blankPrompt: 'אויסמעקן די איצטיגע טיוטע און אָנהייבן אַ ליידיגן שיעור?',
      blankYes: 'אויסמעקן און איבערשטעלן',
      remixPrompt: 'פאַרבייטן די איצטיגע טיוטע מיט דעם אָנהייב־שיעור?',
      remixYes: 'פאַרבייטן טיוטע',
      removeStopPrompt: 'אַראָפּנעמען דעם פּונקט פונעם שיעור?',
      removeStopYes: 'אַראָפּנעמען פּונקט',
      removeChoicePrompt: 'אַראָפּנעמען דעם ענטפער?',
      removeChoiceYes: 'אַראָפּנעמען ענטפער',
      editPrompt: 'אין דער טיוטע זענען דאָ ענדערונגען וואָס זענען ניט געהאַלטן אינעם קאָנטע. פאַרבייטן זי מיטן געהאַלטענעם שפּאַציר?',
      fixPrompt: 'אינעם העברעאישן טעקסט פונעם שיעור זענען דאָ לאַטיינישע אותיות, און מען דאַרף זיי פאַרריכטן פאַרן שפּילן. פאַרבייטן די איצטיגע טיוטע מיט אים?',
      exitPrompt: 'אַרויסגיין פונעם שיעור? די ענטפערס און דער פּלאַץ וואו איר האַלט וועלן ניט געהאַלטן ווערן.',
      exitYes: 'אַרויסגיין',
      exitNo: 'ווייטער לערנען',
      cancel: 'פאַרמאַכן',
    },
    fr: {
      blankPrompt: 'Supprimer le brouillon actuel et repartir d’une leçon vierge ?',
      blankYes: 'Réinitialiser',
      remixPrompt: 'Remplacer votre brouillon actuel par cette leçon modèle ?',
      remixYes: 'Remplacer',
      removeStopPrompt: 'Retirer cette étape de la leçon ?',
      removeStopYes: 'Retirer',
      removeChoicePrompt: 'Retirer ce choix de réponse ?',
      removeChoiceYes: 'Retirer',
      editPrompt: 'Votre brouillon contient des modifications non enregistrées dans votre compte. Le remplacer par cette visite enregistrée ?',
      fixPrompt: 'Le texte hébreu de cette leçon contient des lettres latines, à corriger dans l’éditeur avant la lecture. Remplacer votre brouillon actuel par cette leçon ?',
      exitPrompt: 'Quitter ce Chiour ? Vos réponses et votre progression seront perdues.',
      exitYes: 'Quitter',
      exitNo: 'Continuer l’étude',
      cancel: 'Annuler',
    },
    ru: {
      blankPrompt: 'Удалить текущий черновик и начать пустой урок?',
      blankYes: 'Сбросить',
      remixPrompt: 'Заменить текущий черновик этим стартовым уроком?',
      remixYes: 'Заменить',
      removeStopPrompt: 'Удалить этот этап из урока?',
      removeStopYes: 'Удалить',
      removeChoicePrompt: 'Удалить этот вариант ответа?',
      removeChoiceYes: 'Удалить',
      editPrompt: 'В черновике есть изменения, не сохранённые в аккаунте. Заменить его этой сохранённой экскурсией?',
      fixPrompt: 'В ивритском тексте этого урока есть латинские буквы. Перед запуском их нужно исправить в редакторе. Заменить текущий черновик этим уроком?',
      exitPrompt: 'Выйти из шиура? Ваши ответы и место, на котором Вы остановились, не сохранятся.',
      exitYes: 'Выйти',
      exitNo: 'Продолжить учёбу',
      cancel: 'Отмена',
    },
    es: {
      blankPrompt: '¿Descartar el borrador actual y empezar una lección en blanco?',
      blankYes: 'Descartar',
      remixPrompt: '¿Reemplazar el borrador actual con esta lección modelo?',
      remixYes: 'Reemplazar',
      removeStopPrompt: '¿Eliminar esta parada de la lección?',
      removeStopYes: 'Eliminar',
      removeChoicePrompt: '¿Eliminar esta opción de respuesta?',
      removeChoiceYes: 'Eliminar',
      editPrompt: 'Su borrador tiene cambios que no están guardados en su cuenta. ¿Reemplazarlo con este recorrido guardado?',
      fixPrompt: 'El texto hebreo de esta lección contiene letras latinas y hay que corregirlo en el editor antes de reproducirla. ¿Reemplazar su borrador actual con ella?',
      exitPrompt: '¿Salir de este Shiur? Se perderán sus respuestas y su avance.',
      exitYes: 'Salir',
      exitNo: 'Seguir estudiando',
      cancel: 'Cancelar',
    },
  };
  const cw = () => CONFIRM_WORDS[lang];
  const renderConfirmBar = (prompt: string, confirmLabel: string, onConfirm: () => void, style: 'danger' | 'primary' = 'danger',
    onCancel: () => void = cancelQuestion, cancelLabel: string = cw().cancel): HTMLElement =>
    h('div', { class: 'shiur-confirm-bar', role: 'alertdialog', 'aria-label': prompt },
      h('p', {}, prompt),
      h('div', { class: 'shiur-row' },
        h('button', { type: 'button', class: `shiur-btn shiur-btn-small shiur-btn-${style}`, 'data-shiur-key': 'confirm-yes', onclick: onConfirm }, confirmLabel),
        h('button', { type: 'button', class: 'shiur-btn shiur-btn-small shiur-confirm-cancel', 'data-shiur-key': 'confirm-cancel', onclick: onCancel }, cancelLabel)));
  /** Show the inline question in place and put the focus on Cancel, the harmless answer. */
  function ask(question: Question, opener = ''): void {
    pendingConfirm = question;
    confirmOpener = opener;
    // An older message must not lie over the question.
    clearTimeout(toastTimer);
    toastEl.hidden = true;
    renderModal();
    const bar = modalBody.querySelector<HTMLElement>('.shiur-confirm-bar');
    scrollIntoContainer(bar, modalBody, { block: 'nearest', pad: 12 });
    bar?.querySelector<HTMLElement>('.shiur-confirm-cancel')?.focus({ preventScroll: true });
  }
  function cancelQuestion(): void {
    pendingConfirm = null;
    renderModal();
    (modalBody.querySelector<HTMLElement>(`[data-asks="${confirmOpener}"]`) ?? tabBar.querySelector<HTMLElement>('[aria-selected="true"]'))?.focus({ preventScroll: true });
  }
  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (!draftDirty || disposed) return;
    event.preventDefault();
    event.returnValue = '';
  };
  window.addEventListener('beforeunload', onBeforeUnload);

  let lesson: ShiurLesson | null = null;
  let preview = false;
  let shared = false;
  let cloudShared = false;
  let index = 0;
  let phase: 'stop' | 'summary' = 'stop';
  let results: StopResult[] = [];
  let collapsed = false;
  /** The player is asking whether to leave and lose the answers. */
  let askingToLeave = false;
  let reported = false;
  let applySeq = 0;
  let disposed = false;
  let autoRead = false;
  let autoDwellTimer: ReturnType<typeof setTimeout> | undefined;

  const narrator = createNarrator({
    onSpeakingChange(speaking) { callbacks.onSpeakingChange?.(speaking); },
    onChunk() {},
    onVoicesChange() { if (autoRead && !disposed) renderPlayer(); },
  });
  const clearAutoDwell = (): void => {
    if (autoDwellTimer !== undefined) { clearTimeout(autoDwellTimer); autoDwellTimer = undefined; }
  };
  const tc = (key: CloudWordKey): string => CLOUD_S[key][lang];

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let printNode: HTMLElement | null = null;
  let printTimer: ReturnType<typeof setTimeout> | undefined;
  let returnFocus: HTMLElement | null = null;
  /** What had the focus when the running lesson was opened. */
  let lessonOpener: HTMLElement | null = null;

  const t = (key: StringKey, ...args: (string | number)[]): string =>
    fmt(getLocaleContent(lang)?.shiurWords[key] ?? S[key][baseLang(lang) === 'he' ? 1 : 0], ...args);

  interface SpokenText { text: string; lang: Lang }
  /**
   * The text to show, with the language it is really in. A lesson holds English and Hebrew. The built-in lessons also
   * have a translation in some other languages. An English note in a French or Hebrew page stays English.
   */
  const spoken = (text: ShiurText): SpokenText => {
    if (baseLang(lang) === 'he' && text.he) return { text: text.he, lang: 'he' };
    const translated = getLocaleContent(lang)?.starterShiurim?.[text.en];
    return translated ? { text: translated, lang } : { text: text.en, lang: 'en' };
  };
  const pick = (text: ShiurText): string => spoken(text).text;
  /** An element with one text of a lesson. It carries its own language, so English text in a Hebrew page reads left to right. */
  const bi = <K extends keyof HTMLElementTagNameMap>(tag: K, text: ShiurText, cls = ''): HTMLElementTagNameMap[K] => {
    const shown = spoken(text);
    return h(tag, { class: cls, lang: shown.lang, dir: isRtlLang(shown.lang) ? 'rtl' : 'ltr' }, shown.text);
  };

  // ---- skeleton -----------------------------------------------------------

  const root = h('div', { class: 'shiur-root' });
  const modal = h('div', { class: 'shiur-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'shiur-modal-title', tabindex: '-1' });
  const modalBody = h('div', { class: 'shiur-modal-body', id: 'shiur-panel' });
  const tabBar = h('div', { class: 'shiur-tabs', role: 'tablist' });
  const player = h('section', { class: 'shiur-player', role: 'region' });
  const toastEl = h('div', { class: 'shiur-toast', role: 'status', 'aria-live': 'polite' });
  setHidden(modal, true);
  setHidden(player, true);
  toastEl.hidden = true;
  root.append(modal, player, toastEl);
  container.append(root);

  const emit = (): void => callbacks.onStateChange?.({ active: lesson !== null, modalOpen });

  function toast(message: string): void {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 4200);
  }

  // ---- keyboard -----------------------------------------------------------

  function focusTab(): void {
    modal.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
  }

  function selectTab(next: typeof tab): void {
    tab = next;
    pendingConfirm = null;
    renderModal();
    modalBody.scrollTop = 0;
    focusTab();
  }

  function modalKey(event: KeyboardEvent): void {
    if (!modalOpen || event.defaultPrevented || topDialog() !== modal) return;
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      if (pendingConfirm) cancelQuestion();
      else closeLibrary();
    } else if (event.key === 'Tab') {
      const items = [...modal.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.tabIndex >= 0 && el.getClientRects().length);
      const first = items[0], last = items.at(-1);
      const here = document.activeElement;
      if (!modal.contains(here) || here === modal || here === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus({ preventScroll: true });
      }
    } else if (tabBar.contains(event.target as Node)) {
      const tabs = callbacks.getAccount ? (['library', 'saved', 'builder'] as const) : (['library', 'builder'] as const);
      const direction = baseLang(lang) === 'he' ? -1 : 1;
      let idx = (tabs as readonly string[]).indexOf(tab);
      if (event.key === 'Home') idx = 0;
      else if (event.key === 'End') idx = tabs.length - 1;
      else if (event.key === 'ArrowLeft') idx -= direction;
      else if (event.key === 'ArrowRight') idx += direction;
      else return;
      event.preventDefault();
      selectTab(tabs[(idx + tabs.length) % tabs.length]!);
    }
  }

  function playerEscape(event: KeyboardEvent): void {
    if (modalOpen || !lesson || event.defaultPrevented || event.key !== 'Escape') return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if ((event.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (topDialog()) return;
    if (document.querySelector('.hud.has-drawer, .hud.has-more')) return;
    if (document.body.classList.contains('keilim-studio-active')) return;
    event.preventDefault();
    event.stopPropagation();
    if (askingToLeave) stayInLesson();
    else exitFromPlayer();
  }

  root.addEventListener('keydown', event => {
    if (modalOpen) modalKey(event);
    else if ((event.target as Element).closest('input, textarea, select, [contenteditable]')) event.stopPropagation();
    else playerEscape(event);
  });
  const outsideKey = (event: KeyboardEvent): void => {
    if (!modal.contains(event.target as Node)) {
      if (modalOpen) modalKey(event);
      else playerEscape(event);
    }
  };
  document.addEventListener('keydown', outsideKey, true);
  modal.addEventListener('pointerdown', (event) => { if (event.target === modal) closeLibrary(); });

  // ---- modal --------------------------------------------------------------

  // Keep editor controls associated with their stop even when the stop moves.
  const stopKeys = new WeakMap<ShiurStop, number>();
  let nextStopKey = 0;
  function rememberEditorFocus() {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || !modal.contains(active)) return;
    const stop = active.closest<HTMLElement>('[data-stop-key]');
    const scope = stop ?? modal;
    const selector = active.dataset.field ? `[data-field="${active.dataset.field}"]` : active.tagName;
    const matches = (element: HTMLElement) => [...element.querySelectorAll<HTMLElement>(selector)]
      .filter(el => stop || !el.closest('[data-stop-key]'));
    const index = matches(scope).indexOf(active);
    const caret = (active instanceof HTMLInputElement && active.type === 'text') || active instanceof HTMLTextAreaElement
      ? [active.selectionStart, active.selectionEnd] as const : null;
    return () => {
      const next = stop ? modal.querySelector<HTMLElement>(`[data-stop-key="${stop.dataset.stopKey}"]`) : modal;
      const controls = next && matches(next);
      const control = controls?.[Math.min(index, controls.length - 1)];
      if (active.getAttribute('role') === 'tab') focusTab();
      else if (control && !control.matches(':disabled') && control.getClientRects().length) {
        control.focus({ preventScroll: true });
        if (caret && (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)) control.setSelectionRange(caret[0], caret[1]);
      }
      else if (next && stop) next.querySelector('summary')?.focus({ preventScroll: true });
      else focusTab();
    };
  }

  function renderModal(): void {
    const restore = rememberEditorFocus();
    root.lang = lang;
    root.dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    const close = h('button', { type: 'button', class: 'shiur-icon-btn', 'aria-label': t('close'), onclick: closeLibrary }, '×');
    const tabButton = (id: 'library' | 'saved' | 'builder', label: string) =>
      h('button', {
        type: 'button', role: 'tab', id: 'shiur-tab-' + id, class: 'shiur-tab', 'aria-selected': tab === id ? 'true' : 'false',
        tabindex: tab === id ? '0' : '-1',
        'aria-controls': modalBody.id, onclick: () => selectTab(id),
      }, label);
    if (callbacks.getAccount) {
      tabBar.replaceChildren(tabButton('library', t('tabStarter')), tabButton('saved', tc('tabMyTours')), tabButton('builder', t('tabBuilder')));
    } else {
      tabBar.replaceChildren(tabButton('library', t('tabStarter')), tabButton('builder', t('tabBuilder')));
    }
    modalBody.setAttribute('role', 'tabpanel');
    modalBody.setAttribute('aria-labelledby', 'shiur-tab-' + tab);
    const scroll = modalBody.scrollTop;
    modalBody.replaceChildren(tab === 'library' ? renderLibrary() : tab === 'saved' ? renderSavedTours() : renderBuilder());
    modalBody.scrollTop = scroll;
    modal.replaceChildren(
      h('div', { class: 'shiur-dialog' },
        h('header', { class: 'shiur-head' },
          h('div', {}, h('p', { class: 'shiur-kicker' }, t('kicker')), h('h2', { id: 'shiur-modal-title' }, t('heading'))),
          close),
        tabBar,
        modalBody));
    restore?.();
  }

  function renderLibrary(): HTMLElement {
    const linkDir = (val: string): 'ltr' | 'rtl' => (val.trim().length > 0 ? 'ltr' : (baseLang(lang) === 'he' ? 'rtl' : 'ltr'));
    const linkInput = h('input', {
      type: 'url', class: 'shiur-input', placeholder: t('pasteLink'), 'aria-label': t('pasteLink'),
      dir: linkDir(''),
      oninput: (event: Event) => {
        const el = event.target as HTMLInputElement;
        el.dir = linkDir(el.value);
      },
    });
    const linkError = h('p', { class: 'shiur-error', role: 'alert' });
    linkError.hidden = true;
    const showLinkError = (message: string): void => {
      linkError.textContent = message;
      linkError.hidden = message === '';
      if (message) linkInput.setAttribute('aria-invalid', 'true');
      else linkInput.removeAttribute('aria-invalid');
    };
    const openLink = async (): Promise<void> => {
      const text = linkInput.value.trim();
      const at = text.indexOf('#');
      const lessonFromLink = decodeShiurHash(at >= 0 ? text.slice(at) : text);
      showLinkError('');
      if (lessonFromLink) { startLesson(lessonFromLink); return; }
      // Not a lesson inside a link. It may be a short link to a tour that someone saved and shared.
      const token = sharedTourToken(text);
      if (!token) { showLinkError(t('badLink')); return; }
      const res = await getSharedTour(token);
      if (disposed || !modalOpen) return;
      if (res.ok) startLesson(cloneShiurLesson(res.tour.lesson), { cloudShared: true });
      else showLinkError(accountErrorText(res.error, lang));
    };
    linkInput.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); void openLink(); } });

    return h('div', { class: 'shiur-pane' },
      h('p', { class: 'shiur-intro' }, t('libraryIntro')),
      h('div', { class: 'shiur-cards' }, ...STARTER_SHIURIM.map((starter) => {
        const challenges = starter.stops.filter((stop) => stop.challenge).length;
        const asking = pendingConfirm?.kind === 'remix' && pendingConfirm.starter === starter;
        return h('article', { class: 'shiur-card' },
          bi('h3', starter.title),
          starter.description ? bi('p', starter.description, 'shiur-card-desc') : null,
          h('p', { class: 'shiur-meta' }, `${stopCountText(starter.stops.length, lang)} · ${challengeCountText(challenges, lang)}`),
          h('ol', { class: 'shiur-card-stops' }, ...starter.stops.map((stop) => bi('li', stop.title))),
          h('div', { class: 'shiur-row shiur-card-actions' },
            h('button', { type: 'button', class: 'shiur-btn shiur-btn-primary', onclick: () => startLesson(cloneShiurLesson(starter), { builtIn: true }) }, t('start')),
            h('button', { type: 'button', class: 'shiur-btn', 'data-asks': `remix-${starter.id}`, onclick: () => remix(starter) }, t('remix'))),
          asking ? renderConfirmBar(cw().remixPrompt, cw().remixYes, () => applyRemix(starter)) : null);
      })),
      h('section', { class: 'shiur-section' },
        h('h3', {}, t('openLinkTitle')),
        h('div', { class: 'shiur-row' }, linkInput, h('button', { type: 'button', class: 'shiur-btn', onclick: () => { void openLink(); } }, t('open'))),
        linkError));
  }

  /** Runs one account request at a time. A second press while the first is running does nothing. */
  let accountBusy = false;
  async function withAccount(work: () => Promise<void>): Promise<void> {
    if (accountBusy) return;
    accountBusy = true;
    try {
      await work();
    } catch {
      toast(accountErrorText(null, lang));
    } finally {
      accountBusy = false;
    }
  }

  const accountsAvailable = (snap: AccountSnapshot | undefined): boolean =>
    snap !== undefined && (snap.status === 'signed_in' || (snap.status === 'signed_out' && snap.authConfigured));

  function openSavedTour(id: string, use: (tour: CloudTourRecord) => void): void {
    void withAccount(async () => {
      const rec = await callbacks.loadMyTour?.(id);
      if (disposed) return;
      if (rec) use(rec);
      else toast(accountErrorText(lastAccountError(), lang));
    });
  }

  function deleteSavedTour(id: string): void {
    void withAccount(async () => {
      if (!(await callbacks.deleteMyTour?.(id))) {
        toast(accountErrorText(lastAccountError(), lang));
        return;
      }
      pendingConfirm = null;
      if (editingTourId === id) {
        // The draft is now the only copy.
        linkDraftTo(null);
        lastLink = '';
        persistDraft();
      }
      renderModal();
      focusTab();
      toast(tc('deletedOk'));
    });
  }

  function renderSavedTours(): HTMLElement {
    const snap = callbacks.getAccount?.();
    if (!snap || snap.status === 'loading') return h('div', { class: 'shiur-pane' }, h('p', { class: 'shiur-intro' }, tc('loading')));
    if (!accountsAvailable(snap)) {
      return h('div', { class: 'shiur-pane' }, h('p', { class: 'shiur-intro', role: 'note' }, accountErrorText('auth_not_configured', lang)));
    }
    if (snap.status !== 'signed_in') {
      return h('div', { class: 'shiur-pane' },
        h('p', { class: 'shiur-intro' }, tc('signInPrompt')),
        callbacks.openAccount
          ? h('div', { class: 'shiur-row' },
              h('button', { type: 'button', class: 'shiur-btn shiur-btn-primary', onclick: () => { closeLibrary(); callbacks.openAccount?.('tours'); } }, tc('signInBtn')))
          : null);
    }
    const tours: readonly CloudTourSummary[] = snap.tours;
    const loadProblem = snap.loadError
      ? h('div', { class: 'shiur-confirm-bar' },
        h('p', { role: 'alert' }, `${tc('loadFailed')} ${accountErrorText(snap.loadError, lang)}`),
        h('div', { class: 'shiur-row' },
          h('button', { type: 'button', class: 'shiur-btn shiur-btn-small', onclick: () => { void withAccount(() => refreshAccountData(false)); } }, tc('retry'))))
      : null;
    if (tours.length === 0) {
      return h('div', { class: 'shiur-pane' },
        loadProblem ?? h('p', { class: 'shiur-intro' }, tc('noSaved')),
        h('div', { class: 'shiur-row' },
          h('button', { type: 'button', class: 'shiur-btn shiur-btn-primary', onclick: () => selectTab('builder') }, t('tabBuilder'))));
    }
    return h('div', { class: 'shiur-pane' },
      loadProblem,
      h('div', { class: 'shiur-cards' }, ...tours.map((tour) => {
        const isUnlisted = tour.visibility === 'unlisted' && Boolean(tour.shareUrl);
        const updated = accountDateText(tour.updatedAt, lang, true);
        const asks = `delete-${tour.id}`;
        return h('article', { class: 'shiur-card' },
          bi('h3', tour.title),
          tour.description ? bi('p', tour.description, 'shiur-card-desc') : null,
          h('p', { class: 'shiur-meta' }, [stopCountText(tour.stopCount, lang), isUnlisted ? tc('unlistedBadge') : tc('privateBadge'), updated].filter(Boolean).join(' · ')),
          h('div', { class: 'shiur-row shiur-card-actions' },
            h('button', { type: 'button', class: 'shiur-btn shiur-btn-primary', onclick: () => openSavedTour(tour.id, (rec) => startLesson(cloneShiurLesson(rec.lesson), { savedTourId: rec.id })) }, t('start')),
            h('button', { type: 'button', class: 'shiur-btn', onclick: () => openSavedTour(tour.id, editSavedTour) }, tc('editBtn')),
            isUnlisted && tour.shareUrl
              ? h('button', { type: 'button', class: 'shiur-btn', onclick: (event: Event) => { void copyShortLink(tour.shareUrl!, (event.currentTarget as HTMLElement).closest('article')); } }, tc('copyShortLink'))
              : null,
            callbacks.deleteMyTour
              ? h('button', { type: 'button', class: 'shiur-btn shiur-btn-danger', 'data-asks': asks, onclick: () => ask({ kind: 'deleteTour', tourId: tour.id }, asks) }, tc('deleteBtn'))
              : null),
          pendingConfirm?.kind === 'deleteTour' && pendingConfirm.tourId === tour.id
            ? renderConfirmBar(fmt(tc('deletePrompt'), `\u2068${pick(tour.title)}\u2069`), tc('deleteBtn'), () => deleteSavedTour(tour.id))
            : null);
      })));
  }

  /** A read-only box to copy a link from by hand. */
  const linkField = (url: string): HTMLInputElement => {
    const box = h('input', { type: 'text', class: 'shiur-input shiur-link', readonly: true, dir: 'ltr', 'aria-label': t('copyLink'), value: url });
    box.addEventListener('focus', () => box.select());
    return box;
  };

  /** Copy a short link. If the browser refuses, show the link in `place` and say so. */
  async function copyShortLink(url: string, place: HTMLElement | null): Promise<void> {
    const copied = await copyToClipboard(url, modal);
    toast(copied ? tc('shortLinkCopied') : t('linkManual'));
    if (copied || !place?.isConnected) return;
    let box = place.querySelector<HTMLInputElement>('.shiur-link');
    if (!box) { box = linkField(url); place.append(box); }
    box.value = url;
    box.hidden = false;
    box.focus({ preventScroll: true });
  }

  /** Load a saved tour into the builder. If the draft there has changes that exist nowhere else, ask first. */
  function editSavedTour(rec: CloudTourRecord): void {
    openLibrary('builder');
    if (draftDirty) ask({ kind: 'edit', tour: rec });
    else applySavedTour(rec);
  }

  function applySavedTour(rec: CloudTourRecord): void {
    pendingConfirm = null;
    setDraft(cloneShiurLesson(rec.lesson), rec, false);
    renderModal();
    modalBody.scrollTop = 0;
    focusTab();
  }

  function addStopFromView(stop: ShiurStop): void {
    if (draft.stops.length >= SHIUR_CLOUD_LIMITS.stops) {
      toast(t('stops', draft.stops.length, SHIUR_CLOUD_LIMITS.stops));
      openLibrary('builder');
      return;
    }
    openStops.add(stop);
    draft.stops.push(stop);
    persistDraft();
    openLibrary('builder');
  }

  function applyRemix(starter: ShiurLesson): void {
    const copy = cloneShiurLesson(starter);
    copy.id = newShiurId();
    delete copy.author;
    // Not dirty: nothing is lost if another starter replaces it before the first edit.
    setDraft(copy, null, false);
    selectTab('builder');
  }

  function remix(starter: ShiurLesson): void {
    if (draftDirty) ask({ kind: 'remix', starter }, `remix-${starter.id}`);
    else applyRemix(starter);
  }

  // ---- builder ------------------------------------------------------------

  function rerenderBuilder(): void {
    const restore = rememberEditorFocus();
    const scroll = modalBody.scrollTop;
    modalBody.replaceChildren(renderBuilder());
    modalBody.scrollTop = scroll;
    restore?.();
  }

  function setText(target: Record<string, unknown>, key: string, part: 'en' | 'he', value: string): void {
    const current = (target[key] as ShiurText | undefined) ?? { en: '' };
    if (part === 'he') { if (value) current.he = value; else delete current.he; }
    else current.en = value;
    if (current.en === '' && !current.he && (key === 'description' || key === 'hint')) delete target[key];
    else target[key] = current;
  }

  function textField(labelKey: StringKey, value: string, max: number, onInput: (v: string) => void, opts: { area?: boolean; he?: boolean; auto?: boolean; labelText?: string } = {}): HTMLElement {
    const attrs: Attrs = {
      'data-field': labelKey, class: 'shiur-input', maxlength: max, value,
      dir: opts.auto ? 'auto' : opts.he ? 'rtl' : 'ltr',
      ...(opts.auto ? {} : { lang: opts.he ? 'he' : 'en' }),
      oninput: (event: Event) => {
        const el = event.target as HTMLInputElement | HTMLTextAreaElement;
        if (opts.auto) el.dir = el.value.trim().length > 0 ? 'auto' : (baseLang(lang) === 'he' ? 'rtl' : 'ltr');
        onInput(el.value);
        persistDraft();
      },
    };
    const control = opts.area ? h('textarea', { ...attrs, rows: 3 }, value) : h('input', { ...attrs, type: 'text' });
    if (opts.auto && value.trim().length === 0) control.dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    return h('label', { class: 'shiur-field' }, h('span', {}, opts.labelText ?? t(labelKey)), control);
  }

  /** Two inputs for one bilingual text, English then Hebrew. */
  function pairFields(enKey: StringKey, heKey: StringKey, target: Record<string, unknown>, key: string, max: number, area = false, label?: [string, string], onEdit?: () => void): HTMLElement {
    const text = (target[key] as ShiurText | undefined) ?? { en: '' };
    return h('div', { class: 'shiur-pair' },
      textField(enKey, text.en, max, (v) => { setText(target, key, 'en', v); onEdit?.(); }, { area, labelText: label?.[0] }),
      textField(heKey, text.he ?? '', max, (v) => { setText(target, key, 'he', v); onEdit?.(); }, { area, he: true, labelText: label?.[1] }));
  }

  function selectField(labelKey: StringKey, options: { value: string; label: string }[], value: string, onChange: (v: string) => void): HTMLElement {
    const select = h('select', { 'data-field': labelKey, class: 'shiur-input', onchange: (event: Event) => onChange((event.target as HTMLSelectElement).value) },
      ...options.map((o) => h('option', { value: o.value, ...(o.value === value ? { selected: true } : {}) }, o.label)));
    return h('label', { class: 'shiur-field' }, h('span', {}, t(labelKey)), select);
  }

  const sourceLabel = (id: string): string => {
    const entry = SOURCE_MAP[id];
    if (!entry) return id;
    const locTitle = getLocaleSourceTitle(lang, id);
    if (locTitle) return locTitle;
    return baseLang(lang) === 'he' ? entry.titleHe : entry.titleEn;
  };

  const sortedSources = [...SOURCE_LIBRARY].sort((a, b) => a.titleEn.localeCompare(b.titleEn));

  /** A filter box above a select of every source. The picked source stays listed whatever the filter says. */
  function sourcePicker(current: string | undefined, allowNone: boolean, onPick: (id: string | undefined) => void, labelKey: StringKey): HTMLElement {
    const select = h('select', { 'data-field': labelKey, class: 'shiur-input', 'aria-label': t(labelKey), onchange: (event: Event) => {
      const value = (event.target as HTMLSelectElement).value;
      selected = value || undefined;
      onPick(selected);
    } });
    let selected = current;
    const fill = (query: string) => {
      const needle = query.trim().toLowerCase();
      select.replaceChildren();
      if (allowNone) select.append(h('option', { value: '' }, t('noSource')));
      else select.append(h('option', { value: '', disabled: true, selected: true }, t('addTarget')));
      for (const entry of sortedSources) {
        const keep = entry.id === selected || !needle || entry.id.includes(needle) || entry.titleEn.toLowerCase().includes(needle) || entry.titleHe.includes(query.trim());
        if (keep) select.append(h('option', { value: entry.id, ...(entry.id === selected ? { selected: true } : {}) }, sourceLabel(entry.id)));
      }
    };
    fill('');
    const filter = h('input', { type: 'search', class: 'shiur-input shiur-filter', placeholder: t('filter'), 'aria-label': t('filter'), oninput: (event: Event) => fill((event.target as HTMLInputElement).value) });
    return h('div', { class: 'shiur-field' }, h('span', {}, t(labelKey)), filter, select);
  }

  const refreshBuilder = (): void => { if (modalOpen && tab === 'builder') rerenderBuilder(); };

  function startBlank(): void {
    pendingConfirm = null;
    draft = blankShiurLesson();
    linkDraftTo(null);
    lastLink = '';
    persistDraft(false, false);
    renderModal();
  }

  /** Save the draft to the account. Returns the saved tour, or null after saying what went wrong. */
  async function saveDraftToAccount(asNew: boolean): Promise<CloudTourRecord | null> {
    const clean = cleanDraft(SHIUR_CLOUD_LIMITS.stops);
    if (!clean || !callbacks.saveMyTour) return null;
    const sent = draft;
    const edits = draftEdits;
    const target = asNew ? null : editingTourId;
    const res = await callbacks.saveMyTour(clean, target);
    if (disposed) return null;
    if (!res.ok) {
      if (res.error === 'not_found' && target && draft === sent) {
        linkDraftTo(null);
        lastLink = '';
        persistDraft();
        refreshBuilder();
        toast(tc('tourGone'));
      } else toast(accountErrorText(res.error, lang));
      return null;
    }
    if (draft === sent) {
      linkDraftTo(res.tour);
      lastLink = editingTourShareUrl ?? '';
      // Text typed while the request was running is not in the account yet.
      persistDraft(draftEdits !== edits);
      refreshBuilder();
    }
    return res.tour;
  }

  /** The buttons below the stops change when sharing goes on or off. Name the next one, unless the user has gone on typing. */
  function focusAction(act: 'copy-short' | 'create-short'): void {
    if (!modalOpen || document.activeElement?.matches('input, textarea, select')) return;
    const button = modalBody.querySelector<HTMLElement>(`[data-shiur-act="${act}"]`);
    scrollIntoContainer(button, modalBody, { block: 'nearest', pad: 12 });
    button?.focus({ preventScroll: true });
  }

  function shareDraft(): void {
    void withAccount(async () => {
      let id = editingTourId;
      if (!id || draftDirty) id = (await saveDraftToAccount(false))?.id ?? null;
      if (!id) return;
      const res = await callbacks.shareMyTour!(id, 'unlisted', false);
      if (disposed) return;
      if (!res.ok || !res.shareUrl) { toast(accountErrorText(res.ok ? null : res.error, lang)); return; }
      pendingConfirm = null;
      if (editingTourId === id) {
        linkDraftTo({ id, visibility: 'unlisted', shareUrl: res.shareUrl });
        lastLink = res.shareUrl;
        persistDraft(draftDirty);
      }
      refreshBuilder();
      focusAction('copy-short');
      await copyShortLink(res.shareUrl, modalBody.querySelector<HTMLElement>('.shiur-actions'));
    });
  }

  function unshareDraft(id: string): void {
    void withAccount(async () => {
      const res = await callbacks.shareMyTour!(id, 'private', false);
      if (disposed) return;
      if (!res.ok) { toast(accountErrorText(res.error, lang)); return; }
      if (editingTourId === id) {
        linkDraftTo({ id, visibility: 'private', shareUrl: null });
        lastLink = '';
        persistDraft(draftDirty);
      }
      refreshBuilder();
      focusAction('create-short');
      toast(tc('linkOff'));
    });
  }

  function renderBuilder(): HTMLElement {
    const snap = callbacks.getAccount?.();
    const canCloud = Boolean(callbacks.saveMyTour && snap?.status === 'signed_in');
    const canShare = canCloud && Boolean(callbacks.shareMyTour);
    const maxStops = canCloud ? SHIUR_CLOUD_LIMITS.stops : SHIUR_LIMITS.stops;
    const linkBox = linkField(lastLink);
    linkBox.hidden = !lastLink;

    const stopsEl = h('div', { class: 'shiur-stops' }, ...draft.stops.map((stop, i) => renderStopEditor(stop, i)));
    const addButton = h('button', { type: 'button', class: 'shiur-btn', onclick: () => {
      if (draft.stops.length >= SHIUR_CLOUD_LIMITS.stops) return;
      const stop = blankShiurStop(draft.stops[draft.stops.length - 1]?.era ?? 'bayis_sheni');
      openStops.add(stop);
      draft.stops.push(stop);
      persistDraft();
      rerenderBuilder();
      const target = modalBody.querySelector<HTMLElement>('.shiur-stop:last-child [data-field="stopTitleEn"]');
      if (target) {
        scrollIntoContainer(target, modalBody, { block: 'nearest', pad: 12 });
        target.focus({ preventScroll: true });
      }
    } }, t('addStop'));
    if (draft.stops.length >= SHIUR_CLOUD_LIMITS.stops) addButton.setAttribute('disabled', '');

    const playModeSel = h('select', {
      class: 'shiur-input',
      onchange: (ev: Event) => {
        draft.playMode = (ev.target as HTMLSelectElement).value as ShiurPlayMode;
        persistDraft();
      },
    },
    h('option', { value: 'shiur', ...(draft.playMode !== 'guided' ? { selected: true } : {}) }, tc('modeShiur')),
    h('option', { value: 'guided', ...(draft.playMode === 'guided' ? { selected: true } : {}) }, tc('modeGuided')));

    const question = pendingConfirm;
    const replaceQuestion = question?.kind === 'edit'
      ? renderConfirmBar(cw().editPrompt, cw().remixYes, () => applySavedTour(question.tour))
      : question?.kind === 'fix'
        ? renderConfirmBar(cw().fixPrompt, cw().remixYes, () => loadForCorrection(question.lesson))
        : null;
    // The name other people will see on the shared tour.
    const sharedName = draft.author?.trim() || snap?.user?.name || '';
    const linkAge = h('p', { class: 'shiur-note shiur-link-age', role: 'note' }, tc('linkIsOlder'));
    linkAge.hidden = !(draftDirty && editingTourShareUrl);
    const shareUrl = editingTourShareUrl;
    const tourId = editingTourId;

    return h('div', { class: 'shiur-pane' },
      replaceQuestion,
      h('section', { class: 'shiur-section' },
        h('h3', {}, t('details')),
        pairFields('titleEn', 'titleHe', draft as unknown as Record<string, unknown>, 'title', SHIUR_LIMITS.title),
        textField('author', draft.author ?? '', SHIUR_LIMITS.author, (v) => { if (v) draft.author = v; else delete draft.author; persistDraft(); }, { auto: true }),
        pairFields('descEn', 'descHe', draft as unknown as Record<string, unknown>, 'description', SHIUR_LIMITS.description, true),
        h('label', { class: 'shiur-field' }, h('span', {}, tc('playModeLabel')), playModeSel)),
      h('section', { class: 'shiur-section' },
        h('h3', {}, t('stops', draft.stops.length, Math.max(maxStops, draft.stops.length))),
        stopsEl,
        addButton),
      h('div', { class: 'shiur-actions' },
        h('div', { class: 'shiur-row' },
          h('button', { type: 'button', class: 'shiur-btn shiur-btn-primary', onclick: previewDraft }, t('preview')),
          canCloud
            ? h('button', { type: 'button', class: 'shiur-btn shiur-btn-primary', onclick: () => {
              void withAccount(async () => { if (await saveDraftToAccount(false)) toast(tc('savedOk')); });
            } }, tc('saveAccount'))
            : null,
          canCloud && tourId
            ? h('button', { type: 'button', class: 'shiur-btn', onclick: () => {
              void withAccount(async () => { if (await saveDraftToAccount(true)) toast(tc('savedOk')); });
            } }, tc('saveAsNew'))
            : null,
          canShare && !shareUrl
            ? h('button', { type: 'button', class: 'shiur-btn', 'data-asks': 'share', 'data-shiur-act': 'create-short', onclick: () => {
              if (cleanDraft(SHIUR_CLOUD_LIMITS.stops)) ask({ kind: 'share' }, 'share');
            } }, tc('createShortLink'))
            : null,
          canShare && shareUrl
            ? h('button', { type: 'button', class: 'shiur-btn', 'data-shiur-act': 'copy-short', onclick: () => {
              lastLink = shareUrl;
              void copyShortLink(shareUrl, modalBody.querySelector<HTMLElement>('.shiur-actions'));
            } }, tc('copyShortLink'))
            : null,
          canShare && shareUrl && tourId
            ? h('button', { type: 'button', class: 'shiur-btn', onclick: () => unshareDraft(tourId) }, tc('makePrivate'))
            : null,
          h('button', { type: 'button', class: 'shiur-btn', onclick: () => { void copyLink(linkBox); } }, t('copyLink')),
          h('button', { type: 'button', class: 'shiur-btn shiur-btn-quiet', 'data-asks': 'blank', onclick: () => {
            if (draftDirty) ask({ kind: 'blank' }, 'blank');
            else startBlank();
          } }, t('blank'))),
        question?.kind === 'blank' ? renderConfirmBar(cw().blankPrompt, cw().blankYes, startBlank) : null,
        question?.kind === 'share'
          ? renderConfirmBar([tc('sharePrompt'), sharedName ? fmt(tc('sharedAs'), sharedName) : ''].filter(Boolean).join(' '), tc('createShortLink'), shareDraft, 'primary')
          : null,
        !canCloud && draft.stops.length > SHIUR_LIMITS.stops ? h('p', { class: 'shiur-note' }, tc('hashMaxWarn')) : null,
        linkAge,
        linkBox));
  }

  const keliLabel = (id: string): string => {
    const item = PASSPORT_CATALOG.keilim.find((k) => k.id === id);
    return item ? getLocaleKeliTitle(lang, id) ?? (baseLang(lang) === 'he' ? item.he : item.en) : sourceLabel(id);
  };

  function renderStopEditor(stop: ShiurStop, i: number): HTMLElement {
    const asRecord = stop as unknown as Record<string, unknown>;
    const eraOptions = SHIUR_ERA_IDS.map((id) => ({ value: id, label: getLocaleEra(lang, id)?.name ?? (baseLang(lang) === 'he' ? TEMPLE_ERA_MAP[id].he.name : TEMPLE_ERA_MAP[id].en.name) }));
    const keliOptions = [{ value: '', label: t('none') }, ...SHIUR_KEILIM_IDS.map((id) => ({ value: id, label: keliLabel(id) }))];
    const cam = stop.cameraAmos;
    const shittahCount = stop.shittah ? Object.keys(stop.shittah).length : 0;
    const summaryTitle = h('span', { class: 'shiur-stop-title' }, pick(stop.title) || t('untitled'));
    const summary = h('summary', {}, h('span', { class: 'shiur-stop-n' }, t('stopN', i + 1)), ' · ', summaryTitle);

    const view = h('div', { class: 'shiur-capture' },
      h('button', { type: 'button', class: 'shiur-btn', onclick: () => {
        try {
          const got = callbacks.captureCurrentView();
          stop.era = got.era;
          stop.cameraAmos = { pos: [...got.cameraAmos.pos], target: [...got.cameraAmos.target], ...(got.cameraAmos.fov !== undefined ? { fov: got.cameraAmos.fov } : {}) };
          if (got.shittah && Object.keys(got.shittah).length) stop.shittah = { ...got.shittah }; else delete stop.shittah;
          persistDraft();
          rerenderBuilder();
          toast(t('captured', `\u2066${stop.cameraAmos.pos.map((n) => Math.round(n)).join(', ')}\u2069`));
        } catch {
          toast(t('captureFail'));
        }
      } }, t('capture')),
      h('p', { class: 'shiur-note' },
        cam ? t('captured', `\u2066${cam.pos.map((n) => Math.round(n)).join(', ')}\u2069`) : t('noCapture'),
        shittahCount ? ' · ' + t('shittahSaved', shittahCount) : ''),
      cam ? h('button', { type: 'button', class: 'shiur-btn shiur-btn-quiet', onclick: () => { delete stop.cameraAmos; delete stop.shittah; persistDraft(); rerenderBuilder(); } }, t('clearView')) : null);

    const details = h('details', { class: 'shiur-stop', ...(openStops.has(stop) || draft.stops.length === 1 ? { open: true } : {}) },
      summary,
      h('div', { class: 'shiur-stop-body' },
        h('div', { class: 'shiur-row shiur-stop-tools' },
          h('button', { type: 'button', class: 'shiur-btn shiur-btn-small shiur-icon-label-btn', ...(i === 0 ? { disabled: true } : {}), onclick: () => move(i, -1) }, svgIcon(ICON_ARROW_UP, 13), h('span', {}, t('up'))),
          h('button', { type: 'button', class: 'shiur-btn shiur-btn-small shiur-icon-label-btn', ...(i === draft.stops.length - 1 ? { disabled: true } : {}), onclick: () => move(i, 1) }, svgIcon(ICON_ARROW_DOWN, 13), h('span', {}, t('down'))),
          h('button', { type: 'button', class: 'shiur-btn shiur-btn-small shiur-btn-danger', ...(draft.stops.length <= 1 ? { disabled: true } : {}), onclick: () => {
            ask({ kind: 'removeStop', stopIndex: i }, `remove-stop-${i}`);
          }, 'data-asks': `remove-stop-${i}` }, t('remove'))),
        pendingConfirm?.kind === 'removeStop' && pendingConfirm.stopIndex === i
          ? renderConfirmBar(cw().removeStopPrompt, cw().removeStopYes, () => {
            pendingConfirm = null;
            draft.stops.splice(i, 1);
            persistDraft();
            rerenderBuilder();
          })
          : null,
        pairFields('stopTitleEn', 'stopTitleHe', asRecord, 'title', SHIUR_LIMITS.title, false, undefined, () => {
          summaryTitle.textContent = pick(stop.title) || t('untitled');
        }),
        pairFields('noteEn', 'noteHe', asRecord, 'note', SHIUR_LIMITS.note, true),
        selectField('era', eraOptions, stop.era, (v) => { stop.era = v as TempleEraId; persistDraft(); }),
        h('label', { class: 'shiur-field' },
          h('span', {}, tc('lightingLabel')),
          h('select', {
            class: 'shiur-input',
            onchange: (event: Event) => {
              const v = (event.target as HTMLSelectElement).value;
              if (v) stop.lighting = v as ShiurLighting;
              else delete stop.lighting;
              persistDraft();
            },
          },
          h('option', { value: '', ...(!stop.lighting ? { selected: true } : {}) }, tc('lightingKeep')),
          ...SHIUR_LIGHTINGS.map((lv) => h('option', { value: lv, ...(stop.lighting === lv ? { selected: true } : {}) }, tc(`lighting_${lv}` as CloudWordKey))))),
        view,
        selectField('keli', keliOptions, stop.keilimId ?? '', (v) => { if (v) stop.keilimId = v; else delete stop.keilimId; persistDraft(); }),
        h('label', { class: 'shiur-check' },
          h('input', { type: 'checkbox', ...(stop.kedushahOverlay ? { checked: true } : {}), onchange: (event: Event) => { if ((event.target as HTMLInputElement).checked) stop.kedushahOverlay = true; else delete stop.kedushahOverlay; persistDraft(); } }),
          h('span', {}, t('kedushah'))),
        sourcePicker(stop.sourceId, true, (id) => { if (id) stop.sourceId = id; else delete stop.sourceId; persistDraft(); }, 'source'),
        renderChallengeEditor(stop, i)));
    if (!stopKeys.has(stop)) stopKeys.set(stop, ++nextStopKey);
    details.dataset.stopKey = String(stopKeys.get(stop));
    details.addEventListener('toggle', () => {
      if (details.open) openStops.add(stop);
      else openStops.delete(stop);
    });
    return details;
  }

  function move(i: number, by: -1 | 1): void {
    const j = i + by;
    if (j < 0 || j >= draft.stops.length) return;
    const stops = draft.stops;
    [stops[i], stops[j]] = [stops[j]!, stops[i]!];
    pendingConfirm = null;
    persistDraft();
    rerenderBuilder();
  }

  function focusChoice(stopIndex: number, choiceIndex: number): void {
    const target = modalBody.querySelectorAll('.shiur-stop')[stopIndex]?.querySelectorAll<HTMLElement>('[data-field="choiceEn"]')[choiceIndex];
    if (target) {
      scrollIntoContainer(target, modalBody, { block: 'nearest', pad: 12 });
      target.focus({ preventScroll: true });
    }
  }

  function renderChallengeEditor(stop: ShiurStop, stopIndex: number): HTMLElement {
    const c = stop.challenge;
    const kindSelect = selectField('challenge', [
      { value: '', label: t('chNone') }, { value: 'mc', label: t('chMc') }, { value: 'find3d', label: t('chFind') },
    ], c?.kind ?? '', (kind) => {
      if (kind === 'mc') stop.challenge = { kind: 'mc', prompt: { en: '' }, choices: [{ en: '' }, { en: '' }], correctIndex: 0, explanation: { en: '' } };
      else if (kind === 'find3d') stop.challenge = { kind: 'find3d', prompt: { en: '' }, targetSourceIds: [], explanation: { en: '' } };
      else delete stop.challenge;
      persistDraft();
      rerenderBuilder();
    });
    const box = h('div', { class: 'shiur-challenge' }, kindSelect);
    if (!c) return box;
    const rec = c as unknown as Record<string, unknown>;
    box.append(pairFields('promptEn', 'promptHe', rec, 'prompt', SHIUR_LIMITS.prompt));
    if (c.kind === 'mc') {
      c.choices.forEach((choice, k) => {
        const choiceRec = choice as unknown as Record<string, unknown>;
        box.append(h('div', { class: 'shiur-choice-row' },
          h('label', { class: 'shiur-radio' },
            h('input', { type: 'radio', name: `shiur-correct-${stopIndex}`, ...(c.correctIndex === k ? { checked: true } : {}), onchange: () => { c.correctIndex = k; persistDraft(); } }),
            h('span', {}, t('correctOne'))),
          h('div', { class: 'shiur-pair' },
            textField('choiceEn', choice.en, SHIUR_LIMITS.choice, (v) => { choiceRec.en = v; }, { labelText: t('choiceEn', k + 1) }),
            textField('choiceHe', choice.he ?? '', SHIUR_LIMITS.choice, (v) => { if (v) choice.he = v; else delete choice.he; }, { he: true, labelText: t('choiceHe', k + 1) })),
          c.choices.length > SHIUR_LIMITS.minChoices
            ? h('button', { type: 'button', class: 'shiur-btn shiur-btn-small shiur-btn-danger', onclick: () => {
              ask({ kind: 'removeChoice', stopIndex, choiceIndex: k }, `remove-choice-${stopIndex}-${k}`);
            }, 'data-asks': `remove-choice-${stopIndex}-${k}` }, t('removeChoice'))
            : null,
          pendingConfirm?.kind === 'removeChoice' && pendingConfirm.stopIndex === stopIndex && pendingConfirm.choiceIndex === k
            ? renderConfirmBar(cw().removeChoicePrompt, cw().removeChoiceYes, () => {
              pendingConfirm = null;
              c.choices.splice(k, 1);
              if (c.correctIndex >= c.choices.length) c.correctIndex = c.choices.length - 1;
              else if (c.correctIndex > k) c.correctIndex -= 1;
              persistDraft();
              rerenderBuilder();
              focusChoice(stopIndex, Math.min(k, c.choices.length - 1));
            })
            : null));
      });
      if (c.choices.length < SHIUR_LIMITS.maxChoices) box.append(h('button', { type: 'button', class: 'shiur-btn shiur-btn-small', onclick: () => { c.choices.push({ en: '' }); persistDraft(); rerenderBuilder(); focusChoice(stopIndex, c.choices.length - 1); } }, t('addChoice')));
      box.append(pairFields('explainEn', 'explainHe', rec, 'explanation', SHIUR_LIMITS.explanation, true));
      box.append(sourcePicker(c.sourceId, true, (id) => { if (id) c.sourceId = id; else delete c.sourceId; persistDraft(); }, 'source'));
    } else {
      box.append(h('div', { class: 'shiur-field' },
        h('span', {}, t('targets')),
        h('ul', { class: 'shiur-chips' }, ...c.targetSourceIds.map((id) =>
          h('li', {}, h('span', {}, sourceLabel(id)),
            h('button', { type: 'button', class: 'shiur-icon-btn', 'aria-label': t('removeChoice'), onclick: () => { c.targetSourceIds = c.targetSourceIds.filter((x) => x !== id); persistDraft(); rerenderBuilder(); } }, '×'))))));
      if (c.targetSourceIds.length < SHIUR_LIMITS.maxTargets) {
        box.append(sourcePicker(undefined, false, (id) => {
          if (id && !c.targetSourceIds.includes(id)) { c.targetSourceIds.push(id); persistDraft(); rerenderBuilder(); }
        }, 'addTarget'));
      }
      box.append(pairFields('hintEn', 'hintHe', rec, 'hint', SHIUR_LIMITS.hint));
      box.append(pairFields('explainEn', 'explainHe', rec, 'explanation', SHIUR_LIMITS.explanation, true));
    }
    return box;
  }

  function hasLatinInHebrew(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false;
    return Object.entries(value).some(([key, v]) => key === 'he' && typeof v === 'string' ? /[A-Za-z]/.test(v) : hasLatinInHebrew(v));
  }

  function showHebrewError(): void {
    const field = [...modalBody.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[lang="he"], textarea[lang="he"]')]
      .find(el => /[A-Za-z]/.test(el.value));
    if (field) flagField(field, t('invalidHebrew'));
    toast(t('invalidHebrew'));
  }

  /** Open the stop a control is in, mark the control as wrong until it is edited, and put the focus on it. */
  function flagField(field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, message: string): void {
    const details = field.closest('details');
    if (details) details.open = true;
    field.setAttribute('aria-invalid', 'true');
    field.setCustomValidity(message);
    // In Hebrew, the Hebrew text beside an empty English field fills it in, so an edit to either one counts.
    (field.closest('.shiur-pair') ?? field).addEventListener('input', () => {
      field.removeAttribute('aria-invalid');
      field.setCustomValidity('');
    }, { once: true });
    // In the middle, because the row of buttons stays over the bottom of the scrolling part.
    scrollIntoContainer(field, modalBody, { block: 'center' });
    field.focus({ preventScroll: true });
  }

  /** Say what is missing and take the user to the control that lacks it. */
  function showIssue(issue: ShiurIssue): void {
    const message = (issue.stop !== null ? t('stopN', issue.stop) + ': ' : '') + issue.message;
    const stop = issue.stop !== null ? draft.stops[issue.stop - 1] : undefined;
    if (stop) openStops.add(stop);
    rerenderBuilder();
    const scope = issue.stop !== null ? modalBody.querySelectorAll<HTMLElement>('details.shiur-stop')[issue.stop - 1] : modalBody;
    const field = issue.field
      ? scope?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[data-field="${issue.field}"]`)[issue.choice ?? 0]
      : undefined;
    if (field) flagField(field, message);
    else if (scope && scope !== modalBody) scrollIntoContainer(scope, modalBody, { block: 'nearest', pad: 12 });
    toast(message);
  }

  /** Mirror non-empty Hebrew text into blank English fields when saving/sharing from Hebrew mode. */
  function fillEnglishFromHebrew(value: unknown): void {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      for (const item of value) fillEnglishFromHebrew(item);
      return;
    }
    const rec = value as Record<string, unknown>;
    if (typeof rec.en === 'string' && typeof rec.he === 'string') {
      if (!rec.en.trim() && rec.he.trim()) rec.en = rec.he;
      return;
    }
    for (const v of Object.values(rec)) fillEnglishFromHebrew(v);
  }

  /** The draft as a clean lesson, or null after showing what is missing. */
  function cleanDraft(maxStops: number = SHIUR_CLOUD_LIMITS.stops): ShiurLesson | null {
    if (hasLatinInHebrew(draft)) { showHebrewError(); return null; }
    const candidate = baseLang(lang) === 'he' ? cloneShiurLesson(draft) : draft;
    if (baseLang(lang) === 'he') fillEnglishFromHebrew(candidate);
    const issues = shiurIssues(candidate, baseLang(lang), { maxStops });
    const first = issues[0];
    if (first) { showIssue(first); return null; }
    const clean = sanitizeShiurLesson(candidate, { maxStops });
    if (!clean) toast(t('badLink'));
    return clean;
  }

  function previewDraft(): void {
    const clean = cleanDraft(SHIUR_CLOUD_LIMITS.stops);
    if (clean) startLesson(clean, { preview: true });
  }

  async function copyLink(box: HTMLInputElement): Promise<void> {
    const clean = cleanDraft(SHIUR_LIMITS.stops);
    if (!clean) return;
    let url: string;
    try { url = shiurShareUrl(clean, location.href, lang); } catch { toast(t('badLink')); return; }
    lastLink = url;
    box.value = url;
    box.hidden = false;
    const copied = await copyToClipboard(url, modal);
    toast(!copied ? t('linkManual') : url.length > SHIUR_LIMITS.warnUrlChars ? t('linkLong', url.length) : t('linkCopied', url.length));
    if (!copied) box.focus({ preventScroll: true });
  }

  // ---- modal open and close ----------------------------------------------

  function openLibrary(which?: 'library' | 'saved' | 'builder'): void {
    if (disposed) return;
    if (which) tab = which;
    if (!modalOpen) returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modalOpen = true;
    renderModal();
    setHidden(modal, false);
    emit();
    (modal.querySelector<HTMLElement>('.shiur-tab[aria-selected="true"]') ?? modal)?.focus({ preventScroll: true });
  }

  /** Return the focus to what opened a window, or to the Explore button when that is gone from the page. */
  function focusBack(opener: HTMLElement | null): void {
    const usable = opener?.isConnected && opener !== document.body && opener.getClientRects().length && !opener.closest('[hidden], [inert]');
    (usable ? opener : document.querySelector<HTMLElement>('[data-rail="explore"]'))?.focus({ preventScroll: true });
  }

  function closeLibrary(): void {
    if (!modalOpen) return;
    modalOpen = false;
    pendingConfirm = null;
    setHidden(modal, true);
    focusBack(returnFocus);
    returnFocus = null;
    emit();
  }

  // ---- player -------------------------------------------------------------

  function startLesson(next: ShiurLesson, options: { preview?: boolean; builtIn?: boolean; cloudShared?: boolean; savedTourId?: string } = {}): void {
    if (disposed) return;
    const clean = sanitizeShiurLesson(next, { maxStops: SHIUR_CLOUD_LIMITS.stops });
    if (!clean) { toast(t('badLink')); return; }
    if (hasLatinInHebrew(clean)) {
      openLibrary('builder');
      if (draftDirty) ask({ kind: 'fix', lesson: clean });
      else loadForCorrection(clean);
      return;
    }
    const wasModal = modalOpen;
    const from = wasModal ? returnFocus : document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // A lesson started from inside another one goes back to where the first was opened.
    if (!lesson || !from || !player.contains(from)) lessonOpener = from;
    if (lesson) callbacks.onExit?.();
    clearAutoDwell();
    narrator.stop();
    lesson = clean;
    preview = !!options.preview;
    // Decided by where the lesson came from. The id inside a link may be that of a built-in Shiur.
    shared = !options.builtIn && !preview && !options.savedTourId;
    cloudShared = !!options.cloudShared;
    autoRead = clean.playMode === 'guided';
    index = 0;
    phase = 'stop';
    collapsed = false;
    askingToLeave = false;
    reported = false;
    results = clean.stops.map(() => ({ status: 'open', misses: 0, hintShown: false }));
    if (wasModal) { modalOpen = false; setHidden(modal, true); returnFocus = null; }
    setHidden(player, false);
    document.body.classList.add('shiur-active');
    renderPlayer();
    applyCurrent();
    emit();
    player.querySelector<HTMLElement>('.shiur-next')?.focus({ preventScroll: true });
  }

  /** Put a lesson that cannot play yet in the builder and show the field to correct. */
  function loadForCorrection(broken: ShiurLesson): void {
    pendingConfirm = null;
    setDraft(broken, null, true);
    renderModal();
    showHebrewError();
  }

  const spokenOnStop = (stop: ShiurStop): SpokenText[] =>
    [stop.title, stop.note, ...(stop.challenge ? [stop.challenge.prompt] : [])].map(spoken);

  /** Read the parts in order, each in its own language. Neighbours in the same language are read as one. */
  function speakParts(parts: readonly SpokenText[], done: () => void): void {
    const [first, ...rest] = parts;
    if (!first) { done(); return; }
    let text = first.text;
    while (rest[0]?.lang === first.lang) text += `. ${rest.shift()!.text}`;
    narrator.speak(text, first.lang, () => speakParts(rest, done));
  }

  const autoReading = (): boolean => autoRead && lesson !== null && phase === 'stop' && !disposed;
  const waitsForAnswer = (): boolean => Boolean(lesson?.stops[index]?.challenge) && results[index]?.status === 'open';

  function moveOnSoon(): void {
    clearAutoDwell();
    autoDwellTimer = setTimeout(() => {
      if (!autoReading() || !lesson) return;
      if (index < lesson.stops.length - 1) go(index + 1);
      else { autoRead = false; renderPlayer(); }
    }, 1800);
  }

  function speakCurrentStop(): void {
    clearAutoDwell();
    const stop = lesson?.stops[index];
    if (!autoReading() || !stop) { narrator.stop(); return; }
    speakParts(spokenOnStop(stop), () => {
      // A question holds the tour until it is answered, or skipped with Next.
      if (autoReading() && !waitsForAnswer()) moveOnSoon();
    });
  }

  /** The question on this stop was answered or its answer shown. Read the explanation, then go on. */
  function questionSettled(): void {
    renderPlayer();
    const c = lesson?.stops[index]?.challenge;
    if (!autoReading() || !c) return;
    clearAutoDwell();
    speakParts([spoken(c.explanation)], () => { if (autoReading()) moveOnSoon(); });
  }

  function applyCurrent(): void {
    if (!lesson) return;
    const stop = lesson.stops[index];
    if (!stop) return;
    const seq = ++applySeq;
    const context: ShiurStopContext = { index, total: lesson.stops.length, lesson, preview, isCurrent: () => seq === applySeq && lesson !== null };
    try {
      const out = callbacks.applyStop(stop, context);
      if (out && typeof (out as Promise<void>).catch === 'function') (out as Promise<void>).catch(() => undefined);
    } catch { /* A scene error must not break the lesson card. */ }
    if (autoRead) speakCurrentStop();
  }

  function go(to: number): void {
    if (!lesson) return;
    if (to >= lesson.stops.length) { finishRun(); return; }
    index = Math.max(0, to);
    phase = 'stop';
    askingToLeave = false;
    renderPlayer();
    applyCurrent();
  }

  function score(): { score: number; total: number } {
    if (!lesson) return { score: 0, total: 0 };
    let total = 0, got = 0;
    lesson.stops.forEach((stop, i) => {
      if (!stop.challenge) return;
      total += 1;
      got += pointOf(stop, results[i]!);
    });
    return { score: got, total };
  }

  function finishRun(): void {
    if (!lesson) return;
    ++applySeq;
    phase = 'summary';
    collapsed = false;
    askingToLeave = false;
    const { score: got, total } = score();
    if (!preview && !reported) {
      reported = true;
      try {
        callbacks.onComplete?.({
          id: shared ? sharedShiurId(encodeShiurHash(lesson)) : lesson.id,
          title: lesson.title.en,
          titleEn: lesson.title.en,
          ...(lesson.title.he ? { titleHe: lesson.title.he } : {}),
          score: got,
          total,
        });
      } catch { /* Reporting must not break the summary. */ }
    }
    renderPlayer();
    if (baseLang(lang) === 'he') void ensureHebrewSources().then(() => { if (phase === 'summary' && !disposed) renderPlayer(); }, () => undefined);
  }

  function endLesson(): void {
    if (!lesson) return;
    ++applySeq;
    autoRead = false;
    clearAutoDwell();
    narrator.stop();
    lesson = null;
    cloudShared = false;
    askingToLeave = false;
    results = [];
    cleanupPrint();
    setHidden(player, true);
    player.replaceChildren();
    document.body.classList.remove('shiur-active');
    callbacks.onExit?.();
    emit();
  }

  /** True when leaving now would lose something: an answer, a try or a hint, or the place in the lesson. A preview has nothing to lose. */
  const hasProgress = (): boolean => lesson !== null && !preview && phase === 'stop'
    && (index > 0 || results.some((r) => r.status !== 'open' || r.misses > 0 || r.hintShown));

  /** Leave the lesson. With answers at stake, ask first. */
  function exitFromPlayer(): void {
    if (!hasProgress()) { leaveLesson(); return; }
    if (askingToLeave) return;
    askingToLeave = true;
    // The tour must not walk on under the question.
    clearAutoDwell();
    narrator.stop();
    renderPlayer();
    player.querySelector<HTMLElement>('.shiur-confirm-cancel')?.focus({ preventScroll: true });
  }

  function stayInLesson(): void {
    askingToLeave = false;
    renderPlayer();
    player.querySelector<HTMLElement>('[data-shiur-key="exit"]')?.focus({ preventScroll: true });
    if (autoRead) speakCurrentStop();
  }

  function leaveLesson(): void {
    const wasPreview = preview;
    endLesson();
    if (wasPreview) {
      openLibrary('builder');
      returnFocus = lessonOpener;
    } else focusBack(lessonOpener);
    lessonOpener = null;
  }

  function sourceButton(id: string, label = t('viewSource'), key = 'source'): HTMLElement {
    return h('button', { type: 'button', class: 'shiur-btn shiur-btn-small', 'data-shiur-key': key, onclick: () => callbacks.openSource(id) }, label);
  }

  function localizedTitle(id: string): string {
    try { return getLocalizedSource(id, lang).title; } catch { return id; }
  }

  function directionHint(pickedId: string, targets: readonly string[]): string {
    const from = SOURCE_MAP[pickedId]?.focusAmos?.target;
    if (!from) return t('otherPart');
    let best: { dx: number; dz: number; d: number } | null = null;
    for (const id of targets) {
      const to = SOURCE_MAP[id]?.focusAmos?.target;
      if (!to) continue;
      const dx = to[0] - from[0], dz = to[2] - from[2], d = Math.hypot(dx, dz);
      if (!best || d < best.d) best = { dx, dz, d };
    }
    if (!best) return t('otherPart');
    if (best.d < 8) return t('closeBy');
    const ex = best.dx >= 0 ? t('east') : t('west');
    const nz = best.dz >= 0 ? t('south') : t('north');
    const ax = Math.abs(best.dx), az = Math.abs(best.dz);
    const [major, minor, ratio] = ax >= az ? [ex, nz, az / ax] : [nz, ex, ax / az];
    return t('lookDir', ratio > 0.4 ? `${major} ${t('littleJoin')} ${minor}` : major);
  }

  function handleSourcePick(sourceId: string): boolean {
    if (!lesson || phase !== 'stop') return false;
    const stop = lesson.stops[index];
    const c = stop?.challenge;
    const result = results[index];
    if (!stop || !c || c.kind !== 'find3d' || !result || result.status !== 'open') return false;
    if (c.targetSourceIds.includes(sourceId)) {
      result.status = 'correct';
      result.feedback = t('found', localizedTitle(sourceId));
      questionSettled();
      return true;
    } else {
      result.misses += 1;
      result.feedback = (Object.hasOwn(SOURCE_MAP, sourceId) ? t('pickedWas', localizedTitle(sourceId)) + ' ' : '') + directionHint(sourceId, c.targetSourceIds);
    }
    renderPlayer();
    return true;
  }

  function renderChallenge(c: ShiurChallenge, result: StopResult): HTMLElement {
    const box = h('div', { class: 'shiur-q' });
    box.append(bi('p', c.prompt, 'shiur-q-prompt'));
    if (c.kind === 'mc') {
      const locked = result.status !== 'open';
      const list = h('div', { class: 'shiur-choices', role: 'group' });
      c.choices.forEach((choice, k) => {
        const state = locked ? (k === c.correctIndex ? ' is-correct' : k === result.picked ? ' is-wrong' : '') : '';
        const button = bi('button', choice, 'shiur-choice' + state);
        button.type = 'button';
        button.dataset.shiurKey = `mc-${k}`;
        const mark = baseLang(lang) === 'he' ? (HE_CHOICE_MARKS[k] ?? String(k + 1)) : String.fromCharCode(65 + k);
        button.prepend(h('span', { class: 'shiur-choice-mark', 'aria-hidden': 'true' }, mark));
        if (locked) button.setAttribute('aria-disabled', 'true');
        button.addEventListener('click', () => {
          if (result.status !== 'open') return;
          result.picked = k;
          result.status = k === c.correctIndex ? 'correct' : 'wrong';
          questionSettled();
        });
        list.append(button);
      });
      box.append(list);
      if (locked) {
        box.append(h('div', { class: 'shiur-feedback ' + (result.status === 'correct' ? 'is-correct' : 'is-wrong'), role: 'status' },
          h('strong', {}, result.status === 'correct' ? t('correct') : t('notQuite')),
          ' ', bi('span', c.explanation),
          c.sourceId ? sourceButton(c.sourceId, t('viewSource'), 'fb-source') : null));
      }
      return box;
    }
    // find3d
    if (result.status === 'open') {
      box.append(h('p', { class: 'shiur-pulse' }, t('findPrompt')));
      if (result.feedback) box.append(h('p', { class: 'shiur-feedback is-wrong', role: 'status' }, result.feedback));
      if (result.hintShown && c.hint) box.append(bi('p', c.hint, 'shiur-hint'));
      const tools = h('div', { class: 'shiur-row' });
      if (c.hint && !result.hintShown) tools.append(h('button', { type: 'button', class: 'shiur-btn shiur-btn-small', 'data-shiur-key': 'hint', onclick: () => { result.hintShown = true; renderPlayer(); } }, t('showHint')));
      tools.append(h('button', { type: 'button', class: 'shiur-btn shiur-btn-small shiur-btn-quiet', 'data-shiur-key': 'answer', onclick: () => { result.status = 'revealed'; questionSettled(); } }, t('showAnswer')));
      box.append(tools);
    } else {
      const titles = c.targetSourceIds.slice(0, 1).map(localizedTitle);
      box.append(h('div', { class: 'shiur-feedback ' + (result.status === 'correct' ? 'is-correct' : 'is-wrong'), role: 'status' },
        h('strong', {}, result.status === 'correct' ? t('correct') : t('answerWas', titles.join(', '))),
        ' ', result.status === 'correct' && result.feedback ? h('span', {}, result.feedback + ' ') : null,
        bi('span', c.explanation),
        c.targetSourceIds[0] ? sourceButton(c.targetSourceIds[0], t('viewSource'), 'fb-source') : null));
    }
    return box;
  }

  /** Localize the exact built-in site author string in Hebrew UI and printouts (zero Latin leakage). */
  function localizeAuthor(author: string): string {
    return baseLang(lang) === 'he' && author === 'Third Beis HaMikdash 3D'
      ? 'בית המקדש השלישי בתלת־ממד'
      : author;
  }

  let canonicalStarterHashes: Set<string> | null = null;
  function isCanonicalStarterHash(hash: string): boolean {
    if (!canonicalStarterHashes) {
      canonicalStarterHashes = new Set(STARTER_SHIURIM.map((starter) => encodeShiurHash(starter)));
    }
    const normalized = hash.startsWith('#') ? hash : '#' + hash;
    return canonicalStarterHashes.has(normalized);
  }

  /** Tells the reader that a lesson from a link is not the site's own. Null for a built-in lesson and for a preview. */
  function sharedNotice(current: ShiurLesson): HTMLElement | null {
    if (!shared) return null;
    return h('p', { class: 'shiur-shared', role: 'note' },
      h('span', {}, t('sharedNotice')),
      current.author ? h('span', { class: 'shiur-shared-by' }, t('sharedAuthor'), ' ', h('bdi', {}, localizeAuthor(current.author))) : null);
  }

  function renderPlayer(): void {
    if (!lesson) return;
    player.lang = lang;
    player.dir = baseLang(lang) === 'he' ? 'rtl' : 'ltr';
    player.setAttribute('aria-label', pick(lesson.title));
    player.classList.toggle('is-collapsed', collapsed && phase === 'stop');
    player.classList.toggle('is-summary', phase === 'summary');
    const active = document.activeElement instanceof HTMLElement && player.contains(document.activeElement)
      ? document.activeElement
      : null;
    const focusKey = active?.dataset.shiurKey ?? '';
    player.replaceChildren(phase === 'summary' ? renderSummary(lesson) : renderStop(lesson));
    if (active) {
      const target = (focusKey ? player.querySelector<HTMLElement>(`[data-shiur-key="${focusKey}"]:not(:disabled)`) : null)
        ?? (phase === 'summary'
          ? player.querySelector<HTMLElement>('[data-shiur-key="summary-close"]:not(:disabled), [data-shiur-key="print"]:not(:disabled), [data-shiur-key="restart"]:not(:disabled)')
          : (focusKey === 'prev'
            ? player.querySelector<HTMLElement>('[data-shiur-key="next"]:not(:disabled), [data-shiur-key="collapse"]')
            : focusKey === 'next'
              ? player.querySelector<HTMLElement>('[data-shiur-key="prev"]:not(:disabled), [data-shiur-key="collapse"]')
              : player.querySelector<HTMLElement>('[data-shiur-key="next"]:not(:disabled), [data-shiur-key="collapse"]')));
      target?.focus({ preventScroll: true });
    }
  }

  function renderStop(current: ShiurLesson): HTMLElement {
    const stop = current.stops[index]!;
    const result = results[index]!;
    const last = index === current.stops.length - 1;
    const head = h('div', { class: 'shiur-p-head' },
      h('div', { class: 'shiur-p-title' },
        h('span', { class: 'shiur-p-count' }, t('stopOf', index + 1, current.stops.length)),
        preview ? h('span', { class: 'shiur-badge' }, t('previewBadge')) : null,
        bi('span', current.title, 'shiur-p-lesson')),
      h('div', { class: 'shiur-row shiur-p-tools' },
        h('button', { type: 'button', class: 'shiur-icon-btn shiur-collapse', 'data-shiur-key': 'collapse', 'aria-expanded': String(!collapsed), 'aria-label': collapsed ? t('expand') : t('collapse'), onclick: () => { collapsed = !collapsed; renderPlayer(); } }, svgIcon(collapsed ? ICON_CHEVRON_UP : ICON_CHEVRON_DOWN, 14)),
        h('button', { type: 'button', class: 'shiur-icon-btn', 'data-shiur-key': 'exit', 'aria-label': preview ? t('backToBuilder') : t('exit'), title: preview ? t('backToBuilder') : t('exit'), onclick: exitFromPlayer }, '×')));
    // A row of its own, so that these long labels never squeeze the stop number and the title.
    const actions = h('div', { class: 'shiur-row shiur-p-actions' },
      h('button', { type: 'button', class: 'shiur-btn shiur-btn-small', 'data-shiur-key': 'read', onclick: () => {
        autoRead = !autoRead;
        if (autoRead) speakCurrentStop();
        else { clearAutoDwell(); narrator.stop(); }
        renderPlayer();
      } }, autoRead ? tc('readAloudOn') : tc('readAloudOff')),
      cloudShared && callbacks.saveMyTour && accountsAvailable(callbacks.getAccount?.())
        ? h('button', { type: 'button', class: 'shiur-btn shiur-btn-small', 'data-shiur-key': 'copy', onclick: () => saveCopy(current) }, tc('saveCopy'))
        : null);
    actions.hidden = collapsed && !autoRead;
    const silent = autoRead ? spokenOnStop(stop).find((part) => !narrator.canSpeak(part.lang)) : undefined;
    const notices = [
      silent ? formatNoVoiceNotice(lang, silent.lang) : '',
      autoRead && waitsForAnswer() ? tc('waitsForAnswer') : '',
    ].filter(Boolean).map((text) => h('p', { class: 'shiur-note shiur-p-notice', role: 'status' }, text));
    const dots = h('ol', { class: 'shiur-dots', 'aria-label': t('progress') },
      ...current.stops.map((_, i) => h('li', { class: i === index ? 'is-here' : i < index ? 'is-past' : '', ...(i === index ? { 'aria-current': 'step' } : {}) })));
    const body = h('div', { class: 'shiur-p-body' },
      bi('h3', stop.title),
      bi('p', stop.note, 'shiur-p-note'),
      stop.sourceId ? h('div', { class: 'shiur-row' }, sourceButton(stop.sourceId)) : null,
      stop.challenge ? renderChallenge(stop.challenge, result) : null);
    body.hidden = collapsed;
    const nav = h('div', { class: 'shiur-p-nav' },
      h('button', { type: 'button', class: 'shiur-btn', 'data-shiur-key': 'prev', ...(index === 0 ? { disabled: true } : {}), onclick: () => go(index - 1) }, t('prev')),
      h('button', { type: 'button', class: 'shiur-btn shiur-btn-primary shiur-next', 'data-shiur-key': 'next', onclick: () => go(index + 1) }, last ? t('finish') : t('next')));
    const leaveQuestion = askingToLeave
      ? renderConfirmBar(cw().exitPrompt, cw().exitYes, leaveLesson, 'danger', stayInLesson, cw().exitNo)
      : null;
    return h('div', { class: 'shiur-p-card' }, head, leaveQuestion, actions, sharedNotice(current), ...notices, dots, body, nav);
  }

  /** Save someone's shared tour to the user's own account. A signed-out user signs in first and the copy follows by itself. */
  function saveCopy(current: ShiurLesson): void {
    if (callbacks.getAccount?.().status !== 'signed_in') {
      if (rememberPendingCopy(sessionStorage, current)) toast(tc('copyAfterSignIn'));
      callbacks.openAccount?.('tours');
      return;
    }
    void withAccount(async () => {
      const res = await callbacks.saveMyTour!(cloneShiurLesson(current), null);
      if (!disposed) toast(res.ok ? tc('savedOk') : accountErrorText(res.error, lang));
    });
  }

  /** Signed in at last: finish the "Save a Copy" that was asked for before. */
  function finishPendingCopy(snap: AccountSnapshot | undefined): void {
    if (!callbacks.saveMyTour || snap?.status !== 'signed_in' || snap.mustChangePassword) return;
    const wanted = takePendingCopy(sessionStorage);
    if (!wanted) return;
    void (async () => {
      const res = await callbacks.saveMyTour!(wanted, null);
      if (!disposed) toast(res.ok ? tc('savedOk') : accountErrorText(res.error, lang));
    })();
  }

  // ---- account ------------------------------------------------------------

  /** What the open tab shows of the account. Anything else that changes there needs no redraw. */
  const accountView = (snap: AccountSnapshot | undefined): string =>
    tab === 'saved' ? JSON.stringify([snap?.status, snap?.authConfigured, snap?.loadError, snap?.tours])
      : tab === 'builder' ? JSON.stringify([snap?.status, snap?.user?.name, editingTourVisibility, editingTourShareUrl])
        : '';
  let seenAccount = '';
  const onAccount = (): void => {
    const snap = callbacks.getAccount?.();
    finishPendingCopy(snap);
    // Sharing can also be switched on or off in the account window.
    const mine = snap?.tours.find((tour) => tour.id === editingTourId);
    if (mine && (mine.visibility !== editingTourVisibility || (mine.visibility === 'unlisted' && mine.shareUrl !== editingTourShareUrl))) {
      linkDraftTo(mine);
      lastLink = editingTourShareUrl ?? '';
      persistDraft(draftDirty);
    }
    const view = accountView(snap);
    if (view === seenAccount) return;
    seenAccount = view;
    if (modalOpen && tab !== 'library') renderModal();
    else if (lesson && phase === 'stop' && cloudShared && !player.contains(document.activeElement)) renderPlayer();
  };
  const unsubscribeAccount = callbacks.getAccount ? subscribeAccount(onAccount) : null;

  function statusText(stop: ShiurStop, result: StopResult): string {
    if (!stop.challenge) return '';
    if (pointOf(stop, result)) return t('stCorrect');
    return result.status === 'open' || result.status === 'revealed' ? t('stSkipped') : t('stMissed');
  }

  function sourceRows(ids: string[], withButtons: boolean): HTMLElement {
    return h('ul', { class: 'shiur-sources' }, ...ids.map((id) => {
      let citeNodes: Child[] = [];
      try {
        const list = getLocalizedSource(id, lang).citations.slice(0, 4);
        list.forEach((c, idx) => {
          if (idx > 0) citeNodes.push(' · ');
          citeNodes.push(c.work, ' ', h('span', { dir: 'ltr', class: 'shiur-cite-ref' }, c.ref));
        });
      } catch { citeNodes = []; }
      return h('li', {},
        h('span', { class: 'shiur-source-text' },
          h('strong', {}, localizedTitle(id)),
          citeNodes.length ? h('span', { class: 'shiur-cite' }, ' — ', ...citeNodes) : null),
        withButtons ? sourceButton(id, t('open')) : null);
    }));
  }

  function renderSummary(current: ShiurLesson): HTMLElement {
    const { score: got, total } = score();
    return h('div', { class: 'shiur-p-card shiur-summary' },
      h('div', { class: 'shiur-p-head' },
        h('div', { class: 'shiur-p-title' }, h('strong', {}, t('complete')), preview ? h('span', { class: 'shiur-badge' }, t('previewBadge')) : null),
        h('div', { class: 'shiur-row shiur-p-tools' },
          h('button', { type: 'button', class: 'shiur-icon-btn', 'data-shiur-key': 'summary-close', 'aria-label': t('close'), onclick: exitFromPlayer }, '×'))),
      sharedNotice(current),
      bi('h3', current.title),
      h('p', { class: 'shiur-score' }, total ? t('score', got, total) : t('noQuestions')),
      h('ol', { class: 'shiur-result-list' }, ...current.stops.map((stop, i) => {
        const status = statusText(stop, results[i]!);
        const mark = !stop.challenge ? '' : pointOf(stop, results[i]!) ? 'is-correct' : 'is-wrong';
        return h('li', { class: mark }, bi('span', stop.title), status ? h('span', { class: 'shiur-status' }, status) : null);
      })),
      h('h4', {}, t('sourcesCited')),
      sourceRows(sourcesOf(current), true),
      h('div', { class: 'shiur-row' },
        h('button', { type: 'button', class: 'shiur-btn shiur-btn-primary', 'data-shiur-key': 'print', onclick: printSummary }, t('print')),
        h('button', { type: 'button', class: 'shiur-btn', 'data-shiur-key': 'restart', onclick: () => { results = current.stops.map(() => ({ status: 'open', misses: 0, hintShown: false })); reported = true; go(0); } }, t('restart')),
        h('button', { type: 'button', class: 'shiur-btn shiur-btn-quiet', 'data-shiur-key': 'summary-close', onclick: exitFromPlayer }, preview ? t('backToBuilder') : t('close'))));
  }

  // ---- printing -----------------------------------------------------------

  function cleanupPrint(): void {
    clearTimeout(printTimer);
    printNode?.remove();
    printNode = null;
    document.body.classList.remove('shiur-printing');
    window.removeEventListener('afterprint', cleanupPrint);
  }

  function printSummary(): void {
    if (!lesson) return;
    cleanupPrint();
    const { score: got, total } = score();
    const sheet = h('div', { class: 'shiur-print-root', lang, dir: baseLang(lang) === 'he' ? 'rtl' : 'ltr' },
      bi('h1', lesson.title),
      sharedNotice(lesson),
      lesson.author && !shared ? h('p', { class: 'shiur-print-by' }, t('by', localizeAuthor(lesson.author))) : null,
      h('p', { class: 'shiur-print-score' }, total ? t('score', got, total) : t('noQuestions')),
      h('h2', {}, t('stopsHeading')),
      h('ol', { class: 'shiur-print-stops' }, ...lesson.stops.map((stop, i) => {
        const c = stop.challenge;
        const answer = c?.kind === 'mc' ? c.choices[c.correctIndex] : undefined;
        return h('li', {},
          bi('h3', stop.title), bi('p', stop.note),
          c ? h('div', { class: 'shiur-print-q' },
            bi('p', c.prompt, 'shiur-print-prompt'),
            h('p', {}, h('strong', {}, statusText(stop, results[i]!)), ' '),
            answer ? h('p', {}, h('strong', {}, t('answerLabel') + ': '), bi('span', answer)) : null,
            c.kind === 'find3d' ? h('p', {}, h('strong', {}, t('answerLabel') + ': '), c.targetSourceIds.slice(0, 1).map(localizedTitle).join(', ')) : null,
            bi('p', c.explanation)) : null);
      })),
      h('h2', {}, t('sourcesCited')),
      sourceRows(sourcesOf(lesson), false));
    printNode = sheet;
    document.body.append(sheet);
    document.body.classList.add('shiur-printing');
    window.addEventListener('afterprint', cleanupPrint, { once: true });
    printTimer = setTimeout(cleanupPrint, 120_000);
    window.print();
  }

  // ---- public -------------------------------------------------------------

  renderModal();
  finishPendingCopy(callbacks.getAccount?.());

  return {
    openLibrary,
    editSavedTour,
    addStopFromView,
    startLesson,
    openFromHash(hash: string): boolean {
      const found = decodeShiurHash(hash);
      if (!found) { toast(t('badLink')); return false; }
      startLesson(found, { builtIn: isCanonicalStarterHash(hash) });
      return true;
    },
    close(): void {
      closeLibrary();
      endLesson();
    },
    closeLibrary,
    handleSourcePick,
    get active(): boolean { return lesson !== null; },
    get modalOpen(): boolean { return modalOpen; },
    setLanguage(next: Lang): void {
      if (next === lang) return;
      lang = next;
      renderModal();
      renderPlayer();
      if (baseLang(lang) === 'he' && phase === 'summary') void ensureHebrewSources().then(() => { if (!disposed && lesson) renderPlayer(); }, () => undefined);
    },
    dispose(): void {
      if (disposed) return;
      disposed = true;
      unsubscribeAccount?.();
      clearTimeout(toastTimer);
      clearAutoDwell();
      narrator.dispose();
      cleanupPrint();
      const hadLesson = lesson !== null;
      lesson = null;
      ++applySeq;
      document.removeEventListener('keydown', outsideKey, true);
      window.removeEventListener('beforeunload', onBeforeUnload);
      root.remove();
      if (hadLesson) {
        document.body.classList.remove('shiur-active');
        callbacks.onExit?.();
      }
    },
  };
}

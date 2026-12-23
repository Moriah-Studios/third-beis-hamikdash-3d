/**
 * Text and small helpers shared by the lazy account surfaces: `accountModal.ts`, `shiurStudio.ts` and `passportModal.ts`.
 *
 * `accountErrorText` has one explanation, in all six languages, for every error code the account API can send.
 * `scripts/test.mjs` checks the list against the Worker source.
 */
import { DATE_LOCALES } from './dateLocales';
import type { Lang } from '../data/i18n';

const MESSAGES = {
  generic: {
    en: 'Something went wrong. Please try again.',
    he: 'אירעה שגיאה. נסו שוב.',
    yi: 'עפּעס איז ניט געגאַנגען. פּרובירט נאָכאַמאָל.',
    fr: 'Une erreur est survenue. Veuillez réessayer.',
    ru: 'Произошла ошибка. Попробуйте снова.',
    es: 'Algo salió mal. Inténtelo de nuevo.',
  },
  network: {
    en: 'No connection to the server. Check your internet connection and try again.',
    he: 'אין חיבור לשרת. בדקו את החיבור לרשת ונסו שוב.',
    yi: 'ניטאָ קיין פאַרבינדונג צום סערווער. קוקט איבער די אינטערנעץ און פּרובירט נאָכאַמאָל.',
    fr: 'Pas de connexion au serveur. Vérifiez votre connexion Internet et réessayez.',
    ru: 'Нет связи с сервером. Проверьте подключение к интернету и попробуйте снова.',
    es: 'No hay conexión con el servidor. Compruebe su conexión a Internet e inténtelo de nuevo.',
  },
  server: {
    en: 'The server has a problem right now. Nothing was changed. Please try again in a few minutes.',
    he: 'יש כרגע תקלה בשרת. דבר לא השתנה. נסו שוב בעוד כמה דקות.',
    yi: 'דער סערווער האָט איצט אַ פּראָבלעם. גאָרנישט איז געביטן געוואָרן. פּרובירט נאָכאַמאָל אין עטלעכע מינוט.',
    fr: 'Le serveur rencontre un problème. Rien n’a été modifié. Réessayez dans quelques minutes.',
    ru: 'На сервере сейчас сбой. Ничего не изменилось. Попробуйте снова через несколько минут.',
    es: 'El servidor tiene un problema en este momento. No se cambió nada. Inténtelo de nuevo en unos minutos.',
  },
  unavailable: {
    en: 'Accounts are not available here. Everything else works.',
    he: 'חשבונות אינם זמינים כאן. כל השאר פועל כרגיל.',
    yi: 'קאָנטעס זענען ניט צו באַקומען דאָ. אַלץ אַנדערש אַרבעט.',
    fr: 'Les comptes ne sont pas disponibles ici. Tout le reste fonctionne.',
    ru: 'Аккаунты здесь недоступны. Всё остальное работает.',
    es: 'Las cuentas no están disponibles aquí. Todo lo demás funciona.',
  },
  rateLimited: {
    en: 'Too many attempts. Please wait a few minutes and try again.',
    he: 'יותר מדי ניסיונות. המתינו כמה דקות ונסו שוב.',
    yi: 'צו פיל פּרוּוון. וואַרט עטלעכע מינוט און פּרובירט נאָכאַמאָל.',
    fr: 'Trop de tentatives. Attendez quelques minutes puis réessayez.',
    ru: 'Слишком много попыток. Подождите несколько минут и попробуйте снова.',
    es: 'Demasiados intentos. Espere unos minutos e inténtelo de nuevo.',
  },
  sessionEnded: {
    en: 'Your sign-in has expired. Sign out, then sign in again.',
    he: 'תוקף הכניסה פג. צאו מן החשבון והיכנסו שוב.',
    yi: 'אייער אַריינגאַנג איז אויסגעגאַנגען. גייט אַרויס און גייט אַריין נאָכאַמאָל.',
    fr: 'Votre session a expiré. Déconnectez-vous puis reconnectez-vous.',
    ru: 'Срок входа истёк. Выйдите и войдите снова.',
    es: 'Su sesión ha caducado. Salga y vuelva a iniciar sesión.',
  },
  googleAlreadyLinked: {
    en: 'This Google account is linked to another Mikdash account. Choose a different Google account or unlink it from the other account first.',
    he: 'חשבון גוגל זה מקושר לחשבון אחר באתר. בחרו חשבון גוגל אחר או נתקו תחילה את הקישור בחשבון האחר.',
    yi: 'די גוגל־קאָנטע איז פאַרבונדן מיט אַן אַנדער קאָנטע אויפן וועבזייטל. קלייבט אַן אַנדער גוגל־קאָנטע אָדער טרענט זי פריער פון דער אַנדערער קאָנטע.',
    fr: 'Ce compte Google est associé à un autre compte Mikdash. Choisissez-en un autre ou dissociez-le d’abord de cet autre compte.',
    ru: 'Этот аккаунт Google связан с другим аккаунтом Микдаша. Выберите другой аккаунт Google или сначала отвяжите этот.',
    es: 'Esta cuenta de Google está vinculada a otra cuenta de Mikdash. Elija otra cuenta de Google o desvincúlela primero de la otra cuenta.',
  },
  googleLinkExists: {
    en: 'Your Mikdash account already uses a different Google account. Sign in with that account or your password and unlink it in My Account first.',
    he: 'חשבון אחר של גוגל כבר מקושר לחשבונכם באתר. היכנסו באמצעותו או בעזרת הסיסמה ונתקו את הקישור דרך החשבון שלי.',
    yi: 'אייער קאָנטע איז שוין פאַרבונדן מיט אַן אַנדער גוגל־קאָנטע. גייט אַריין מיט איר אָדער מיטן פּאַסוואָרד און טרענט זי אונטער „מיין קאָנטע“.',
    fr: 'Votre compte Mikdash utilise déjà un autre compte Google. Connectez-vous avec celui-ci ou votre mot de passe, puis dissociez-le dans Mon compte.',
    ru: 'К вашему аккаунту Микдаша уже привязан другой аккаунт Google. Войдите через него или по паролю и отвяжите его в разделе «Мой аккаунт».',
    es: 'Su cuenta de Mikdash ya usa otra cuenta de Google. Entre con esa cuenta o su contraseña y desvincúlela en Mi cuenta.',
  },
  verifyForGoogle: {
    en: 'Verify your email before linking a different Google account.',
    he: 'אמתו את כתובת הדואר שלכם לפני קישור חשבון גוגל עם כתובת אחרת.',
    yi: 'באַשטעטיקט אייער אימעיל איידער איר פאַרבינדט אַ גוגל־קאָנטע מיט אַן אַנדער אַדרעס.',
    fr: 'Vérifiez votre adresse e-mail avant d’associer un compte Google avec une autre adresse.',
    ru: 'Подтвердите почту, прежде чем привязывать аккаунт Google с другим адресом.',
    es: 'Verifique su correo antes de vincular una cuenta de Google con otra dirección.',
  },
  confirmForGoogle: {
    en: 'Enter your current password again in My Account to link Google.',
    he: 'הזינו שוב את הסיסמה הנוכחית בחשבון שלי כדי לקשר את חשבון גוגל.',
    yi: 'שרייבט ווידער דעם איצטיקן פּאַסוואָרד אונטער „מיין קאָנטע“ צו פאַרבינדן גוגל.',
    fr: 'Saisissez à nouveau votre mot de passe actuel dans Mon compte pour associer Google.',
    ru: 'Снова введите текущий пароль в разделе «Мой аккаунт», чтобы привязать Google.',
    es: 'Vuelva a escribir su contraseña actual en Mi cuenta para vincular Google.',
  },
  googleFailed: {
    en: 'We couldn’t verify your Google account. Please try again.',
    he: 'לא הצלחנו לאמת את חשבון גוגל שלכם. נסו שוב.',
    yi: 'מיר האָבן ניט געקענט באַשטעטיגן אייער גוגל־קאָנטע. פּרובירט נאָכאַמאָל.',
    fr: 'Impossible de vérifier votre compte Google. Veuillez réessayer.',
    ru: 'Не удалось подтвердить аккаунт Google. Попробуйте ещё раз.',
    es: 'No se pudo verificar su cuenta de Google. Inténtelo de nuevo.',
  },
  googleCancelled: {
    en: 'Google sign-in cancelled.', he: 'הכניסה עם גוגל בוטלה.', yi: 'דער אַריינגאַנג מיט גוגל איז אָפּגעזאָגט געוואָרן.',
    fr: 'Connexion avec Google annulée.', ru: 'Вход через Google отменён.', es: 'Se ha cancelado el inicio de sesión con Google.',
  },
  wrongOrigin: {
    en: 'This page may not change your account. Open mikdash.app directly and try again.',
    he: 'דף זה אינו רשאי לשנות את החשבון. פתחו את אתר בית המקדש השלישי ישירות ונסו שוב.',
    yi: 'דער בלאַט טאָר ניט בייטן אייער קאָנטע. עפנט דעם וועבזייטל פונעם דריטן בית המקדש אַליין און פּרובירט נאָכאַמאָל.',
    fr: 'Cette page ne peut pas modifier votre compte. Ouvrez directement mikdash.app et réessayez.',
    ru: 'Эта страница не может изменить ваш аккаунт. Откройте mikdash.app напрямую и попробуйте снова.',
    es: 'Esta página no puede modificar su cuenta. Abra mikdash.app directamente e inténtelo de nuevo.',
  },
  notFound: {
    en: 'This item no longer exists. It may have been deleted on another device.',
    he: 'הפריט אינו קיים עוד. ייתכן שנמחק במכשיר אחר.',
    yi: 'די זאַך איז מער ניטאָ. אפשר האָט מען עס אַוועקגענומען אויף אַן אַנדער מכשיר.',
    fr: 'Cet élément n’existe plus. Il a peut-être été supprimé sur un autre appareil.',
    ru: 'Этой записи больше нет. Возможно, её удалили на другом устройстве.',
    es: 'Este elemento ya no existe. Es posible que se haya eliminado en otro dispositivo.',
  },
  badRequest: {
    en: 'This could not be saved. Reload the page and try again.',
    he: 'לא ניתן היה לשמור. טענו מחדש את הדף ונסו שוב.',
    yi: 'מען האָט עס ניט געקענט האַלטן. לאָדנט איבער דעם בלאַט און פּרובירט נאָכאַמאָל.',
    fr: 'Enregistrement impossible. Rechargez la page et réessayez.',
    ru: 'Не удалось сохранить. Перезагрузите страницу и попробуйте снова.',
    es: 'No se pudo guardar. Recargue la página e inténtelo de nuevo.',
  },
  credentials: {
    en: 'Incorrect email or password.',
    he: 'דוא״ל או סיסמה שגויים.',
    yi: 'פאַלשער אימעיל אָדער פּאַסוואָרד.',
    fr: 'E-mail ou mot de passe incorrect.',
    ru: 'Неверная почта или пароль.',
    es: 'Correo o contraseña incorrectos.',
  },
  currentPassword: {
    en: 'The current password is not correct.',
    he: 'הסיסמה הנוכחית שגויה.',
    yi: 'דער איצטיגער פּאַסוואָרד איז ניט ריכטיג.',
    fr: 'Le mot de passe actuel est incorrect.',
    ru: 'Текущий пароль введён неверно.',
    es: 'La contraseña actual no es correcta.',
  },
  passwordShort: {
    en: 'The password is too short. Use at least 10 characters.',
    he: 'הסיסמה קצרה מדי. השתמשו ב־10 תווים לפחות.',
    yi: 'דער פּאַסוואָרד איז צו קורץ. ניצט ווייניגסטנס 10 אותיות.',
    fr: 'Le mot de passe est trop court. Utilisez au moins 10 caractères.',
    ru: 'Пароль слишком короткий. Нужно не менее 10 символов.',
    es: 'La contraseña es demasiado corta. Use al menos 10 caracteres.',
  },
  passwordLong: {
    en: 'The password is too long. Use 128 characters or fewer.',
    he: 'הסיסמה ארוכה מדי. השתמשו ב־128 תווים לכל היותר.',
    yi: 'דער פּאַסוואָרד איז צו לאַנג. ניצט ניט מער ווי 128 אותיות.',
    fr: 'Le mot de passe est trop long. Utilisez 128 caractères au maximum.',
    ru: 'Пароль слишком длинный. Не более 128 символов.',
    es: 'La contraseña es demasiado larga. Use 128 caracteres como máximo.',
  },
  passwordWeak: {
    en: 'This password is easy to guess. Choose one that is not a common password and does not contain your email.',
    he: 'קל לנחש סיסמה זו. בחרו סיסמה שאינה נפוצה ושאינה כוללת את כתובת הדוא״ל שלכם.',
    yi: 'דער פּאַסוואָרד איז גרינג צו טרעפן. קלויבט אויס איינעם וואָס איז ניט פּראָסט און האָט ניט אייער אימעיל אין זיך.',
    fr: 'Ce mot de passe est facile à deviner. Évitez les mots de passe courants et votre adresse e-mail.',
    ru: 'Этот пароль легко угадать. Выберите пароль, который не встречается часто и не содержит вашу почту.',
    es: 'Esta contraseña es fácil de adivinar. Elija una que no sea común y que no contenga su correo.',
  },
  passwordHasEmail: {
    en: 'The password must not contain your email address.',
    he: 'אסור שהסיסמה תכלול את כתובת הדוא״ל שלכם.',
    yi: 'דער פּאַסוואָרד טאָר ניט האָבן אייער אימעיל אין זיך.',
    fr: 'Le mot de passe ne doit pas contenir votre adresse e-mail.',
    ru: 'Пароль не должен содержать вашу почту.',
    es: 'La contraseña no debe contener su dirección de correo.',
  },
  passwordSame: {
    en: 'The new password is the same as the current one. Choose a different password.',
    he: 'הסיסמה החדשה זהה לסיסמה הנוכחית. בחרו סיסמה אחרת.',
    yi: 'דער נייער פּאַסוואָרד איז דער זעלבער ווי דער איצטיגער. קלויבט אויס אַן אַנדערן.',
    fr: 'Le nouveau mot de passe est identique à l’actuel. Choisissez-en un autre.',
    ru: 'Новый пароль совпадает с текущим. Выберите другой.',
    es: 'La nueva contraseña es igual a la actual. Elija otra.',
  },
  passwordChange: {
    en: 'Choose a new password before you continue.',
    he: 'יש לבחור סיסמה חדשה לפני שממשיכים.',
    yi: 'קלויבט אויס אַ נייעם פּאַסוואָרד איידער איר גייט ווייטער.',
    fr: 'Choisissez un nouveau mot de passe avant de continuer.',
    ru: 'Прежде чем продолжить, задайте новый пароль.',
    es: 'Elija una nueva contraseña antes de continuar.',
  },
  accountUnavailable: {
    en: 'Unable to create an account with that email. Try signing in instead.',
    he: 'לא ניתן ליצור חשבון עם כתובת זו. נסו להיכנס.',
    yi: 'מען קען ניט מאַכן אַ קאָנטע מיט דעם אימעיל. פּרובירט אַריינצוגיין.',
    fr: 'Impossible de créer un compte avec cet e-mail. Essayez plutôt de vous connecter.',
    ru: 'Не удалось создать аккаунт с этой почтой. Попробуйте войти.',
    es: 'No se pudo crear una cuenta con ese correo. Intente iniciar sesión.',
  },
  emailInvalid: {
    en: 'This email address does not look right. Check it and try again.',
    he: 'כתובת הדוא״ל אינה תקינה. בדקו אותה ונסו שוב.',
    yi: 'דער אימעיל איז ניט ריכטיג. קוקט אים איבער און פּרובירט נאָכאַמאָל.',
    fr: 'Cette adresse e-mail semble incorrecte. Vérifiez-la et réessayez.',
    ru: 'Адрес почты указан неверно. Проверьте его и попробуйте снова.',
    es: 'Esta dirección de correo no parece correcta. Revísela e inténtelo de nuevo.',
  },
  emailConsent: {
    en: 'Please agree to receive emails from mikdash.app to create an account.',
    he: 'כדי ליצור חשבון יש לאשר קבלת הודעות דוא״ל מאתר בית המקדש השלישי בתלת־ממד.',
    yi: 'כדי צו מאַכן אַ קאָנטע, באַשטעטיגט אַז איר זענט מסכים צו באַקומען אימעילס פונעם וועבזייטל פונעם דריטן בית המקדש.',
    fr: 'Veuillez accepter de recevoir des e-mails de mikdash.app pour créer un compte.',
    ru: 'Подтвердите согласие на получение писем от mikdash.app для создания аккаунта.',
    es: 'Acepte recibir correos de mikdash.app para crear una cuenta.',
  },
  emailVerify: {
    en: 'Verify your email first. Then you can create share links.',
    he: 'יש לאמת תחילה את הדוא״ל. לאחר מכן אפשר ליצור קישורי שיתוף.',
    yi: 'באַשטעטיגט ערשט אייער אימעיל. דערנאָך קענט איר מאַכן שער־לינקס.',
    fr: 'Vérifiez d’abord votre e-mail. Vous pourrez ensuite créer des liens de partage.',
    ru: 'Сначала подтвердите почту. После этого можно создавать ссылки.',
    es: 'Primero verifique su correo. Después podrá crear enlaces para compartir.',
  },
  emailNotSent: {
    en: 'The email could not be sent. Please try again later.',
    he: 'לא ניתן היה לשלוח את הודעת הדוא״ל. נסו שוב מאוחר יותר.',
    yi: 'מען האָט ניט געקענט שיקן דעם אימעיל. פּרובירט שפּעטער נאָכאַמאָל.',
    fr: 'L’e-mail n’a pas pu être envoyé. Réessayez plus tard.',
    ru: 'Не удалось отправить письмо. Попробуйте позже.',
    es: 'No se pudo enviar el correo. Inténtelo más tarde.',
  },
  linkExpired: {
    en: 'This link has expired or was already used. Ask for a new one.',
    he: 'תוקף הקישור פג או שכבר נעשה בו שימוש. בקשו קישור חדש.',
    yi: 'דער לינק איז אויסגעגאַנגען אָדער שוין גענוצט געוואָרן. בעט אַ נייעם.',
    fr: 'Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.',
    ru: 'Ссылка устарела или уже использована. Запросите новую.',
    es: 'Este enlace ha caducado o ya se utilizó. Solicite uno nuevo.',
  },
  inviteInvalid: {
    en: 'This invitation is not valid or was already used.',
    he: 'ההזמנה אינה תקפה או שכבר נעשה בה שימוש.',
    yi: 'די הזמנה איז ניט גילטיג אָדער שוין גענוצט געוואָרן.',
    fr: 'Cette invitation n’est pas valable ou a déjà été utilisée.',
    ru: 'Приглашение недействительно или уже использовано.',
    es: 'Esta invitación no es válida o ya se utilizó.',
  },
  nameInvalid: {
    en: 'Enter a name.',
    he: 'יש להזין שם.',
    yi: 'שרייבט אַריין אַ נאָמען.',
    fr: 'Saisissez un nom.',
    ru: 'Введите имя или название.',
    es: 'Escriba un nombre.',
  },
  confirmNeeded: {
    en: 'Type the confirmation word exactly as shown to delete the account.',
    he: 'כדי למחוק את החשבון הקלידו את מילת האישור בדיוק כפי שהיא מוצגת.',
    yi: 'צו אויסמעקן די קאָנטע, שרייבט דאָס וואָרט פּונקט אַזוי ווי עס שטייט.',
    fr: 'Pour supprimer le compte, saisissez le mot de confirmation exactement comme indiqué.',
    ru: 'Чтобы удалить аккаунт, введите слово подтверждения точно как показано.',
    es: 'Para eliminar la cuenta, escriba la palabra de confirmación tal como aparece.',
  },
  limitReached: {
    en: 'You have reached the limit for saved items. Delete one you no longer need and try again.',
    he: 'הגעתם למספר המרבי של פריטים שמורים. מחקו פריט שאינו נחוץ ונסו שוב.',
    yi: 'איר האָט שוין די מערסטע געהאַלטענע זאַכן. נעמט אַוועק איינע וואָס איר דאַרפט ניט און פּרובירט נאָכאַמאָל.',
    fr: 'Vous avez atteint la limite d’éléments enregistrés. Supprimez-en un puis réessayez.',
    ru: 'Достигнут предел сохранённых записей. Удалите ненужную и попробуйте снова.',
    es: 'Ha alcanzado el límite de elementos guardados. Elimine uno que ya no necesite e inténtelo de nuevo.',
  },
  tourLimit: {
    en: 'You already have 50 saved tours, the most an account can hold. Delete one and try again.',
    he: 'כבר שמורים בחשבון 50 סיורים, המספר המרבי. מחקו אחד מהם ונסו שוב.',
    yi: 'איר האָט שוין 50 געהאַלטענע שפּאַצירן, דאָס מערסטע פאַר אַ קאָנטע. נעמט אַוועק איינעם און פּרובירט נאָכאַמאָל.',
    fr: 'Vous avez déjà 50 visites enregistrées, le maximum par compte. Supprimez-en une et réessayez.',
    ru: 'В аккаунте уже 50 экскурсий, это предел. Удалите одну и попробуйте снова.',
    es: 'Ya tiene 50 recorridos guardados, el máximo por cuenta. Elimine uno e inténtelo de nuevo.',
  },
  bookmarkLimit: {
    en: 'Your account cannot hold more saved views or sources. Delete one and try again.',
    he: 'אין מקום בחשבון למבטים או למקורות שמורים נוספים. מחקו אחד מהם ונסו שוב.',
    yi: 'אייער קאָנטע קען ניט האַלטן מער בליקן אָדער מקורות. נעמט אַוועק איינעם און פּרובירט נאָכאַמאָל.',
    fr: 'Votre compte ne peut pas contenir plus de vues ou de sources. Supprimez-en une et réessayez.',
    ru: 'В аккаунте больше нет места для видов и источников. Удалите один и попробуйте снова.',
    es: 'Su cuenta no admite más vistas o fuentes guardadas. Elimine una e inténtelo de nuevo.',
  },
  presetLimit: {
    en: 'You already have 30 Shittah presets, the most an account can hold. Delete one and try again.',
    he: 'כבר שמורות בחשבון 30 ערכות שיטות, המספר המרבי. מחקו אחת מהן ונסו שוב.',
    yi: 'איר האָט שוין 30 שיטות־סעטס, דאָס מערסטע פאַר אַ קאָנטע. נעמט אַוועק איינעם און פּרובירט נאָכאַמאָל.',
    fr: 'Vous avez déjà 30 profils de Shittos, le maximum par compte. Supprimez-en un et réessayez.',
    ru: 'В аккаунте уже 30 наборов мнений, это предел. Удалите один и попробуйте снова.',
    es: 'Ya tiene 30 perfiles de Shittos, el máximo por cuenta. Elimine uno e inténtelo de nuevo.',
  },
  tooLarge: {
    en: 'This is too large to save. Shorten the notes or remove some stops, then try again.',
    he: 'התוכן גדול מדי לשמירה. קצרו את ההערות או הסירו כמה תחנות ונסו שוב.',
    yi: 'דאָס איז צו גרויס צו האַלטן. פאַרקירצט די הערות אָדער נעמט אַראָפּ עטלעכע פּונקטן און פּרובירט נאָכאַמאָל.',
    fr: 'Contenu trop volumineux. Raccourcissez les notes ou retirez des étapes, puis réessayez.',
    ru: 'Слишком большой объём. Сократите заметки или уберите несколько остановок и попробуйте снова.',
    es: 'Es demasiado grande para guardarlo. Acorte las notas o quite algunas paradas e inténtelo de nuevo.',
  },
  optionsInvalid: {
    en: 'These Shittah choices could not be saved in full, so nothing was saved. Reload the page and try again.',
    he: 'לא ניתן היה לשמור את כל בחירות השיטות, ולכן דבר לא נשמר. טענו מחדש את הדף ונסו שוב.',
    yi: 'מען האָט ניט געקענט האַלטן אַלע שיטות, און דערפאַר איז גאָרנישט געהאַלטן געוואָרן. לאָדנט איבער דעם בלאַט און פּרובירט נאָכאַמאָל.',
    fr: 'Ces choix de Shittos n’ont pas pu être enregistrés en entier, donc rien n’a été enregistré. Rechargez la page et réessayez.',
    ru: 'Эти мнения не удалось сохранить полностью, поэтому ничего не сохранено. Перезагрузите страницу и попробуйте снова.',
    es: 'No se pudieron guardar todas estas opciones de Shittos, así que no se guardó nada. Recargue la página e inténtelo de nuevo.',
  },
  hebrewLatin: {
    en: 'Hebrew fields cannot contain Latin letters.',
    he: 'שדות עבריים אינם יכולים להכיל אותיות לועזיות.',
    yi: 'העברעאישע פעלדער קענען ניט האָבן קיין לאַטיינישע אותיות.',
    fr: 'Les champs hébreux ne peuvent pas contenir de lettres latines.',
    ru: 'Поля на иврите не могут содержать латиницу.',
    es: 'Los campos hebreos no pueden contener letras latinas.',
  },
  contentRejected: {
    en: 'This tour cannot be shared because its text does not meet the site rules for sources. Change the text and try again.',
    he: 'לא ניתן לשתף סיור זה, כי הטקסט שבו אינו עומד בכללי האתר לגבי מקורות. שנו את הטקסט ונסו שוב.',
    yi: 'מען קען ניט טיילן דעם שפּאַציר, ווייל דער טעקסט האַלט זיך ניט צו די כללים פונעם וועבזייטל וועגן מקורות. בייט דעם טעקסט און פּרובירט נאָכאַמאָל.',
    fr: 'Cette visite ne peut pas être partagée : son texte ne respecte pas les règles du site sur les sources. Modifiez-le et réessayez.',
    ru: 'Этой экскурсией нельзя поделиться: текст не отвечает правилам сайта об источниках. Измените текст и попробуйте снова.',
    es: 'Este recorrido no se puede compartir porque su texto no cumple las normas del sitio sobre las fuentes. Cambie el texto e inténtelo de nuevo.',
  },
  divineName: {
    en: 'This tour cannot be shared with a Divine Name written out in full. Write G-d or Hashem and try again.',
    he: 'לא ניתן לשתף סיור שבו שם השם כתוב במלואו. כתבו ה׳ ונסו שוב.',
    yi: 'מען קען ניט טיילן אַ שפּאַציר וואו דער שם איז אויסגעשריבן. שרייבט ה׳ און פּרובירט נאָכאַמאָל.',
    fr: 'Cette visite ne peut pas être partagée avec un Nom divin écrit en entier. Écrivez G-d ou Hashem et réessayez.',
    ru: 'Нельзя поделиться экскурсией, где Имя Б-га написано полностью. Напишите «Б-г» или «Ашем» и попробуйте снова.',
    es: 'Este recorrido no se puede compartir con un Nombre Divino escrito completo. Escriba G-d o Hashem e inténtelo de nuevo.',
  },
  tourInvalid: {
    en: 'This tour is not complete. It needs a title and 1 to 24 stops, each with a title and a note.',
    he: 'הסיור אינו שלם. נדרשות כותרת ובין תחנה אחת ל־24 תחנות, ולכל תחנה כותרת והערה.',
    yi: 'דער שפּאַציר איז ניט פאַרטיג. עס דאַרף האָבן אַ נאָמען און פון 1 ביז 24 פּונקטן, יעדער מיט אַ נאָמען און אַ הערה.',
    fr: 'Cette visite est incomplète. Il faut un titre et 1 à 24 étapes, chacune avec un titre et une note.',
    ru: 'Экскурсия не закончена. Нужны название и от 1 до 24 остановок, у каждой название и заметка.',
    es: 'Este recorrido está incompleto. Necesita un título y de 1 a 24 paradas, cada una con título y nota.',
  },
  passportNotSynced: {
    en: 'You are still signed in. Your latest progress is not in your account yet, so it was not cleared. Try again, or sign out without clearing.',
    he: 'עדיין לא יצאתם מן החשבון. ההתקדמות האחרונה טרם נשמרה בחשבון ולכן לא נמחקה. נסו שוב, או צאו ללא מחיקה.',
    yi: 'איר זענט נאָך אַלץ אַריין אין קאָנטע. די לעצטע פּראָגרעס איז נאָך ניט אינעם קאָנטע, און מען האָט עס ניט אויסגעמעקט. פּרובירט נאָכאַמאָל, אָדער גייט אַרויס אָן אויסמעקן.',
    fr: 'Vous êtes toujours connecté. Vos derniers progrès ne sont pas encore dans votre compte et n’ont pas été effacés. Réessayez, ou déconnectez-vous sans effacer.',
    ru: 'Вы всё ещё в аккаунте. Последние успехи ещё не сохранены в аккаунте, поэтому не удалены. Попробуйте снова или выйдите без удаления.',
    es: 'Sigue con la sesión iniciada. Su último progreso aún no está en su cuenta, así que no se borró. Inténtelo de nuevo o salga sin borrar.',
  },
  revokeFailed: {
    en: 'You are still signed in. Your other devices could not be signed out. Try again, or use “Sign out” for this device only.',
    he: 'עדיין לא יצאתם מן החשבון. לא ניתן היה להוציא את המכשירים האחרים. נסו שוב, או צאו ממכשיר זה בלבד.',
    yi: 'איר זענט נאָך אַלץ אַריין אין קאָנטע. מען האָט ניט געקענט אַרויסנעמען די אַנדערע מכשירים. פּרובירט נאָכאַמאָל, אָדער גייט אַרויס נאָר פון דעם מכשיר.',
    fr: 'Vous êtes toujours connecté. Vos autres appareils n’ont pas pu être déconnectés. Réessayez, ou déconnectez seulement cet appareil.',
    ru: 'Вы всё ещё в аккаунте. Не удалось выйти на других устройствах. Попробуйте снова или выйдите только на этом устройстве.',
    es: 'Sigue con la sesión iniciada. No se pudo cerrar la sesión en los otros dispositivos. Inténtelo de nuevo o salga solo en este.',
  },
} as const satisfies Record<string, Record<Lang, string>>;

type MessageKey = keyof typeof MESSAGES;

export const ACCOUNT_ERROR_KEYS: Readonly<Record<string, MessageKey>> = {
  // Connection and service
  network_error: 'network',
  server_error: 'server',
  db_not_configured: 'server',
  auth_lookup_failed: 'server',
  auth_not_configured: 'unavailable',
  not_configured: 'unavailable',
  rate_limited: 'rateLimited',
  origin_not_allowed: 'wrongOrigin',
  // Session and sign-in
  unauthenticated: 'sessionEnded',
  not_authenticated: 'sessionEnded',
  google_already_linked: 'googleAlreadyLinked',
  google_link_exists: 'googleLinkExists',
  email_verify_required: 'verifyForGoogle',
  google_reauth_required: 'confirmForGoogle',
  oauth_failed: 'googleFailed',
  oauth_state_invalid: 'googleFailed',
  id_token_invalid: 'googleFailed',
  oauth_cancelled: 'googleCancelled',
  invalid_credentials: 'credentials',
  invalid_current_password: 'currentPassword',
  password_too_short: 'passwordShort',
  password_too_long: 'passwordLong',
  password_too_weak: 'passwordWeak',
  password_contains_email: 'passwordHasEmail',
  password_unchanged: 'passwordSame',
  password_change_required: 'passwordChange',
  account_unavailable: 'accountUnavailable',
  invalid_email: 'emailInvalid',
  email_consent_required: 'emailConsent',
  email_verification_required: 'emailVerify',
  email_not_configured: 'emailNotSent',
  email_delivery_failed: 'emailNotSent',
  invalid_token: 'linkExpired',
  invalid_invite: 'inviteInvalid',
  invalid_name: 'nameInvalid',
  confirm_required: 'confirmNeeded',
  logout_all_failed: 'revokeFailed',
  passport_not_synced: 'passportNotSynced',
  // Saved items
  not_found: 'notFound',
  limit_reached: 'limitReached',
  tour_limit_reached: 'tourLimit',
  bookmark_limit_reached: 'bookmarkLimit',
  preset_limit_reached: 'presetLimit',
  payload_too_large: 'tooLarge',
  too_large: 'tooLarge',
  too_many_options: 'optionsInvalid',
  invalid_options: 'optionsInvalid',
  hebrew_contains_latin: 'hebrewLatin',
  content_rejected: 'contentRejected',
  forbidden_reference: 'contentRejected',
  non_reverent_divine_name: 'divineName',
  invalid_title: 'tourInvalid',
  invalid_stops: 'tourInvalid',
  invalid_stop: 'tourInvalid',
  invalid_era: 'tourInvalid',
  // Requests this page should never send
  invalid_body: 'badRequest',
  invalid_json: 'badRequest',
  invalid_preference: 'badRequest',
  invalid_visibility: 'badRequest',
  invalid_kind: 'badRequest',
  invalid_source_id: 'badRequest',
  invalid_camera: 'badRequest',
  unsupported_media_type: 'badRequest',
  method_not_allowed: 'badRequest',
};

/** What to tell the user about an error code. A server fault without a code of its own (`http_502`) counts as a server problem. */
export function accountErrorText(code: string | null | undefined, lang: Lang): string {
  const key = code && Object.hasOwn(ACCOUNT_ERROR_KEYS, code)
    ? ACCOUNT_ERROR_KEYS[code]!
    : /^http_5\d\d$/.test(code ?? '') ? 'server' : 'generic';
  return MESSAGES[key][lang];
}

// ---------------------------------------------------------------------------
// Words that more than one account surface shows. `{0}` is filled in by the caller.
// ---------------------------------------------------------------------------

export const SHARED_WORDS = {
  cancel: { en: 'Cancel', he: 'ביטול', yi: 'אָפּרופן', fr: 'Annuler', ru: 'Отмена', es: 'Cancelar' },
  googleLinked: {
    en: 'Google account linked.', he: 'חשבון גוגל קושר בהצלחה.', yi: 'די גוגל־קאָנטע איז איצט פאַרבונדן.',
    fr: 'Votre compte Google a été associé.', ru: 'Аккаунт Google успешно привязан.', es: 'Se ha vinculado la cuenta de Google.',
  },
  googleWaiting: {
    en: 'Waiting for Google sign-in…', he: 'ממתינים לכניסה עם גוגל…', yi: 'מען וואַרט אויפן אַריינגאַנג מיט גוגל…',
    fr: 'Connexion avec Google en attente…', ru: 'Ожидание входа через Google…', es: 'Esperando el inicio de sesión con Google…',
  },
  googleSignedIn: {
    en: 'Signed in.', he: 'נכנסתם לחשבון.', yi: 'איר זענט אַריין אין קאָנטע.',
    fr: 'Connexion réussie.', ru: 'Вход выполнен.', es: 'Sesión iniciada.',
  },
  retry: { en: 'Try again', he: 'ניסיון נוסף', yi: 'פּרובירן נאָכאַמאָל', fr: 'Réessayer', ru: 'Попробовать снова', es: 'Reintentar' },
  loading: { en: 'Loading…', he: 'טוען…', yi: 'עס לאָדנט זיך…', fr: 'Chargement…', ru: 'Загрузка…', es: 'Cargando…' },
  loadFailed: { en: 'Your saved items could not be loaded.', he: 'לא ניתן היה לטעון את הפריטים השמורים.', yi: 'מען האָט ניט געקענט לאָדן אייערע געהאַלטענע זאַכן.', fr: 'Vos éléments enregistrés n’ont pas pu être chargés.', ru: 'Не удалось загрузить сохранённое.', es: 'No se pudieron cargar sus elementos guardados.' },
  deletePrompt: { en: 'Delete “{0}”? This cannot be undone.', he: 'למחוק את ״{0}״? אי אפשר לבטל את המחיקה.', yi: 'אַוועקנעמען ״{0}״? מען קען עס ניט צוריקברענגען.', fr: 'Supprimer « {0} » ? Cette action est définitive.', ru: 'Удалить «{0}»? Отменить это нельзя.', es: '¿Eliminar «{0}»? Esta acción no se puede deshacer.' },
  deletedOk: { en: 'Deleted.', he: 'נמחק.', yi: 'אַוועקגענומען.', fr: 'Supprimé.', ru: 'Удалено.', es: 'Eliminado.' },
  sharePrompt: { en: 'Anyone who has the link will be able to view this tour.', he: 'כל מי שהקישור בידו יוכל לצפות בסיור זה.', yi: 'יעדער וואָס האָט דעם לינק וועט קענען זען דעם שפּאַציר.', fr: 'Toute personne disposant du lien pourra voir cette visite.', ru: 'Экскурсию сможет открыть каждый, у кого есть ссылка.', es: 'Cualquier persona que tenga el enlace podrá ver este recorrido.' },
  sharedAs: { en: 'Shared as: {0}', he: 'השיתוף יופיע בשם: {0}', yi: 'געטיילט אונטערן נאָמען: {0}', fr: 'Partagé sous le nom : {0}', ru: 'Имя автора для всех: {0}', es: 'Compartido como: {0}' },
  sharedAsHint: { en: 'Viewers see this name. To change it, edit the author in the tour or your display name under Account & Sync.', he: 'הצופים יראו שם זה. כדי לשנות אותו ערכו את שם המחבר בסיור או את שם התצוגה תחת חשבון וסנכרון.', yi: 'די צוקוקער זעען דעם נאָמען. צו בייטן אים, ענדערט דעם מחבר אינעם שפּאַציר אָדער אייער נאָמען אונטער קאָנטע און סינק.', fr: 'Ce nom est visible par tous. Pour le changer, modifiez l’auteur de la visite ou votre nom affiché dans Compte et synchro.', ru: 'Это имя увидят все. Чтобы изменить его, поправьте автора в экскурсии или отображаемое имя в разделе «Аккаунт и синхронизация».', es: 'Quienes lo vean verán este nombre. Para cambiarlo, edite el autor del recorrido o su nombre para mostrar en Cuenta y sincronización.' },
  linkOff: { en: 'The tour is private again. The old link no longer works.', he: 'הסיור שוב פרטי. הקישור הקודם אינו פועל עוד.', yi: 'דער שפּאַציר איז ווידער פּריוואַט. דער אַלטער לינק אַרבעט מער ניט.', fr: 'La visite est de nouveau privée. L’ancien lien ne fonctionne plus.', ru: 'Экскурсия снова личная. Старая ссылка больше не работает.', es: 'El recorrido vuelve a ser privado. El enlace anterior ya no funciona.' },
  linkCopied: { en: 'Share link copied.', he: 'קישור השיתוף הועתק.', yi: 'דער שער־לינק איז קאָפּירט געוואָרן.', fr: 'Lien copié.', ru: 'Ссылка скопирована.', es: 'Enlace copiado.' },
  mergePrompt: { en: 'This device already holds learning progress that is not in your account ({0}). Add it to your account?', he: 'במכשיר זה שמורה התקדמות לימוד שאינה בחשבון שלכם ({0}). להוסיף אותה לחשבון?', yi: 'אויף דעם מכשיר איז שוין דאָ לימוד־פּראָגרעס וואָס איז ניט אין אייער קאָנטע ({0}). צולייגן עס צו אייער קאָנטע?', fr: 'Cet appareil contient déjà des progrès absents de votre compte ({0}). Les ajouter à votre compte ?', ru: 'На этом устройстве уже есть успехи, которых нет в вашем аккаунте ({0}). Добавить их в аккаунт?', es: 'Este dispositivo ya tiene progreso de aprendizaje que no está en su cuenta ({0}). ¿Añadirlo a su cuenta?' },
  mergeHint: { en: 'If it belongs to someone else, keep it separate. It is set aside and comes back when you sign out.', he: 'אם ההתקדמות שייכת לאדם אחר, השאירו אותה בנפרד. היא תישמר בצד ותחזור כשתצאו מן החשבון.', yi: 'אויב עס געהערט צו אַן אַנדערן, האַלט עס באַזונדער. עס ווערט אָפּגעלייגט און קומט צוריק ווען איר גייט אַרויס.', fr: 'S’ils appartiennent à quelqu’un d’autre, gardez-les séparés. Ils sont mis de côté et reviennent à votre déconnexion.', ru: 'Если это успехи другого человека, храните их отдельно. Они будут отложены и вернутся после выхода из аккаунта.', es: 'Si pertenece a otra persona, manténgalo separado. Se aparta y vuelve cuando usted cierre la sesión.' },
  mergeYes: { en: 'Add to my account', he: 'הוספה לחשבון שלי', yi: 'צולייגן צו מיין קאָנטע', fr: 'Ajouter à mon compte', ru: 'Добавить в мой аккаунт', es: 'Añadir a mi cuenta' },
  mergeNo: { en: 'Keep separate', he: 'להשאיר בנפרד', yi: 'האַלטן באַזונדער', fr: 'Garder séparés', ru: 'Хранить отдельно', es: 'Mantener separado' },
} as const satisfies Record<string, Readonly<Record<Lang, string>>>;

// ---------------------------------------------------------------------------
// Counts and dates in the language of the page, not of the browser
// ---------------------------------------------------------------------------

const PLURAL_LOCALES: Readonly<Record<Lang, string>> = { en: 'en-US', he: 'he-IL', yi: 'yi', fr: 'fr-FR', ru: 'ru-RU', es: 'es-ES' };

type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { readonly other: string };

const STOP_FORMS: Readonly<Record<Lang, PluralForms>> = {
  en: { one: '{0} stop', other: '{0} stops' },
  he: { one: 'תחנה אחת', two: 'שתי תחנות', other: '{0} תחנות' },
  yi: { one: 'איין פּונקט', other: '{0} פּונקטן' },
  fr: { one: '{0} étape', other: '{0} étapes' },
  ru: { one: '{0} остановка', few: '{0} остановки', many: '{0} остановок', other: '{0} остановки' },
  es: { one: '{0} parada', other: '{0} paradas' },
};

const CHALLENGE_FORMS: Readonly<Record<Lang, PluralForms>> = {
  en: { one: '{0} challenge', other: '{0} challenges' },
  he: { one: 'אתגר אחד', two: 'שני אתגרים', other: '{0} אתגרים' },
  yi: { one: 'איין פראַגע', other: '{0} פראַגעס' },
  fr: { one: '{0} défi', other: '{0} défis' },
  ru: { one: '{0} задание', few: '{0} задания', many: '{0} заданий', other: '{0} задания' },
  es: { one: '{0} desafío', other: '{0} desafíos' },
};

const countText = (table: Readonly<Record<Lang, PluralForms>>, count: number, lang: Lang): string =>
  (table[lang][new Intl.PluralRules(PLURAL_LOCALES[lang]).select(count)] ?? table[lang].other).replace('{0}', String(count));

/** "1 stop", "3 stops", "5 остановок". */
export const stopCountText = (count: number, lang: Lang): string => countText(STOP_FORMS, count, lang);

/** "1 challenge", "4 challenges", "4 задания". */
export const challengeCountText = (count: number, lang: Lang): string => countText(CHALLENGE_FORMS, count, lang);

/** A date, with the time of day unless `dateOnly`. Empty for a value that is not a date. */
export function accountDateText(iso: string | null | undefined, lang: Lang, dateOnly = false): string {
  const date = new Date(iso ?? '');
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(DATE_LOCALES[lang], dateOnly ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

// ---------------------------------------------------------------------------
// Clipboard
// ---------------------------------------------------------------------------

/**
 * Copy text and report what really happened. `host` must be inside the open dialog, so that the fallback
 * for browsers without clipboard access can select text there.
 */
export async function copyToClipboard(text: string, host: HTMLElement): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* blocked, or no longer inside the click: try the older way */ }
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const box = document.createElement('textarea');
  box.value = text;
  box.readOnly = true;
  box.style.cssText = 'position:fixed;inset-inline-start:0;top:0;width:1px;height:1px;opacity:0;';
  host.append(box);
  box.select();
  let copied = false;
  try { copied = document.execCommand('copy'); } catch { copied = false; }
  box.remove();
  active?.focus({ preventScroll: true });
  return copied;
}

import type { Lang } from '../data/i18n';

/** Only a browser that was asked for WebGPU and cannot do it needs this, so it stays out of the start. */
export const WEBGPU_FALLBACK_MSG: Readonly<Record<Lang, string>> = {
  en: 'WebGPU is unavailable on this browser — switched back to WebGL2.',
  he: 'מצב זה אינו זמין בדפדפן זה — חזרנו למצב הרגיל.',
  yi: 'דער הויכער מאָדע איז ניט פאַראַן אין דעם בלעטערער — מיר האָבן זיך צוריקגעקערט צום נאָרמאַלן מאָדע.',
  fr: 'WebGPU n’est pas disponible sur ce navigateur — retour à WebGL2.',
  ru: 'WebGPU недоступен в этом браузере — выполнено переключение на WebGL2.',
  es: 'WebGPU no está disponible en este navegador — se volvió a WebGL2.',
};

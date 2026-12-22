import type { Lang } from '../data/i18n';

/**
 * The locale that writes dates for each language of the page. Browsers fall back to English month names for `yi`,
 * so Yiddish dates use the Hebrew ones.
 */
export const DATE_LOCALES: Readonly<Record<Lang, string>> = {
  en: 'en-US',
  he: 'he-IL',
  yi: 'he-IL',
  fr: 'fr-FR',
  ru: 'ru-RU',
  es: 'es-ES',
};

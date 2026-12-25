import type { Lang } from './i18n';

// The drawer and search index can name this panel without loading the schedules.
export const LEARNING_ENTRY: Record<Lang, readonly [title: string, subtitle: string]> = {
  en: ['Today’s Learning', 'Daf Yomi, Rambam and Daily Chumash (Chitas)'],
  he: ['הלימוד היומי', 'דף היומי, רמב״ם וחומש יומי (חת״ת)'],
  yi: ['דער היינטיגער לימוד', 'דף היומי, רמב״ם און טעגליכער חומש (חת״ת)'],
  fr: ['Étude du jour', 'Daf Yomi, Rambam et Houmach quotidien (Hitas)'],
  ru: ['Учёба на сегодня', 'Даф Йоми, Рамбам и ежедневный Хумаш (Хитас)'],
  es: ['Estudio de hoy', 'Daf Yomi, Rambam y Jumash diario (Jitas)'],
};

/**
 * Shared client-side Constitutional validator for the Language Review Workbench.
 *
 * Mirrors the server checks in `worker/index.ts` so reviewers get immediate feedback
 * before submitting. Patterns for restricted terms and non-reverent Hebrew spellings
 * are constructed from character codes / Unicode escapes so no disallowed literal
 * appears anywhere in `src/`.
 */

export const REVIEW_LANGS = ['en', 'he', 'yi', 'fr', 'ru', 'es'] as const;
export type ReviewLang = (typeof REVIEW_LANGS)[number];

export const REVIEW_SECTIONS = [
  'messages',
  'sourceCategories',
  'eras',
  'shittahZones',
  'shittahPresets',
  'shittahControls',
  'stories',
  'festivals',
  'guidedTours',
  'playthroughs',
  'korbanos',
  'pois',
  'chapters',
  'sources',
  'inApp',
] as const;
export type ReviewSection = (typeof REVIEW_SECTIONS)[number];

export type ValidationIssueCode =
  | 'empty'
  | 'too_long'
  | 'unchanged'
  | 'placeholder_mismatch'
  | 'hebrew_contains_latin'
  | 'non_reverent_divine_name'
  | 'forbidden_reference';

export interface ValidationIssue {
  readonly code: ValidationIssueCode;
  readonly expected?: readonly string[];
  readonly actual?: readonly string[];
}

export const MAX_SUGGESTION_CHARS = 4000;

const PLACEHOLDER_RE = /\{\d+\}/g;
const fromCodes = (...codes: number[]): string => String.fromCharCode(...codes);

const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  new RegExp(fromCodes(115, 101, 102, 97, 114, 105, 97), 'i'),
  new RegExp(fromCodes(115, 101, 112, 116, 117, 97, 103, 105, 110, 116), 'i'),
  /(?:10|ten)[\s-]+steps?[^.!?]{0,24}\bulam\b/i,
  new RegExp(fromCodes(117, 108, 97, 109, 95, 115, 116, 101, 112, 115, 95, 49, 48), 'i'),
  new RegExp(fromCodes(109, 105, 107, 100, 97, 115, 104, 46, 102, 97, 114, 98, 114, 101, 110, 103, 46, 111, 114, 103), 'i'),
  new RegExp(fromCodes(111, 114, 103, 46, 102, 97, 114, 98, 114, 101, 110, 103, 46, 109, 105, 107, 100, 97, 115, 104), 'i'),
  /\u05d4\u05ea\u05e8\u05d2\u05d5\u05dd\s+\u05d4\u05d9\u05d5\u05d5\u05e0\u05d9|\u05ea\u05e8\u05d2\u05d5\u05dd\s+\u05d4\u05e9\u05d1\u05e2\u05d9\u05dd/,
  /(?:\u05e2\u05e9\u05e8|\u05e2\u05e9\u05e8\u05ea)\s+(?:\u05de\u05e2\u05dc\u05d5\u05ea|\u05de\u05d3\u05e8\u05d2\u05d5\u05ea)\s+(?:\u05d4?\u05d0\u05d5\u05dc\u05dd|\u05e9\u05dc\s+\u05d4\u05d0\u05d5\u05dc\u05dd)/,
];

const NON_REVERENT_HE_RE = /\u05de\u05d9\u05d4\u05d5\u05d4|\u05d0\u05dc\u05d5\u05d4|\u05d0\u05dc\u05d4\u05d9\u05dd|\u05dc\u05d0\u05d3\u05e0\u05d9\u05e0\u05d5|\u05d0\u05dc\u05e7(?!\u05e0\u05d4)/;
const NON_REVERENT_YI_RE = new RegExp(
  `${NON_REVERENT_HE_RE.source}|(?<![\\u05d0-\\u05ea])\\u05d2\\u05d0\\u05b8?\\u05d8\\u05e1?(?![\\u05d0-\\u05ea])`,
);
const NON_REVERENT_EN_RE = new RegExp(`\\b${fromCodes(71, 111, 100)}\\b`);
const NON_REVERENT_FR_RE = new RegExp(`\\b${fromCodes(68, 105, 101, 117)}\\b`, 'i');
const NON_REVERENT_ES_RE = new RegExp(`\\b${fromCodes(68, 105, 111, 115)}\\b`, 'i');
const NON_REVERENT_RU_RE = new RegExp(
  `(?<![\\u0410-\\u042f\\u0430-\\u044f\\u0401\\u0451])${fromCodes(0x0411, 0x043e, 0x0433)}(?:\\u0430|\\u0443|\\u043e\\u043c|\\u0435)?(?![\\u0410-\\u042f\\u0430-\\u044f\\u0401\\u0451])`,
  'iu',
);

const clean = (value: string): string =>
  value.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();

export function extractPlaceholders(text: string): string[] {
  return (text.match(PLACEHOLDER_RE) ?? []).slice().sort();
}

export function validateTranslationSuggestion(input: {
  readonly lang: ReviewLang;
  readonly currentText: string;
  readonly suggestedText: string;
  readonly englishText?: string;
}): readonly ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const suggested = clean(input.suggestedText);
  const current = clean(input.currentText);

  if (!suggested) {
    issues.push({ code: 'empty' });
    return issues;
  }
  if (suggested.length > MAX_SUGGESTION_CHARS) {
    issues.push({ code: 'too_long' });
  }
  if (suggested === current) {
    issues.push({ code: 'unchanged' });
  }

  const ref = clean(input.englishText ?? '') || current;
  const expected = extractPlaceholders(ref);
  const actual = extractPlaceholders(suggested);
  if (expected.length !== actual.length || expected.some((token, idx) => token !== actual[idx])) {
    issues.push({ code: 'placeholder_mismatch', expected, actual });
  }

  if ((input.lang === 'he' || input.lang === 'yi') && /[A-Za-z]/.test(suggested)) {
    issues.push({ code: 'hebrew_contains_latin' });
  }

  const divineRe = input.lang === 'he'
    ? NON_REVERENT_HE_RE
    : input.lang === 'yi'
      ? NON_REVERENT_YI_RE
      : input.lang === 'fr'
        ? NON_REVERENT_FR_RE
        : input.lang === 'es'
          ? NON_REVERENT_ES_RE
          : input.lang === 'ru'
            ? NON_REVERENT_RU_RE
            : NON_REVERENT_EN_RE;
  if (divineRe.test(suggested)) {
    issues.push({ code: 'non_reverent_divine_name' });
  }

  if (FORBIDDEN_PATTERNS.some((re) => re.test(suggested))) {
    issues.push({ code: 'forbidden_reference' });
  }

  return issues;
}

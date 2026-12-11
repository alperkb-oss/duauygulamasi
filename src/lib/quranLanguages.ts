export const QURAN_LANGUAGE_CODES = [
  'ar',
  'bn',
  'de',
  'en',
  'fa',
  'fr',
  'id',
  'jv',
  'ms',
  'pa',
  'prs',
  'ps',
  'tg',
  'tr',
  'ur',
] as const;

export type QuranDbLanguageCode = (typeof QURAN_LANGUAGE_CODES)[number];

const UI_TO_DB: Record<string, QuranDbLanguageCode> = Object.fromEntries(
  QURAN_LANGUAGE_CODES.map((code) => [code, code])
);

export function quranDbLanguageCode(uiLang: string): QuranDbLanguageCode | null {
  return UI_TO_DB[uiLang] ?? null;
}

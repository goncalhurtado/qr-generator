// The single list of languages. To add one:
//   1. copy src/i18n/locales/es.json to src/i18n/locales/<code>.json and translate the values
//   2. add an entry below, and its flag in src/i18n/flags.ts
//   3. run `npm run i18n:check`
// Pages for the new language are generated under /<code>/ automatically.

export const DEFAULT_LANG = 'es';

export const LANGUAGES = {
  es: { name: 'Español', short: 'ES', ogLocale: 'es_AR' },
  en: { name: 'English', short: 'EN', ogLocale: 'en_US' },
} as const;

export type Lang = keyof typeof LANGUAGES;

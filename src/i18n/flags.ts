// Flag shown for each language in the language menu (SVGs from the flag-icons package).
// When you add a language, import its flag here: flag-icons/flags/4x3/<country code>.svg
import type { Lang } from './languages';
import ar from 'flag-icons/flags/4x3/ar.svg?url';
import us from 'flag-icons/flags/4x3/us.svg?url';

export const FLAGS: Record<Lang, string> = {
  es: ar,
  en: us,
};

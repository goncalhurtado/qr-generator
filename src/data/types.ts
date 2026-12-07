// The kinds of QR code the tool makes. Each one gets its own page per language:
// the first one lives at the root of the language (/ or /en/), the rest at /<slug>/.
// Its copy lives in the locale files under `type.<id>.*`, and its form in src/components/Fields.astro.

export const QR_TYPES = [
  { id: 'link', slug: '' },
  { id: 'whatsapp', slug: 'whatsapp' },
  { id: 'wifi', slug: 'wifi' },
  { id: 'email', slug: 'email' },
  { id: 'text', slug: 'text' },
] as const;

export type QrType = (typeof QR_TYPES)[number];
export type QrTypeId = QrType['id'];

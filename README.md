# QR Code Generator

A free, simple QR code generator. First shipped in 2023 with love and zero AI, and it's been handy for me and quite a few others. Now redesigned, with a little AI help this time.

**Live at [qr.goncal.dev](https://qr.goncal.dev)**

- Links, WhatsApp (with a pre-written message), WiFi, email and plain text
- Colors, transparent background, square / rounded / dot shapes, margin, and a logo in the middle
- Download as PNG (512, 1024 or 2048 px) or SVG, or copy the image
- Static QR codes: the content lives inside the code, so they never expire
- Everything runs in the browser: nothing you type is sent to a server
- Spanish at `/`, English at `/en/`

## Stack

[Astro](https://astro.build) static site, one page per QR type and language, so each one can be found on its own.
The generator is plain JavaScript on top of [`qrcode`](https://github.com/soldair/node-qrcode): it builds the code's shapes once
(`src/scripts/qr-geometry.js`) and draws them as SVG for the preview and the SVG file, and on a canvas for the PNG.

```
src/
  data/types.ts          the QR types and their URLs
  scripts/payloads.js    what goes inside the code for each type
  scripts/qr-geometry.js matrix -> shapes (SVG and canvas)
  scripts/tool.js        the page: form, design, preview, downloads
  i18n/                  languages, flags and copy (es.json is the reference)
  pages/[...path].astro  every page: /, /whatsapp/, /en/wifi/...
```

## Run it

```sh
nvm use            # Node 24
npm ci
npm run dev        # http://localhost:4321
```

`npm run build` checks the translations first (`npm run i18n:check`). Set `SITE_URL` at build time so canonical links,
hreflang and the sitemap point to the real domain:

```sh
SITE_URL=https://qr.goncal.dev npm run build
```

## Add a language

1. Copy `src/i18n/locales/es.json` to `<code>.json` and translate the values.
2. Add it to `src/i18n/languages.ts` and its flag to `src/i18n/flags.ts`.
3. Run `npm run i18n:check`. Its pages appear under `/<code>/`.

## Deploy

The `Dockerfile` builds the site and serves it with nginx (pass `SITE_URL` as a build argument).
`netlify.toml` only keeps the old address, `generador-de-qr.netlify.app`, redirecting to the new one with a 301.

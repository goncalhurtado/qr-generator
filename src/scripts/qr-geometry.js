// Turns a QR matrix into path data, so the same shapes can be drawn as SVG (preview, SVG download,
// build-time placeholder) and on a canvas with Path2D (PNG download). No DOM access in here.

const r3 = (n) => Math.round(n * 1000) / 1000;

// Rounded rectangle as path data (clockwise).
function roundRect(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  if (r <= 0) return `M${r3(x)} ${r3(y)}h${r3(w)}v${r3(h)}h${r3(-w)}z`;
  return (
    `M${r3(x + r)} ${r3(y)}h${r3(w - 2 * r)}a${r3(r)} ${r3(r)} 0 0 1 ${r3(r)} ${r3(r)}` +
    `v${r3(h - 2 * r)}a${r3(r)} ${r3(r)} 0 0 1 ${r3(-r)} ${r3(r)}` +
    `h${r3(-(w - 2 * r))}a${r3(r)} ${r3(r)} 0 0 1 ${r3(-r)} ${r3(-r)}` +
    `v${r3(-(h - 2 * r))}a${r3(r)} ${r3(r)} 0 0 1 ${r3(r)} ${r3(-r)}z`
  );
}

function circle(cx, cy, r) {
  return `M${r3(cx - r)} ${r3(cy)}a${r3(r)} ${r3(r)} 0 1 0 ${r3(2 * r)} 0a${r3(r)} ${r3(r)} 0 1 0 ${r3(-2 * r)} 0z`;
}

/**
 * @param {{ size: number, get: (row: number, col: number) => number }} matrix  modules of the QR code
 * @param {{ shape?: 'square'|'rounded'|'dots', margin?: number, logo?: boolean }} opts
 * @returns {{ view: number, modules: string, finders: string, logoBox: null | { x: number, y: number, size: number } }}
 *   view: width and height of the drawing in module units; modules: path for the data modules (nonzero);
 *   finders: path for the three corner squares (evenodd); logoBox: the cleared square for the logo.
 */
export function buildGeometry(matrix, { shape = 'square', margin = 2, logo = false } = {}) {
  const n = matrix.size;
  const m = margin;
  const view = n + 2 * m;

  const inFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);

  // With a logo, clear a centred square of modules (odd size, so it stays symmetric). Error correction
  // level H (30%) leaves room for it: about a quarter of the side, so ~6% of the area.
  let logoBox = null;
  let clearFrom = -1, clearTo = -1;
  if (logo) {
    let side = Math.round(n * 0.26);
    if (side % 2 === 0) side += 1;
    clearFrom = (n - side) / 2;
    clearTo = clearFrom + side;
    logoBox = { x: clearFrom + m, y: clearFrom + m, size: side };
  }
  const cleared = (r, c) => logo && r >= clearFrom && r < clearTo && c >= clearFrom && c < clearTo;

  let modules = '';
  for (let r = 0; r < n; r++) {
    if (shape === 'square') {
      // Merge horizontal runs into one rectangle: fewer nodes and no hairline seams between modules.
      let c = 0;
      while (c < n) {
        if (matrix.get(r, c) && !inFinder(r, c) && !cleared(r, c)) {
          let end = c;
          while (end + 1 < n && matrix.get(r, end + 1) && !inFinder(r, end + 1) && !cleared(r, end + 1)) end++;
          modules += `M${c + m} ${r + m}h${end - c + 1}v1h${-(end - c + 1)}z`;
          c = end + 1;
        } else c++;
      }
    } else {
      for (let c = 0; c < n; c++) {
        if (!matrix.get(r, c) || inFinder(r, c) || cleared(r, c)) continue;
        modules += shape === 'dots'
          ? circle(c + m + 0.5, r + m + 0.5, 0.42)
          : roundRect(c + m + 0.06, r + m + 0.06, 0.88, 0.88, 0.3);
      }
    }
  }

  // Corner squares: a 7x7 ring with a 3x3 centre, drawn as shapes of their own.
  let finders = '';
  for (const [fr, fc] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
    const x = fc + m, y = fr + m;
    if (shape === 'square') {
      finders += roundRect(x, y, 7, 7, 0) + roundRect(x + 1, y + 1, 5, 5, 0) + roundRect(x + 2, y + 2, 3, 3, 0);
    } else if (shape === 'dots') {
      finders += roundRect(x, y, 7, 7, 3.5) + roundRect(x + 1, y + 1, 5, 5, 2.5) + circle(x + 3.5, y + 3.5, 1.5);
    } else {
      finders += roundRect(x, y, 7, 7, 2) + roundRect(x + 1, y + 1, 5, 5, 1.3) + roundRect(x + 2, y + 2, 3, 3, 0.9);
    }
  }

  return { view, modules, finders, logoBox };
}

const escapeAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/**
 * SVG markup for a geometry. Colors must be #rrggbb; logo is { href, width, height } (natural size).
 * @param {ReturnType<typeof buildGeometry>} geo
 * @param {{ fg: string, bg: string, transparent?: boolean, logo?: null | { href: string, width: number, height: number }, px?: number, title?: string }} opts
 */
export function toSvg(geo, { fg, bg, transparent = false, logo = null, px, title } = {}) {
  const { view, modules, finders, logoBox } = geo;
  const size = px ? ` width="${px}" height="${px}"` : '';
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${view} ${view}"${size} role="img"${title ? ` aria-label="${escapeAttr(title)}"` : ''}>`;
  if (!transparent) out += `<rect width="${view}" height="${view}" fill="${bg}"/>`;
  out += `<path d="${modules}" fill="${fg}"/>`;
  out += `<path d="${finders}" fill="${fg}" fill-rule="evenodd"/>`;
  if (logo && logoBox) {
    const box = logoFit(logoBox, logo);
    out += `<image href="${escapeAttr(logo.href)}" x="${r3(box.x)}" y="${r3(box.y)}" width="${r3(box.w)}" height="${r3(box.h)}" preserveAspectRatio="xMidYMid meet"/>`;
  }
  return out + '</svg>';
}

// Where the logo sits inside its cleared square: one module of breathing room, aspect ratio kept.
export function logoFit(logoBox, logo) {
  const inner = logoBox.size - 1.2;
  const ratio = logo.width && logo.height ? logo.width / logo.height : 1;
  const w = ratio >= 1 ? inner : inner * ratio;
  const h = ratio >= 1 ? inner / ratio : inner;
  return { x: logoBox.x + (logoBox.size - w) / 2, y: logoBox.y + (logoBox.size - h) / 2, w, h };
}

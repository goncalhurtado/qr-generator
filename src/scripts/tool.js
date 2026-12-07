import QRCode from 'qrcode';
import { builders } from './payloads.js';
import { buildGeometry, toSvg, logoFit } from './qr-geometry.js';

const $ = (id) => document.getElementById(id);
const tool = $('tool');
const TYPE = tool.dataset.type;
const FILE = tool.dataset.file;
const STR = JSON.parse($('i18n').textContent);
const t = (key) => STR[key] ?? key;

const form = $('qrForm');
const design = $('design');
const D = design.elements;
const sticker = $('sticker');
const out = $('qrOut');
const SAMPLE = out.innerHTML; // the faded example QR shown while the form is empty
const notice = $('notice');
const buttons = [$('dlPng'), $('dlSvg'), $('copyImg')];

// ---------- design (kept between pages of the same visit) ----------
const DEFAULT_STYLE = { fg: '#000000', bg: '#ffffff', transparent: false, shape: 'square', margin: '2' };
const STORE = 'qr-design';
let style = { ...DEFAULT_STYLE };
let logo = null; // { href, width, height, img }

function loadDesign() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) || 'null');
    if (saved?.style) style = { ...DEFAULT_STYLE, ...saved.style };
    if (saved?.logo) setLogo(saved.logo, false);
  } catch { /* storage off or full: start fresh */ }
  writeDesignToForm();
}

function saveDesign() {
  try {
    sessionStorage.setItem(STORE, JSON.stringify({ style, logo: logo && logo.href }));
  } catch {
    try { sessionStorage.setItem(STORE, JSON.stringify({ style })); } catch { /* ignore */ }
  }
}

function writeDesignToForm() {
  D.fg.value = style.fg;
  D.bg.value = style.bg;
  D.transparent.checked = style.transparent;
  for (const r of design.querySelectorAll('input[name="shape"]')) r.checked = r.value === style.shape;
  for (const r of design.querySelectorAll('input[name="margin"]')) r.checked = r.value === String(style.margin);
  $('bgSwatch').classList.toggle('off', style.transparent);
}

const HEX = /^#[0-9a-f]{6}$/i;
design.addEventListener('input', (e) => {
  const el = e.target;
  if (el.name === 'fg' && HEX.test(el.value)) style.fg = el.value;
  else if (el.name === 'bg' && HEX.test(el.value)) style.bg = el.value;
  else if (el.name === 'transparent') style.transparent = el.checked;
  else if (el.name === 'shape' || el.name === 'margin') style[el.name] = el.value;
  else return;
  $('bgSwatch').classList.toggle('off', style.transparent);
  saveDesign();
  render();
});

$('resetDesign').addEventListener('click', () => {
  style = { ...DEFAULT_STYLE };
  clearLogo();
  writeDesignToForm();
  saveDesign();
  render();
});

// ---------- logo ----------
const LOGO_MAX = 512; // px on the longest side; keeps the SVG and the stored copy small

function setLogo(href, save = true) {
  const img = new Image();
  img.onload = () => {
    logo = { href, width: img.naturalWidth || 1, height: img.naturalHeight || 1, img };
    $('logoThumb').src = href;
    $('logoThumb').hidden = false;
    $('logoRemove').hidden = false;
    $('logoErr').hidden = true;
    if (save) saveDesign();
    render();
  };
  img.onerror = () => {
    $('logoErr').textContent = t('error.logo');
    $('logoErr').hidden = false;
  };
  img.src = href;
}

function clearLogo() {
  logo = null;
  $('logoThumb').hidden = true;
  $('logoThumb').removeAttribute('src');
  $('logoRemove').hidden = true;
  $('logoInput').value = '';
}

$('logoInput').addEventListener('change', () => {
  const file = $('logoInput').files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    if (file.type === 'image/svg+xml') return setLogo(reader.result);
    // Shrink raster images so a phone photo doesn't weigh megabytes inside the SVG.
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, LOGO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      setLogo(c.toDataURL('image/png'));
    };
    img.onerror = () => { $('logoErr').textContent = t('error.logo'); $('logoErr').hidden = false; };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});

$('logoRemove').addEventListener('click', () => { clearLogo(); saveDesign(); render(); });

// ---------- form → payload ----------
function readForm() {
  const values = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') values[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) values[el.name] = el.value; }
    else values[el.name] = el.value;
  }
  return values;
}

form.addEventListener('submit', (e) => e.preventDefault());
let touched = new Set();
form.addEventListener('input', (e) => { if (e.target.name) touched.add(e.target.name); render(); });
form.addEventListener('focusout', (e) => { if (e.target.name) { touched.add(e.target.name); render(true); } });

function showFieldError(key, force) {
  for (const p of form.querySelectorAll('[data-error-for]')) {
    const name = p.dataset.errorFor;
    const input = form.elements[name];
    // While typing, wait for the person to leave the field before calling it wrong.
    const show = key && (force || document.activeElement !== input) && touched.has(name);
    p.hidden = !show;
    if (show) p.textContent = t(key);
    if (input) input.setAttribute('aria-invalid', show ? 'true' : 'false');
  }
}

// ---------- rendering ----------
let current = null; // { geo, payload } when there is a QR to download

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function setNotice(key) {
  notice.hidden = !key;
  notice.textContent = key ? t(key) : '';
  notice.dataset.kind = key && key.startsWith('error') ? 'error' : 'warn';
}

function render(force = false) {
  const result = builders[TYPE](readForm());
  showFieldError(result.error, force);

  if (!result.payload) {
    current = null;
    sticker.dataset.state = 'empty';
    out.innerHTML = SAMPLE;
    $('payloadBox').hidden = true;
    buttons.forEach((b) => (b.disabled = true));
    setNotice(null);
    return;
  }

  let matrix;
  try {
    matrix = QRCode.create(result.payload, { errorCorrectionLevel: logo ? 'H' : 'M' }).modules;
  } catch {
    current = null;
    sticker.dataset.state = 'empty';
    out.innerHTML = SAMPLE;
    buttons.forEach((b) => (b.disabled = true));
    setNotice('error.tooLong');
    return;
  }

  const geo = buildGeometry(matrix, { shape: style.shape, margin: Number(style.margin), logo: !!logo });
  current = { geo, payload: result.payload };
  out.innerHTML = toSvg(geo, { fg: style.fg, bg: style.bg, transparent: style.transparent, logo });
  sticker.classList.toggle('see-through', style.transparent);

  if (sticker.dataset.state !== 'ready') {
    sticker.dataset.state = 'ready';
    sticker.classList.remove('lock');
    void sticker.offsetWidth; // restart the lock-on animation
    sticker.classList.add('lock');
  }
  $('payloadText').textContent = result.payload;
  $('payloadBox').hidden = false;
  buttons.forEach((b) => (b.disabled = false));

  const fgL = luminance(style.fg);
  const bgL = style.transparent ? 1 : luminance(style.bg);
  const contrast = (Math.max(fgL, bgL) + 0.05) / (Math.min(fgL, bgL) + 0.05);
  if (!style.transparent && fgL > bgL) setNotice('warn.inverted');
  else if (contrast < 3) setNotice('warn.contrast');
  else if (logo) setNotice('warn.logo');
  else setNotice(null);
}

// ---------- export ----------
function svgFile() {
  return toSvg(current.geo, { fg: style.fg, bg: style.bg, transparent: style.transparent, logo, px: 1024 });
}

function pngBlob(px) {
  const { geo } = current;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d');
  const s = px / geo.view;
  if (!style.transparent) { ctx.fillStyle = style.bg; ctx.fillRect(0, 0, px, px); }
  ctx.scale(s, s);
  ctx.fillStyle = style.fg;
  ctx.fill(new Path2D(geo.modules));
  ctx.fill(new Path2D(geo.finders), 'evenodd');
  if (logo && geo.logoBox) {
    const b = logoFit(geo.logoBox, logo);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logo.img, b.x, b.y, b.w, b.h);
  }
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

function save(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

$('dlPng').addEventListener('click', async () => {
  if (!current) return;
  save(await pngBlob(Number($('pngSize').value)), `${FILE}.png`);
});

$('dlSvg').addEventListener('click', () => {
  if (!current) return;
  save(new Blob([svgFile()], { type: 'image/svg+xml' }), `${FILE}.svg`);
});

$('copyImg').addEventListener('click', async () => {
  if (!current) return;
  const btn = $('copyImg');
  try {
    // Pass a promise so Safari keeps the click as the user gesture while the PNG is drawn.
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob(1024) })]);
    btn.textContent = t('download.copied');
    setTimeout(() => (btn.textContent = t('download.copy')), 1800);
  } catch {
    setNotice('download.copyFailed');
  }
});

// ---------- language menu: close on outside click or Escape ----------
const langMenu = $('langMenu');
document.addEventListener('click', (e) => { if (langMenu.open && !langMenu.contains(e.target)) langMenu.open = false; });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && langMenu.open) { langMenu.open = false; langMenu.querySelector('summary').focus(); }
});

loadDesign();
render();

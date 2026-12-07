// What goes inside the QR code for each type, from the form values.
// Returns { payload } when there is something to encode, { error: '<i18n key>' } when the input is
// wrong, or {} while the form is still empty.

const WIFI_SPECIAL = /([\\;,:"])/g;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function link({ url = '' }) {
  const raw = url.trim();
  if (!raw) return {};
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    if (/^https?:$/.test(u.protocol) && !u.hostname.includes('.') && u.hostname !== 'localhost') return { error: 'error.url' };
  } catch {
    return { error: 'error.url' };
  }
  return { payload: withScheme };
}

export function whatsapp({ number = '', message = '' }) {
  const digits = number.replace(/\D/g, '');
  if (!digits) return {};
  if (digits.length < 8 || digits.length > 15) return { error: 'error.waNumber' };
  const text = message.trim();
  return { payload: `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}` };
}

export function wifi({ ssid = '', password = '', security = 'WPA', hidden = false }) {
  if (!ssid) return {};
  const esc = (s) => s.replace(WIFI_SPECIAL, '\\$1');
  const type = ['WPA', 'WEP', 'nopass'].includes(security) ? security : 'WPA';
  const pass = type !== 'nopass' && password ? `P:${esc(password)};` : '';
  return { payload: `WIFI:T:${type};S:${esc(ssid)};${pass}${hidden ? 'H:true;' : ''};` };
}

export function email({ to = '', subject = '', body = '' }) {
  const addr = to.trim();
  if (!addr) return {};
  if (!EMAIL.test(addr)) return { error: 'error.email' };
  const params = [];
  if (subject.trim()) params.push(`subject=${encodeURIComponent(subject.trim())}`);
  if (body.trim()) params.push(`body=${encodeURIComponent(body.trim())}`);
  return { payload: `mailto:${addr}${params.length ? `?${params.join('&')}` : ''}` };
}

export function text({ text: value = '' }) {
  return value.trim() ? { payload: value } : {};
}

export const builders = { link, whatsapp, wifi, email, text };

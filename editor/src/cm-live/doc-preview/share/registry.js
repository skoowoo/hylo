const formats = new Map();

export function registerShareFormat({ id, label, load }) {
  const key = String(id || '').trim().toLowerCase();
  if (!key) throw new Error('share format requires an id');
  const entry = { id: key, label: label || key, renderer: null };
  let pending = null;
  entry.load = () => (pending = pending || load().then((r) => (entry.renderer = r), (e) => {
    pending = null;
    throw e;
  }));
  formats.set(key, entry);
  return entry;
}

export function getShareFormat(id) {
  const key = String(id || '').trim().toLowerCase();
  return formats.get(key) || formats.get('cards') || formats.values().next().value || null;
}

export function listShareFormats() {
  return [...formats.values()];
}

registerShareFormat({ id: 'cards', label: 'Cards', load: () => import('./formats/cards/index.js') });
registerShareFormat({ id: 'wechat', label: 'WeChat', load: () => import('./formats/wechat/index.js') });
registerShareFormat({ id: 'pdf', label: 'PDF', load: () => import('./formats/pdf/index.js') });

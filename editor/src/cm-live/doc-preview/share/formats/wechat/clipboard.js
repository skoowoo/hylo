const MAX_IMAGE_WIDTH = 1200;
const JPEG_QUALITY = 0.86;

function isLocalImageSrc(src) {
  if (!src || src.startsWith('data:')) return false;
  if (src.startsWith('/')) return true;
  try {
    const parsed = new URL(src, location.href);
    if (parsed.origin === location.origin) return true;
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

function loadBitmap(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => (img.decode ? img.decode().then(() => resolve(img), () => resolve(img)) : resolve(img));
    img.onerror = () => reject(new Error('image load failed'));
    img.src = url;
  });
}

function hasAlphaChannel(ctx, w, h) {
  try {
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] < 250) return true;
    }
  } catch (_) {}
  return false;
}

async function compressLocalImageToDataUrl(src) {
  const resp = await fetch(src);
  if (!resp.ok) return null;
  const blob = await resp.blob();
  if (blob.type === 'image/gif' || blob.type === 'image/svg+xml') {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  }
  const objUrl = URL.createObjectURL(blob);
  try {
    const img = await loadBitmap(objUrl);
    const sw = img.naturalWidth || img.width;
    const sh = img.naturalHeight || img.height;
    if (!sw || !sh) return null;
    const scale = sw > MAX_IMAGE_WIDTH ? MAX_IMAGE_WIDTH / sw : 1;
    const dw = Math.max(1, Math.round(sw * scale));
    const dh = Math.max(1, Math.round(sh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = dw;
    canvas.height = dh;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, dw, dh);

    const keepPng = (blob.type === 'image/png' || blob.type === 'image/webp') && hasAlphaChannel(ctx, dw, dh);
    return keepPng ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', JPEG_QUALITY);
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

export function extractPlainText(html) {
  const host = document.createElement('div');
  host.innerHTML = html;
  return (host.innerText || host.textContent || '').trim();
}

export async function inlineLocalImagesForWechat(html) {
  const host = document.createElement('div');
  host.innerHTML = html;
  const imgs = [...host.querySelectorAll('img')];
  await Promise.all(imgs.map(async (img) => {
    const src = img.getAttribute('src') || '';
    if (!isLocalImageSrc(src)) return;
    try {
      const dataUrl = await compressLocalImageToDataUrl(src);
      if (dataUrl) img.setAttribute('src', dataUrl);
    } catch (_) {}
  }));
  return {
    html: host.innerHTML,
    text: (host.innerText || host.textContent || '').trim(),
  };
}

// Writes exact HTML + plain text via a one-shot copy event so WebKit doesn't rewrite inline styles.
// A temporary selection ensures WebKit actually fires the copy event even when nothing is selected.
function copyViaCopyEvent(html, text) {
  let wrote = false;
  const onCopy = (e) => {
    if (!e.clipboardData) return;
    e.clipboardData.setData('text/html', html);
    e.clipboardData.setData('text/plain', text);
    e.preventDefault();
    wrote = true;
  };
  const sel = window.getSelection();
  const prevRanges = [];
  for (let i = 0; sel && i < sel.rangeCount; i++) prevRanges.push(sel.getRangeAt(i).cloneRange());
  const probe = document.createElement('span');
  probe.textContent = '\u200b';
  probe.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;user-select:text;-webkit-user-select:text;';
  document.body.appendChild(probe);
  const range = document.createRange();
  range.selectNodeContents(probe);
  if (sel) {
    sel.removeAllRanges();
    sel.addRange(range);
  }
  document.addEventListener('copy', onCopy, true);
  try {
    const ok = document.execCommand('copy');
    return wrote || ok;
  } finally {
    document.removeEventListener('copy', onCopy, true);
    probe.remove();
    if (sel) {
      sel.removeAllRanges();
      for (const r of prevRanges) sel.addRange(r);
    }
  }
}

// Keep the synchronous user gesture intact: never await before initiating ClipboardItem or execCommand.
export function copyWechatHtml(rawHtml, cachedPrepared = null) {
  const native = typeof window !== 'undefined' && window.hyloDesktop && window.hyloDesktop.clipboard;
  if (native && typeof native.writeHtml === 'function') {
    const prepared = cachedPrepared ? Promise.resolve(cachedPrepared) : inlineLocalImagesForWechat(rawHtml);
    return prepared.then(({ html, text }) => native.writeHtml(html, text).then(() => true));
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.write === 'function' && typeof ClipboardItem !== 'undefined') {
    const prepared = cachedPrepared ? Promise.resolve(cachedPrepared) : inlineLocalImagesForWechat(rawHtml);
    return navigator.clipboard.write([
      new ClipboardItem({
        'text/html': prepared.then(({ html }) => new Blob([html], { type: 'text/html' })),
        'text/plain': prepared.then(({ text }) => new Blob([text], { type: 'text/plain' })),
      }),
    ]).then(() => true, () => {
      if (cachedPrepared) return copyViaCopyEvent(cachedPrepared.html, cachedPrepared.text);
      return copyViaCopyEvent(rawHtml, extractPlainText(rawHtml));
    });
  }

  if (cachedPrepared) return Promise.resolve(copyViaCopyEvent(cachedPrepared.html, cachedPrepared.text));
  return Promise.resolve(copyViaCopyEvent(rawHtml, extractPlainText(rawHtml)));
}

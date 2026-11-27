// Renders a .hy-share-canvas element to a crisp 3x PNG and saves it via Tauri Desktop.
// Layout/text render via SVG <foreignObject>; <img> elements are composited directly onto
// the <canvas> afterwards to avoid WebKit's <foreignObject> image-decoding and clipping bugs.
const EXPORT_SCALE = 3;

const STYLE_PROPS = [
  'box-sizing', 'display', 'position', 'top', 'right', 'bottom', 'left',
  'flex', 'flex-direction', 'flex-wrap', 'align-items', 'align-self', 'justify-content', 'gap', 'row-gap', 'column-gap',
  'grid-template-columns', 'grid-template-rows', 'grid-column', 'grid-row',
  'width', 'min-width', 'max-width', 'height', 'min-height', 'max-height',
  'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
  'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width',
  'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
  'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
  'border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius',
  'background-color', 'background-image', 'background-size', 'background-position', 'background-repeat',
  'box-shadow', 'opacity', 'overflow', 'overflow-x', 'overflow-y',
  'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
  'text-align', 'text-decoration', 'text-transform', 'white-space', 'word-break', 'overflow-wrap',
  'list-style-type', 'list-style-position', 'vertical-align',
  '-webkit-line-clamp', '-webkit-box-orient',
];

function copyComputedStyles(liveRoot, cloneRoot) {
  const liveList = [liveRoot, ...liveRoot.querySelectorAll('*')];
  const cloneList = [cloneRoot, ...cloneRoot.querySelectorAll('*')];
  for (let i = 0; i < liveList.length && i < cloneList.length; i++) {
    const live = liveList[i];
    const clone = cloneList[i];
    if (clone.nodeType !== 1) continue;
    const cs = getComputedStyle(live);
    let cssText = '';
    for (const prop of STYLE_PROPS) {
      const val = cs.getPropertyValue(prop);
      if (val) cssText += `${prop}:${val};`;
    }
    clone.style.cssText = cssText;

    // Materialize ::before (e.g. quote layout's opening quotation mark) for foreignObject.
    const before = getComputedStyle(live, '::before');
    if (before && before.content && before.content !== 'none' && before.content !== 'normal') {
      const text = before.content.replace(/^["']|["']$/g, '');
      if (text) {
        const span = document.createElement('span');
        span.textContent = text;
        let bcss = '';
        for (const prop of STYLE_PROPS) {
          const val = before.getPropertyValue(prop);
          if (val) bcss += `${prop}:${val};`;
        }
        span.style.cssText = bcss;
        clone.prepend(span);
      }
    }
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => (img.decode ? img.decode().then(() => resolve(img), () => resolve(img)) : resolve(img));
    img.onerror = () => reject(new Error('image load failed'));
    img.src = src;
  });
}

async function fetchSafeBitmap(src) {
  if (!src) return null;
  if (src.startsWith('data:')) return loadImage(src);
  let fetchUrl = src;
  try {
    const parsed = new URL(src, location.href);
    if (parsed.origin !== location.origin && (parsed.protocol === 'http:' || parsed.protocol === 'https:')) {
      fetchUrl = `/api/embeds/image?url=${encodeURIComponent(parsed.href)}`;
    }
  } catch {
    return null;
  }
  const resp = await fetch(fetchUrl);
  if (!resp.ok) return null;
  const blobUrl = URL.createObjectURL(await resp.blob());
  try {
    return await loadImage(blobUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  if (rad <= 0) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFittedImage(ctx, bitmap, x, y, w, h, fit, radius) {
  const sw = bitmap.naturalWidth || bitmap.width;
  const sh = bitmap.naturalHeight || bitmap.height;
  if (!sw || !sh || !w || !h) return;

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  if (fit === 'cover') {
    const scale = Math.max(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(bitmap, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else if (fit === 'contain') {
    const scale = Math.min(w / sw, h / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    ctx.drawImage(bitmap, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else {
    ctx.drawImage(bitmap, x, y, w, h);
  }
  ctx.restore();
}

async function collectImages(canvasEl, rootRect, sx, sy) {
  const imgs = [...canvasEl.querySelectorAll('img')];
  const tasks = imgs.map(async (img) => {
    const r = img.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    const cs = getComputedStyle(img);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    const src = img.currentSrc || img.getAttribute('src') || img.src;
    try {
      const bitmap = await fetchSafeBitmap(src);
      if (!bitmap) return null;
      return {
        bitmap,
        x: (r.left - rootRect.left) / sx,
        y: (r.top - rootRect.top) / sy,
        w: r.width / sx,
        h: r.height / sy,
        fit: cs.objectFit || 'fill',
        radius: parseFloat(cs.borderTopLeftRadius) || 0,
      };
    } catch {
      return null;
    }
  });
  return (await Promise.all(tasks)).filter(Boolean);
}

export function buildExportFilename(now = new Date(), index = 0, total = 1) {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    '-',
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join('');
  if (total > 1) return `hylo-share-${stamp}-${pad(index + 1)}.png`;
  return `hylo-share-${stamp}.png`;
}

export async function renderShareCanvasToBlob(canvasEl, scale = EXPORT_SCALE) {
  const rect = canvasEl.getBoundingClientRect();
  // Use unscaled logical dimensions so scaled-down editor previews still export at full 3x resolution.
  const w = Math.max(1, Math.round(canvasEl.offsetWidth || rect.width));
  const h = Math.max(1, Math.round(canvasEl.offsetHeight || rect.height));
  const sx = rect.width > 0 ? rect.width / w : 1;
  const sy = rect.height > 0 ? rect.height / h : 1;

  const imagesPromise = collectImages(canvasEl, rect, sx, sy);

  const clone = canvasEl.cloneNode(true);
  copyComputedStyles(canvasEl, clone);
  for (const el of clone.querySelectorAll('.hy-share-overflow')) el.remove();
  // Images are composited directly onto the canvas below; keep their layout boxes intact.
  for (const img of clone.querySelectorAll('img')) {
    img.removeAttribute('src');
    img.style.visibility = 'hidden';
  }

  // Exported image is crisp edge-to-edge without preview chrome borders or preview scale.
  clone.style.transform = 'none';
  clone.style.width = `${w}px`;
  clone.style.height = `${h}px`;
  clone.style.maxWidth = 'none';
  clone.style.margin = '0';
  clone.style.border = 'none';
  clone.style.borderRadius = '0';
  clone.style.boxShadow = 'none';

  clone.setAttribute('xmlns', 'http://www.w3.org/1999/xhtml');
  const xhtml = new XMLSerializer().serializeToString(clone);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><foreignObject width="100%" height="100%">${xhtml}</foreignObject></svg>`;

  const [svgImg, images] = await Promise.all([
    loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`),
    imagesPromise,
  ]);

  const out = document.createElement('canvas');
  out.width = w * scale;
  out.height = h * scale;
  const ctx = out.getContext('2d');
  ctx.scale(scale, scale);
  ctx.drawImage(svgImg, 0, 0, w, h);

  for (const item of images) {
    drawFittedImage(ctx, item.bitmap, item.x, item.y, item.w, item.h, item.fit, item.radius);
  }

  return new Promise((resolve, reject) => {
    out.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('png encode failed'))), 'image/png');
  });
}

export function canSaveShareImage() {
  return typeof window !== 'undefined' && !!(window.hyloDesktop && typeof window.hyloDesktop.saveToDownloads === 'function');
}

export async function saveShareCardImages(canvasEls) {
  if (!canSaveShareImage()) throw new Error('desktop save unavailable');
  const list = Array.isArray(canvasEls) ? canvasEls : [canvasEls];
  const now = new Date();
  const saved = [];
  for (let i = 0; i < list.length; i++) {
    const blob = await renderShareCanvasToBlob(list[i]);
    const filename = buildExportFilename(now, i, list.length);
    const bytes = Array.from(new Uint8Array(await blob.arrayBuffer()));
    await window.hyloDesktop.saveToDownloads(filename, bytes);
    saved.push(filename);
  }
  return saved;
}

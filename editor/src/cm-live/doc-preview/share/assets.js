// Collects image asset URLs, embed card metadata, and default filenames
// from a Markdown note before handing it to Tauri's Rust Typst share engine.
import { embedURLs, requestEmbed } from '../../fence-card/embed.js';

function toAbsoluteUrl(src) {
  if (!src) return '';
  try {
    const base = typeof window !== 'undefined' && window.location ? window.location.href : 'http://localhost/';
    const resolved = new URL(src, base).href;
    return resolved.startsWith('http://') || resolved.startsWith('https://') ? resolved : '';
  } catch (_) {
    return '';
  }
}

const MAX_ASSET_BYTES = 16 * 1024 * 1024;

function stripFencedCodeBlocks(text) {
  const lines = String(text || '').split('\n');
  const out = [];
  let fenceChar = '';
  let fenceLen = 0;
  for (const line of lines) {
    const trimmed = line.replace(/^[ \t]+/, '');
    if (!fenceChar) {
      const m = trimmed.match(/^(`{3,}|~{3,})/);
      if (m) {
        fenceChar = m[1][0];
        fenceLen = m[1].length;
        continue;
      }
      out.push(line);
    } else if (trimmed.startsWith(fenceChar.repeat(fenceLen)) && trimmed.slice(fenceLen).replace(new RegExp(`^${fenceChar}+`), '').trim() === '') {
      fenceChar = '';
      fenceLen = 0;
    }
  }
  return out.join('\n');
}

function stripInlineCode(text) {
  return String(text || '').replace(/(`+)[\s\S]*?\1/g, '');
}

export function collectMarkdownAssets(markdown, { resolveImageSrc, resolveMarkdownImageSrc } = {}) {
  const assets = {};
  const stripped = stripInlineCode(stripFencedCodeBlocks(markdown));

  const mdImgRe = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
  let m;
  while ((m = mdImgRe.exec(stripped))) {
    const raw = m[1];
    if (!raw || assets[raw]) continue;
    const resolved = resolveMarkdownImageSrc ? resolveMarkdownImageSrc(raw) : raw;
    const abs = toAbsoluteUrl(resolved);
    if (abs) assets[raw] = abs;
  }

  const wikiImgRe = /!\[\[([^\]]+)\]\]/g;
  while ((m = wikiImgRe.exec(stripped))) {
    const target = m[1].split('|')[0].trim();
    if (!target) continue;
    const key = `wiki:${target}`;
    if (assets[key]) continue;
    const resolved = resolveImageSrc ? resolveImageSrc(target) : '';
    const abs = toAbsoluteUrl(resolved);
    if (abs) assets[key] = abs;
  }

  return assets;
}

const uploadedToRust = new Set();

export function markUploadedAssets(urls = []) {
  for (const u of urls) {
    if (u) uploadedToRust.add(u);
  }
}

export function invalidateUploadedAssets(urls = []) {
  for (const u of urls) uploadedToRust.delete(u);
}

export function isSameOriginOrLocal(url) {
  if (!url || url.startsWith('data:')) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url, typeof window !== 'undefined' && window.location ? window.location.href : 'http://localhost/');
    if (typeof window !== 'undefined' && window.location && parsed.origin === window.location.origin) {
      return true;
    }
    return parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  } catch (_) {
    return false;
  }
}

function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => resolve('');
    reader.readAsDataURL(blob);
  });
}

async function fetchAsDataUrl(url) {
  if (typeof fetch !== 'function' || typeof FileReader === 'undefined') return '';
  try {
    const resp = await fetch(url, { credentials: 'include' });
    if (!resp.ok) return '';
    const blob = await resp.blob();
    if (!blob || !blob.size || blob.size > MAX_ASSET_BYTES) return '';
    return await blobToDataUrl(blob);
  } catch (_) {
    return '';
  }
}

export function collectEmbedUrls(markdown, { includeBareUrls = false } = {}) {
  const urls = [];
  const seen = new Set();
  const text = String(markdown || '');
  const re = /^[ \t]*(`{3,}|~{3,})embed(?:[ \t]+[^\n]*)?\r?\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm;
  let m;
  while ((m = re.exec(text))) {
    for (const u of embedURLs(m[2])) {
      if (!seen.has(u)) {
        seen.add(u);
        urls.push(u);
      }
    }
  }
  if (includeBareUrls) {
    for (const line of stripFencedCodeBlocks(text).split('\n')) {
      const t = line.trim();
      if (/^https?:\/\/\S+$/i.test(t) && !seen.has(t)) {
        seen.add(t);
        urls.push(t);
      }
    }
  }
  return urls;
}

// Fetches authenticated same-origin/local images in the WebView (which holds the
// session cookie) once, then sends lightweight `cached:<url>` references on subsequent
// keystrokes so multi-MB base64 payloads aren't resent over IPC.
// Also resolves ```embed URLs via Hylo's shared /api/embeds cache.
export async function resolveAssetsForShare(markdown, opts = {}) {
  const rawAssets = collectMarkdownAssets(markdown, opts);
  const embedList = collectEmbedUrls(markdown, { includeBareUrls: !!opts.includeBareUrls });
  const embeds = {};

  if (embedList.length) {
    await Promise.all(embedList.map(async (url) => {
      try {
        const meta = await requestEmbed(url);
        if (!meta || meta.status !== 'ok') return;
        embeds[url] = {
          title: meta.title || '',
          description: meta.description || '',
          siteName: meta.site_name || '',
          finalUrl: meta.final_url || meta.url || url,
        };
        const thumb = toAbsoluteUrl(meta.image_url);
        if (thumb) rawAssets[`embed:${url}`] = thumb;
      } catch (_) {}
    }));
  }

  const entries = Object.entries(rawAssets);
  const assets = {};
  const assetKeys = {};
  const newlyUploaded = [];
  if (!entries.length) return { assets, assetKeys, embeds, newlyUploaded };

  await Promise.all(entries.map(async ([key, url]) => {
    if (isSameOriginOrLocal(url)) {
      if (uploadedToRust.has(url)) {
        assets[key] = `cached:${url}`;
        return;
      }
      const dataUrl = await fetchAsDataUrl(url);
      if (dataUrl) {
        assets[key] = dataUrl;
        assetKeys[key] = url;
        newlyUploaded.push(url);
        return;
      }
    }
    assets[key] = url;
  }));
  return { assets, assetKeys, embeds, newlyUploaded };
}

export function suggestPdfFilename(markdown) {
  const text = String(markdown || '').replace(/^\uFEFF/, '');
  const fm = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (fm) {
    const titleLine = fm[1].match(/^\s*title\s*:\s*(.+)$/m);
    if (titleLine) {
      const cleaned = sanitizeFilename(titleLine[1].trim().replace(/^["']|["']$/g, ''));
      if (cleaned) return `${cleaned}.pdf`;
    }
  }
  const body = stripFencedCodeBlocks(fm ? text.slice(fm[0].length) : text);
  const h1 = body.match(/^\s*#\s+(.+)$/m);
  if (h1) {
    const cleaned = sanitizeFilename(h1[1].trim());
    if (cleaned) return `${cleaned}.pdf`;
  }
  return 'document.pdf';
}

export function buildCardsExportPrefix(now = new Date()) {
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
  return `hylo-share-${stamp}`;
}

function sanitizeFilename(name) {
  return String(name || '')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

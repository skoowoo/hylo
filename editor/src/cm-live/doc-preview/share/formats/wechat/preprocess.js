const SKIP_FENCES = new Set(['mindmap', 'choices', 'proposal', 'receipt', 'sources']);

export function stripFrontmatter(md) {
  const s = String(md || '').replace(/\r\n?/g, '\n');
  const m = s.match(/^---\n[\s\S]*?\n---(?:\n+|$)/);
  return m ? s.slice(m[0].length) : s;
}

export function defaultResolveImageSrc(src, wiki) {
  const s = String(src || '').trim();
  if (!s) return '';
  if (wiki) return `/api/images/serve?name=${encodeURIComponent(s)}`;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('//') || s.startsWith('/api/')) return s;
  const clean = s.replace(/[?#].*$/, '');
  const parts = clean.split('/').filter((p) => p && p !== '.' && p !== '..');
  const name = parts.pop();
  if (!name) return s;
  if (!parts.length) return `/api/images/serve?name=${encodeURIComponent(name)}`;
  return `/api/images/at?dir=${encodeURIComponent('/' + parts.join('/'))}&name=${encodeURIComponent(name)}`;
}

function transformInlineOutsideCode(line, resolveImg) {
  // Split by inline code spans (`...`) so code literals stay untouched.
  const parts = line.split(/(`+[^`]*`+)/g);
  return parts.map((seg, i) => {
    if (i % 2 === 1) return seg;
    let out = seg;
    // Resolve markdown images before wiki images so wiki-generated URLs are never re-resolved.
    out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)(\s+"[^"]*")?\)/g, (m, alt, url, title = '') => {
      const resolved = resolveImg(url, false);
      return resolved ? `![${alt}](${resolved}${title})` : m;
    });
    out = out.replace(/!\[\[([^\]|]+?)(?:\|([^\]]*))?\]\]/g, (_, target, alt) => {
      const src = resolveImg(target.trim(), true);
      const label = (alt || '').trim();
      return src ? `![${label}](${src})` : '';
    });
    // Wiki links: [[target|alias]] or [[target#heading]] -> plain readable text
    out = out.replace(/\[\[([^\]|]+?)(?:\|([^\]]+))?\]\]/g, (_, target, alias) => {
      if (alias && alias.trim()) return alias.trim();
      const t = target.trim();
      const hash = t.indexOf('#');
      const base = hash >= 0 ? t.slice(0, hash) : t;
      const heading = hash >= 0 ? t.slice(hash + 1) : '';
      return heading ? `${base || heading}` : base;
    });
    // Hylo highlight syntax ==text== -> <mark>text</mark>
    out = out.replace(/(^|[^\\])==([^\n=](?:[^\n]*?[^\n=])?)==/g, '$1<mark>$2</mark>');
    return out;
  }).join('');
}

function escapeHtmlAttr(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function preprocessWechatMarkdown(markdown, opts = {}) {
  const resolveImg = (src, wiki) => {
    if (wiki && opts.resolveImageSrc) return opts.resolveImageSrc(src);
    if (!wiki && opts.resolveMarkdownImageSrc) return opts.resolveMarkdownImageSrc(src);
    return defaultResolveImageSrc(src, wiki);
  };

  const body = stripFrontmatter(markdown);
  const lines = body.split('\n');
  const out = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let customFence = null;
  let customBuf = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (inFence) {
      const closeRe = new RegExp(`^\\s{0,3}${fenceChar}{${fenceLen},}\\s*$`);
      if (closeRe.test(line)) {
        if (customFence === 'embed') {
          const urls = customBuf.map((l) => l.trim()).filter((l) => /^https?:\/\//i.test(l));
          for (const url of urls) out.push(`<section data-hylo-embed="${escapeHtmlAttr(url)}"></section>`);
          if (urls.length) out.push('');
        } else if (customFence === null) {
          out.push(line);
        }
        inFence = false;
        customFence = null;
        customBuf = [];
        continue;
      }
      if (customFence) {
        customBuf.push(line);
      } else {
        out.push(line);
      }
      continue;
    }

    const open = line.match(/^(\s{0,3})(`{3,}|~{3,})\s*([^\s`]*)/);
    if (open) {
      inFence = true;
      fenceChar = open[2][0];
      fenceLen = open[2].length;
      const lang = (open[3] || '').trim().toLowerCase();
      if (lang === 'embed' || SKIP_FENCES.has(lang)) {
        customFence = lang;
        customBuf = [];
      } else {
        customFence = null;
        out.push(line);
      }
      continue;
    }

    out.push(transformInlineOutsideCode(line, resolveImg));
  }

  return out.join('\n').trim();
}

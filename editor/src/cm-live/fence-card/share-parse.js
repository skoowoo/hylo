import highlight from '../../../../internal/server/view/assets/highlight.js';

// Parser for ```share fenced cards: optional `key: value` header separated by `---`,
// followed by minimal Markdown (headings, lists, paragraphs, bold, highlight) and standalone URL embeds.
export const SHARE_RATIOS = ['3:4', '1:1', '16:9', 'auto'];
export const SHARE_LAYOUTS = ['auto', 'cover', 'quote'];

const HEADER_LINE = /^\s*([a-z][a-z-]*)\s*:\s*(.*?)\s*$/;
const HEADER_SEP = /^\s*---\s*$/;
const URL_LINE = /^https?:\/\/\S+$/i;
const HEADING = /^(#{1,4})\s+(.+?)\s*#*\s*$/;
const UL_ITEM = /^\s*[-*+]\s+(.*)$/;
const OL_ITEM = /^\s*(\d+)[.)]\s+(.*)$/;
const MD_IMG = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
const WIKI_IMG = /^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/;

function parseImageLine(line) {
  const t = line.trim();
  const m = MD_IMG.exec(t);
  if (m) return { src: m[2], alt: m[1].trim(), wiki: false };
  const w = WIKI_IMG.exec(t);
  if (w) return { src: w[1].trim(), alt: (w[2] || '').trim(), wiki: true };
  return null;
}

const KNOWN_KEYS = new Set(['ratio', 'theme', 'layout', 'kicker', 'footer', 'url', 'embed']);

function normRatio(v) {
  const s = (v || '').trim().toLowerCase();
  return SHARE_RATIOS.includes(s) ? s : '3:4';
}

function normLayout(v) {
  const s = (v || '').trim().toLowerCase();
  return SHARE_LAYOUTS.includes(s) ? s : 'auto';
}

function normTheme(v) {
  const s = (v || '').trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]*$/.test(s) ? s : 'light';
}

// Only treats leading lines before the first `---` as a header when every non-empty
// line is a valid `key: value` pair and at least one key is recognized.
export function splitShareSource(source) {
  const raw = String(source || '').replace(/\r\n?/g, '\n');
  const lines = raw.split('\n');
  const sep = lines.findIndex((l) => HEADER_SEP.test(l));
  if (sep > 0) {
    const headLines = lines.slice(0, sep);
    const meta = {};
    let valid = true;
    let known = 0;
    for (const line of headLines) {
      if (!line.trim()) continue;
      const m = HEADER_LINE.exec(line);
      if (!m) {
        valid = false;
        break;
      }
      const key = m[1].toLowerCase();
      if (KNOWN_KEYS.has(key)) known++;
      meta[key] = m[2];
    }
    if (valid && known > 0) {
      return { hasHeader: true, headerLines: headLines, meta, body: lines.slice(sep + 1).join('\n') };
    }
  }
  return { hasHeader: false, headerLines: [], meta: {}, body: raw };
}

export function splitShareSlides(body) {
  const lines = String(body || '').replace(/\r\n?/g, '\n').split('\n');
  const rawSlides = [];
  let cur = [];
  for (const line of lines) {
    if (HEADER_SEP.test(line)) {
      rawSlides.push(cur.join('\n'));
      cur = [];
    } else {
      cur.push(line);
    }
  }
  rawSlides.push(cur.join('\n'));
  const nonEmpty = rawSlides.filter((s) => s.trim().length > 0);
  return nonEmpty.length ? nonEmpty : [''];
}

export function parseShare(source) {
  const { meta, body } = splitShareSource(source);
  const embedUrl = (meta.embed || meta.url || '').trim();
  const fullBody = embedUrl && URL_LINE.test(embedUrl)
    ? (body.trim() ? `${embedUrl}\n\n${body}` : embedUrl)
    : body;
  const slideBodies = splitShareSlides(fullBody);
  const slides = slideBodies.map((slideBody) => ({
    body: slideBody,
    blocks: parseShareBlocks(slideBody),
  }));
  return {
    meta: {
      ratio: normRatio(meta.ratio),
      theme: normTheme(meta.theme),
      layout: normLayout(meta.layout),
      kicker: (meta.kicker || '').trim(),
      footer: (meta.footer || '').trim(),
      raw: meta,
    },
    body: fullBody,
    slides,
    blocks: slides[0].blocks,
  };
}

// Updates or inserts header fields while keeping existing custom keys and body intact.
export function updateShareHeader(source, patch) {
  const { hasHeader, headerLines, body } = splitShareSource(source);
  const entries = [];
  const seen = new Set();
  for (const line of headerLines) {
    const m = HEADER_LINE.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key in patch) {
      seen.add(key);
      if (patch[key]) entries.push(`${key}: ${patch[key]}`);
    } else {
      entries.push(line.trim());
    }
  }
  for (const [key, val] of Object.entries(patch)) {
    if (!seen.has(key) && val) entries.push(`${key}: ${val}`);
  }
  if (!entries.length) return hasHeader ? body : String(source || '');
  const trimmedBody = body.replace(/^\n+/, '');
  return `${entries.join('\n')}\n---\n${trimmedBody}`;
}

export function parseShareBlocks(body) {
  const lines = String(body || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    // Consecutive standalone http(s) URL lines → embed card(s).
    if (URL_LINE.test(line.trim())) {
      const urls = [];
      while (i < lines.length && URL_LINE.test(lines[i].trim())) {
        urls.push(lines[i].trim());
        i++;
      }
      blocks.push({ type: 'embed', urls });
      continue;
    }

    // Consecutive standalone image lines → single media block (auto-laid out as hero/inline/bento grid).
    if (parseImageLine(line)) {
      const items = [];
      while (i < lines.length) {
        const img = parseImageLine(lines[i]);
        if (!img) break;
        items.push(img);
        i++;
      }
      blocks.push({ type: 'media', items });
      continue;
    }

    const h = HEADING.exec(line);
    if (h) {
      blocks.push({ type: 'heading', level: h[1].length, text: h[2] });
      i++;
      continue;
    }

    if (UL_ITEM.test(line)) {
      const items = [];
      while (i < lines.length && UL_ITEM.test(lines[i])) {
        items.push(UL_ITEM.exec(lines[i])[1]);
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    if (OL_ITEM.test(line)) {
      const items = [];
      const start = Number(OL_ITEM.exec(line)[1]) || 1;
      while (i < lines.length && OL_ITEM.test(lines[i])) {
        items.push(OL_ITEM.exec(lines[i])[1]);
        i++;
      }
      blocks.push({ type: 'list', ordered: true, start, items });
      continue;
    }

    const plines = [line];
    i++;
    while (
      i < lines.length
      && lines[i].trim()
      && !URL_LINE.test(lines[i].trim())
      && !parseImageLine(lines[i])
      && !HEADING.test(lines[i])
      && !UL_ITEM.test(lines[i])
      && !OL_ITEM.test(lines[i])
    ) {
      plines.push(lines[i]);
      i++;
    }
    blocks.push({ type: 'paragraph', text: plines.join('\n') });
  }

  return blocks;
}

// Share cards preserve unsupported inline syntax as text.
export function tokenizeInline(text) {
  const tokens = [];
  const src = String(text || '');
  const appendText = (text) => {
    if (!text) return;
    if (tokens.at(-1)?.type === 'text') tokens.at(-1).text += text;
    else tokens.push({ type: 'text', text });
  };
  let last = 0;
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '\\') {
      if (/[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]/.test(src[i + 1] || '')) {
        appendText(src.slice(last, i) + src[i + 1]);
        last = i + 2;
      }
      i++;
      continue;
    }
    if (src[i] === '`') {
      const end = highlight.codeEnd(src, i);
      appendText(src.slice(last, end));
      last = end;
      i = end - 1;
      continue;
    }
    const bold = /^(?:\*\*([^*]+)\*\*|__([^_]+)__)/.exec(src.slice(i));
    const mark = !bold && highlight.delimiter(src, i)?.open && highlight.match(src.slice(i));
    if (!bold && !mark) continue;
    appendText(src.slice(last, i));
    tokens.push({ type: bold ? 'strong' : 'mark', children: tokenizeInline(bold ? bold[1] ?? bold[2] : mark.text) });
    i += (bold ? bold[0] : mark.raw).length - 1;
    last = i + 1;
  }
  appendText(src.slice(last));
  return tokens;
}

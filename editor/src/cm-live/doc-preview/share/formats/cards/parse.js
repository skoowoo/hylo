// Parses plain Markdown notes into shareable card slides.
// Strips leading YAML frontmatter, respects `---` as hard page breaks, and
// auto-paginates overflowing sections for fixed aspect ratios.
import highlight from '../../../../../../../internal/server/view/assets/highlight.js';
import { SHARE_BODY_SIZE, SHARE_QUOTE_LAYOUT } from './layout.js';

export const SHARE_RATIOS = ['3:4', '1:1', '16:9', 'auto'];

const HARD_BREAK_RE = /^\s*---+\s*$/;
const FM_OPEN_RE = /^---[ \t]*$/;
const FM_CLOSE_RE = /^(?:---|\.\.\.)[ \t]*$/;
const URL_LINE = /^https?:\/\/\S+$/i;
const HEADING_RE = /^(#{1,4})\s+(.+?)\s*#*\s*$/;
const UL_RE = /^\s*[-*+]\s+(.*)$/;
const OL_RE = /^\s*(\d+)[.)]\s+(.*)$/;
const TASK_RE = /^\[([ xX])\]\s+(.*)$/;
const QUOTE_RE = /^\s*>\s?(.*)$/;
const MD_IMG_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/;
const WIKI_IMG_RE = /^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/;
const FENCE_OPEN_RE = /^\s*(`{3,}|~{3,})\s*([^\s`~]*).*$/;

// Matches share.js logical canvas dimensions (396×528, 396×396, 560×315)
// minus surface padding (36px) and footer (24px), with a small breathing margin.
const RATIO_METRICS = {
  '3:4': { budget: 454, cplBody: 23.0, cplList: 21.4, cplQuote: 21.6, cplCode: 35, h1Cpl: 18, h2Cpl: 20.8, h3Cpl: 22, h4Cpl: 24, heroH: 188 },
  '1:1': { budget: 322, cplBody: 23.0, cplList: 21.4, cplQuote: 21.6, cplCode: 35, h1Cpl: 18, h2Cpl: 20.8, h3Cpl: 22, h4Cpl: 24, heroH: 152 },
  '16:9': { budget: 240, cplBody: 33.8, cplList: 31.8, cplQuote: 32.2, cplCode: 52, h1Cpl: 27, h2Cpl: 30.8, h3Cpl: 32.8, h4Cpl: 35.5, heroH: 122 },
};

const BLOCK_GAP = 10;
const EMBED_HEIGHT = 128;
const EMBED_GAP = 8;
const MEDIA_CAPTION_H = 21;
const LINE_H_BODY = 24.3;
const LINE_H_H1 = 25.7;
const LINE_H_H2 = 23.1;
const LINE_H_H3 = 22.5;
const LINE_H_H4 = 20.3;
const LINE_H_CODE = 18;
const CODE_PAD_H = 22;
const LIST_ITEM_GAP = 4;

export function normShareRatio(v) {
  const s = String(v || '').trim().toLowerCase();
  return SHARE_RATIOS.includes(s) ? s : '3:4';
}

// Removes a leading YAML frontmatter block so only the note body renders on cards.
export function stripFrontmatter(markdown) {
  const raw = String(markdown || '').replace(/\r\n?/g, '\n');
  const lines = raw.split('\n');
  if (lines.length < 2 || !FM_OPEN_RE.test(lines[0])) return raw;
  for (let i = 1; i < lines.length; i++) {
    if (FM_CLOSE_RE.test(lines[i])) {
      return lines.slice(i + 1).join('\n').replace(/^\n+/, '');
    }
  }
  return raw;
}

function parseImageLine(line) {
  const t = line.trim();
  const m = MD_IMG_RE.exec(t);
  if (m) return { src: m[2], alt: m[1].trim(), wiki: false };
  const w = WIKI_IMG_RE.exec(t);
  if (w) return { src: w[1].trim(), alt: (w[2] || '').trim(), wiki: true };
  return null;
}

function normalizeInlineLinks(text) {
  return String(text || '')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, alias) => alias || target);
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

    const fence = FENCE_OPEN_RE.exec(line);
    if (fence) {
      const marker = fence[1];
      const lang = (fence[2] || '').toLowerCase();
      const closeRe = new RegExp(`^\\s*${marker[0]}{${marker.length},}\\s*$`);
      const codeLines = [];
      i++;
      while (i < lines.length && !closeRe.test(lines[i])) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      if (lang === 'embed') {
        const urls = codeLines.map((l) => l.trim()).filter((l) => URL_LINE.test(l));
        if (urls.length) blocks.push({ type: 'embed', urls });
      } else if (lang === 'mindmap' || lang === 'choices' || lang === 'proposal' || lang === 'receipt' || lang === 'sources') {
        // Skip interactive/non-text widget fences.
      } else {
        const code = codeLines.join('\n').replace(/\n+$/, '');
        if (code.trim()) blocks.push({ type: 'code', lang, text: code });
      }
      continue;
    }

    if (HARD_BREAK_RE.test(line)) {
      blocks.push({ type: 'break' });
      i++;
      continue;
    }

    if (URL_LINE.test(line.trim())) {
      const urls = [];
      while (i < lines.length && URL_LINE.test(lines[i].trim())) {
        urls.push(lines[i].trim());
        i++;
      }
      blocks.push({ type: 'embed', urls });
      continue;
    }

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

    const h = HEADING_RE.exec(line);
    if (h) {
      blocks.push({ type: 'heading', level: h[1].length, text: normalizeInlineLinks(h[2]) });
      i++;
      continue;
    }

    if (QUOTE_RE.test(line)) {
      const qlines = [];
      while (i < lines.length && QUOTE_RE.test(lines[i])) {
        qlines.push(QUOTE_RE.exec(lines[i])[1]);
        i++;
      }
      const text = normalizeInlineLinks(qlines.join('\n').trim());
      if (text) blocks.push({ type: 'blockquote', text });
      continue;
    }

    if (UL_RE.test(line)) {
      const items = [];
      while (i < lines.length && UL_RE.test(lines[i])) {
        const raw = UL_RE.exec(lines[i])[1];
        const task = TASK_RE.exec(raw);
        if (task) {
          items.push({ text: normalizeInlineLinks(task[2]), checked: task[1].toLowerCase() === 'x' });
        } else {
          items.push({ text: normalizeInlineLinks(raw), checked: null });
        }
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    if (OL_RE.test(line)) {
      const items = [];
      const start = Number(OL_RE.exec(line)[1]) || 1;
      while (i < lines.length && OL_RE.test(lines[i])) {
        items.push({ text: normalizeInlineLinks(OL_RE.exec(lines[i])[2]), checked: null });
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
      && !FENCE_OPEN_RE.test(lines[i])
      && !HARD_BREAK_RE.test(lines[i])
      && !URL_LINE.test(lines[i].trim())
      && !parseImageLine(lines[i])
      && !HEADING_RE.test(lines[i])
      && !QUOTE_RE.test(lines[i])
      && !UL_RE.test(lines[i])
      && !OL_RE.test(lines[i])
    ) {
      plines.push(lines[i]);
      i++;
    }
    const text = normalizeInlineLinks(plines.join('\n'));
    if (text.trim()) blocks.push({ type: 'paragraph', text });
  }

  return blocks;
}

function isCJKCodePoint(cp) {
  return (cp >= 0x2e80 && cp <= 0x9fff)
    || (cp >= 0xac00 && cp <= 0xd7af)
    || (cp >= 0xf900 && cp <= 0xfaff)
    || (cp >= 0xfe30 && cp <= 0xfe6f)
    || (cp >= 0xff00 && cp <= 0xff60)
    || cp >= 0x1f000;
}

// Calibrated to Inter / PingFang SC at 15px (1.0 = one full-width CJK glyph).
const NARROW_LATIN = new Set([' ', 'i', 'l', 'I', 'j', '!', '|', ':', ';', ',', '.', "'", '"']);
const SEMI_NARROW = new Set(['t', 'f', 'r', '1', '(', ')', '[', ']', '-', '/']);
const WIDE_LATIN = new Set(['W', 'M', 'm', 'w', '@', '%', '&', '—', '–']);

function charWidth(ch) {
  const cp = ch.codePointAt(0);
  if (isCJKCodePoint(cp)) return 1;
  if (NARROW_LATIN.has(ch)) return 0.32;
  if (SEMI_NARROW.has(ch)) return 0.44;
  if (WIDE_LATIN.has(ch) || (cp >= 0x41 && cp <= 0x5a)) return 0.76;
  return 0.61;
}

function stripInlineMarks(text) {
  return String(text || '')
    .replace(/\*\*|__|==|`|~~/g, '')
    .replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g, '$1')
    .replace(/(?<![A-Za-z0-9])_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/g, '$1');
}

export function visualWidth(text) {
  let w = 0;
  for (const ch of stripInlineMarks(text)) w += charWidth(ch);
  return w;
}

// Tokenizes a single line into browser-like wrappable runs:
// individual CJK characters, whitespace runs, or contiguous Latin/digit words.
function wrapTokens(line) {
  const out = [];
  const chars = [...stripInlineMarks(line)];
  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    if (isCJKCodePoint(ch.codePointAt(0))) {
      out.push({ text: ch, w: 1, space: false, cjk: true });
      i++;
      continue;
    }
    if (/\s/.test(ch)) {
      let s = '';
      let w = 0;
      while (i < chars.length && /\s/.test(chars[i])) {
        s += chars[i];
        w += charWidth(' ');
        i++;
      }
      out.push({ text: s, w, space: true, cjk: false });
      continue;
    }
    let word = '';
    let w = 0;
    while (i < chars.length && !/\s/.test(chars[i]) && !isCJKCodePoint(chars[i].codePointAt(0))) {
      word += chars[i];
      w += charWidth(chars[i]);
      i++;
    }
    out.push({ text: word, w, space: false, cjk: false });
  }
  return out;
}

export function estimateLines(text, cpl) {
  let total = 0;
  for (const rawLine of String(text || '').split('\n')) {
    const tokens = wrapTokens(rawLine);
    if (!tokens.length) {
      total += 1;
      continue;
    }
    let lines = 1;
    let cur = 0;
    for (const tok of tokens) {
      if (tok.space && cur === 0) continue;
      if (cur > 0 && cur + tok.w > cpl) {
        if (tok.space) {
          cur = 0;
          continue;
        }
        lines += 1;
        cur = 0;
      }
      if (tok.w > cpl) {
        // Long unspaced token (e.g. URL) breaks across lines.
        const extra = Math.floor(tok.w / cpl);
        const rem = tok.w - extra * cpl;
        lines += extra;
        cur = rem;
      } else {
        cur += tok.w;
      }
    }
    total += lines;
  }
  return total;
}

function blockHeight(block, m, { atTop = false, hasMore = false } = {}) {
  if (block.type === 'embed') {
    return block.urls.length * EMBED_HEIGHT + Math.max(0, block.urls.length - 1) * EMBED_GAP;
  }
  if (block.type === 'media') {
    const n = Math.min(block.items.length, 4);
    const hasCaption = n === 1 && !!block.items[0].alt;
    const capH = hasCaption ? MEDIA_CAPTION_H : 0;
    if (n === 1) return (atTop && hasMore ? m.heroH : 182) + capH;
    if (n === 2) return 168;
    if (n === 3) return 213;
    return 201;
  }
  if (block.type === 'heading') {
    const cpl = block.level === 1 ? m.h1Cpl : block.level === 2 ? m.h2Cpl : block.level === 3 ? m.h3Cpl : m.h4Cpl;
    const lh = block.level === 1 ? LINE_H_H1 : block.level === 2 ? LINE_H_H2 : block.level === 3 ? LINE_H_H3 : LINE_H_H4;
    return estimateLines(block.text, cpl) * lh;
  }
  if (block.type === 'blockquote') {
    return estimateLines(block.text, m.cplQuote) * (m.quoteLineHeight || LINE_H_BODY) + (m.quotePadding ?? 6);
  }
  if (block.type === 'code') {
    return estimateLines(block.text, m.cplCode) * LINE_H_CODE + CODE_PAD_H;
  }
  if (block.type === 'list') {
    let h = 0;
    for (let i = 0; i < block.items.length; i++) {
      if (i > 0) h += LIST_ITEM_GAP;
      h += estimateLines(block.items[i].text, m.cplList) * LINE_H_BODY;
    }
    return h;
  }
  return estimateLines(block.text, m.cplBody) * LINE_H_BODY;
}

export function joinChunks(chunks) {
  let out = '';
  for (const part of chunks) {
    if (!part) continue;
    if (!out) {
      out = part;
      continue;
    }
    const prevLast = [...out].at(-1);
    const nextFirst = [...part][0];
    const needSpace = prevLast && nextFirst
      && !isCJKCodePoint(prevLast.codePointAt(0))
      && !isCJKCodePoint(nextFirst.codePointAt(0))
      && !/\s/.test(prevLast)
      && !/\s/.test(nextFirst);
    out += (needSpace ? ' ' : '') + part;
  }
  return out;
}

const CJK_SENT_END = new Set(['。', '！', '？', '；']);
const ASCII_SENT_END = new Set(['.', '!', '?', ';']);
const CLOSING_PUNCT = new Set(['”', '"', '’', "'", '）', ')', ']', '」', '』']);

export function splitSentences(text) {
  const parts = [];
  for (const paraLine of String(text || '').split('\n')) {
    const s = paraLine.trim();
    if (!s) continue;
    let start = 0;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      const isCjkEnd = CJK_SENT_END.has(ch);
      const isAsciiEnd = ASCII_SENT_END.has(ch)
        && (i + 1 === s.length || /\s/.test(s[i + 1]) || CLOSING_PUNCT.has(s[i + 1]))
        && !(ch === '.' && /\d/.test(s[i - 1] || '') && /\d/.test(s[i + 1] || ''));
      if (!isCjkEnd && !isAsciiEnd) continue;
      let end = i + 1;
      while (end < s.length && CLOSING_PUNCT.has(s[end])) end++;
      const chunk = s.slice(start, end).trim();
      if (chunk) parts.push(chunk);
      start = end;
      i = end - 1;
    }
    const tail = s.slice(start).trim();
    if (tail) parts.push(tail);
  }
  return parts.length ? parts : [String(text || '').trim()];
}

function sliceByWordBoundary(text, maxLines, cpl) {
  const raw = String(text || '').trim();
  const units = raw.match(/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]|[^\s\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]+|\s+/g) || [raw];
  let acc = '';
  let cut = 0;
  for (let i = 0; i < units.length; i++) {
    const next = acc + units[i];
    if (estimateLines(next.trim(), cpl) <= maxLines) {
      acc = next;
      cut = i + 1;
    } else {
      break;
    }
  }
  if (cut > 0 && cut < units.length) {
    return [acc.trim(), units.slice(cut).join('').trim()];
  }
  return [raw, ''];
}

function splitTextToBudget(text, maxHeight, cpl, lineHeight = LINE_H_BODY) {
  const maxLines = Math.max(1, Math.floor(maxHeight / lineHeight));
  const sentences = splitSentences(text);
  const head = [];
  let i = 0;
  while (i < sentences.length) {
    const candidate = joinChunks([...head, sentences[i]]);
    if (estimateLines(candidate, cpl) <= maxLines) {
      head.push(sentences[i]);
      i++;
    } else {
      break;
    }
  }
  if (head.length > 0 && i < sentences.length) {
    return [joinChunks(head), joinChunks(sentences.slice(i))];
  }
  if (head.length === 0) {
    return sliceByWordBoundary(text, maxLines, cpl);
  }
  return [text, ''];
}

function paginateSection(sectionBlocks, m) {
  const pages = [];
  let page = [];
  let used = 0;

  const flush = () => {
    if (page.length) {
      pages.push(page);
      page = [];
      used = 0;
    }
  };

  const addGap = () => (page.length ? BLOCK_GAP : 0);
  const queue = sectionBlocks.slice();

  for (let idx = 0; idx < queue.length; idx++) {
    const block = queue[idx];
    const hasMore = idx + 1 < queue.length;
    const h = blockHeight(block, m, { atTop: page.length === 0, hasMore });
    const curGap = addGap();

    // Headings never cause hard breaks; only push a heading to the next card
    // if it would sit orphaned at the bottom without room for even one body line.
    if (block.type === 'heading' && page.length > 0 && hasMore) {
      const next = queue[idx + 1];
      const minFollow = Math.min(blockHeight(next, m), LINE_H_BODY * 1.5);
      if (used + curGap + h + BLOCK_GAP + minFollow > m.budget) {
        flush();
        idx--;
        continue;
      }
    }

    if (used + curGap + h <= m.budget) {
      page.push(block);
      used += curGap + h;
      continue;
    }

    if (block.type === 'embed' && block.urls.length > 1) {
      const avail = m.budget - used - curGap;
      const fit = Math.floor((avail + EMBED_GAP) / (EMBED_HEIGHT + EMBED_GAP));
      if (fit > 0 && fit < block.urls.length) {
        page.push({ type: 'embed', urls: block.urls.slice(0, fit) });
        flush();
        queue.splice(idx + 1, 0, { type: 'embed', urls: block.urls.slice(fit) });
        continue;
      }
    }

    if (block.type === 'code') {
      const avail = m.budget - used - curGap;
      const codeLines = block.text.split('\n');
      if (codeLines.length > 1 && avail >= CODE_PAD_H + LINE_H_CODE * 2) {
        let fit = 0;
        let subH = CODE_PAD_H;
        for (let k = 0; k < codeLines.length; k++) {
          const lh = estimateLines(codeLines[k], m.cplCode) * LINE_H_CODE;
          if (subH + lh <= avail) {
            subH += lh;
            fit++;
          } else {
            break;
          }
        }
        if (fit > 0 && fit < codeLines.length) {
          page.push({ type: 'code', lang: block.lang, text: codeLines.slice(0, fit).join('\n') });
          flush();
          queue.splice(idx + 1, 0, { type: 'code', lang: block.lang, text: codeLines.slice(fit).join('\n') });
          continue;
        }
      }
    }

    if (block.type === 'list' && block.items.length > 1) {
      const avail = m.budget - used - curGap;
      let fitCount = 0;
      let subH = 0;
      for (let k = 0; k < block.items.length; k++) {
        const ih = estimateLines(block.items[k].text, m.cplList) * LINE_H_BODY + (k > 0 ? LIST_ITEM_GAP : 0);
        if (subH + ih <= avail) {
          subH += ih;
          fitCount++;
        } else {
          break;
        }
      }
      if (fitCount > 0 && fitCount < block.items.length) {
        page.push({
          type: 'list',
          ordered: block.ordered,
          start: block.start,
          items: block.items.slice(0, fitCount),
        });
        flush();
        queue.splice(idx + 1, 0, {
          type: 'list',
          ordered: block.ordered,
          start: block.ordered ? (block.start || 1) + fitCount : undefined,
          items: block.items.slice(fitCount),
        });
        continue;
      }
    }

    if (block.type === 'paragraph' || block.type === 'blockquote') {
      const isQuote = block.type === 'blockquote';
      const cpl = isQuote ? m.cplQuote : m.cplBody;
      const lineHeight = isQuote ? m.quoteLineHeight || LINE_H_BODY : LINE_H_BODY;
      const padding = isQuote ? m.quotePadding ?? 6 : 0;
      const avail = m.budget - used - curGap - padding;
      if (avail >= lineHeight * 2) {
        const [first, rest] = splitTextToBudget(block.text, avail, cpl, lineHeight);
        if (first && rest) {
          page.push({ type: block.type, text: first });
          flush();
          queue.splice(idx + 1, 0, { type: block.type, text: rest });
          continue;
        }
      }
      if (page.length > 0) {
        flush();
        idx--;
        continue;
      }
      const [first, rest] = splitTextToBudget(block.text, m.budget - padding, cpl, lineHeight);
      if (first && rest) {
        page.push({ type: block.type, text: first });
        flush();
        queue.splice(idx + 1, 0, { type: block.type, text: rest });
        continue;
      }
    }

    if (page.length > 0) {
      flush();
      idx--;
      continue;
    }

    page.push(block);
    used += h;
  }

  flush();
  return pages;
}

export function inferSlideLayout(blocks) {
  if (!blocks.length) return 'auto';
  if (blocks.length === 1 && blocks[0].type === 'blockquote') return 'quote';
  const onlyCover = blocks.length <= 2
    && blocks[0].type === 'heading'
    && blocks[0].level === 1
    && blocks.every((b) => b.type === 'heading' || b.type === 'paragraph')
    && blocks.reduce((n, b) => n + visualWidth(b.text), 0) <= 60;
  if (onlyCover) return 'cover';
  return 'auto';
}

export function parseShareDocument(markdown, { ratio = '3:4' } = {}) {
  const normRatio = normShareRatio(ratio);
  const body = stripFrontmatter(markdown);
  const allBlocks = parseShareBlocks(body);

  // Split by explicit `---` hard breaks first.
  const sections = [];
  let cur = [];
  for (const b of allBlocks) {
    if (b.type === 'break') {
      if (cur.length) sections.push(cur);
      cur = [];
    } else {
      cur.push(b);
    }
  }
  if (cur.length) sections.push(cur);

  const metrics = RATIO_METRICS[normRatio];
  const slideEntries = [];
  sections.forEach((sec, secIdx) => {
    // Keep the chosen typography stable while splitting a section into pages.
    const layout = inferSlideLayout(sec);
    const quote = SHARE_QUOTE_LAYOUT;
    const pageMetrics = metrics && layout === 'quote' ? {
      ...metrics,
      budget: metrics.budget - (quote.markerSize * quote.markerLeading + quote.markerMarginBottom + quote.gap),
      cplQuote: metrics.cplBody * SHARE_BODY_SIZE / quote.fontSize,
      quoteLineHeight: quote.fontSize * quote.leading,
      quotePadding: 0,
    } : metrics;
    if (!metrics) {
      slideEntries.push({ blocks: sec, section: secIdx, layout });
    } else {
      for (const pageBlocks of paginateSection(sec, pageMetrics)) {
        slideEntries.push({ blocks: pageBlocks, section: secIdx, layout });
      }
    }
  });

  const slides = slideEntries.length
    ? slideEntries
    : [{ blocks: [], section: 0, layout: 'auto' }];

  return { ratio: normRatio, slides };
}

export function tokenizeInline(text) {
  const tokens = [];
  const src = String(text || '');
  const appendText = (s) => {
    if (!s) return;
    if (tokens.at(-1)?.type === 'text') tokens.at(-1).text += s;
    else tokens.push({ type: 'text', text: s });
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
      let ticks = 0;
      while (src[i + ticks] === '`') ticks++;
      const closed = end - i > ticks * 2 && src.slice(end - ticks, end) === '`'.repeat(ticks);
      if (closed) {
        appendText(src.slice(last, i));
        let inner = src.slice(i + ticks, end - ticks);
        if (inner.length >= 2 && inner.startsWith(' ') && inner.endsWith(' ') && inner.trim()) {
          inner = inner.slice(1, -1);
        }
        tokens.push({ type: 'code', text: inner });
      } else {
        appendText(src.slice(last, end));
      }
      last = end;
      i = end - 1;
      continue;
    }
    const slice = src.slice(i);
    const bold = /^(?:\*\*([^*]+)\*\*|__([^_]+)__)/.exec(slice);
    const del = !bold && /^~~([^~]+)~~/.exec(slice);
    const mark = !bold && !del && highlight.delimiter(src, i)?.open && highlight.match(slice);
    let em = null;
    if (!bold && !del && !mark) {
      if (src[i] === '*' && src[i + 1] !== '*') {
        em = /^\*([^\s*](?:[^*]*[^\s*])?)\*/.exec(slice);
      } else if (src[i] === '_' && src[i + 1] !== '_' && !/[A-Za-z0-9]/.test(src[i - 1] || '')) {
        const m = /^_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/.exec(slice);
        if (m) em = m;
      }
    }
    if (!bold && !del && !mark && !em) continue;
    appendText(src.slice(last, i));
    if (bold) {
      tokens.push({ type: 'strong', children: tokenizeInline(bold[1] ?? bold[2]) });
      i += bold[0].length - 1;
    } else if (del) {
      tokens.push({ type: 'del', children: tokenizeInline(del[1]) });
      i += del[0].length - 1;
    } else if (mark) {
      tokens.push({ type: 'mark', children: tokenizeInline(mark.text) });
      i += mark.raw.length - 1;
    } else {
      tokens.push({ type: 'em', children: tokenizeInline(em[1]) });
      i += em[0].length - 1;
    }
    last = i + 1;
  }
  appendText(src.slice(last));
  return tokens;
}

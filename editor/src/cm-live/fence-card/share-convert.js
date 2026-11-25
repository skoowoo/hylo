// Converts selected Markdown text into a well-paginated ```share fenced block.
// Uses the exact 396×528 (3:4) logical canvas metrics from share.js so slides never
// overflow while avoiding orphan headings, mid-sentence splits, or detached embeds.

const BODY_BUDGET = 440;
const BLOCK_GAP = 10;
const EMBED_HEIGHT = 104;
const LINE_H_BODY = 24.3; // 15px * 1.62
const LINE_H_H1 = 25.7;   // 19px * 1.35
const LINE_H_H2 = 23.1;   // 16.5px * 1.4
const LINE_H_H3 = 22.5;   // 15.5px * 1.45
const CPL_BODY = 22.5;
const CPL_LIST = 21;
const LIST_ITEM_GAP = 4;

const URL_LINE = /^https?:\/\/\S+$/i;
const MD_IMG_RE = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;
const WIKI_IMG_RE = /^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/;
const HEADING_RE = /^(#{1,4})\s+(.+?)\s*#*\s*$/;
const UL_RE = /^\s*[-*+]\s+(?:\[[ xX]\]\s+)?(.*)$/;
const OL_RE = /^\s*(\d+)[.)]\s+(.*)$/;
const HR_RE = /^\s*(?:---+|\*\*\*+|___+)\s*$/;
const EMBED_FENCE_OPEN = /^\s*(`{3,}|~{3,})\s*embed\b.*$/i;
const ANY_FENCE_OPEN = /^\s*(`{3,}|~{3,})/;

// Visual width in CJK-character units (15px = 1.0 unit), ignoring ** and == syntax marks.
export function visualWidth(text) {
  const clean = String(text || '').replace(/\*\*|__|==/g, '');
  let w = 0;
  for (const ch of clean) {
    const cp = ch.codePointAt(0);
    // CJK Unified Ideographs, CJK punctuation, fullwidth forms, Kana, Hangul, emoji.
    if (
      (cp >= 0x2e80 && cp <= 0x9fff)
      || (cp >= 0xac00 && cp <= 0xd7af)
      || (cp >= 0xf900 && cp <= 0xfaff)
      || (cp >= 0xfe30 && cp <= 0xfe6f)
      || (cp >= 0xff00 && cp <= 0xff60)
      || cp >= 0x1f000
    ) {
      w += 1;
    } else {
      w += 0.56;
    }
  }
  return w;
}

function estimateLines(text, charsPerLine) {
  let total = 0;
  for (const line of String(text || '').split('\n')) {
    const w = visualWidth(line);
    total += Math.max(1, Math.ceil(w / charsPerLine));
  }
  return total;
}

function blockHeight(block) {
  if (block.type === 'embed') return block.urls.length * EMBED_HEIGHT + (block.urls.length - 1) * 8;
  if (block.type === 'media') {
    const n = Math.min(block.lines.length, 4);
    if (n === 1) return 190;
    if (n === 2) return 174;
    return 216;
  }
  if (block.type === 'heading') {
    const cpl = block.level === 1 ? 18 : block.level === 2 ? 20.5 : 22;
    const lh = block.level === 1 ? LINE_H_H1 : block.level === 2 ? LINE_H_H2 : LINE_H_H3;
    return estimateLines(block.text, cpl) * lh;
  }
  if (block.type === 'list') {
    let h = 0;
    for (let i = 0; i < block.items.length; i++) {
      if (i > 0) h += LIST_ITEM_GAP;
      h += estimateLines(block.items[i], CPL_LIST) * LINE_H_BODY;
    }
    return h;
  }
  return estimateLines(block.text, CPL_BODY) * LINE_H_BODY;
}

// Normalizes inline markdown from a note into the subset supported by share cards
// (bold **...**, highlight ==...==, plain text).
function cleanInline(text) {
  return String(text || '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, (_, alt) => alt || '')
    .replace(/!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, target, alias) => alias || '')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, alias) => alias || target)
    .replace(/`([^`]+)`/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1');
}

// Extracts structured blocks from arbitrary selected note Markdown.
// Unwraps ```embed blocks into standalone URL lines and strips quote prefixes.
function extractBlocks(raw) {
  const lines = String(raw || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }

    // Unwrap ```embed fenced blocks directly into embed URL blocks.
    const embedOpen = EMBED_FENCE_OPEN.exec(line);
    if (embedOpen) {
      const closeRe = new RegExp(`^\\s*${embedOpen[1][0]}{${embedOpen[1].length},}\\s*$`);
      const urls = [];
      i++;
      while (i < lines.length && !closeRe.test(lines[i])) {
        const t = lines[i].trim();
        if (URL_LINE.test(t)) urls.push(t);
        i++;
      }
      if (i < lines.length) i++;
      if (urls.length) blocks.push({ type: 'embed', urls });
      continue;
    }

    // Other fenced code blocks: unwrap their text lines as a paragraph.
    const anyFence = ANY_FENCE_OPEN.exec(line);
    if (anyFence) {
      const closeRe = new RegExp(`^\\s*${anyFence[1][0]}{${anyFence[1].length},}\\s*$`);
      const body = [];
      i++;
      while (i < lines.length && !closeRe.test(lines[i])) {
        if (lines[i].trim()) body.push(lines[i].trim());
        i++;
      }
      if (i < lines.length) i++;
      if (body.length) blocks.push({ type: 'paragraph', text: body.join('\n') });
      continue;
    }

    // Explicit --- in selection acts as a soft page-break hint.
    if (HR_RE.test(line)) {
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

    if (MD_IMG_RE.test(line.trim()) || WIKI_IMG_RE.test(line.trim())) {
      const imgLines = [];
      while (i < lines.length && (MD_IMG_RE.test(lines[i].trim()) || WIKI_IMG_RE.test(lines[i].trim()))) {
        imgLines.push(lines[i].trim());
        i++;
      }
      blocks.push({ type: 'media', lines: imgLines });
      continue;
    }

    // Strip leading blockquote markers so quoted prose converts cleanly.
    const stripped = line.replace(/^\s*(?:>\s?)+/, '');
    if (!stripped.trim()) {
      i++;
      continue;
    }

    const h = HEADING_RE.exec(stripped);
    if (h) {
      blocks.push({ type: 'heading', level: h[1].length, text: cleanInline(h[2]) });
      i++;
      continue;
    }

    if (UL_RE.test(stripped)) {
      const items = [];
      while (i < lines.length) {
        const s = lines[i].replace(/^\s*(?:>\s?)+/, '');
        const m = UL_RE.exec(s);
        if (!m) break;
        items.push(cleanInline(m[1]));
        i++;
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    if (OL_RE.test(stripped)) {
      const items = [];
      const start = Number(OL_RE.exec(stripped)[1]) || 1;
      while (i < lines.length) {
        const s = lines[i].replace(/^\s*(?:>\s?)+/, '');
        const m = OL_RE.exec(s);
        if (!m) break;
        items.push(cleanInline(m[2]));
        i++;
      }
      blocks.push({ type: 'list', ordered: true, start, items });
      continue;
    }

    const plines = [cleanInline(stripped)];
    i++;
    while (i < lines.length) {
      const cur = lines[i];
      if (!cur.trim() || HR_RE.test(cur) || URL_LINE.test(cur.trim()) || MD_IMG_RE.test(cur.trim()) || WIKI_IMG_RE.test(cur.trim()) || ANY_FENCE_OPEN.test(cur)) break;
      const s = cur.replace(/^\s*(?:>\s?)+/, '');
      if (!s.trim() || HEADING_RE.test(s) || UL_RE.test(s) || OL_RE.test(s)) break;
      plines.push(cleanInline(s));
      i++;
    }
    blocks.push({ type: 'paragraph', text: plines.join('\n') });
  }

  return blocks;
}

// Splits an oversized paragraph along sentence boundaries (CJK & Latin punctuation).
function splitSentences(text) {
  const parts = String(text || '').match(/[^。！？!?；;\n]+[。！？!?；;\n]*/g);
  return parts ? parts.map((s) => s.trim()).filter(Boolean) : [text];
}

function splitLongParagraph(text, firstBudget, fullBudget) {
  const sentences = splitSentences(text);
  const chunks = [];
  let cur = '';
  let budget = firstBudget;

  const pushChunk = (s) => {
    if (s) chunks.push(s);
    cur = '';
    budget = fullBudget;
  };

  for (const sent of sentences) {
    const candidate = cur ? `${cur}${/[\u4e00-\u9fff]$/.test(cur) ? '' : ' '}${sent}` : sent;
    if (estimateLines(candidate, CPL_BODY) * LINE_H_BODY <= budget) {
      cur = candidate;
      continue;
    }
    if (cur) pushChunk(cur);
    // Single sentence still exceeds a full card: hard-wrap by visual width.
    if (estimateLines(sent, CPL_BODY) * LINE_H_BODY > budget) {
      const maxLines = Math.max(1, Math.floor(budget / LINE_H_BODY));
      const maxUnits = maxLines * CPL_BODY;
      let piece = '';
      let units = 0;
      for (const ch of sent) {
        const u = visualWidth(ch);
        if (units + u > maxUnits && piece) {
          pushChunk(piece.trim());
          piece = ch;
          units = u;
        } else {
          piece += ch;
          units += u;
        }
      }
      cur = piece.trim();
    } else {
      cur = sent;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

function serializeBlock(block) {
  if (block.type === 'embed') return block.urls.join('\n');
  if (block.type === 'media') return block.lines.join('\n');
  if (block.type === 'heading') return `${'#'.repeat(block.level)} ${block.text}`;
  if (block.type === 'list') {
    return block.items
      .map((item, idx) => (block.ordered ? `${(block.start || 1) + idx}. ${item}` : `- ${item}`))
      .join('\n');
  }
  return block.text;
}

// Paginates blocks into slides that fit within BODY_BUDGET without awkward splits.
export function paginateShareText(raw, budget = BODY_BUDGET) {
  const blocks = extractBlocks(raw);
  const slides = [];
  let curBlocks = [];
  let curH = 0;

  const flush = () => {
    if (!curBlocks.length) return;
    slides.push(curBlocks);
    curBlocks = [];
    curH = 0;
  };

  const addBlock = (b, h) => {
    curH += (curBlocks.length ? BLOCK_GAP : 0) + h;
    curBlocks.push(b);
  };

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];

    if (block.type === 'break') {
      flush();
      continue;
    }

    const h = blockHeight(block);
    const gap = curBlocks.length ? BLOCK_GAP : 0;

    // Keep a heading or embed paired with its following block (or first item/lines when splittable)
    // rather than stranding it alone at the bottom of a slide.
    if ((block.type === 'heading' || block.type === 'embed') && curBlocks.length > 0 && i + 1 < blocks.length) {
      const next = blocks[i + 1];
      if (next.type !== 'break') {
        const nextH = blockHeight(next);
        const minNext = next.type === 'list'
          ? estimateLines(next.items[0] || '', CPL_LIST) * LINE_H_BODY
          : next.type === 'paragraph' && nextH > budget
            ? LINE_H_BODY * 3
            : nextH;
        if (curH + gap + h + BLOCK_GAP + minNext > budget) flush();
      }
    }

    const need = (curBlocks.length ? BLOCK_GAP : 0) + h;
    if (curH + need <= budget) {
      addBlock(block, h);
      continue;
    }

    // List: pack as many items as fit on the current slide, spill the rest to new slides.
    if (block.type === 'list') {
      let start = block.start || 1;
      let acc = [];
      let accH = 0;
      for (const item of block.items) {
        const ih = estimateLines(item, CPL_LIST) * LINE_H_BODY;
        const nextAccH = accH + (acc.length ? LIST_ITEM_GAP : 0) + ih;
        const slideGap = curBlocks.length ? BLOCK_GAP : 0;
        if (curH + slideGap + nextAccH <= budget) {
          acc.push(item);
          accH = nextAccH;
        } else {
          if (acc.length) {
            addBlock({ type: 'list', ordered: block.ordered, start, items: acc }, accH);
            start += acc.length;
            acc = [];
            accH = 0;
          }
          flush();
          acc = [item];
          accH = ih;
        }
      }
      if (acc.length) addBlock({ type: 'list', ordered: block.ordered, start, items: acc }, accH);
      continue;
    }

    // Oversized paragraph: start fresh if current slide already has content, then split by sentence.
    if (block.type === 'paragraph' && h > budget) {
      const rem = budget - curH - (curBlocks.length ? BLOCK_GAP : 0);
      const firstBudget = rem >= LINE_H_BODY * 3 ? rem : (flush(), budget);
      const chunks = splitLongParagraph(block.text, firstBudget, budget);
      chunks.forEach((chunk, idx) => {
        if (idx > 0) flush();
        const pb = { type: 'paragraph', text: chunk };
        addBlock(pb, blockHeight(pb));
      });
      continue;
    }

    // Regular block that didn't fit on current slide: move cleanly to next slide.
    flush();
    addBlock(block, h);
  }

  flush();
  return slides.map((s) => s.map(serializeBlock).join('\n\n'));
}

export function convertToShareFence(raw) {
  const slides = paginateShareText(raw);
  const body = slides.join('\n---\n');
  return `\`\`\`share\n${body}\n\`\`\``;
}

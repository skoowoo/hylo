import { createWenyanCore } from '@wenyan-md/core';
import DOMPurify from 'dompurify';
import { Marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import hljs from 'highlight.js';
import { requestEmbed } from '../../../../fence-card/embed.js';
import { preprocessWechatMarkdown } from './preprocess.js';
import { buildWechatThemeCss, HYLO_WECHAT_HL_CSS, resolveCurrentAccentHex } from './theme.js';

let corePromise = null;
const markdownParser = new Marked(markedHighlight({
  emptyLangClass: 'hljs',
  langPrefix: 'hljs language-',
  highlight(code, lang) {
    const language = hljs.getLanguage(lang) ? lang : 'plaintext';
    return hljs.highlight(code, { language }).value;
  },
}));

function getWenyanCore() {
  if (!corePromise) {
    corePromise = createWenyanCore({
      isConvertMathJax: true,
      isWechat: true,
      mermaid: false,
    });
  }
  return corePromise;
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function trimDesc(text, max = 120) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function normalizeLinks(root) {
  for (const a of [...root.querySelectorAll('a')]) {
    const text = (a.textContent || '').trim();
    if (!text && !a.querySelector('img')) {
      a.remove();
      continue;
    }
    const parentLink = a.parentElement && a.parentElement.closest('a');
    if (parentLink) {
      a.replaceWith(...a.childNodes);
    }
  }
}

function addFootnotes(root) {
  const links = [...root.querySelectorAll('a[href]')];
  if (!links.length) return;
  const heading = document.createElement('h3');
  heading.textContent = '引用链接';
  const notes = document.createElement('section');
  notes.id = 'footnotes';
  links.forEach((link, index) => {
    const url = link.getAttribute('href');
    const title = link.textContent.trim() || link.querySelector('img')?.alt || url;
    const marker = document.createElement('sup');
    marker.className = 'footnote';
    marker.textContent = `[${index + 1}]`;
    link.after(marker);
    const paragraph = document.createElement('p');
    const number = document.createElement('span');
    number.className = 'footnote-num';
    number.textContent = `[${index + 1}]`;
    const text = document.createElement('span');
    text.className = 'footnote-txt';
    if (title !== url) text.append(document.createTextNode(`${title}: `));
    const address = document.createElement('i');
    address.textContent = url;
    text.append(address);
    paragraph.append(number, text);
    notes.append(paragraph);
  });
  root.append(heading, notes);
}

async function resolveEmbedMeta(url) {
  try {
    const res = await requestEmbed(url);
    if (res && res.status !== 'error') return res;
  } catch (_) {}
  return { url };
}

function populateEmbedCard(el, url, meta, accentHex) {
  el.removeAttribute('data-hylo-embed');
  el.setAttribute('style', [
    'margin:18px 0',
    'padding:12px 14px',
    'background-color:rgba(128,128,128,0.08)',
    'border:1px solid rgba(128,128,128,0.20)',
    'border-radius:8px',
    'box-sizing:border-box',
  ].join(';'));

  const title = (meta && meta.title && String(meta.title).trim()) || hostOf(url);
  const desc = meta && meta.description ? trimDesc(meta.description) : '';
  const site = meta && (meta.site || meta.site_name) ? String(meta.site || meta.site_name).trim() : '';

  const titleEl = document.createElement('p');
  titleEl.setAttribute('style', 'margin:0 0 4px 0;font-size:14.5px;font-weight:600;line-height:1.4;color:#17181b;word-break:break-word;');
  titleEl.textContent = title;
  el.appendChild(titleEl);

  if (desc) {
    const descEl = document.createElement('p');
    descEl.setAttribute('style', 'margin:0 0 6px 0;font-size:13px;line-height:1.55;color:#696b75;word-break:break-word;');
    descEl.textContent = desc;
    el.appendChild(descEl);
  }

  const urlEl = document.createElement('p');
  urlEl.setAttribute('style', `margin:0;font-size:12px;line-height:1.45;color:${accentHex};word-break:break-all;`);
  urlEl.textContent = site && site.toLowerCase() !== title.toLowerCase() ? `${site} · ${url}` : url;
  el.appendChild(urlEl);
}

export async function renderWechatArticle(markdown, opts = {}) {
  const prepared = preprocessWechatMarkdown(markdown, {
    resolveImageSrc: opts.resolveImageSrc,
    resolveMarkdownImageSrc: opts.resolveMarkdownImageSrc,
  });
  if (!prepared) return { html: '', isEmpty: true };

  const core = await getWenyanCore();
  // Parse standard Markdown before Wenyan's permissive link tokenizer can consume nested images.
  const markdownHtml = DOMPurify.sanitize(markdownParser.parse(prepared), {
    FORBID_TAGS: ['style'],
    FORBID_ATTR: ['style'],
  });
  const rawHtml = await core.renderMarkdown(markdownHtml, true);

  const section = document.createElement('section');
  section.id = 'wenyan';
  section.append(DOMPurify.sanitize(rawHtml, {
    RETURN_DOM_FRAGMENT: true,
    FORBID_TAGS: ['style'],
    ADD_TAGS: ['mjx-container'],
    ADD_ATTR: ['math'],
  }));
  normalizeLinks(section);
  // Wenyan's footnotes interpolate decoded link text into HTML.
  addFootnotes(section);

  const embedNodes = [...section.querySelectorAll('section[data-hylo-embed]')];
  const embedMetaPromise = embedNodes.length
    ? Promise.all(embedNodes.map((n) => resolveEmbedMeta(n.getAttribute('data-hylo-embed') || '')))
    : Promise.resolve([]);

  // Trim top margin of the first block so the article sits cleanly at the top edge.
  const firstEl = section.firstElementChild;
  if (firstEl) firstEl.style.marginTop = '0';

  const accentHex = opts.accentHex || resolveCurrentAccentHex();
  const themeCss = buildWechatThemeCss(accentHex);

  await core.applyStylesWithResolvedCss(section, {
    themeCss,
    hlThemeCss: HYLO_WECHAT_HL_CSS,
    isMacStyle: false,
    isAddFootnote: false,
  });

  // Populate embed cards after wenyan's stylesheet pass so card typography stays intact and never triggers footnotes.
  if (embedNodes.length) {
    const metas = await embedMetaPromise;
    embedNodes.forEach((node, i) => {
      const url = node.getAttribute('data-hylo-embed') || '';
      populateEmbedCard(node, url, metas[i], accentHex);
    });
  }

  // Replace native <blockquote> with <section> so WeChat's built-in blockquote::before bar doesn't double up our border-left.
  const cleanHtml = section.outerHTML
    .replace(/class="mjx-solid"/g, 'fill="none" stroke-width="70"')
    .replace(/\n<li/g, '<li')
    .replace(/<\/li>\n/g, '</li>')
    .replace(/\sdata-provider="WenYan"/g, '')
    .replace(/<(\/?)blockquote(?=[\s>])/gi, '<$1section');
  return { html: DOMPurify.sanitize(cleanHtml, { FORBID_TAGS: ['style'] }), isEmpty: false };
}

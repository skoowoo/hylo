// Document-level Share card renderer: turns a plain Markdown note into one or
// more exportable visual cards with local-only theme/ratio preferences.
import { injectStyle } from '../fence-card/fields.js';
import { mount as mountEmbed } from '../fence-card/embed.js';
import { iconButton } from '../fence-card/shell.js';
import { lineIconNode } from '../../line-icons.js';
import { parseShareDocument, tokenizeInline, SHARE_RATIOS, normShareRatio } from './share-parse.js';
import { ensureShareThemeStyles, getShareTheme, listShareThemes } from './share-themes.js';
import { saveShareCardImages, canSaveShareImage } from './share-export.js';
import { SHARE_BODY_SIZE, SHARE_QUOTE_LAYOUT } from './share-layout.js';
import hyloLogo from '../../../../desktop-tauri/ui/logo.png';

const STYLE_ID = 'hy-share-doc-style';
const PREF_STORE_KEY = 'hylo.share.prefs.v1';

const CSS = `
.hy-share-view{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-share-controls{
  display:inline-flex;align-items:center;gap:2px;
}
.hy-share-stage{
  flex:1;min-height:0;min-width:0;
  position:relative;
  overflow:auto;
  padding:10px 16px 18px;
  box-sizing:border-box;
  display:flex;
  justify-content:flex-start;
  align-items:flex-start;
}
.hy-share-track{
  display:flex;
  justify-content:center;
  align-items:flex-start;
  gap:14px;
}
.hy-share-view[data-dock="bottom"] .hy-share-track{
  flex-direction:row;
  flex-wrap:nowrap;
  align-items:flex-start;
  margin:auto;
  padding:2px 2px 6px;
}
.hy-share-view[data-dock="right"] .hy-share-track{
  flex-direction:column;
  align-items:center;
  width:100%;
  margin:0 auto;
  gap:16px;
  padding-bottom:12px;
}
.hy-share-slot{
  position:relative;
  flex:none;
  overflow:hidden;
  contain:layout style;
  border-radius:var(--r-lg,12px);
  box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12));
}
.hy-share-canvas{
  --share-frame-bg:#ffffff;
  --share-frame-pad:0px;
  --share-bg:#ffffff;
  --share-surface-soft:#f2f2f4;
  --share-fg:#17181b;
  --share-body:#3e3f46;
  --share-muted:#696b75;
  --share-line:rgba(23,24,27,0.11);
  --share-accent:var(--accent,#5e6ad2);
  --share-mark-bg:var(--highlight-bg-light,rgba(250,204,21,0.34));
  --share-border:1px solid rgba(23,24,27,0.09);
  --share-radius:0px;
  --share-shadow:none;
  --share-pad:22px;
  --share-font-body:var(--font-ui,"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif);
  --share-font-heading:var(--share-font-body);
  --share-font-meta:var(--share-font-body);
  --share-size:${SHARE_BODY_SIZE}px;
  --share-leading:1.62;
  --bg:var(--share-bg);
  --fg:var(--share-fg);
  --muted:var(--share-muted);
  --surface-soft:var(--share-surface-soft);
  --prose-body:var(--share-body);
  --line-hair:var(--share-line);
  --btn-bg:color-mix(in srgb,var(--share-fg) 6%,transparent);
  --btn-bg-hov:color-mix(in srgb,var(--share-fg) 10%,transparent);
  position:relative;
  width:396px;
  overflow:hidden;
  background:var(--share-frame-bg);
  color:var(--share-body);
  font:400 var(--share-size)/var(--share-leading) var(--share-font-body);
  box-sizing:border-box;
  transform-origin:top left;
  -webkit-font-smoothing:antialiased;
}
.hy-share-canvas[data-ratio="3:4"]{aspect-ratio:3/4}
.hy-share-canvas[data-ratio="1:1"]{aspect-ratio:1/1}
.hy-share-canvas[data-ratio="16:9"]{width:560px;aspect-ratio:16/9}
.hy-share-canvas[data-ratio="auto"]{aspect-ratio:auto;min-height:140px}
.hy-share-frame{
  width:100%;height:100%;box-sizing:border-box;
  padding:var(--share-frame-pad);
  background:var(--share-frame-bg);
  display:flex;flex-direction:column;
}
.hy-share-surface{
  flex:1;min-height:0;
  display:flex;flex-direction:column;
  box-sizing:border-box;
  padding:var(--share-pad) var(--share-pad) 14px;
  background:var(--share-bg);
  border-radius:var(--share-radius);
  box-shadow:var(--share-shadow);
  overflow:hidden;
}
.hy-share-body{
  flex:1;min-height:0;
  display:flex;flex-direction:column;
  gap:10px;
  color:var(--share-body);
  word-break:break-word;
  overflow:hidden;
}
.hy-share-body>*{flex-shrink:0}
.hy-share-canvas[data-layout="cover"] .hy-share-body{
  justify-content:center;
  gap:12px;
}
.hy-share-canvas[data-layout="cover"] .hy-share-h1{
  font-size:24px;
  line-height:1.3;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body{
  justify-content:center;
  gap:${SHARE_QUOTE_LAYOUT.gap}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body::before{
  content:"“";
  display:block;
  font-family:Georgia,"Songti SC",serif;
  font-size:${SHARE_QUOTE_LAYOUT.markerSize}px;
  line-height:${SHARE_QUOTE_LAYOUT.markerLeading};
  color:var(--share-accent);
  opacity:0.45;
  margin-bottom:${SHARE_QUOTE_LAYOUT.markerMarginBottom}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-quote{
  border-left:none;
  padding:0;
  color:var(--share-fg);
  font-size:${SHARE_QUOTE_LAYOUT.fontSize}px;
  line-height:${SHARE_QUOTE_LAYOUT.leading};
}
.hy-share-foot{
  flex:none;
  margin-top:auto;
  padding-top:8px;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:8px;
  font-family:var(--share-font-meta);
  font-size:11px;
  line-height:1.2;
  color:var(--share-muted);
}
.hy-share-page{
  margin-left:auto;
  font-size:10.5px;
  font-variant-numeric:tabular-nums;
  opacity:.72;
  white-space:nowrap;
}
.hy-share-brand{
  display:inline-flex;
  align-items:center;
  gap:4px;
}
.hy-share-brand-logo{
  width:16px;
  height:16px;
  margin-left:-1.5px;
  display:block;
  flex:none;
  object-fit:contain;
}
.hy-share-brand-name{
  font-size:10px;
  font-weight:400;
  letter-spacing:.16em;
  line-height:1;
  white-space:nowrap;
  opacity:.65;
}
.hy-share-body p{margin:0}
.hy-share-body strong{color:var(--share-fg);font-weight:600}
.hy-share-body em{font-style:italic}
.hy-share-body del{text-decoration:line-through;opacity:.68}
.hy-share-body mark{background:var(--share-mark-bg);color:inherit;padding:0.05em 0;border-radius:var(--r-xs,4px)}
.hy-share-body code{
  font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);
  font-size:0.86em;
  background:var(--share-surface-soft);
  padding:0.08em 0.35em;
  border-radius:var(--r-xs,4px);
}
.hy-share-h1,.hy-share-h2,.hy-share-h3,.hy-share-h4{
  margin:0;
  font-family:var(--share-font-heading);
  color:var(--share-fg);
  font-weight:600;
  letter-spacing:-0.015em;
}
.hy-share-h1{font-size:19px;line-height:1.35}
.hy-share-h2{font-size:16.5px;line-height:1.4}
.hy-share-h3{font-size:15.5px;line-height:1.45}
.hy-share-h4{font-size:14px;line-height:1.45;color:var(--share-muted)}
.hy-share-quote{
  margin:0;
  padding:2px 0 2px 12px;
  border-left:2.5px solid var(--share-accent);
  color:var(--share-muted);
}
.hy-share-code{
  margin:0;
  padding:10px 12px;
  border-radius:var(--r-md,8px);
  background:var(--share-surface-soft);
  border:var(--share-border);
  overflow:hidden;
  font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);
  font-size:12px;
  line-height:1.5;
  color:var(--share-fg);
  white-space:pre-wrap;
  word-break:break-word;
}
.hy-share-code code{background:transparent;padding:0;font-size:inherit}
.hy-share-body ul,.hy-share-body ol{margin:0;display:flex;flex-direction:column;gap:4px;list-style-position:outside}
.hy-share-body ul{list-style-type:disc;padding-left:1.35em}
.hy-share-body ol{list-style-type:decimal;padding-left:1.5em}
.hy-share-body ul.hy-share-tasks{list-style-type:none;padding-left:0}
.hy-share-body li{margin:0}
.hy-share-body li::marker{color:var(--share-muted)}
.hy-share-task-box{display:inline-block;margin-right:6px;color:var(--share-muted)}
.hy-share-task-done{opacity:.72;text-decoration:line-through}
.hy-share-embed{width:100%;min-width:0}
.hy-share-embed .hy-embed{border-radius:var(--r-md,10px)}
.hy-share-embed a.hy-embed,.hy-share-embed a.hy-embed:hover{color:var(--share-fg);text-decoration:none}
.hy-share-media{margin:0;display:flex;flex-direction:column;gap:6px;min-height:0}
.hy-share-media-frame{width:100%;display:block;overflow:hidden}
.hy-share-img{
  display:block;width:100%;height:100%;
  object-fit:cover;
  background:var(--share-surface-soft);
  border-radius:var(--r-md,8px);
  border:var(--bd-w,1px) solid var(--share-line);
  box-sizing:border-box;
}
.hy-share-caption{
  font-family:var(--share-font-meta);
  font-size:11px;line-height:1.35;
  color:var(--share-muted);
}
.hy-share-media--hero{
  margin:calc(-1 * var(--share-pad)) calc(-1 * var(--share-pad)) 2px;
}
.hy-share-media--hero .hy-share-media-frame{height:208px}
.hy-share-canvas[data-ratio="1:1"] .hy-share-media--hero .hy-share-media-frame{height:172px}
.hy-share-canvas[data-ratio="16:9"] .hy-share-media--hero .hy-share-media-frame{height:142px}
.hy-share-media--hero .hy-share-img{
  border-radius:0;
  border:none;
  border-bottom:var(--bd-w,1px) solid var(--share-line);
}
.hy-share-media--hero .hy-share-caption{padding:0 var(--share-pad)}
.hy-share-media--gallery{flex:1 1 auto;min-height:180px}
.hy-share-media--gallery .hy-share-media-frame{flex:1;min-height:0;height:100%}
.hy-share-media--gallery .hy-share-img{border-radius:var(--r-lg,10px)}
.hy-share-media--inline .hy-share-media-frame{height:182px}
.hy-share-media--inline .hy-share-img{border-radius:var(--r-lg,10px)}
.hy-share-media--grid .hy-share-media-frame{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:5px;
}
.hy-share-media--grid[data-count="2"] .hy-share-media-frame{height:168px}
.hy-share-media--grid[data-count="3"] .hy-share-media-frame{grid-template-rows:116px 92px}
.hy-share-media--grid[data-count="3"] .hy-share-img:first-child{grid-column:1 / -1}
.hy-share-media--grid[data-count="4"] .hy-share-media-frame{grid-template-rows:98px 98px}
.hy-share-media--gallery.hy-share-media--grid .hy-share-media-frame{height:100%;grid-template-rows:1fr}
.hy-share-media--gallery.hy-share-media--grid[data-count="3"] .hy-share-media-frame{grid-template-rows:1.25fr 1fr}
.hy-share-media--gallery.hy-share-media--grid[data-count="4"] .hy-share-media-frame{grid-template-rows:1fr 1fr}
.hy-share-empty{color:var(--share-muted);font-size:13px;font-style:italic}
.hy-share-overflow{
  position:absolute;left:0;right:0;bottom:0;
  padding:6px var(--space-sm,12px);
  background:linear-gradient(transparent,color-mix(in srgb,var(--s-err,#dc2626) 88%,transparent) 45%);
  color:#fff;
  font:var(--fw-medium,500) var(--text-2xs,.6875rem)/1.2 var(--font-ui,system-ui,sans-serif);
  text-align:center;
  pointer-events:none;
}
.hy-share-overflow[hidden]{display:none}
.hy-share-picker{position:relative;display:flex}
.hy-share-chip{
  all:unset;box-sizing:border-box;cursor:pointer;
  height:24px;padding:0 7px;
  display:inline-flex;align-items:center;
  border-radius:var(--r-sm,6px);
  font:var(--fw-medium,500) var(--text-2xs,.6875rem)/1 var(--font-ui,system-ui,sans-serif);
  color:var(--muted,#696b75);
  transition:background-color var(--motion-fast,100ms),color var(--motion-fast,100ms);
}
.hy-share-chip:hover,.hy-share-chip[aria-expanded="true"]{color:var(--fg,#17181b);background:var(--btn-bg-hov,rgba(23,24,27,.1))}
.hy-share-chip:focus-visible{outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);outline-offset:1px}
.hy-share-menu{
  position:absolute;top:29px;right:0;z-index:20;
  min-width:96px;padding:var(--space-xxs,4px);
  border-radius:var(--r-md,8px);
  background:var(--bg,#fff);
  border:var(--bd-w,1px) solid var(--float-bd,rgba(23,24,27,.14));
  box-shadow:var(--float-shadow,0 5px 14px rgba(15,15,25,.12));
  display:flex;flex-direction:column;gap:2px;
}
.hy-share-menu[hidden]{display:none}
.hy-share-opt{
  all:unset;box-sizing:border-box;cursor:pointer;
  padding:5px var(--space-xs,8px);border-radius:var(--r-sm,6px);
  font:var(--fw-regular,400) var(--text-xs,.75rem)/1.2 var(--font-ui,system-ui,sans-serif);
  color:var(--fg,#17181b);
  display:flex;align-items:center;justify-content:space-between;gap:var(--space-xs,8px);
}
.hy-share-opt:hover{background:var(--btn-bg-hov,rgba(23,24,27,.08))}
.hy-share-opt:focus-visible{outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);outline-offset:1px}
.hy-share-opt[aria-selected="true"]{font-weight:var(--fw-semibold,600);background:var(--btn-bg,rgba(23,24,27,.06))}
`;

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem(PREF_STORE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        theme: getShareTheme(raw.theme).id,
        ratio: normShareRatio(raw.ratio),
      };
    }
  } catch (_) {}
  return { theme: 'light', ratio: '3:4' };
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREF_STORE_KEY, JSON.stringify({ theme: prefs.theme, ratio: prefs.ratio }));
  } catch (_) {}
}

function createBrandFooter() {
  const wrap = document.createElement('span');
  wrap.className = 'hy-share-brand';
  const img = document.createElement('img');
  img.src = hyloLogo;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.className = 'hy-share-brand-logo';
  const name = document.createElement('span');
  name.className = 'hy-share-brand-name';
  name.textContent = 'HYLO';
  wrap.append(img, name);
  return wrap;
}

function defaultResolveImageSrc(src, wiki) {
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

function pickMediaMode(slide, blockIndex, ratio) {
  const block = slide.blocks[blockIndex];
  const count = block.items.length;
  const others = slide.blocks.filter((_, i) => i !== blockIndex);
  const hasEmbed = others.some((b) => b.type === 'embed');
  const hasList = others.some((b) => b.type === 'list');
  const textLen = others.reduce((n, b) => n + (b.text ? b.text.length : 0), 0);
  const isGallery = ratio !== 'auto' && !hasEmbed && !hasList && others.length <= 1 && textLen <= 60;
  if (count > 1) return isGallery ? 'gallery-grid' : 'grid';
  if (isGallery) return 'gallery';
  if (blockIndex === 0 && others.length > 0 && slide.layout !== 'cover') return 'hero';
  return 'inline';
}

function buildMediaBlock(slide, blockIndex, ratio, resolveImg, onLoad) {
  const block = slide.blocks[blockIndex];
  const items = block.items.slice(0, 4);
  const mode = pickMediaMode(slide, blockIndex, ratio);
  const fig = document.createElement('figure');
  fig.className = 'hy-share-media';
  if (mode === 'hero') fig.classList.add('hy-share-media--hero');
  else if (mode === 'gallery') fig.classList.add('hy-share-media--gallery');
  else if (mode === 'grid') fig.classList.add('hy-share-media--grid');
  else if (mode === 'gallery-grid') fig.classList.add('hy-share-media--gallery', 'hy-share-media--grid');
  else fig.classList.add('hy-share-media--inline');
  fig.dataset.count = String(items.length);

  const frame = document.createElement('div');
  frame.className = 'hy-share-media-frame';
  for (const item of items) {
    const img = document.createElement('img');
    img.className = 'hy-share-img';
    img.src = resolveImg(item.src, item.wiki);
    img.alt = item.alt || '';
    img.addEventListener('load', onLoad, { once: true });
    frame.appendChild(img);
  }
  fig.appendChild(frame);

  if (items.length === 1 && items[0].alt) {
    const cap = document.createElement('figcaption');
    cap.className = 'hy-share-caption';
    cap.textContent = items[0].alt;
    fig.appendChild(cap);
  }
  return fig;
}

function appendInline(parent, text) {
  const lines = String(text || '').split('\n');
  lines.forEach((line, idx) => {
    if (idx > 0) parent.appendChild(document.createElement('br'));
    appendTokens(parent, tokenizeInline(line));
  });
}

function appendTokens(parent, tokens) {
  for (const tok of tokens) {
    if (tok.type === 'text') {
      parent.appendChild(document.createTextNode(tok.text));
    } else if (tok.type === 'code') {
      const code = document.createElement('code');
      code.textContent = tok.text;
      parent.appendChild(code);
    } else {
      const el = document.createElement(tok.type);
      appendTokens(el, tok.children || []);
      parent.appendChild(el);
    }
  }
}

function buildToolbar({ host, getPrefs, onSelect, onDownload }) {
  let openMenu = null;
  let savedTimer = 0;

  const closeMenu = () => {
    if (!openMenu) return;
    openMenu.menu.hidden = true;
    openMenu.btn.setAttribute('aria-expanded', 'false');
    openMenu = null;
  };

  const makePicker = (kind, getItems) => {
    const holder = document.createElement('div');
    holder.className = 'hy-share-picker';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hy-share-chip';
    btn.setAttribute('aria-expanded', 'false');
    const menu = document.createElement('div');
    menu.className = 'hy-share-menu';
    menu.hidden = true;

    const populate = () => {
      const cur = getPrefs()[kind];
      menu.replaceChildren();
      for (const item of getItems()) {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'hy-share-opt';
        opt.setAttribute('aria-selected', String(item.value === cur));
        opt.textContent = item.label;
        opt.addEventListener('mousedown', (e) => e.preventDefault());
        opt.addEventListener('click', (e) => {
          e.stopPropagation();
          closeMenu();
          if (item.value !== cur) onSelect(kind, item.value);
        });
        menu.appendChild(opt);
      }
    };

    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const wasOpen = openMenu && openMenu.menu === menu;
      closeMenu();
      if (!wasOpen) {
        populate();
        menu.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        openMenu = { btn, menu };
      }
    });

    holder.append(btn, menu);
    return { holder, btn };
  };

  const themePicker = makePicker('theme', () => listShareThemes().map((t) => ({ value: t.id, label: t.label })));
  const ratioPicker = makePicker('ratio', () => SHARE_RATIOS.map((r) => ({ value: r, label: r })));
  const controls = document.createElement('div');
  controls.className = 'hy-share-controls';
  controls.append(themePicker.holder, ratioPicker.holder);

  if (onDownload && canSaveShareImage()) {
    const downloadBtn = iconButton('arrow-down', 'Save image', async (e) => {
      e.stopPropagation();
      closeMenu();
      if (downloadBtn.disabled) return;
      downloadBtn.disabled = true;
      try {
        await onDownload();
        clearTimeout(savedTimer);
        downloadBtn.replaceChildren(lineIconNode('check'));
        savedTimer = setTimeout(() => {
          downloadBtn.replaceChildren(lineIconNode('arrow-down'));
        }, 1500);
      } finally {
        downloadBtn.disabled = false;
      }
    });
    controls.append(downloadBtn);
  }

  if (host) host.replaceChildren(controls);

  const onDocClick = (e) => {
    if (openMenu && (!host || !host.contains(e.target))) closeMenu();
  };
  const onDocKey = (e) => {
    if (openMenu && e.key === 'Escape') {
      e.stopPropagation();
      const trigger = openMenu.btn;
      closeMenu();
      trigger.focus();
    }
  };
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onDocKey, true);

  return {
    sync(prefs) {
      const t = getShareTheme(prefs.theme);
      themePicker.btn.textContent = t ? t.label : prefs.theme;
      ratioPicker.btn.textContent = prefs.ratio;
    },
    destroy() {
      clearTimeout(savedTimer);
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onDocKey, true);
      controls.remove();
    },
  };
}

export function mount(el, markdown, ctx = {}) {
  injectStyle(STYLE_ID, CSS);
  ensureShareThemeStyles();

  const view = document.createElement('div');
  view.className = 'hy-share-view';
  let dock = ctx.dock === 'right' ? 'right' : 'bottom';
  view.dataset.dock = dock;

  const stage = document.createElement('div');
  stage.className = 'hy-share-stage';
  const track = document.createElement('div');
  track.className = 'hy-share-track';
  stage.appendChild(track);

  view.append(stage);
  el.replaceChildren(view);

  let currentMd = String(markdown || '');
  let prefs = loadPrefs();
  let embeds = [];
  let slideRefs = [];
  let cleanups = [];
  let rafId = 0;

  const resolveImg = (src, wiki) => {
    if (wiki && ctx.resolveImageSrc) return ctx.resolveImageSrc(src);
    if (!wiki && ctx.resolveMarkdownImageSrc) return ctx.resolveMarkdownImageSrc(src);
    return defaultResolveImageSrc(src, wiki);
  };

  const fixedLogicalHeight = (ratio, logicalW) => {
    if (ratio === '3:4') return Math.round((logicalW * 4) / 3);
    if (ratio === '1:1') return logicalW;
    if (ratio === '16:9') return Math.round((logicalW * 9) / 16);
    return 0;
  };

  const applyScale = () => {
    const ratio = prefs.ratio;
    const isAuto = ratio === 'auto';
    const isLandscape = ratio === '16:9';
    const isMulti = slideRefs.length > 1;
    const logicalW = isLandscape ? 560 : 396;
    const availW = Math.max(180, (stage.clientWidth || logicalW) - 32);
    const availH = Math.max(160, (stage.clientHeight || 300) - 32);
    const fixedH = fixedLogicalHeight(ratio, logicalW);

    let targetW;
    if (dock === 'right') {
      targetW = Math.min(logicalW, availW);
    } else {
      const widthCap = isMulti
        ? (isLandscape ? Math.min(360, availW * 0.78) : Math.min(260, availW * 0.68))
        : (isLandscape ? Math.min(440, availW) : Math.min(300, availW));
      targetW = widthCap;
      if (fixedH > 0) {
        const heightFitW = Math.floor((availH / fixedH) * logicalW);
        targetW = Math.min(targetW, Math.max(160, heightFitW));
      }
    }

    const scale = Math.min(1, targetW / logicalW);
    const tf = scale < 1 ? `scale(${scale})` : '';
    const slotW = `${Math.round(logicalW * scale)}px`;

    for (const s of slideRefs) {
      const logicalH = fixedH || s.canvas.offsetHeight || 528;
      const slotH = `${Math.round(logicalH * scale)}px`;
      if (s.lastTf !== tf) {
        s.canvas.style.transform = tf;
        s.lastTf = tf;
      }
      if (s.lastW !== slotW) {
        s.slot.style.width = slotW;
        s.lastW = slotW;
      }
      if (s.lastH !== slotH) {
        s.slot.style.height = slotH;
        s.lastH = slotH;
      }
      const hideOver = isAuto || !(s.body.scrollHeight > s.body.clientHeight + 2 || s.surface.scrollHeight > s.surface.clientHeight + 2);
      if (s.overflowBadge.hidden !== hideOver) s.overflowBadge.hidden = hideOver;
    }
  };

  const syncLayout = () => {
    rafId = 0;
    applyScale();
  };

  const scheduleLayout = () => {
    if (!rafId) rafId = requestAnimationFrame(syncLayout);
  };

  const ro = new ResizeObserver(scheduleLayout);
  const mo = new MutationObserver(scheduleLayout);
  const stageRo = new ResizeObserver(scheduleLayout);
  stageRo.observe(stage);

  const controls = buildToolbar({
    host: ctx.actionsEl || null,
    getPrefs: () => prefs,
    onSelect: (key, value) => {
      prefs = { ...prefs, [key]: value };
      savePrefs(prefs);
      render(currentMd);
    },
    onDownload: () => saveShareCardImages(slideRefs.map((s) => s.canvas)),
  });

  const cleanupSlides = () => {
    ro.disconnect();
    mo.disconnect();
    for (const h of embeds) h.destroy();
    embeds = [];
    for (const fn of cleanups) fn();
    cleanups = [];
    slideRefs = [];
  };

  const appendBlock = (body, slide, block, blockIndex) => {
    if (block.type === 'embed') {
      const box = document.createElement('div');
      box.className = 'hy-share-embed';
      body.appendChild(box);
      embeds.push(mountEmbed(box, block.urls.join('\n'), {}));
    } else if (block.type === 'media') {
      body.appendChild(buildMediaBlock(slide, blockIndex, prefs.ratio, resolveImg, scheduleLayout));
    } else if (block.type === 'heading') {
      const h = document.createElement(`h${block.level}`);
      h.className = `hy-share-h${block.level}`;
      appendInline(h, block.text);
      body.appendChild(h);
    } else if (block.type === 'blockquote') {
      const bq = document.createElement('blockquote');
      bq.className = 'hy-share-quote';
      appendInline(bq, block.text);
      body.appendChild(bq);
    } else if (block.type === 'code') {
      const pre = document.createElement('pre');
      pre.className = 'hy-share-code';
      const code = document.createElement('code');
      code.textContent = block.text;
      pre.appendChild(code);
      body.appendChild(pre);
    } else if (block.type === 'paragraph') {
      const p = document.createElement('p');
      appendInline(p, block.text);
      body.appendChild(p);
    } else if (block.type === 'list') {
      const list = document.createElement(block.ordered ? 'ol' : 'ul');
      if (block.ordered && block.start > 1) list.start = block.start;
      const hasTasks = !block.ordered && block.items.some((it) => it.checked !== null);
      if (hasTasks) list.className = 'hy-share-tasks';
      for (const item of block.items) {
        const li = document.createElement('li');
        if (item.checked !== null) {
          const box = document.createElement('span');
          box.className = 'hy-share-task-box';
          box.textContent = item.checked ? '☑' : '☐';
          li.appendChild(box);
          const span = document.createElement('span');
          if (item.checked) span.className = 'hy-share-task-done';
          appendInline(span, item.text);
          li.appendChild(span);
        } else {
          appendInline(li, item.text);
        }
        list.appendChild(li);
      }
      body.appendChild(list);
    }
  };

  const buildSlide = (slide, index, total, theme) => {
    const canvas = document.createElement('div');
    canvas.className = 'hy-share-canvas';
    canvas.dataset.theme = theme.id;
    canvas.dataset.ratio = prefs.ratio;
    canvas.dataset.layout = slide.layout;
    canvas.dataset.scheme = theme.scheme;

    const frame = document.createElement('div');
    frame.className = 'hy-share-frame';
    const surface = document.createElement('div');
    surface.className = 'hy-share-surface';
    const body = document.createElement('main');
    body.className = 'hy-share-body';
    const foot = document.createElement('footer');
    foot.className = 'hy-share-foot';
    const overflowBadge = document.createElement('div');
    overflowBadge.className = 'hy-share-overflow';
    overflowBadge.textContent = '内容超出画布，可用 --- 手动分页';
    overflowBadge.hidden = true;

    foot.appendChild(createBrandFooter());
    if (total > 1) {
      const page = document.createElement('span');
      page.className = 'hy-share-page';
      page.textContent = `${index + 1} / ${total}`;
      foot.appendChild(page);
    }

    if (!slide.blocks.length) {
      const empty = document.createElement('div');
      empty.className = 'hy-share-empty';
      empty.textContent = '写下要分享的内容…';
      body.appendChild(empty);
    }

    slide.blocks.forEach((block, blockIndex) => {
      appendBlock(body, slide, block, blockIndex);
    });

    const slot = document.createElement('div');
    slot.className = 'hy-share-slot';
    surface.append(body, foot);
    frame.appendChild(surface);
    canvas.append(frame, overflowBadge);
    slot.appendChild(canvas);

    if (prefs.ratio === 'auto') ro.observe(canvas);
    ro.observe(surface);
    mo.observe(body, { childList: true, subtree: true });

    if (typeof theme.decorate === 'function') {
      const done = theme.decorate(canvas, prefs);
      if (typeof done === 'function') cleanups.push(done);
    }

    slideRefs.push({ slot, canvas, surface, body, overflowBadge, lastTf: null, lastW: '', lastH: '' });
    return slot;
  };

  const render = (md) => {
    currentMd = String(md || '');
    cleanupSlides();

    const parsed = parseShareDocument(currentMd, { ratio: prefs.ratio });
    const theme = getShareTheme(prefs.theme);
    const total = parsed.slides.length;

    view.dataset.ratio = prefs.ratio;
    view.dataset.multi = total > 1 ? 'true' : 'false';

    track.replaceChildren();
    parsed.slides.forEach((slide, idx) => {
      track.appendChild(buildSlide(slide, idx, total, theme));
    });

    controls.sync(prefs);
    applyScale();
    scheduleLayout();
  };

  render(currentMd);

  return {
    update(nextMd) {
      render(nextMd);
    },
    setDock(nextDock) {
      dock = nextDock === 'right' ? 'right' : 'bottom';
      view.dataset.dock = dock;
      scheduleLayout();
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      stageRo.disconnect();
      controls.destroy();
      cleanupSlides();
    },
  };
}

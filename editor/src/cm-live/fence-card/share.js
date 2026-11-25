// Renderer for ```share fenced cards: single-image shareable cards with extensible themes,
// fixed or auto aspect ratios, overflow detection, and inline URL embeds.
import { injectStyle } from './fields.js';
import { mount as mountEmbed } from './embed.js';
import { iconButton } from './shell.js';
import { lineIconNode } from '../../line-icons.js';
import { parseShare, tokenizeInline, updateShareHeader, SHARE_RATIOS } from './share-parse.js';
import { ensureShareThemeStyles, getShareTheme, listShareThemes } from './share-themes.js';
import { saveShareCardImages, canSaveShareImage } from './share-export.js';
import hyloLogo from '../../../../desktop-tauri/ui/logo.png';

const STYLE_ID = 'hy-share-style';

const CSS = `
.hy-card-slot>.hy-card-share{background:transparent;overflow:visible}
.hy-card-slot>.hy-card-share>.hy-card-body{height:auto}
.hy-share-stage{display:flex;justify-content:center;align-items:center;padding:8px 0;position:relative}
.hy-share-stage[data-mode="preview"]{height:100%;padding:16px;box-sizing:border-box;overflow:auto;align-items:flex-start}
.hy-share-stage[data-mode="full"]{height:100%;padding:28px;box-sizing:border-box;overflow:auto}
.hy-share-wrap{position:relative;width:100%;max-width:260px}
.hy-share-wrap[data-ratio="16:9"]{max-width:380px}
.hy-share-wrap[data-multi="true"]{max-width:100%}
.hy-share-stage[data-mode="full"] .hy-share-wrap{max-width:396px}
.hy-share-stage[data-mode="full"] .hy-share-wrap[data-ratio="16:9"]{max-width:560px}
.hy-share-stage[data-mode="full"] .hy-share-wrap[data-multi="true"]{max-width:100%}
.hy-share-track{display:flex;justify-content:center}
.hy-share-wrap[data-multi="true"] .hy-share-track{
  justify-content:flex-start;
  gap:12px;
  overflow-x:auto;
  overflow-y:hidden;
  overscroll-behavior-x:contain;
  padding:2px 2px 10px;
  -webkit-overflow-scrolling:touch;
  scrollbar-width:thin;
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
  --share-size:15px;
  --share-leading:1.62;
  /* Re-bind embedded component tokens so .hy-embed inherits the card's own theme. */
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
.hy-share-stage[data-mode="full"] .hy-share-slot{box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12)),var(--float-shadow-lg,0 14px 34px rgba(15,15,25,.16))}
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
.hy-share-head{
  flex:none;
  margin-bottom:10px;
  font-family:var(--share-font-meta);
  font-size:11.5px;
  font-weight:500;
  line-height:1.35;
  color:var(--share-muted);
}
.hy-share-body{
  flex:1;min-height:0;
  display:flex;flex-direction:column;
  gap:10px;
  color:var(--share-body);
  word-break:break-word;
}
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
  gap:14px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body::before{
  content:"“";
  display:block;
  font-family:Georgia,"Songti SC",serif;
  font-size:48px;
  line-height:0.8;
  color:var(--share-accent);
  opacity:0.45;
  margin-bottom:-4px;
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
.hy-share-foot[hidden]{display:none}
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
/* Body typography */
.hy-share-body p{margin:0}
.hy-share-body strong{color:var(--share-fg);font-weight:600}
.hy-share-body mark{background:var(--share-mark-bg);color:inherit;padding:0.05em 0;border-radius:var(--r-xs,4px)}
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
.hy-share-body ul,.hy-share-body ol{margin:0;padding-left:1.25em;display:flex;flex-direction:column;gap:4px}
.hy-share-body li{margin:0}
.hy-share-embed{width:100%;min-width:0}
.hy-share-embed .hy-embed{border-radius:var(--r-md,10px)}
.hy-share-embed a.hy-embed,.hy-share-embed a.hy-embed:hover{color:var(--share-fg);text-decoration:none}
/* Editorial image layouts: hero bleed, gallery fill, inline figure, and bento collage grid */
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
/* 1. Top hero full-bleed banner */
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
/* 2. Gallery / print card when image is the main visual focus */
.hy-share-media--gallery{flex:1;min-height:180px}
.hy-share-media--gallery .hy-share-media-frame{flex:1;min-height:0;height:100%}
.hy-share-media--gallery .hy-share-img{border-radius:var(--r-lg,10px)}
/* 3. Inline editorial figure inside text-rich cards */
.hy-share-media--inline .hy-share-media-frame{aspect-ratio:16/10;max-height:182px}
.hy-share-media--inline .hy-share-img{border-radius:var(--r-lg,10px)}
/* 4. Bento collage grid for 2–4 consecutive images */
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
/* Preview-only overflow hint (hidden during image export) */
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
/* Unified toolbar anchored to the card's own top-right corner */
.hy-card-share .hy-card-bar{
  align-items:center;
  gap:2px;
  padding:3px;
  border-radius:var(--r-md,8px);
  background:var(--bg,#fff);
  border:var(--bd-w,1px) solid var(--float-bd,rgba(23,24,27,.14));
  box-shadow:var(--float-shadow,0 5px 14px rgba(15,15,25,.12));
}
.hy-card-share .hy-card-bar.is-open{opacity:1}
.hy-card-share .hy-card-bar .hy-btn:not(:hover){background:transparent}
.hy-share-sep{width:1px;height:14px;margin:0 2px;background:var(--line-hair,rgba(23,24,27,.12));flex:none}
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
  position:absolute;top:29px;right:0;z-index:10;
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

function resolveShareImageSrc(src, wiki) {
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

// Decides which editorial image layout fits a slide automatically:
// - gallery: slide is purely images, or images + a brief caption/title (<= 60 chars)
// - hero: single image at the very top (no kicker) followed by text/embed
// - grid: 2–4 consecutive images arranged as a bento collage
// - inline: single figure inside text-rich content
function pickMediaMode(slide, blockIndex, meta) {
  const block = slide.blocks[blockIndex];
  const count = block.items.length;
  const others = slide.blocks.filter((_, i) => i !== blockIndex);
  const hasEmbed = others.some((b) => b.type === 'embed');
  const hasList = others.some((b) => b.type === 'list');
  const textLen = others.reduce((n, b) => n + (b.text ? b.text.length : 0), 0);
  const isGallery = meta.ratio !== 'auto' && !hasEmbed && !hasList && others.length <= 1 && textLen <= 60;
  if (count > 1) return isGallery ? 'gallery-grid' : 'grid';
  if (isGallery) return 'gallery';
  if (blockIndex === 0 && !meta.kicker && others.length > 0 && meta.layout !== 'cover') return 'hero';
  return 'inline';
}

function buildMediaBlock(slide, blockIndex, meta, onLoad) {
  const block = slide.blocks[blockIndex];
  const items = block.items.slice(0, 4);
  const mode = pickMediaMode(slide, blockIndex, meta);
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
    img.src = resolveShareImageSrc(item.src, item.wiki);
    img.alt = item.alt || '';
    img.addEventListener('load', onLoad, { once: true });
    frame.appendChild(img);
  }
  fig.appendChild(frame);

  // Single image caption when explicit alt text is provided (not bare filename).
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
    } else {
      const el = document.createElement(tok.type);
      appendTokens(el, tok.children || []);
      parent.appendChild(el);
    }
  }
}

function buildControls({ bar, getMeta, onSelect, onDownload }) {
  let openMenu = null;
  let savedTimer = 0;

  const closeMenu = () => {
    if (!openMenu) return;
    openMenu.menu.hidden = true;
    openMenu.btn.setAttribute('aria-expanded', 'false');
    openMenu = null;
    if (bar) bar.classList.remove('is-open');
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
      const cur = getMeta()[kind];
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
        if (bar) bar.classList.add('is-open');
      }
    });

    holder.append(btn, menu);
    return { holder, btn };
  };

  const themePicker = makePicker('theme', () => listShareThemes().map((t) => ({ value: t.id, label: t.label })));
  const ratioPicker = makePicker('ratio', () => SHARE_RATIOS.map((r) => ({ value: r, label: r })));
  const sep = document.createElement('span');
  sep.className = 'hy-share-sep';
  const nodes = [themePicker.holder, ratioPicker.holder, sep];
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
    nodes.push(downloadBtn);
  }
  if (bar) bar.prepend(...nodes);

  const onDocClick = (e) => {
    if (openMenu && (!bar || !bar.contains(e.target))) closeMenu();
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
    sync(meta) {
      const t = getShareTheme(meta.theme);
      themePicker.btn.textContent = t ? t.label : meta.theme;
      ratioPicker.btn.textContent = meta.ratio;
    },
    destroy() {
      clearTimeout(savedTimer);
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onDocKey, true);
      nodes.forEach((n) => n.remove());
    },
  };
}

export function mount(el, source, ctx = {}) {
  injectStyle(STYLE_ID, CSS);
  ensureShareThemeStyles();

  const mode = ctx.mode || 'card';
  const stage = document.createElement('div');
  stage.className = 'hy-share-stage';
  stage.dataset.mode = mode;

  const wrap = document.createElement('div');
  wrap.className = 'hy-share-wrap';
  const track = document.createElement('div');
  track.className = 'hy-share-track';
  wrap.appendChild(track);
  if (ctx.bar && mode !== 'full') wrap.appendChild(ctx.bar);
  stage.appendChild(wrap);
  el.replaceChildren(stage);

  let currentSource = source;
  let currentMeta = null;
  let localOverride = {};
  let embeds = [];
  let slideRefs = [];
  let cleanups = [];
  let rafId = 0;

  const fixedLogicalHeight = (ratio, logicalW) => {
    if (ratio === '3:4') return Math.round((logicalW * 4) / 3);
    if (ratio === '1:1') return logicalW;
    if (ratio === '16:9') return Math.round((logicalW * 9) / 16);
    return 0;
  };

  const applyScale = () => {
    const ratio = currentMeta ? currentMeta.ratio : '3:4';
    const isAuto = ratio === 'auto';
    const isLandscape = ratio === '16:9';
    const isMulti = slideRefs.length > 1;
    const logicalW = isLandscape ? 560 : 396;
    const availW = stage.clientWidth || logicalW;
    let targetW;
    if (mode === 'full') {
      targetW = Math.min(logicalW, Math.max(200, availW - 56));
    } else if (isMulti) {
      targetW = isLandscape ? Math.min(340, availW * 0.82) : Math.min(236, availW * 0.72);
    } else {
      targetW = isLandscape ? Math.min(380, availW) : Math.min(260, availW);
    }
    const scale = Math.min(1, targetW / logicalW);
    const fixedH = fixedLogicalHeight(ratio, logicalW);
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
      const hideOver = isAuto || !(s.surface.scrollHeight > s.surface.clientHeight + 2);
      if (s.overflowBadge.hidden !== hideOver) s.overflowBadge.hidden = hideOver;
    }
  };

  const syncLayout = () => {
    rafId = 0;
    applyScale();
  };

  const scheduleOverflow = () => {
    if (!rafId) rafId = requestAnimationFrame(syncLayout);
  };

  const ro = new ResizeObserver(scheduleOverflow);
  const mo = new MutationObserver(scheduleOverflow);
  const stageRo = new ResizeObserver(scheduleOverflow);
  stageRo.observe(stage);

  const controls = buildControls({
    bar: ctx.bar,
    getMeta: () => currentMeta || { theme: 'light', ratio: '3:4' },
    onSelect: (key, value) => {
      if (ctx.onChange) {
        const next = updateShareHeader(currentSource, { [key]: value });
        ctx.onChange(next);
      } else {
        localOverride[key] = value;
        render(currentSource, false);
      }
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

  const buildSlide = (slide, index, total, meta, theme, partial) => {
    const canvas = document.createElement('div');
    canvas.className = 'hy-share-canvas';
    canvas.dataset.theme = theme.id;
    canvas.dataset.ratio = meta.ratio;
    canvas.dataset.layout = meta.layout;
    canvas.dataset.scheme = theme.scheme;

    const frame = document.createElement('div');
    frame.className = 'hy-share-frame';
    const surface = document.createElement('div');
    surface.className = 'hy-share-surface';
    const head = document.createElement('header');
    head.className = 'hy-share-head';
    const body = document.createElement('main');
    body.className = 'hy-share-body';
    const foot = document.createElement('footer');
    foot.className = 'hy-share-foot';
    const overflowBadge = document.createElement('div');
    overflowBadge.className = 'hy-share-overflow';
    overflowBadge.textContent = '内容超出画布，可用 --- 拆分为多张卡片';
    overflowBadge.hidden = true;

    if (meta.kicker) {
      head.textContent = meta.kicker;
      head.hidden = false;
    } else {
      head.hidden = true;
    }

    const hideFoot = meta.footer.toLowerCase() === 'none';
    if (!hideFoot) {
      if (meta.footer) {
        const label = document.createElement('span');
        label.textContent = meta.footer;
        foot.appendChild(label);
      } else {
        foot.appendChild(createBrandFooter());
      }
    }
    if (total > 1) {
      const page = document.createElement('span');
      page.className = 'hy-share-page';
      page.textContent = `${index + 1} / ${total}`;
      foot.appendChild(page);
    }
    foot.hidden = foot.childNodes.length === 0;

    if (!slide.blocks.length) {
      const empty = document.createElement('div');
      empty.className = 'hy-share-empty';
      empty.textContent = '写下要分享的内容…';
      body.appendChild(empty);
    }

    slide.blocks.forEach((block, blockIndex) => {
      if (block.type === 'embed') {
        const box = document.createElement('div');
        box.className = 'hy-share-embed';
        body.appendChild(box);
        embeds.push(mountEmbed(box, block.urls.join('\n'), { partial }));
      } else if (block.type === 'media') {
        body.appendChild(buildMediaBlock(slide, blockIndex, meta, scheduleOverflow));
      } else if (block.type === 'heading') {
        const h = document.createElement(`h${block.level}`);
        h.className = `hy-share-h${block.level}`;
        appendInline(h, block.text);
        body.appendChild(h);
      } else if (block.type === 'paragraph') {
        const p = document.createElement('p');
        appendInline(p, block.text);
        body.appendChild(p);
      } else if (block.type === 'list') {
        const list = document.createElement(block.ordered ? 'ol' : 'ul');
        if (block.ordered && block.start > 1) list.start = block.start;
        for (const item of block.items) {
          const li = document.createElement('li');
          appendInline(li, item);
          list.appendChild(li);
        }
        body.appendChild(list);
      }
    });

    const slot = document.createElement('div');
    slot.className = 'hy-share-slot';
    surface.append(head, body, foot);
    frame.appendChild(surface);
    canvas.append(frame, overflowBadge);
    slot.appendChild(canvas);

    if (meta.ratio === 'auto') ro.observe(canvas);
    ro.observe(surface);
    mo.observe(body, { childList: true, subtree: true });

    if (typeof theme.decorate === 'function') {
      const done = theme.decorate(canvas, meta);
      if (typeof done === 'function') cleanups.push(done);
    }

    slideRefs.push({ slot, canvas, surface, overflowBadge, lastTf: null, lastW: '', lastH: '' });
    return slot;
  };

  const render = (src, partial) => {
    currentSource = src;
    cleanupSlides();

    const parsed = parseShare(src);
    const meta = { ...parsed.meta, ...localOverride };
    currentMeta = meta;
    const theme = getShareTheme(meta.theme);
    const total = parsed.slides.length;

    wrap.dataset.ratio = meta.ratio;
    wrap.dataset.multi = total > 1 ? 'true' : 'false';

    track.replaceChildren();
    parsed.slides.forEach((slide, idx) => {
      track.appendChild(buildSlide(slide, idx, total, meta, theme, partial));
    });

    controls.sync(meta);
    applyScale();
    scheduleOverflow();
  };

  render(source, !!ctx.partial);

  return {
    update(next, opts) {
      localOverride = {};
      render(next, !!(opts && opts.partial));
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      stageRo.disconnect();
      controls.destroy();
      cleanupSlides();
    },
  };
}

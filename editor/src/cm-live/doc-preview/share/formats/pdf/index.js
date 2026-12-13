import { injectStyle } from '../../../../fence-card/fields.js';
import { iconButton } from '../../../../fence-card/shell.js';
import { lineIconNode } from '../../../../../line-icons.js';
import { ensureShareToolbarStyle, createMenuGroup } from '../../toolbar.js';
import {
  resolveAssetsForPdf,
  markUploadedAssets,
  invalidateUploadedAssets,
  suggestPdfFilename,
} from './assets.js';

const STYLE_ID = 'hy-share-pdf-style';
const PREF_STORE_KEY = 'hylo.share.pdf.prefs.v1';

const TEMPLATES = [
  { value: 'clean', label: 'Clean' },
  { value: 'book', label: 'Book' },
  { value: 'technical', label: 'Technical' },
];

const PAGE_SIZES = [
  { value: 'a4', label: 'A4' },
  { value: 'letter', label: 'Letter' },
];

const MARGINS = [
  { value: 'normal', label: 'Normal' },
  { value: 'narrow', label: 'Narrow' },
  { value: 'wide', label: 'Wide' },
];

const CSS = `
.hy-pdf-view{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-pdf-stage{
  flex:1;min-height:0;min-width:0;
  overflow:auto;
  padding:14px 16px 24px;
  box-sizing:border-box;
  display:flex;
  justify-content:flex-start;
  align-items:flex-start;
}
.hy-pdf-track{
  display:flex;
  align-items:center;
  gap:16px;
}
.hy-pdf-view[data-dock="right"] .hy-pdf-track{
  flex-direction:column;
  width:100%;
  margin:0 auto;
  padding-bottom:12px;
}
.hy-pdf-view[data-dock="bottom"] .hy-pdf-track{
  flex-direction:row;
  flex-wrap:nowrap;
  align-items:flex-start;
  margin:auto;
  padding:2px 2px 6px;
}
.hy-pdf-page{
  position:relative;
  flex:none;
  background:#ffffff;
  border-radius:var(--r-md,8px);
  box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12)),0 4px 14px rgba(15,15,25,0.06);
  overflow:hidden;
}
.hy-pdf-view[data-dock="right"] .hy-pdf-page{
  width:min(100%,620px);
}
.hy-pdf-view[data-dock="bottom"] .hy-pdf-page{
  height:min(360px,calc(100% - 12px));
  width:auto;
}
.hy-pdf-page img{
  display:block;
  width:100%;
  height:auto;
}
.hy-pdf-view[data-dock="bottom"] .hy-pdf-page img{
  height:100%;
  width:auto;
}
.hy-pdf-error{
  flex:none;
  padding:6px 12px;
  color:var(--danger,#c93b3b);
  font:400 12px/1.4 var(--font-ui,system-ui,sans-serif);
  border-bottom:1px solid var(--line-edge,rgba(23,24,27,0.12));
}
.hy-pdf-state{
  margin:auto;
  max-width:320px;
  text-align:center;
  color:var(--muted,#696b75);
  font:400 13px/1.6 var(--font-ui,system-ui,sans-serif);
}
.hy-pdf-state.is-error{
  color:var(--danger,#c93b3b);
}
`;

function loadPrefs() {
  const defaults = {
    template: 'clean',
    pageSize: 'a4',
    margin: 'normal',
    headerFooter: true,
    cover: true,
    toc: false,
  };
  try {
    const raw = localStorage.getItem(PREF_STORE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      template: TEMPLATES.some((t) => t.value === parsed.template) ? parsed.template : defaults.template,
      pageSize: PAGE_SIZES.some((p) => p.value === parsed.pageSize) ? parsed.pageSize : defaults.pageSize,
      margin: MARGINS.some((m) => m.value === parsed.margin) ? parsed.margin : defaults.margin,
      headerFooter: typeof parsed.headerFooter === 'boolean' ? parsed.headerFooter : defaults.headerFooter,
      cover: typeof parsed.cover === 'boolean' ? parsed.cover : defaults.cover,
      toc: typeof parsed.toc === 'boolean' ? parsed.toc : defaults.toc,
    };
  } catch (_) {
    return defaults;
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREF_STORE_KEY, JSON.stringify(prefs));
  } catch (_) {}
}

function pdfApi() {
  return typeof window !== 'undefined' && window.hyloDesktop && window.hyloDesktop.pdf
    ? window.hyloDesktop.pdf
    : null;
}

export function mount(el, markdown, ctx = {}) {
  ensureShareToolbarStyle();
  injectStyle(STYLE_ID, CSS);

  const view = document.createElement('div');
  view.className = 'hy-pdf-view';
  view.dataset.dock = ctx.dock === 'right' ? 'right' : 'bottom';
  const errorBar = document.createElement('div');
  errorBar.className = 'hy-pdf-error';
  errorBar.hidden = true;
  const stage = document.createElement('div');
  stage.className = 'hy-pdf-stage';
  const track = document.createElement('div');
  track.className = 'hy-pdf-track';
  stage.appendChild(track);
  view.append(errorBar, stage);
  el.replaceChildren(view);

  let currentMd = String(markdown || '');
  const prefs = loadPrefs();
  let alive = true;
  let renderSeq = 0;
  let debounceTimer = 0;
  let exporting = false;
  let hasPages = false;
  let exportedTimer = 0;
  let pageBlobUrls = [];

  const revokePageUrls = () => {
    for (const url of pageBlobUrls) URL.revokeObjectURL(url);
    pageBlobUrls = [];
  };

  const clearExportError = () => {
    errorBar.hidden = true;
    errorBar.textContent = '';
  };

  const showExportError = (msg) => {
    errorBar.textContent = msg;
    errorBar.hidden = false;
  };

  const controls = document.createElement('div');
  controls.className = 'hy-share-controls';
  const menus = createMenuGroup(controls);

  const templatePicker = menus.makePicker({
    title: 'Typography preset',
    getValue: () => prefs.template,
    getItems: () => TEMPLATES,
    onSelect: (val) => {
      if (prefs.template === val) return;
      prefs.template = val;
      savePrefs(prefs);
      syncLabels();
      scheduleRender(true);
    },
  });

  const sizePicker = menus.makePicker({
    title: 'Page size',
    getValue: () => prefs.pageSize,
    getItems: () => PAGE_SIZES,
    onSelect: (val) => {
      if (prefs.pageSize === val) return;
      prefs.pageSize = val;
      savePrefs(prefs);
      syncLabels();
      scheduleRender(true);
    },
  });

  const marginPicker = menus.makePicker({
    title: 'Page margin',
    getValue: () => prefs.margin,
    getItems: () => MARGINS,
    onSelect: (val) => {
      if (prefs.margin === val) return;
      prefs.margin = val;
      savePrefs(prefs);
      syncLabels();
      scheduleRender(true);
    },
  });

  const layoutPicker = menus.makePicker({
    title: 'Layout options',
    getValue: () => '',
    getItems: () => [
      { value: 'headerFooter', label: `${prefs.headerFooter ? '✓ ' : '  '}Page numbers` },
      { value: 'cover', label: `${prefs.cover ? '✓ ' : '  '}Title header` },
      { value: 'toc', label: `${prefs.toc ? '✓ ' : '  '}Table of contents` },
    ],
    onSelect: (key) => {
      if (!(key in prefs)) return;
      prefs[key] = !prefs[key];
      savePrefs(prefs);
      scheduleRender(true);
    },
  });
  layoutPicker.setLabel('Layout');

  const exportBtn = iconButton('arrow-down', 'Export PDF', async (e) => {
    e.stopPropagation();
    const api = pdfApi();
    if (!api || exporting || !hasPages) return;
    exporting = true;
    clearExportError();
    syncExportBtn();
    try {
      const filename = suggestPdfFilename(currentMd);
      let { req, newlyUploaded } = await buildRequest();
      if (!alive) return;
      let res = await api.export(req, filename);
      if (res && Array.isArray(res.cacheMisses) && res.cacheMisses.length) {
        invalidateUploadedAssets(res.cacheMisses);
        ({ req, newlyUploaded } = await buildRequest());
        if (!alive) return;
        res = await api.export(req, filename);
      }
      if (newlyUploaded.length) {
        const missed = new Set(Array.isArray(res && res.cacheMisses) ? res.cacheMisses : []);
        markUploadedAssets(newlyUploaded.filter((u) => !missed.has(u)));
      }
      const savedPath = typeof res === 'string' ? res : res && res.path;
      if (!alive || !savedPath) return;
      clearTimeout(exportedTimer);
      exportBtn.replaceChildren(lineIconNode('check'));
      exportedTimer = setTimeout(() => {
        if (alive) exportBtn.replaceChildren(lineIconNode('arrow-down'));
      }, 1500);
    } catch (err) {
      if (alive) {
        const msg = `Export failed: ${err && err.message ? err.message : String(err)}`;
        if (hasPages) showExportError(msg);
        else showState(msg, true);
      }
    } finally {
      exporting = false;
      if (alive) syncExportBtn();
    }
  });

  controls.append(
    templatePicker.holder,
    sizePicker.holder,
    marginPicker.holder,
    layoutPicker.holder,
    exportBtn,
  );
  if (ctx.actionsEl) ctx.actionsEl.replaceChildren(controls);

  const syncLabels = () => {
    const t = TEMPLATES.find((x) => x.value === prefs.template);
    const p = PAGE_SIZES.find((x) => x.value === prefs.pageSize);
    const m = MARGINS.find((x) => x.value === prefs.margin);
    templatePicker.setLabel(t ? t.label : prefs.template);
    sizePicker.setLabel(p ? p.label : prefs.pageSize);
    marginPicker.setLabel(m ? m.label : prefs.margin);
  };

  const syncExportBtn = () => {
    exportBtn.disabled = exporting || !hasPages || !pdfApi();
  };

  const showState = (msg, isError = false) => {
    revokePageUrls();
    const div = document.createElement('div');
    div.className = isError ? 'hy-pdf-state is-error' : 'hy-pdf-state';
    div.textContent = msg;
    track.replaceChildren(div);
  };

  const buildRequest = async () => {
    const { assets, assetKeys, embeds, newlyUploaded } = await resolveAssetsForPdf(currentMd, {
      resolveImageSrc: ctx.resolveImageSrc,
      resolveMarkdownImageSrc: ctx.resolveMarkdownImageSrc,
    });
    return {
      newlyUploaded,
      req: {
        markdown: currentMd,
        title: null,
        options: {
          template: prefs.template,
          pageSize: prefs.pageSize,
          margin: prefs.margin,
          headerFooter: prefs.headerFooter,
          cover: prefs.cover,
          toc: prefs.toc,
        },
        assets,
        assetKeys,
        embeds,
      },
    };
  };

  const renderNow = async (retrying = false) => {
    clearExportError();
    const api = pdfApi();
    if (!api) {
      hasPages = false;
      syncExportBtn();
      showState('PDF export is available in the Hylo desktop app.');
      return;
    }
    if (!currentMd.trim()) {
      hasPages = false;
      syncExportBtn();
      showState('Write something to preview PDF pages…');
      return;
    }

    const seq = ++renderSeq;
    stage.setAttribute('aria-busy', 'true');
    if (!hasPages) showState('Typesetting PDF…');

    try {
      const { req, newlyUploaded } = await buildRequest();
      if (!alive || seq !== renderSeq) return;
      const res = await api.preview(req);
      if (!alive || seq !== renderSeq || (res && res.superseded)) return;
      const misses = Array.isArray(res && res.cacheMisses) ? res.cacheMisses : [];
      if (newlyUploaded.length) {
        const missed = new Set(misses);
        markUploadedAssets(newlyUploaded.filter((u) => !missed.has(u)));
      }
      // If Rust evicted an image from its bounded cache, re-upload once seamlessly.
      if (!retrying && misses.length) {
        invalidateUploadedAssets(misses);
        renderNow(true);
        return;
      }
      stage.setAttribute('aria-busy', 'false');
      const pages = Array.isArray(res && res.pages) ? res.pages : [];
      if (!pages.length) {
        hasPages = false;
        syncExportBtn();
        showState('No pages rendered.');
        return;
      }

      revokePageUrls();
      const frag = document.createDocumentFragment();
      pages.forEach((svgMarkup, idx) => {
        const card = document.createElement('div');
        card.className = 'hy-pdf-page';
        const url = URL.createObjectURL(new Blob([svgMarkup], { type: 'image/svg+xml' }));
        pageBlobUrls.push(url);
        const img = document.createElement('img');
        img.src = url;
        img.alt = `Page ${idx + 1}`;
        img.draggable = false;
        card.appendChild(img);
        frag.appendChild(card);
      });
      track.replaceChildren(frag);
      hasPages = true;
      syncExportBtn();
    } catch (err) {
      if (!alive || seq !== renderSeq) return;
      stage.setAttribute('aria-busy', 'false');
      hasPages = false;
      syncExportBtn();
      showState(`Typesetting failed: ${err && err.message ? err.message : String(err)}`, true);
    }
  };

  const scheduleRender = (immediate = false) => {
    clearTimeout(debounceTimer);
    if (immediate) {
      renderNow();
      return;
    }
    debounceTimer = setTimeout(renderNow, 260);
  };

  syncLabels();
  syncExportBtn();
  scheduleRender(true);

  return {
    update(nextMd) {
      currentMd = String(nextMd || '');
      scheduleRender(false);
    },
    setDock(nextDock) {
      view.dataset.dock = nextDock === 'right' ? 'right' : 'bottom';
    },
    destroy() {
      alive = false;
      ++renderSeq;
      clearTimeout(debounceTimer);
      clearTimeout(exportedTimer);
      revokePageUrls();
      menus.destroy();
      view.remove();
    },
  };
}

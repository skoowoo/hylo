import { injectStyle } from '../../../../fence-card/fields.js';
import { iconButton } from '../../../../fence-card/shell.js';
import { lineIconNode } from '../../../../../line-icons.js';
import { ensureShareToolbarStyle, createMenuGroup } from '../../toolbar.js';
import {
  resolveAssetsForShare,
  markUploadedAssets,
  invalidateUploadedAssets,
  buildCardsExportPrefix,
} from '../../assets.js';
import { resolveCurrentAccentHex } from '../wechat/theme.js';

const STYLE_ID = 'hy-share-cards-style';
const PREF_STORE_KEY = 'hylo.share.prefs.v1';

const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const RATIOS = [
  { value: '3:4', label: '3:4' },
  { value: '1:1', label: '1:1' },
  { value: '16:9', label: '16:9' },
  { value: 'auto', label: 'auto' },
];

const CSS = `
.hy-cards-view{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-cards-stage{
  flex:1;min-height:0;min-width:0;
  overflow:auto;
  padding:12px 16px 20px;
  box-sizing:border-box;
  display:flex;
  justify-content:flex-start;
  align-items:flex-start;
}
.hy-cards-track{
  display:flex;
  align-items:center;
  gap:14px;
}
.hy-cards-view[data-dock="right"] .hy-cards-track{
  flex-direction:column;
  width:100%;
  margin:0 auto;
  gap:16px;
  padding-bottom:12px;
}
.hy-cards-view[data-dock="bottom"] .hy-cards-track{
  flex-direction:row;
  flex-wrap:nowrap;
  align-items:flex-start;
  margin:auto;
  padding:2px 2px 6px;
}
.hy-cards-page{
  position:relative;
  flex:none;
  border-radius:var(--r-lg,12px);
  box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12)),0 4px 14px rgba(15,15,25,0.06);
  overflow:hidden;
}
.hy-cards-view[data-dock="right"] .hy-cards-page{
  width:min(100%,396px);
}
.hy-cards-view[data-dock="right"][data-ratio="16:9"] .hy-cards-page{
  width:min(100%,520px);
}
.hy-cards-view[data-dock="bottom"] .hy-cards-page{
  height:min(340px,calc(100% - 12px));
  width:auto;
}
.hy-cards-view[data-dock="bottom"][data-ratio="auto"] .hy-cards-page{
  height:auto;
  width:min(300px,100%);
}
.hy-cards-page img{
  display:block;
  width:100%;
  height:auto;
}
.hy-cards-view[data-dock="bottom"] .hy-cards-page img{
  height:100%;
  width:auto;
}
.hy-cards-view[data-dock="bottom"][data-ratio="auto"] .hy-cards-page img{
  width:100%;
  height:auto;
}
.hy-cards-state{
  margin:auto;
  max-width:320px;
  text-align:center;
  color:var(--muted,#696b75);
  font:400 13px/1.6 var(--font-ui,system-ui,sans-serif);
}
.hy-cards-state.is-error{
  color:var(--danger,#c93b3b);
}
.hy-cards-error{
  flex:none;
  padding:6px 12px;
  color:var(--danger,#c93b3b);
  font:400 12px/1.4 var(--font-ui,system-ui,sans-serif);
  border-bottom:1px solid var(--line-edge,rgba(23,24,27,0.12));
}
`;

function loadPrefs() {
  const defaults = { theme: 'light', ratio: '3:4' };
  try {
    const raw = JSON.parse(localStorage.getItem(PREF_STORE_KEY) || 'null');
    if (raw && typeof raw === 'object') {
      return {
        theme: THEMES.some((t) => t.value === raw.theme) ? raw.theme : defaults.theme,
        ratio: RATIOS.some((r) => r.value === raw.ratio) ? raw.ratio : defaults.ratio,
      };
    }
  } catch (_) {}
  return defaults;
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREF_STORE_KEY, JSON.stringify({ theme: prefs.theme, ratio: prefs.ratio }));
  } catch (_) {}
}

function cardsApi() {
  return typeof window !== 'undefined' && window.hyloDesktop && window.hyloDesktop.cards
    ? window.hyloDesktop.cards
    : null;
}

export function mount(el, markdown, ctx = {}) {
  ensureShareToolbarStyle();
  injectStyle(STYLE_ID, CSS);

  const view = document.createElement('div');
  view.className = 'hy-cards-view';
  view.dataset.dock = ctx.dock === 'right' ? 'right' : 'bottom';
  const errorBar = document.createElement('div');
  errorBar.className = 'hy-cards-error';
  errorBar.hidden = true;
  const stage = document.createElement('div');
  stage.className = 'hy-cards-stage';
  const track = document.createElement('div');
  track.className = 'hy-cards-track';
  stage.appendChild(track);
  view.append(errorBar, stage);
  el.replaceChildren(view);

  let currentMd = String(markdown || '');
  const prefs = loadPrefs();
  view.dataset.ratio = prefs.ratio;

  let alive = true;
  let renderSeq = 0;
  let debounceTimer = 0;
  let exporting = false;
  let hasPages = false;
  let savedTimer = 0;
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

  const themePicker = menus.makePicker({
    title: 'Card theme',
    getValue: () => prefs.theme,
    getItems: () => THEMES,
    onSelect: (val) => {
      if (prefs.theme === val) return;
      prefs.theme = val;
      savePrefs(prefs);
      syncLabels();
      scheduleRender(true);
    },
  });

  const ratioPicker = menus.makePicker({
    title: 'Card ratio',
    getValue: () => prefs.ratio,
    getItems: () => RATIOS,
    onSelect: (val) => {
      if (prefs.ratio === val) return;
      prefs.ratio = val;
      view.dataset.ratio = val;
      savePrefs(prefs);
      syncLabels();
      scheduleRender(true);
    },
  });

  const exportBtn = iconButton('arrow-down', 'Save image', async (e) => {
    e.stopPropagation();
    menus.closeMenu();
    const api = cardsApi();
    if (!api || exporting || !hasPages) return;
    exporting = true;
    clearExportError();
    syncExportBtn();
    try {
      const prefix = buildCardsExportPrefix();
      let { req, newlyUploaded } = await buildRequest();
      if (!alive) return;
      let res = await api.export(req, prefix);
      if (res && Array.isArray(res.cacheMisses) && res.cacheMisses.length) {
        invalidateUploadedAssets(res.cacheMisses);
        ({ req, newlyUploaded } = await buildRequest());
        if (!alive) return;
        res = await api.export(req, prefix);
      }
      if (newlyUploaded.length) {
        const missed = new Set(Array.isArray(res && res.cacheMisses) ? res.cacheMisses : []);
        markUploadedAssets(newlyUploaded.filter((u) => !missed.has(u)));
      }
      const paths = Array.isArray(res && res.paths) ? res.paths : [];
      if (!alive || !paths.length) return;
      clearTimeout(savedTimer);
      exportBtn.replaceChildren(lineIconNode('check'));
      savedTimer = setTimeout(() => {
        if (alive) exportBtn.replaceChildren(lineIconNode('arrow-down'));
      }, 1500);
    } catch (err) {
      if (alive) {
        const msg = `Save failed: ${err && err.message ? err.message : String(err)}`;
        if (hasPages) showExportError(msg);
        else showState(msg, true);
      }
    } finally {
      exporting = false;
      if (alive) syncExportBtn();
    }
  });

  controls.append(themePicker.holder, ratioPicker.holder, exportBtn);
  if (ctx.actionsEl) ctx.actionsEl.replaceChildren(controls);

  const syncLabels = () => {
    const t = THEMES.find((x) => x.value === prefs.theme);
    themePicker.setLabel(t ? t.label : prefs.theme);
    ratioPicker.setLabel(prefs.ratio);
  };

  const syncExportBtn = () => {
    exportBtn.disabled = exporting || !hasPages || !cardsApi();
  };

  const showState = (msg, isError = false) => {
    revokePageUrls();
    const div = document.createElement('div');
    div.className = isError ? 'hy-cards-state is-error' : 'hy-cards-state';
    div.textContent = msg;
    track.replaceChildren(div);
  };

  const buildRequest = async () => {
    const { assets, assetKeys, embeds, newlyUploaded } = await resolveAssetsForShare(currentMd, {
      resolveImageSrc: ctx.resolveImageSrc,
      resolveMarkdownImageSrc: ctx.resolveMarkdownImageSrc,
      includeBareUrls: true,
    });
    return {
      newlyUploaded,
      req: {
        markdown: currentMd,
        options: {
          theme: prefs.theme,
          ratio: prefs.ratio,
          accent: resolveCurrentAccentHex() || null,
        },
        assets,
        assetKeys,
        embeds,
      },
    };
  };

  const renderNow = async (retrying = false) => {
    clearExportError();
    const api = cardsApi();
    if (!api) {
      hasPages = false;
      syncExportBtn();
      showState('Share cards are available in the Hylo desktop app.');
      return;
    }

    const seq = ++renderSeq;
    stage.setAttribute('aria-busy', 'true');
    if (!hasPages) showState('Rendering cards…');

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
        showState('No cards rendered.');
        return;
      }

      revokePageUrls();
      const frag = document.createDocumentFragment();
      pages.forEach((svgMarkup, idx) => {
        const card = document.createElement('div');
        card.className = 'hy-cards-page';
        const url = URL.createObjectURL(new Blob([svgMarkup], { type: 'image/svg+xml' }));
        pageBlobUrls.push(url);
        const img = document.createElement('img');
        img.src = url;
        img.alt = `Card ${idx + 1}`;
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
      showState(`Rendering failed: ${err && err.message ? err.message : String(err)}`, true);
    }
  };

  const scheduleRender = (immediate = false) => {
    clearTimeout(debounceTimer);
    if (immediate) {
      renderNow();
      return;
    }
    debounceTimer = setTimeout(renderNow, 220);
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
      clearTimeout(savedTimer);
      revokePageUrls();
      menus.destroy();
      view.remove();
    },
  };
}

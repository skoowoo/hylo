import { getShareFormat, listShareFormats } from './registry.js';
import { ensureShareToolbarStyle, createMenuGroup } from './toolbar.js';

const FORMAT_STORE_KEY = 'hylo.share.format.v1';

function loadFormatId() {
  try {
    const raw = localStorage.getItem(FORMAT_STORE_KEY);
    if (raw) {
      const entry = getShareFormat(raw);
      if (entry) return entry.id;
    }
  } catch (_) {}
  return 'cards';
}

function saveFormatId(id) {
  try {
    localStorage.setItem(FORMAT_STORE_KEY, id);
  } catch (_) {}
}

export function mount(el, markdown, ctx = {}) {
  ensureShareToolbarStyle();

  const shell = document.createElement('div');
  shell.className = 'hy-share-shell';
  const body = document.createElement('div');
  body.className = 'hy-share-shell-body';
  shell.appendChild(body);
  el.replaceChildren(shell);

  let currentMd = String(markdown || '');
  let dock = ctx.dock === 'right' ? 'right' : 'bottom';
  let formatId = loadFormatId();
  let formatInst = null;
  let alive = true;
  let loadSeq = 0;

  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'hy-share-toolbar';
  const formatActions = document.createElement('div');
  formatActions.className = 'hy-share-format-actions';

  const menus = createMenuGroup(actionsWrap);
  const formatPicker = menus.makePicker({
    chipClass: 'hy-share-chip--format',
    title: 'Switch share format',
    getValue: () => formatId,
    getItems: () => listShareFormats().map((f) => ({ value: f.id, label: f.label })),
    onSelect: (nextId) => {
      if (nextId === formatId) return;
      formatId = nextId;
      saveFormatId(formatId);
      mountFormat();
    },
  });

  const sep = document.createElement('span');
  sep.className = 'hy-share-sep';
  sep.setAttribute('aria-hidden', 'true');
  actionsWrap.append(formatPicker.holder, sep, formatActions);

  if (ctx.actionsEl) ctx.actionsEl.replaceChildren(actionsWrap);

  const syncFormatLabel = () => {
    const entry = getShareFormat(formatId);
    formatPicker.setLabel(entry ? entry.label : formatId);
  };

  const destroyFormat = () => {
    if (formatInst) {
      formatInst.destroy();
      formatInst = null;
    }
    formatActions.replaceChildren();
    body.replaceChildren();
  };

  const mountFormat = () => {
    const seq = ++loadSeq;
    destroyFormat();
    syncFormatLabel();

    const entry = getShareFormat(formatId);
    if (!entry) return;

    const mountWith = (renderer) => {
      if (!alive || seq !== loadSeq) return;
      formatInst = renderer.mount(body, currentMd, {
        dock,
        actionsEl: formatActions,
        resolveImageSrc: ctx.resolveImageSrc,
        resolveMarkdownImageSrc: ctx.resolveMarkdownImageSrc,
      });
    };

    if (entry.renderer) {
      mountWith(entry.renderer);
    } else {
      entry.load().then(mountWith, () => {});
    }
  };

  mountFormat();

  return {
    update(nextMd) {
      currentMd = String(nextMd || '');
      if (formatInst) formatInst.update(currentMd);
    },
    setDock(nextDock) {
      dock = nextDock === 'right' ? 'right' : 'bottom';
      if (formatInst && formatInst.setDock) formatInst.setDock(dock);
    },
    destroy() {
      alive = false;
      ++loadSeq;
      destroyFormat();
      menus.destroy();
      actionsWrap.remove();
    },
  };
}

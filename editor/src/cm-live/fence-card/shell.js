// Chrome shared by every fence renderer: sizing, toolbar, fullscreen overlay, theme tokens.
import { lineIconNode } from '../../line-icons.js';
import { injectStyle } from './fields.js';

const STYLE_ID = 'hy-card-style';

const CSS = `
.hy-card{position:relative;margin:.6em 0;border-radius:var(--r-lg,12px);background:var(--surface-soft,#f2f2f4);overflow:hidden}
.hy-card .markmap{--markmap-text-color:var(--prose-body,#3e3f46);--markmap-code-bg:var(--btn-bg,rgba(23,24,27,.06));--markmap-code-color:var(--prose-body,#3e3f46);--markmap-a-color:var(--accent-text,#2563eb);--markmap-a-hover-color:var(--accent-hov,#2563eb);--markmap-circle-open-bg:var(--surface-soft,#f2f2f4);--markmap-font:400 var(--text-base,.875rem)/1.4 var(--font-ui,system-ui,sans-serif)}
.hy-card .markmap-link{stroke:var(--muted-soft,#9c9ea7)}
.hy-card .mm-toggle{cursor:pointer;opacity:0;transition:opacity var(--motion-fast,100ms)}
.hy-card .markmap-node:hover>.mm-toggle,.hy-card .markmap-fold>.mm-toggle{opacity:1}
.hy-card .mm-toggle rect{fill:var(--markmap-circle-open-bg);stroke:var(--muted-soft,#9c9ea7);transition:stroke var(--motion-fast,100ms)}
.hy-card .mm-toggle:hover rect{stroke:var(--accent,#5e6ad2)}
.hy-card .mm-toggle path{stroke:var(--muted,#696b75);stroke-width:1.5;stroke-linecap:round}
.hy-card .mm-toggle:hover path{stroke:var(--accent,#5e6ad2)}
.hy-card .mm-toggle text{font:var(--fw-semibold,600) 10px var(--font-ui,system-ui,sans-serif);font-variant-numeric:tabular-nums;text-anchor:middle;dominant-baseline:central;fill:var(--muted,#696b75)}
.hy-card .markmap-fold>.mm-toggle rect{fill:var(--btn-bg-hov,rgba(23,24,27,.1));stroke:none}
.hy-card .markmap-fold>.mm-toggle:hover text{fill:var(--accent-text,#5e6ad2)}
.hy-card .markmap-fold>.mm-toggle path{display:none}
.hy-card .markmap-foreign>div>div{padding:1px 4px;border-radius:var(--r-sm,6px)}
.hy-card .markmap-foreign>div>div:empty{display:none}
.hy-card .mm-text{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;overflow-wrap:anywhere}
.hy-card .markmap-node[data-depth="1"] .markmap-foreign>div>div{padding:6px 14px;background:var(--surface-2,#e5e6ea);color:var(--fg,#17181b);font-weight:var(--fw-semibold,600);font-size:var(--text-md,.9375rem)}
.hy-card .markmap-node[data-depth="2"] .markmap-foreign>div>div{padding:3px 10px;background:var(--btn-bg-hov,rgba(23,24,27,.1));color:var(--fg,#17181b);font-weight:var(--fw-medium,500)}
.hy-card .markmap-node:not([data-depth="1"],[data-depth="2"],[data-depth="3"]) .markmap-foreign>div>div{color:var(--muted,#696b75);font-size:var(--text-sm,.8125rem)}
.hy-card .markmap-foreign code{font:.85em var(--font-mono,ui-monospace,monospace);padding:.1em .35em;border-radius:var(--r-xs,4px)}
.hy-card-body{width:100%}
.hy-card-body>svg{width:100%;height:100%;display:block}
.hy-card-bar{position:absolute;top:8px;right:8px;display:flex;gap:4px;opacity:0;transition:opacity var(--motion-base,160ms);will-change:opacity;z-index:1}
.hy-card:hover .hy-card-bar,.hy-card:focus-within .hy-card-bar{opacity:1}
.hy-btn{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;width:24px;height:24px;color:var(--muted,#696b75);border-radius:var(--r-sm,6px);transition:background-color var(--motion-fast,100ms),color var(--motion-fast,100ms)}
.hy-btn .line-icon{width:14px;height:14px}
.hy-btn:hover{color:var(--fg,#17181b);background:var(--btn-bg-hov,rgba(23,24,27,.1))}
.hy-btn:focus-visible{outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);outline-offset:1px}
.hy-card-bar .hy-btn:not(:hover){background:var(--btn-bg,rgba(23,24,27,.06))}
.hy-card-inline{background:none;overflow:visible;contain:inline-size}
.hy-card-inline .markmap{--markmap-circle-open-bg:var(--bg,#fff)}
.hy-card-inline .hy-card-bar .hy-btn{background:var(--bg,#fff);box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,.16))}
.hy-card-error{padding:12px;font-size:var(--text-xs,.75rem);color:var(--s-err,#dc2626)}
.hy-card-full{position:fixed;inset:0;z-index:800;background:var(--lightbox-overlay-bg,rgba(0,0,0,.4));backdrop-filter:var(--glass-scrim-filter,blur(3px));-webkit-backdrop-filter:var(--glass-scrim-filter,blur(3px));-webkit-app-region:no-drag;transition:opacity var(--motion-base,160ms) ease}
.hy-card-full.hy-card-full-hidden{opacity:0}
.hy-card-full>.hy-card{--full-w:min(1400px,100vw - 4rem);position:absolute;top:2rem;left:round(down,(100vw - var(--full-w))/2,1px);width:var(--full-w);height:calc(100vh - 4rem);margin:0;border-radius:var(--r-xl,16px);background:var(--surface-soft,#f2f2f4);box-shadow:var(--float-shadow-lg,0 14px 34px rgba(15,15,25,.1))}
.hy-card-full .hy-card-body{height:100%!important}
.hy-card-full .hy-card-bar{opacity:1;top:12px;right:12px}
.hy-pip{position:absolute;z-index:20;display:flex;flex-direction:column;min-width:240px;min-height:160px;background:var(--surface-soft,#f2f2f4);border:1px solid var(--float-bd,rgba(23,24,27,.16));border-radius:var(--r-lg,12px);box-shadow:var(--float-shadow,0 5px 14px rgba(15,15,25,.1));overflow:hidden}
.hy-pip-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:var(--space-xs,8px);height:32px;padding:0 4px 0 var(--space-sm,12px);font:var(--fw-medium,500) var(--text-xs,.75rem)/1 var(--font-ui,system-ui,sans-serif);color:var(--muted,#696b75);cursor:grab;user-select:none;touch-action:none}
.hy-pip-head:active{cursor:grabbing}
.hy-pip-sep{flex:none;height:1px;background:var(--line-hair,rgba(23,24,27,.09))}
.hy-pip-grip{position:absolute;right:0;bottom:0;width:16px;height:16px;z-index:2;cursor:nwse-resize;touch-action:none;color:var(--muted-soft,#9c9ea7);background:linear-gradient(135deg,transparent 55%,currentColor 55%,currentColor 62%,transparent 62%,transparent 75%,currentColor 75%,currentColor 82%,transparent 82%);opacity:.7}
.hy-pip-grip:hover{opacity:1}
.hy-pip-body{flex:1;min-height:0;position:relative;overflow:hidden}
.hy-pip .hy-card-slot{height:100%;min-height:0!important}
.hy-pip .hy-card{height:100%;margin:0;border-radius:0!important;background:transparent}
.hy-pip .hy-card-body{height:100%!important}
.hy-pip-folded{height:auto!important;min-height:0}
.hy-pip-folded .hy-pip-body,.hy-pip-folded .hy-pip-sep,.hy-pip-folded .hy-pip-grip{display:none}
`;

export function ensureStyle() {
  injectStyle(STYLE_ID, CSS);
}

export function iconButton(name, title, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'hy-btn';
  b.append(lineIconNode(name));
  b.title = title;
  b.setAttribute('aria-label', title);
  // Keep the editor's selection (and the pip open) while clicking chrome.
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', fn);
  return b;
}

const ZOOM_STEP = 1.25;

function zoomButtons(getInst) {
  const by = (f) => () => { const i = getInst(); if (i && i.zoom) i.zoom(f); };
  return [iconButton('plus', 'Zoom in', by(ZOOM_STEP)), iconButton('minus', 'Zoom out', by(1 / ZOOM_STEP))];
}

const FADE_MS = 160;

// Lightbox-style overlay: scrim click, Esc, focus held on its buttons and restored on close.
// returnFocus(el) lets the host take focus back itself (true if it did).
function openOverlay({ lang, source, renderer, zoomable = true, onChange, onClose, returnFocus }) {
  const prevFocus = document.activeElement;
  const overlay = document.createElement('div');
  overlay.className = 'hy-card-full hy-card-full-hidden';
  const panel = document.createElement('div');
  panel.className = `hy-card hy-card-${lang}`;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', lang);
  const body = document.createElement('div');
  body.className = 'hy-card-body';
  const bar = document.createElement('div');
  bar.className = 'hy-card-bar';
  let inst = null;
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    overlay.classList.add('hy-card-full-hidden');
    setTimeout(() => {
      if (inst) inst.destroy();
      overlay.remove();
    }, FADE_MS);
    if (prevFocus && prevFocus.isConnected && !(returnFocus && returnFocus(prevFocus))) prevFocus.focus({ preventScroll: true });
    onClose();
  };
  const fit = zoomable ? iconButton('fit', 'Fit to view', () => inst && inst.fit && inst.fit()) : null;
  const shut = iconButton('close', 'Close (Esc)', close);
  if (zoomable) bar.append(...zoomButtons(() => inst), fit);
  bar.append(shut);
  panel.append(body, bar);
  overlay.appendChild(panel);

  function onKey(e) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      const buttons = [...bar.querySelectorAll('button:not(:disabled)')];
      if (!buttons.length) return;
      e.preventDefault();
      const idx = buttons.indexOf(document.activeElement);
      const next = buttons[(idx + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length];
      next.focus();
    }
  }
  document.addEventListener('keydown', onKey, true);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  document.body.appendChild(overlay);
  shut.focus({ preventScroll: true });
  // Opacity only: markmap fits against getBoundingClientRect, which a scale-in would skew.
  requestAnimationFrame(() => {
    if (closed) return;
    overlay.classList.remove('hy-card-full-hidden');
    inst = renderer.mount(body, source, {
      mode: 'full',
      bar,
      onChange: onChange ? (next) => {
        onChange(next);
        if (inst) inst.update(next);
      } : undefined,
    });
  });
  return close;
}

// The card's box before anything is drawn in it, already at the size it keeps.
export function cardFrame(lang, minHeight, autosize = false) {
  const root = document.createElement('div');
  root.className = `hy-card hy-card-${lang}`;
  const body = root.appendChild(document.createElement('div'));
  body.className = 'hy-card-body';
  if (autosize) body.style.minHeight = minHeight + 'px';
  else body.style.height = minHeight + 'px';
  return { root, body };
}

// onEdit and returnFocus are supplied by the CM widget only; other hosts have no source to
// jump to and no editor to refocus. mode tells the renderer which view state it may share:
// 'card' | 'pip' | 'full'.
export function mountShell({ into, lang, source, renderer, minHeight, zoomable = true, autosize = false, onEdit, onChange, returnFocus, mode = 'card', partial = false }) {
  ensureStyle();
  const { root, body } = cardFrame(lang, minHeight, autosize);

  let inst = null;
  let current = source;
  let destroyed = false;
  let closeOverlay = null;
  const fail = (e) => {
    if (destroyed) return;
    body.replaceChildren();
    const msg = document.createElement('div');
    msg.className = 'hy-card-error';
    msg.textContent = `${lang}: ${e && e.message ? e.message : e}`;
    body.appendChild(msg);
  };

  const bar = document.createElement('div');
  bar.className = 'hy-card-bar';
  if (zoomable) {
    bar.append(
      ...zoomButtons(() => inst),
      iconButton('fit', 'Fit to view', () => inst && inst.fit && inst.fit()),
    );
  }
  bar.append(
    iconButton('expand', 'Fullscreen', () => {
      if (!closeOverlay) closeOverlay = openOverlay({ lang, source: current, renderer, zoomable, onChange, returnFocus, onClose: () => { closeOverlay = null; } });
    }),
  );
  if (onEdit) bar.append(iconButton('code', 'Edit source', () => onEdit()));
  root.appendChild(bar);
  into.replaceChildren(root);

  // Drawn in the frame the card appears, never while it has no width: a renderer laid out
  // detached (a card parked before it mounted) fits to nothing. A card already in the page
  // mounts now; a detached one when it's laid out with a width.
  const mountNow = () => {
    try {
      if (autosize) body.style.minHeight = '';
      inst = renderer.mount(body, current, { mode, partial, onError: fail, onChange, bar });
    } catch (e) {
      fail(e);
    }
  };
  const ro = new ResizeObserver(() => {
    if (inst || destroyed || !body.clientWidth) return;
    ro.disconnect();
    mountNow();
  });
  if (body.isConnected && body.clientWidth) mountNow();
  else ro.observe(body);

  return {
    update(next, opts) {
      current = next;
      if (inst) inst.update(next, opts);
    },
    destroy() {
      destroyed = true;
      ro.disconnect();
      if (closeOverlay) closeOverlay();
      if (inst) inst.destroy();
    },
  };
}

// Chrome for inline cards: only the Edit button, the body just grows with the content.
// Attached before the renderer mounts, so it lays out at its final size right away.
export function mountInline({ into, lang, source, renderer, onEdit, onChange, mode = 'card', partial = false }) {
  ensureStyle();
  const root = document.createElement('div');
  root.className = `hy-card hy-card-inline hy-card-${lang}`;
  const body = document.createElement('div');
  body.className = 'hy-card-body';
  root.appendChild(body);
  if (onEdit) {
    const bar = document.createElement('div');
    bar.className = 'hy-card-bar';
    bar.append(iconButton('code', 'Edit source', () => onEdit()));
    root.appendChild(bar);
  }
  into.replaceChildren(root);
  let inst = null;
  try {
    inst = renderer.mount(body, source, { mode, partial, onChange });
  } catch (e) {
    const msg = document.createElement('div');
    msg.className = 'hy-card-error';
    msg.textContent = `${lang}: ${e && e.message ? e.message : e}`;
    body.replaceChildren(msg);
  }
  return {
    update(next, opts) {
      if (inst) inst.update(next, opts);
    },
    destroy() {
      if (inst) inst.destroy();
    },
  };
}

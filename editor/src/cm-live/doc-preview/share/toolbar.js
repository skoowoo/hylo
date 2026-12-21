import { injectStyle } from '../../fence-card/fields.js';
import { lineIconNode } from '../../../line-icons.js';

const STYLE_ID = 'hy-share-toolbar-style';

const CSS = `
.hy-share-shell{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-share-shell-body{
  flex:1;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-share-toolbar{
  display:flex;align-items:center;gap:2px;
  width:100%;min-width:0;
}
.hy-share-format-actions{
  flex:1;min-width:0;
  display:flex;align-items:center;gap:2px;
}
.hy-share-controls{
  flex:1;min-width:0;
  display:flex;align-items:center;gap:2px;
}
.hy-share-sep{
  width:1px;height:14px;
  margin:0 4px;
  background:var(--line-hair,rgba(23,24,27,.12));
  flex:none;
}
.hy-share-sep:has(+ .hy-share-format-actions > .hy-share-action-btn:only-child){
  display:none;
}
.hy-share-action-btn{
  all:unset;box-sizing:border-box;cursor:pointer;
  margin-left:auto;flex-shrink:0;
  height:24px;padding:0 9px 0 7px;
  display:inline-flex;align-items:center;gap:5px;
  border-radius:var(--r-sm,6px);
  background:var(--btn-bg,rgba(23,24,27,.06));
  color:var(--fg,#17181b);
  font:var(--fw-medium,500) var(--text-2xs,.6875rem)/1 var(--font-ui,system-ui,sans-serif);
  transition:background-color var(--motion-fast,100ms),color var(--motion-fast,100ms);
}
.hy-share-action-btn:hover:not(:disabled){
  background:var(--btn-bg-hov,rgba(23,24,27,.11));
}
.hy-share-action-btn:disabled{
  cursor:default;
  color:color-mix(in srgb,var(--muted,#696b75) 45%,transparent);
  background:color-mix(in srgb,var(--btn-bg,rgba(23,24,27,.06)) 55%,transparent);
}
.hy-share-action-btn svg{width:12px;height:12px;flex-shrink:0}
.hy-share-action-btn:focus-visible{
  outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);
  outline-offset:1px;
}
.hy-share-picker{position:relative;display:flex}
.hy-share-chip{
  all:unset;box-sizing:border-box;cursor:pointer;
  height:24px;padding:0 6px 0 8px;
  display:inline-flex;align-items:center;gap:4px;
  border-radius:var(--r-sm,6px);
  font:var(--fw-medium,500) var(--text-2xs,.6875rem)/1 var(--font-ui,system-ui,sans-serif);
  color:var(--muted,#696b75);
  transition:background-color var(--motion-fast,100ms),color var(--motion-fast,100ms);
}
.hy-share-chip-caret{
  display:inline-flex;align-items:center;
  font-size:11px;
  color:var(--muted,#696b75);
  opacity:.85;
  transition:transform var(--motion-base,160ms) var(--ease-standard,ease);
}
.hy-share-chip[aria-expanded="true"] .hy-share-chip-caret{
  transform:rotate(180deg);
}
.hy-share-chip:hover,.hy-share-chip[aria-expanded="true"]{
  color:var(--fg,#17181b);
  background:var(--btn-bg-hov,rgba(23,24,27,.1));
}
.hy-share-chip--format{
  color:var(--fg,#17181b);
  background:var(--btn-bg,rgba(23,24,27,.06));
}
.hy-share-chip:focus-visible{
  outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);
  outline-offset:1px;
}
.hy-share-menu{
  position:absolute;top:29px;left:0;z-index:20;
  min-width:108px;padding:var(--space-xxs,4px);
  border-radius:var(--r-md,8px);
  background:var(--bg,#fff);
  border:var(--bd-w,1px) solid var(--float-bd,rgba(23,24,27,.14));
  box-shadow:var(--float-shadow,0 5px 14px rgba(15,15,25,.12));
  display:flex;flex-direction:column;gap:2px;
}
.hy-share-menu[data-align="end"]{left:auto;right:0}
.hy-share-menu[hidden]{display:none}
.hy-share-opt{
  all:unset;box-sizing:border-box;cursor:pointer;
  padding:5px var(--space-xs,8px);border-radius:var(--r-sm,6px);
  font:var(--fw-regular,400) var(--text-xs,.75rem)/1.2 var(--font-ui,system-ui,sans-serif);
  color:var(--fg,#17181b);
  display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm,12px);
  white-space:nowrap;
}
.hy-share-opt:hover{background:var(--btn-bg-hov,rgba(23,24,27,.08))}
.hy-share-opt:focus-visible{
  outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);
  outline-offset:1px;
}
.hy-share-opt[aria-selected="true"]{
  font-weight:var(--fw-semibold,600);
  background:var(--btn-bg,rgba(23,24,27,.06));
}
.hy-share-opt-check{
  display:inline-flex;align-items:center;
  font-size:12px;
  color:var(--accent-text,var(--accent,#5e6ad2));
}
`;

export function ensureShareToolbarStyle() {
  injectStyle(STYLE_ID, CSS);
}

export function actionButton(iconName, label, title, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'hy-share-action-btn';
  if (title) {
    btn.title = title;
    btn.setAttribute('aria-label', title);
  }
  const setContent = (icon, text) => {
    const span = document.createElement('span');
    span.textContent = text;
    btn.replaceChildren(lineIconNode(icon), span);
  };
  setContent(iconName, label);
  btn.setContent = setContent;
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', onClick);
  return btn;
}

export function createMenuGroup(host) {
  let openMenu = null;

  const closeMenu = () => {
    if (!openMenu) return;
    openMenu.menu.hidden = true;
    openMenu.btn.setAttribute('aria-expanded', 'false');
    openMenu = null;
  };

  const makePicker = ({ getValue, getItems, onSelect, chipClass = '', title = '' }) => {
    const holder = document.createElement('div');
    holder.className = 'hy-share-picker';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = chipClass ? `hy-share-chip ${chipClass}` : 'hy-share-chip';
    if (title) btn.title = title;
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');

    const labelEl = document.createElement('span');
    labelEl.className = 'hy-share-chip-label';
    const caret = document.createElement('span');
    caret.className = 'hy-share-chip-caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.appendChild(lineIconNode('chevron-down'));
    btn.append(labelEl, caret);

    const menu = document.createElement('div');
    menu.className = 'hy-share-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    const populate = () => {
      const cur = getValue();
      menu.replaceChildren();
      for (const item of getItems()) {
        const selected = item.value === cur;
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'hy-share-opt';
        opt.setAttribute('role', 'option');
        opt.setAttribute('aria-selected', String(selected));
        const text = document.createElement('span');
        text.textContent = item.label;
        opt.appendChild(text);
        if (selected) {
          const check = document.createElement('span');
          check.className = 'hy-share-opt-check';
          check.setAttribute('aria-hidden', 'true');
          check.appendChild(lineIconNode('check'));
          opt.appendChild(check);
        }
        opt.addEventListener('mousedown', (e) => e.preventDefault());
        opt.addEventListener('click', (e) => {
          e.stopPropagation();
          closeMenu();
          if (item.value !== cur) onSelect(item.value);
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
        delete menu.dataset.align;
        menu.hidden = false;
        const clip = host.closest && host.closest('.side-pane-panel, .sec');
        const rightEdge = clip ? clip.getBoundingClientRect().right : window.innerWidth;
        if (menu.getBoundingClientRect().right > rightEdge - 6) {
          menu.dataset.align = 'end';
        }
        btn.setAttribute('aria-expanded', 'true');
        openMenu = { btn, menu };
      }
    });

    holder.append(btn, menu);
    return {
      holder,
      btn,
      setLabel(text) {
        labelEl.textContent = text;
      },
    };
  };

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
    makePicker,
    closeMenu,
    destroy() {
      closeMenu();
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('keydown', onDocKey, true);
    },
  };
}

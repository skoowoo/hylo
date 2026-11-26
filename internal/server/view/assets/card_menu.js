// One menu for every card's ⋯ and the chat switcher. It lives in the top layer
// (popover), so no card's overflow, isolation or neighbours can clip or cover
// it; Esc closes it through the page's Esc stack.
//   __hyloCardMenu.toggle(trigger, items, event, opts)
//     items: {icon, label, meta, trailingIcon, sel, run, danger, keepOpen} or 'divider'
//     opts: {align: 'start'} hangs it from the trigger's left edge; {cls} styles it
//   __hyloCardMenu.showView(renderFn, opts)
//     replaces the open menu's content in place with a custom subview;
//     renderFn(menuEl, {close, back, place}) builds the subview DOM.
var __hyloCardMenu = (function () {
  var menu = null, trigger = null, gone = null, align = 'end', cls = '', viewCls = '';
  var lastItems = null, lastFocusedIdx = -1, inView = false;

  function build() {
    menu = document.createElement('div');
    menu.className = 'cselect-dropdown card-menu';
    menu.setAttribute('popover', 'manual');
    menu.setAttribute('role', 'menu');
    menu.tabIndex = -1;
    menu.addEventListener('keydown', onKey);
    document.body.appendChild(menu);
    // A menu outlives neither its trigger moving nor its card being replaced.
    document.addEventListener('scroll', function (e) {
      if (trigger && e.target.contains && e.target.contains(trigger)) close();
    }, true);
    gone = new MutationObserver(function () { if (trigger && !trigger.isConnected) close(); });
    window.addEventListener('resize', function () { close(); });
    window.addEventListener('blur', function () { close(); });
    document.addEventListener('pointerdown', function (e) {
      if (trigger && !menu.contains(e.target) && !trigger.contains(e.target)) close();
    }, true);
  }

  function items(list) {
    lastItems = list;
    inView = false;
    setViewCls('');
    menu.setAttribute('role', 'menu');
    menu.textContent = '';
    var optIdx = 0;
    list.forEach(function (it) {
      if (it === 'divider') {
        var hr = document.createElement('div');
        hr.className = 'cselect-divider';
        menu.appendChild(hr);
        return;
      }
      var idx = optIdx++;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cselect-option' + (it.danger ? ' card-menu-danger' : '') + (it.sel ? ' sel' : '');
      b.setAttribute('role', 'menuitem');
      if (it.keepOpen) b.dataset.keepOpen = 'true';
      if (it.icon) b.innerHTML = hyloIcon(it.icon);
      b.appendChild(document.createElement('span')).className = 'card-menu-label';
      b.lastChild.textContent = it.label;
      if (it.meta) {
        b.appendChild(document.createElement('span')).className = 'card-menu-meta';
        b.lastChild.textContent = it.meta;
      }
      if (it.trailingIcon) {
        var tr = document.createElement('span');
        tr.className = 'card-menu-trail';
        tr.innerHTML = hyloIcon(it.trailingIcon);
        b.appendChild(tr);
      }
      b.addEventListener('click', function () {
        lastFocusedIdx = idx;
        if (!it.keepOpen) close();
        it.run();
      });
      menu.appendChild(b);
    });
  }

  function setViewCls(next) {
    if (viewCls) menu.classList.remove(viewCls);
    viewCls = next || '';
    if (viewCls) menu.classList.add(viewCls);
  }

  // Below the trigger, edges aligned; above it when the window has no room.
  // With opts.stable, pins bottom when placed above so dynamic height changes
  // (e.g. filtering a list) never shift the edge touching the trigger.
  function place(opts) {
    if (!trigger) return;
    var r = trigger.getBoundingClientRect(), gap = 4, edge = 8;
    var w = menu.offsetWidth, h = menu.offsetHeight;
    var checkH = (opts && opts.reserveHeight) ? Math.max(h, opts.reserveHeight) : h;
    var fitsBelow = r.bottom + gap + checkH <= innerHeight - edge;
    var fitsAbove = r.top - gap - checkH >= edge;
    var above = !fitsBelow && (fitsAbove || r.top > innerHeight - r.bottom);
    var left = Math.min(Math.max(align === 'start' ? r.left : r.right - w, edge), innerWidth - edge - w);
    // Whole pixels: WebKit draws a box at a fractional offset a pixel off when it composites.
    menu.style.left = Math.round(left) + 'px';
    if (above && opts && opts.stable) {
      menu.style.top = 'auto';
      menu.style.bottom = Math.round(Math.max(innerHeight - r.top + gap, edge)) + 'px';
    } else {
      menu.style.bottom = 'auto';
      var top = above ? r.top - gap - h : r.bottom + gap;
      menu.style.top = Math.round(Math.max(top, edge)) + 'px';
    }
  }

  function open(t, list, byKey, opts) {
    if (!menu) build();
    if (trigger) close();
    trigger = t;
    align = (opts && opts.align) || 'end';
    if (cls) menu.classList.remove(cls);
    cls = (opts && opts.cls) || '';
    if (cls) menu.classList.add(cls);
    lastFocusedIdx = -1;
    items(list);
    menu.showPopover();
    place();
    trigger.setAttribute('aria-expanded', 'true');
    var card = trigger.closest('.list-card');
    if (card) card.classList.add('is-menu-open');
    gone.observe(document.body, { childList: true, subtree: true });
    if (window.__hyloEscPush) window.__hyloEscPush('card-menu', close, menu);
    var first = menu.querySelector('.cselect-option');
    (byKey && first ? first : menu).focus({ preventScroll: true });
  }

  function back() {
    if (!trigger || !lastItems) return;
    items(lastItems);
    place();
    var opts = menu.querySelectorAll('.cselect-option');
    var target = (lastFocusedIdx >= 0 && opts[lastFocusedIdx]) || opts[0] || menu;
    target.focus({ preventScroll: true });
  }

  function showView(renderFn, opts) {
    if (!trigger || !menu) return;
    inView = true;
    setViewCls(opts && opts.cls);
    menu.setAttribute('role', 'dialog');
    menu.textContent = '';
    var placeOpts = { stable: true, reserveHeight: (opts && opts.reserveHeight) || 0 };
    renderFn(menu, {
      close: close,
      back: back,
      place: function () { place(placeOpts); },
    });
    place(placeOpts);
  }

  function close() {
    if (!trigger) return;
    var t = trigger;
    trigger = null;
    inView = false;
    lastItems = null;
    lastFocusedIdx = -1;
    setViewCls('');
    gone.disconnect();
    t.setAttribute('aria-expanded', 'false');
    var card = t.closest('.list-card');
    if (card) card.classList.remove('is-menu-open');
    menu.hidePopover();
    if (window.__hyloEscPop) window.__hyloEscPop('card-menu');
  }

  function onKey(e) {
    if (inView) return;
    if (e.key === 'ArrowRight' && document.activeElement && document.activeElement.dataset.keepOpen === 'true') {
      e.preventDefault();
      document.activeElement.click();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    var opts = Array.prototype.slice.call(menu.querySelectorAll('.cselect-option'));
    var i = opts.indexOf(document.activeElement);
    if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = opts.length - 1;
    else if (e.key === 'ArrowDown') i = i < 0 ? 0 : (i + 1) % opts.length;
    else i = i < 0 ? opts.length - 1 : (i - 1 + opts.length) % opts.length;
    if (opts[i]) opts[i].focus({ preventScroll: true });
  }

  return {
    // A keyboard press arrives as a click with detail 0; it focuses the first item.
    toggle: function (t, list, e, opts) {
      if (trigger === t) { close(); return; }
      open(t, list, !!(e && e.detail === 0), opts);
    },
    showView: showView,
    close: close,
  };
})();

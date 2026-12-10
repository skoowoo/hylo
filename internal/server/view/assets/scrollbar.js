// Overlay scrollbars for .overlay-scroll panes, the editor's bar
// (cm-live/scroll.js) in shape and timing: native bars are hidden page-wide
// (home.css), and a drawn one shows while a pane scrolls or the pointer is on
// its edge, then fades. One bar serves every pane, moving to the pane in use,
// so a pane that goes away can't leave a live strip behind; it takes the
// pointer only while the pointer is on its pane's edge, so it never covers
// what floats over the pane. Dragging or paging fires hylo:scrollbar-drag
// (detail true, then false) on the pane: the chat reads that as the reader's gesture.
(function () {
  var W = 10;
  var SHOWN = 900; // ms the bar stays after the last scroll
  var MIN_THUMB = 32;
  var bar = null, thumb = null, pane = null, timer = 0, drag = null, shown = false;
  var lastTop = null, lastLeft = null, lastClient = null, lastLen = null, lastAt = null;

  function pageStep(h) { return Math.max(h * 0.875, h - 40, 1); }
  function range(el) { return el.scrollHeight - el.clientHeight; }
  function reversed(el) { return getComputedStyle(el).flexDirection === 'column-reverse'; }
  function clearHot() { if (!drag && bar) bar.classList.remove('is-hot'); }
  function resetCache() { lastTop = lastLeft = lastClient = lastLen = lastAt = null; }

  function detach() {
    if (ro && pane) ro.unobserve(pane);
    pane = null;
    shown = false;
    resetCache();
    if (bar) {
      bar.hidden = true;
      bar.classList.remove('is-hot', 'is-shown');
    }
  }

  var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function () {
    if (!pane || !bar) return;
    if (!pane.isConnected) { detach(); return; }
    var prevLeft = lastLeft;
    var visible = draw();
    // Moving the bar under a stationary pointer won't fire pointerleave.
    if (!drag && (!visible || lastLeft !== prevLeft)) bar.classList.remove('is-hot');
  }) : null;

  function build() {
    bar = document.createElement('div');
    bar.className = 'scrollbar';
    bar.setAttribute('aria-hidden', 'true');
    thumb = bar.appendChild(document.createElement('div'));
    thumb.className = 'scrollbar-thumb';
    // A press on the bar must not move focus or start a text selection.
    bar.addEventListener('mousedown', function (e) { e.preventDefault(); });
    bar.addEventListener('pointerdown', press);
    bar.addEventListener('pointermove', move);
    bar.addEventListener('pointerup', release);
    bar.addEventListener('pointercancel', release);
    bar.addEventListener('pointerleave', clearHot);
  }

  // Beside the pane, so it shares the pane's containing block and stacking context.
  function attach(el) {
    if (!bar) build();
    if (pane !== el) {
      if (ro && pane) ro.unobserve(pane);
      pane = el;
      shown = false;
      resetCache();
      if (ro) ro.observe(el);
      bar.classList.remove('is-hot', 'is-shown');
    }
    if (el.nextSibling !== bar) el.after(bar);
    return draw();
  }

  function draw() {
    var el = pane;
    var client = el.clientHeight;
    var r = el.scrollHeight - client;
    if (r < 1) {
      if (!bar.hidden) bar.hidden = true;
      return false;
    }
    var len = Math.round(Math.max(MIN_THUMB, (client * client) / el.scrollHeight));
    var top = reversed(el) ? r + el.scrollTop : el.scrollTop;
    var at = Math.round((Math.min(Math.max(top, 0), r) / r) * (client - len));
    var barTop = el.offsetTop + el.clientTop;
    var left = el.offsetLeft + el.clientLeft + el.clientWidth - W;

    if (bar.hidden) bar.hidden = false;
    if (barTop !== lastTop) { bar.style.top = barTop + 'px'; lastTop = barTop; }
    if (left !== lastLeft) { bar.style.left = left + 'px'; lastLeft = left; }
    if (client !== lastClient) { bar.style.height = client + 'px'; lastClient = client; }
    if (len !== lastLen) { thumb.style.height = len + 'px'; lastLen = len; }
    if (at !== lastAt) { thumb.style.transform = 'translate3d(0,' + at + 'px,0)'; lastAt = at; }
    return true;
  }

  function show() {
    if (!shown) { bar.classList.add('is-shown'); shown = true; }
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (!drag) { bar.classList.remove('is-shown'); shown = false; }
    }, SHOWN);
  }

  function gesture(on) {
    pane.dispatchEvent(new CustomEvent('hylo:scrollbar-drag', { detail: on }));
  }

  function press(e) {
    if (e.button !== 0 || !pane) return;
    var t = thumb.getBoundingClientRect();
    if (e.target !== thumb) {
      // Pages toward the press, like the system's default track click.
      gesture(true);
      pane.scrollBy(0, e.clientY < t.top ? -pageStep(pane.clientHeight) : pageStep(pane.clientHeight));
      gesture(false);
      return;
    }
    bar.setPointerCapture(e.pointerId);
    bar.classList.add('is-dragging');
    drag = { y: e.clientY, from: t.top - bar.getBoundingClientRect().top, len: t.height };
    gesture(true);
    show();
  }

  function move(e) {
    if (!drag) return;
    var room = pane.clientHeight - drag.len;
    if (room <= 0) return;
    var frac = Math.min(Math.max((drag.from + e.clientY - drag.y) / room, 0), 1);
    var r = range(pane);
    pane.scrollTop = reversed(pane) ? frac * r - r : frac * r;
  }

  function release() {
    if (!drag) return;
    drag = null;
    bar.classList.remove('is-dragging');
    gesture(false);
    show();
  }

  // .edge-fade: each edge fades by how much content is hidden past it (capped at 24px).
  // Content changes size without a scroll (groups opening, results swapping), so watch that too.
  window.__hyloEdgeFade = function (el) {
    var prevTop = -1, prevBot = -1;
    function sync() {
      var top = Math.min(Math.round(el.scrollTop), 24);
      var bot = Math.min(Math.max(Math.round(el.scrollHeight - el.clientHeight - el.scrollTop), 0), 24);
      if (top !== prevTop) { el.style.setProperty('--fade-top', top + 'px'); prevTop = top; }
      if (bot !== prevBot) { el.style.setProperty('--fade-bottom', bot + 'px'); prevBot = bot; }
    }
    el.addEventListener('scroll', sync, { passive: true });
    sync();
    if (typeof ResizeObserver === 'undefined') return;
    var ro = new ResizeObserver(sync);
    ro.observe(el);
    Array.prototype.forEach.call(el.children, function (c) { ro.observe(c); });
    // Subtree too: display:contents children (.sr-item) have no box for ro to watch.
    new MutationObserver(function (records) {
      records.forEach(function (r) {
        Array.prototype.forEach.call(r.addedNodes, function (n) { if (n.nodeType === 1 && n.parentNode === el) ro.observe(n); });
        Array.prototype.forEach.call(r.removedNodes, function (n) { if (n.nodeType === 1) ro.unobserve(n); });
      });
      sync();
    }).observe(el, { childList: true, subtree: true });
  };

  document.addEventListener('scroll', function (e) {
    var el = e.target;
    if (el.nodeType !== 1 || !el.classList.contains('overlay-scroll')) return;
    if (attach(el)) show();
  }, { capture: true, passive: true });

  document.addEventListener('pointermove', function (e) {
    if (drag || e.pointerType === 'touch') return;
    if (bar && bar.contains(e.target)) {
      if (!pane || !pane.isConnected) detach();
      return;
    }
    var el = e.target && e.target.closest ? e.target.closest('.overlay-scroll') : null;
    if (!el) { clearHot(); return; }
    var right = el.getBoundingClientRect().left + el.clientLeft + el.clientWidth;
    if (e.clientX < right - W || e.clientX >= right) { clearHot(); return; }
    if (attach(el)) bar.classList.add('is-hot');
    else clearHot();
  }, { passive: true });

  document.addEventListener('pointerleave', clearHot);
  window.addEventListener('blur', clearHot);
})();

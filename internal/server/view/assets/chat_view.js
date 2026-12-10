// Chat pane: message rows, scrolling and composer for the page-lifetime session.
(function (root) {
  var R = root.__hyloChatReduce;
  var Rows = root.__hyloChatRows;

  async function noteSearch(query, signal) {
    var resp = await fetch('/api/search', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: query, type: 'name', limit: 30 }), signal: signal,
    });
    if (!resp.ok) return [];
    var data = await resp.json();
    var results = Array.isArray(data.results) ? data.results : [];
    return results.map(function (r) {
      var stem = (typeof r.name === 'string' ? r.name : '').replace(/\.md$/i, '');
      return { label: stem, insert: '[[' + stem + ']]' };
    });
  }

  // Vault-relative note path -> filename stem, the "[[stem]]" a wikilink takes.
  function noteStem(path) {
    var p = String(path || '').replace(/^\/+/, '');
    var slash = p.lastIndexOf('/');
    var name = slash === -1 ? p : p.slice(slash + 1);
    return name.replace(/\.md$/i, '');
  }

  // Notes with nothing typed: the open tabs, the active one first (the
  // preselected row). Unsaved tabs have no path to link to.
  function openTabNotes() {
    var pane = window.__hyloContentPane;
    var tabs = pane && Array.isArray(pane.tabs) ? pane.tabs : [];
    var activeIdx = pane ? pane.activeTab : -1;
    var withPath = [];
    tabs.forEach(function (t, i) { if (t && t.path) withPath.push({ tab: t, active: i === activeIdx }); });
    withPath.sort(function (a, b) { return (b.active ? 1 : 0) - (a.active ? 1 : 0); });
    return withPath.map(function (x) {
      var stem = noteStem(x.tab.path);
      return { label: x.tab.title || stem, insert: '[[' + stem + ']]' };
    });
  }

  async function listDirs(dir, signal) {
    var resp = await fetch('/api/vault/list-dirs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: dir }), signal: signal,
    });
    if (!resp.ok) return [];
    var data = await resp.json();
    return Array.isArray(data.dirs) ? data.dirs : [];
  }

  function el(tag, cls) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    return n;
  }

  function svg(html) {
    var h = document.createElement('span');
    h.innerHTML = html.trim();
    return h.firstChild;
  }

  function show(node, on) {
    if (!node) return;
    node.style.display = on ? '' : 'none';
  }

  function kbd(text) {
    var k = el('kbd', 'kbd');
    k.textContent = text;
    return k;
  }

  function textSpan(s) {
    var n = el('span');
    n.textContent = s;
    return n;
  }

  function sep() {
    var n = el('span', 'chat-empty-hint-dot');
    n.textContent = '·';
    return n;
  }

  function buildEmpty(snap) {
    var box = el('div', 'chat-empty');
    if (!snap.mate && snap.matesLoaded && !snap.mates.length) {
      box.className = 'chat-empty empty-state empty-state--page';
      var icon = el('div', 'empty-state-icon');
      var iconTpl = document.getElementById('chat-setup-icon');
      if (iconTpl) icon.appendChild(iconTpl.content.cloneNode(true));
      box.appendChild(icon);
      var title = el('div', 'empty-state-title');
      title.textContent = 'Meet Hylo';
      box.appendChild(title);
      var about = el('div', 'empty-state-desc');
      about.textContent = 'Your personal AI agent, powered by your notes. Connect an AI agent on this server to set it up.';
      box.appendChild(about);
      var actions = el('div', 'empty-state-actions');
      var setup = el('button', 'btn-solid');
      setup.type = 'button';
      setup.textContent = 'Set up Hylo';
      setup.addEventListener('click', function () {
        window.dispatchEvent(new CustomEvent('hylo:open-settings', { detail: { tab: 'agent-bots' } }));
      });
      actions.appendChild(setup);
      box.appendChild(actions);
      return box;
    }
    if (!snap.mate) {
      var t = el('div', 'chat-empty-text');
      t.textContent = 'Select a bot from the sidebar to start';
      box.appendChild(t);
      return box;
    }
    var card = el('div', 'chat-empty-card');
    var face = el('div', 'avatar avatar--lg');
    if (root.agentBotAvatarSVG) face.innerHTML = root.agentBotAvatarSVG(snap.mate.name, snap.mates);
    card.appendChild(face);
    var desc = el('div', 'chat-empty-desc');
    desc.textContent = 'Ask your notes, write with them, or look something up';
    card.appendChild(desc);
    var hints = el('div', 'chat-empty-hints');
    [kbd('/'), textSpan('commands'), sep(), kbd('@'), textSpan('notes')]
      .forEach(function (n) { hints.appendChild(n); });
    card.appendChild(hints);
    box.appendChild(card);
    return box;
  }

  root.__hyloChatMount = function (rootEl, api) {
    var thread = rootEl.querySelector('#chat-thread');
    var scrollEl = rootEl.querySelector('#chat-scroll');
    var panel = rootEl.querySelector('#chat-input-outer');
    var composerCol = rootEl.querySelector('.chat-ac-wrap');
    var ta = rootEl.querySelector('#chat-textarea');
    var hint = rootEl.querySelector('#chat-input-hint');
    var hintName = rootEl.querySelector('#chat-hint-name');
    var ctxRow = rootEl.querySelector('#chat-context');
    var sendBtn = rootEl.querySelector('#chat-send');
    var attachBtn = rootEl.querySelector('#chat-add');
    var fileInput = rootEl.querySelector('#chat-file-input');
    var pendingImages = rootEl.querySelector('#chat-pending-images');
    var imageSig = '';
    var stopBtn = rootEl.querySelector('#chat-stop');
    var jumpBtn = rootEl.querySelector('#chat-jump');
    var switchBtn = rootEl.querySelector('#chat-switch');
    var botAvatarEl = rootEl.querySelector('#chat-bot-avatar');
    var botAvatarKey = '';
    var nameEl = rootEl.querySelector('#chat-bot-name');
    var titleEl = rootEl.querySelector('#chat-title');
    var triggersBtn = rootEl.querySelector('#chat-triggers-btn');
    var pulseBtn = rootEl.querySelector('#chat-pulse-btn');
    var pulsePop = rootEl.querySelector('#chat-pulse-pop');
    var pulseAvatarEl = rootEl.querySelector('#chat-pulse-avatar');
    var pulseStatEl = rootEl.querySelector('#chat-pulse-stat');
    var pulseSvgEl = rootEl.querySelector('#chat-pulse-svg');
    var pulsePointsEl = rootEl.querySelector('#chat-pulse-points');
    var pulseTicksEl = rootEl.querySelector('#chat-pulse-ticks');
    var pulseReadoutEl = rootEl.querySelector('#chat-pulse-readout');
    var pulseTriggersBtn = rootEl.querySelector('#chat-pulse-triggers');
    var pulseOpen = false;
    var pulseDefaultRead = '';
    var pulseFetchSeq = 0;
    var spacer = el('div', 'chat-scroll-spacer');
    spacer.id = 'chat-scroll-spacer';
    spacer.setAttribute('aria-hidden', 'true');
    thread.appendChild(spacer);

    var rows = new Map(); // message id -> row (chat_rows.js)
    // Rows of conversations switched away from, kept built so coming back doesn't rebuild them.
    var shelf = new Map();
    var SHELF_MAX = 400;
    var lastBusy = null;
    var detaching = false;
    var listen = new AbortController();
    function on(node, type, fn, extra) {
      if (!node) return;
      var opts = extra ? Object.assign({ signal: listen.signal }, extra) : { signal: listen.signal };
      node.addEventListener(type, fn, opts);
    }
    var slash = null;
    var ro = null;
    var taRO = null;
    var contentRo = null;
    var scrollRaf = 0;
    var seenRaf = 0;
    var timeTimer = 0;
    var emptyKind = '';

    function onCopied(id, onIcon) {
      var row = rows.get(id);
      if (row && row.copyBtn) Rows.setCopyIcon(row.copyBtn, onIcon);
    }
    Rows.onCopied(onCopied);

    // The thread is either stuck to the bottom or holding the reader's place
    // (the top row in view) through every reflow. Only the reader's own
    // scrolling switches between them: rebuilt rows and settling cards fire
    // scroll events too, and those must not read as scrolling away.
    var intentAt = -Infinity;
    var dragging = false;
    var lastTop = 0;
    var SCROLL_KEYS = { ArrowUp: 1, ArrowDown: 1, PageUp: 1, PageDown: 1, Home: 1, End: 1, ' ': 1 };

    // While the reader's gesture (or its momentum) is in flight, WKWebView's UI
    // process owns the position and keeps applying it in the coordinates it began
    // in: an absolute scrollTop write lands under it, and flipping the origin
    // mid-flight threw the reader to the top. So absolute writes wait for the
    // gesture to end; until then only relative scrollBy compensates.
    var INTENT_MS = 600;
    var quietTimer = 0;
    function markIntent() {
      intentAt = performance.now();
      clearTimeout(quietTimer);
      quietTimer = setTimeout(settle, INTENT_MS + 50);
    }
    function userScrolling() { return dragging || performance.now() - intentAt < INTENT_MS; }

    var glide = null;

    // Each state scrolls from the end it holds still: a stuck thread from the
    // bottom (column-reverse, 0 is the bottom and up is negative) and a reader's
    // place from the top, so a streaming reply moves neither and nothing writes
    // scrollTop per token. Only switching states moves the origin.
    function fromBottom() { return reversed() ? -scrollEl.scrollTop : scrollEl.scrollHeight - scrollEl.clientHeight - scrollEl.scrollTop; }
    function fromTop() { return scrollEl.scrollHeight - scrollEl.clientHeight - fromBottom(); }
    function reversed() { return scrollEl.classList.contains('is-stuck'); }

    function syncOrigin() {
      var want = api.stick();
      if (reversed() === want || userScrolling()) return;
      var before = thread.getBoundingClientRect().top;
      var top = fromTop();
      scrollEl.classList.toggle('is-stuck', want);
      scrollEl.scrollTop = want ? 0 : top;
      // Stuck rests exactly on the bottom; a whole-pixel miss there is the snap to it.
      var k = shiftBy(before - thread.getBoundingClientRect().top);
      if (!want && k) scrollEl.scrollTop = top - k;
    }

    // scrollTop is whole pixels and the thread's height isn't, so the two origins
    // (and a compensation for rows that grew) land rows on different fractions of a
    // pixel. The thread's own offset carries the remainder; returns the whole pixels
    // still to scroll up by.
    var shift = 0;
    function shiftBy(d) {
      var want = shift + d, k = Math.round(want);
      if (want - k !== shift) {
        shift = want - k;
        thread.style.top = shift ? shift + 'px' : '';
      }
      return k;
    }

    // A glide in progress owns the scroll position until it lands, the reader's
    // gesture until it ends.
    function pin() {
      if (glide || userScrolling()) return;
      syncOrigin();
      if (scrollEl.scrollTop !== 0) scrollEl.scrollTop = 0;
    }

    function captureAnchor() {
      var top = scrollEl.getBoundingClientRect().top;
      for (var n = thread.firstElementChild; n; n = n.nextElementSibling) {
        if (!n._msgId) continue;
        var r = n.getBoundingClientRect();
        if (r.bottom > top) { api.setAnchor({ id: n._msgId, top: r.top - top }); return; }
      }
    }

    function holdAnchor() {
      var a = api.anchor();
      var row = a && rows.get(a.id);
      if (!row || row.node.parentNode !== thread) return false;
      var delta = row.node.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top - a.top;
      // A relative scroll adds to WebKit's in-flight position; assigning scrollTop would
      // overwrite it and drop a compensation still on its way.
      var k = shiftBy(-delta);
      if (k) scrollEl.scrollBy(0, -k);
      return true;
    }

    // After anything that can move content: a render, a card or image settling, a resize.
    function settle() {
      if (!scrollEl || detaching || !rows.size) return;
      // Rows landing mid-glide would shove the view up; the glide places it each time.
      if (glide) { placeGlide(); return; }
      // A place that's gone (another chat, a reload that dropped older pages) falls back to the bottom.
      if (!api.stick() && !holdAnchor()) api.setStick(true);
      if (api.stick()) pin();
      else syncOrigin();
      lastTop = scrollEl.scrollTop;
      updateJump();
    }

    // A split change (content_pane.js) reflows the list every frame, and WebKit
    // lays out every row for each one. Rows well out of view sit it out: hidden,
    // with their span added as margin to the nearest row still shown, so nothing
    // in view moves. An animated change also holds the column's width, so the
    // text breaks once instead of on every frame: narrowing, at the end width
    // from the start; widening, at the start width until the end one fits, so
    // the one re-break happens mid-motion and the landing moves nothing.
    var SPLIT_KEEP = 8;
    var splitHeld = null;
    var splitCols = [];
    function splitMoving(d) {
      if (!scrollEl || !rows.size || !thread.offsetParent) return;
      if (!splitHeld) splitHeld = parkOutOfView();
      if (d.listTo == null || d.listFrom == null) return;
      var delta = d.listTo - d.listFrom;
      splitCols = [thread, composerCol].filter(Boolean).map(function (el) {
        var room = columnRoom(el);
        var max = parseFloat(getComputedStyle(el).maxWidth) || Infinity;
        var from = Math.min(max, room), to = Math.min(max, room + delta);
        el.style.width = Math.min(from, to) + 'px';
        return { el: el, growTo: to > from ? to : 0 };
      });
    }
    // The column's container, which for the composer leaves out the scrollbar gutter.
    function columnRoom(el) {
      var box = el.parentElement, cs = getComputedStyle(box);
      return box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    }
    function growHeldColumns() {
      splitCols.forEach(function (c) {
        if (c.growTo && columnRoom(c.el) >= c.growTo) { c.el.style.width = c.growTo + 'px'; c.growTo = 0; }
      });
    }
    function parkOutOfView() {
      var held = { hidden: [], spaced: [] };
      var kids = [];
      for (var n = thread.firstElementChild; n; n = n.nextElementSibling) kids.push(n);
      var rects = kids.map(function (k) { return k.getBoundingClientRect(); });
      var view = scrollEl.getBoundingClientRect();
      var first = -1, last = -1;
      for (var i = 0; i < kids.length; i++) {
        if (rects[i].bottom >= view.top - view.height && rects[i].top <= view.bottom + view.height) {
          if (first < 0) first = i;
          last = i;
        }
      }
      if (first < 0) return held;
      first = Math.max(0, first - SPLIT_KEEP);
      last = Math.min(kids.length - 1, last + SPLIT_KEEP);
      var lo = first, hi = last;
      while (lo > 0 && kids[lo - 1]._msgId) lo--;
      while (hi < kids.length - 1 && kids[hi + 1]._msgId) hi++;
      function space(node, side, px) {
        node.style[side] = parseFloat(getComputedStyle(node)[side]) + px + 'px';
        held.spaced.push([node, side]);
      }
      if (lo < first) space(kids[first], 'marginTop', rects[first].top - rects[lo].top);
      if (hi > last) space(kids[last], 'marginBottom', rects[hi].bottom - rects[last].bottom);
      for (var j = lo; j < first; j++) held.hidden.push(kids[j]);
      for (var k = last + 1; k <= hi; k++) held.hidden.push(kids[k]);
      held.hidden.forEach(function (node) { node.classList.add('is-split-parked'); });
      return held;
    }
    // Rows may have moved or been shelved since; restore them wherever they are.
    function splitSettled() {
      splitCols.forEach(function (c) { c.el.style.width = ''; });
      splitCols = [];
      if (!splitHeld) return;
      splitHeld.hidden.forEach(function (node) { node.classList.remove('is-split-parked'); });
      splitHeld.spaced.forEach(function (s) { s[0].style[s[1]] = ''; });
      splitHeld = null;
    }

    function jumpToBottom() {
      api.setStick(true);
      settle();
    }

    // A choices card answers to the message right after its own, so it's live only on
    // the newest reply in a chat; once answered it shows what was picked.
    function choiceState(snap, card) {
      var row = card.closest('.msg-row');
      var id = row && row._msgId;
      var msgs = snap.messages;
      var i = msgs.length - 1;
      while (i >= 0 && (msgs[i].id || ('i' + i)) !== id) i--;
      if (i < 0 || msgs[i].role !== 'assistant') return { mode: 'static' };
      var next = msgs[i + 1];
      if (next) return { mode: 'answered', picked: next.role === 'user' ? next.content || '' : '' };
      if (!snap.busy && msgs[i].status !== 'running') return { mode: 'active' };
      return { mode: 'answered' };
    }
    // A receipt's undo stays usable on older replies, since its text names what it
    // undoes; it's done once a later message from the user says exactly that.
    function receiptState(snap, card) {
      var row = card.closest('.msg-row');
      var id = row && row._msgId;
      var msgs = snap.messages;
      var undo = (card._hyReceipt.undo() || '').trim();
      var i = msgs.length - 1;
      while (i >= 0 && (msgs[i].id || ('i' + i)) !== id) i--;
      if (i < 0 || msgs[i].role !== 'assistant' || !undo) return { mode: 'static' };
      for (var j = i + 1; j < msgs.length; j++) {
        if (msgs[j].role === 'user' && (msgs[j].content || '').trim() === undo) return { mode: 'done' };
      }
      var last = msgs[msgs.length - 1];
      return { mode: snap.busy || (last && last.status === 'running') ? 'busy' : 'active' };
    }
    function cardState(snap, card) {
      return card._hyReceipt ? receiptState(snap, card) : choiceState(snap, card);
    }
    // Only the latest reply's face blinks; a whole thread of blinking faces is noise.
    var blinkAvatar = null;
    function markLatestAvatar(snap) {
      var el = null;
      for (var i = snap.messages.length - 1; i >= 0 && !el; i--) {
        var row = rows.get(snap.messages[i].id || ('i' + i));
        if (row && row.avatar) el = row.avatar();
      }
      if (el === blinkAvatar) return;
      if (blinkAvatar) blinkAvatar.removeAttribute('data-blink');
      if (el) el.setAttribute('data-blink', '');
      blinkAvatar = el;
    }
    // Scanned rather than registered: a card mounted while the thread was out of
    // the page never got to announce itself.
    function syncChoices(snap) {
      thread.querySelectorAll('.hy-choices-host').forEach(function (card) {
        if (card._hyChoices) card._hyChoices.setState(choiceState(snap, card));
      });
      thread.querySelectorAll('.hy-receipt-host').forEach(function (card) {
        if (card._hyReceipt) card._hyReceipt.setState(receiptState(snap, card));
      });
    }
    on(thread, 'hylo:choices-mount', function () {
      syncChoices(api.state());
    });
    on(thread, 'hylo:choice', function (e) {
      if (cardState(api.state(), e.target).mode !== 'active') return;
      armMorph(e.target, e.detail.text);
      void api.sendChoice(e.detail.text);
    });

    // A card answer travels: the reply bubble rises out of the button that sent it
    // while the thread scrolls smoothly to it, instead of jumping a screen. The glide
    // runs in distance from the top, toward the bottom as it is each frame, so rows
    // that land mid-way (the reply's placeholder) join the same motion.
    var morph = null;
    var GLIDE_MS = 380;
    var reduceMotion = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');

    function armMorph(card, text) {
      if (!scrollEl || (reduceMotion && reduceMotion.matches)) return;
      var from = null;
      card.querySelectorAll('button').forEach(function (b) {
        if (!from && b.textContent.trim() === text) from = b;
      });
      var seen = {};
      rows.forEach(function (row, id) { seen[id] = true; });
      morph = {
        text: text, seen: seen, top: fromTop(), at: performance.now(),
        from: (from || card).getBoundingClientRect(),
      };
    }

    function startMorph() {
      if (!morph) return;
      if (performance.now() - morph.at > 2000) { morph = null; return; }
      var bubble = null;
      rows.forEach(function (r, id) {
        if (!morph.seen[id] && r.bubble && r.node.textContent.trim() === morph.text) bubble = r.bubble;
      });
      if (!bubble) return;
      endGlide();
      glide = { from: morph.top, t0: performance.now(), bubble: bubble, chip: morph.from, raf: 0 };
      morph = null;
      placeGlide();
      glide.raf = requestAnimationFrame(stepGlide);
    }

    function endGlide() {
      if (!glide) return;
      var g = glide;
      cancelAnimationFrame(g.raf);
      g.bubble.style.transform = '';
      g.bubble.style.transformOrigin = '';
      glide = null;
      if (!userScrolling()) settle();
    }

    function stepGlide() {
      var g = glide;
      if (!g) return;
      // Done, the reader took over, or the row left (another chat opened).
      if (performance.now() - g.t0 >= GLIDE_MS || userScrolling() || !g.bubble.isConnected) { endGlide(); return; }
      placeGlide();
      g.raf = requestAnimationFrame(stepGlide);
    }

    function placeGlide() {
      var g = glide;
      var t = Math.min(1, (performance.now() - g.t0) / GLIDE_MS);
      var e = 1 - Math.pow(1 - t, 3);
      var bottom = scrollEl.scrollHeight - scrollEl.clientHeight;
      var top = g.from + (bottom - g.from) * e;
      scrollEl.scrollTop = reversed() ? top - bottom : top;
      var left = fromBottom();
      g.bubble.style.transform = '';
      var r = g.bubble.getBoundingClientRect();
      var c = g.chip;
      // Centre to centre, toward where the bubble rests once the scroll lands. The
      // vertical leg starts slower than the horizontal one, so the path arcs.
      var ey = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2;
      var dx = c.left + c.width / 2 - (r.left + r.width / 2);
      var dy = c.top + c.height / 2 - (r.top - left + r.height / 2);
      var s0 = Math.min(1, c.height / r.height);
      g.bubble.style.transformOrigin = 'center';
      g.bubble.style.transform = 'translate(' + dx * (1 - e) + 'px,' + (dy * (1 - ey) - left) + 'px) scale(' + (s0 + (1 - s0) * e) + ')';
    }

    root.__hyloPreloadFenceCards();

    function updateJump(snap) {
      var st = snap || api.state();
      show(jumpBtn, !st.stick && st.messages.length > 0);
    }

    function syncComposerBox() {
      if (!panel || !rootEl || panel.style.display === 'none') return;
      rootEl.style.setProperty('--chat-composer-h', panel.offsetHeight + 'px');
      settle();
    }

    function armComposerObserver() {
      if (ro) { ro.disconnect(); ro = null; }
      if (!panel || !scrollEl || typeof ResizeObserver === 'undefined') return;
      if (panel.style.display === 'none') return;
      ro = new ResizeObserver(syncComposerBox);
      ro.observe(panel);
      syncComposerBox();
    }

    function paintImages(snap) {
      if (!pendingImages) return;
      var imgs = snap.images || [];
      var sig = imgs.map(function (i) {
        return [i.localId, i.uploading ? 1 : 0, i.failed ? 1 : 0, i.id || ''].join(':');
      }).join('|');
      if (sig === imageSig) return;
      imageSig = sig;
      pendingImages.replaceChildren();
      pendingImages.hidden = imgs.length === 0;
      imgs.forEach(function (item) {
        var box = el('div', 'compose-thumb' + (item.uploading ? ' is-uploading' : '') + (item.failed ? ' is-failed' : ''));
        var img = el('img');
        img.src = item.previewUrl;
        img.alt = item.name || 'image';
        box.appendChild(img);
        if (item.uploading) box.appendChild(el('div', 'compose-thumb-spin'));
        var rm = el('button', 'compose-thumb-remove');
        rm.type = 'button';
        rm.title = 'Remove image';
        rm.setAttribute('aria-label', 'Remove image');
        rm.innerHTML = hyloIcon('close');
        rm.addEventListener('click', function () { api.removeImage(item.localId); });
        box.appendChild(rm);
        pendingImages.appendChild(box);
      });
    }

    function renderChrome(snap) {
      var mate = snap.mate;
      var busy = !!snap.busy;
      var live = snap.phase === 'streaming' || snap.phase === 'stopping';
      if (switchBtn) {
        if (botAvatarEl) {
          var avKey = mate ? (mate.name + ':' + (snap.mates ? snap.mates.length : 0)) : '';
          if (avKey !== botAvatarKey) {
            botAvatarKey = avKey;
            botAvatarEl.innerHTML = (mate && root.agentBotAvatarSVG) ? root.agentBotAvatarSVG(mate.name, snap.mates) : '';
          }
        }
        nameEl.textContent = mate ? mate.name : '';
        titleEl.textContent = chatTitle(snap);
        switchBtn.disabled = busy;
        show(switchBtn, !!mate);
      }
      show(triggersBtn, !!snap.mateId);
      var isMain = !!(mate && (mate.main || (!(snap.mates || []).some(function (m) { return m.main; }) && snap.mates && snap.mates[0] && snap.mates[0].id === mate.id)));
      show(pulseBtn, isMain);
      if (!isMain && pulseOpen) closePulsePop();
      show(panel, !(snap.matesLoaded && !snap.mates.length));
      if (hintName) {
        hintName.textContent = mate ? ('Ask ' + mate.name + '…') : 'Select a bot from the sidebar';
      }
      if (ta) {
        // Renders run per streamed token; the selection chip only cares
        // whether the composer is enabled.
        var ctxStale = ctxKey === null || ta.disabled !== !snap.mateId;
        ta.disabled = !snap.mateId;
        if (document.activeElement !== ta && ta.value !== snap.draft) {
          ta.value = snap.draft;
          root.__hyloAutoResize(ta);
        }
        show(hint, !ta.value);
        if (ctxStale) refreshContext();
      }
      if (attachBtn) {
        attachBtn.disabled = !snap.mateId;
        if (attachBtn.disabled && slash) slash.close();
      }
      paintImages(snap);
      if (sendBtn) {
        show(sendBtn, !live);
        sendBtn.disabled = !snap.canSend;
      }
      if (stopBtn) {
        show(stopBtn, live);
        stopBtn.disabled = !snap.runId || snap.phase === 'stopping';
      }
      updateJump(snap);
    }

    function chatTitle(snap) {
      if (!snap.conversationId) return 'New chat';
      for (var i = 0; i < snap.chats.length; i++) if (snap.chats[i].id === snap.conversationId) return snap.chats[i].title || 'Untitled chat';
      var first = snap.messages.filter(function (m) { return m.role === 'user'; })[0];
      return (first && first.content) || 'New chat';
    }

    function retire(id) {
      var row = rows.get(id);
      rows.delete(id);
      if (!row) return;
      if (row.node.parentNode) row.node.parentNode.removeChild(row.node);
      shelf.delete(id);
      shelf.set(id, row);
      if (shelf.size > SHELF_MAX) {
        var oldest = shelf.keys().next().value;
        shelf.get(oldest).destroy();
        shelf.delete(oldest);
      }
    }

    function unshelve(id) {
      var row = shelf.get(id);
      if (!row) return null;
      shelf.delete(id);
      rows.set(id, row);
      // Its retry button and time label missed the renders while it was away.
      lastBusy = null;
      return row;
    }

    function syncRetry(snap) {
      var busy = !!snap.busy;
      if (busy === lastBusy) return;
      lastBusy = busy;
      rows.forEach(function (row) {
        var btn = row.node.querySelector('.msg-retry-btn');
        if (btn) btn.disabled = busy;
      });
    }

    function place(row, prev) {
      var before = prev ? prev.nextSibling : thread.firstChild;
      if (row !== before) thread.insertBefore(row, before);
      return row;
    }

    function renderThread(snap) {
      if (snap.mateId && !snap.loaded) {
        Array.from(rows.keys()).forEach(retire);
        var pendingEmpty = rootEl.querySelector('.chat-empty');
        if (pendingEmpty) pendingEmpty.remove();
        emptyKind = '';
        return;
      }
      if (!snap.messages.length) {
        Array.from(rows.keys()).forEach(retire);
        var kind = snap.mate ? ('card:' + snap.mate.name) : (snap.matesLoaded && !snap.mates.length ? 'setup' : 'plain');
        var empty = rootEl.querySelector('.chat-empty');
        if (emptyKind !== kind) {
          if (empty) empty.remove();
          empty = buildEmpty(snap);
          // The setup page is a section empty state, so it hangs off the .sec.
          if (kind === 'setup') rootEl.insertBefore(empty, scrollEl.nextSibling);
          else thread.insertBefore(empty, spacer);
          emptyKind = kind;
        }
        return;
      }
      var emptyNow = rootEl.querySelector('.chat-empty');
      if (emptyNow) emptyNow.remove();
      emptyKind = '';
      var seen = {};
      var prev = null;
      var returned = false;
      for (var i = 0; i < snap.messages.length; i++) {
        var msg = snap.messages[i];
        var id = msg.id || ('i' + i);
        seen[id] = true;
        var row = rows.get(id);
        if (!row && msg.id && (row = unshelve(id))) returned = true;
        var stopBit = snap.stoppingId === id ? 1 : 0;
        if (!row) {
          row = Rows.create(msg, snap, api);
          rows.set(id, row);
        } else if (row.rev !== msg.rev || row.epoch !== snap.catalogEpoch || row.stop !== stopBit) {
          row.update(msg, snap);
        }
        row.rev = msg.rev;
        row.epoch = snap.catalogEpoch;
        row.stop = stopBit;
        row.node._msgId = id;
        prev = place(row.node, prev);
      }
      if (spacer.parentNode !== thread || (prev && prev.nextSibling !== spacer)) thread.appendChild(spacer);
      rows.forEach(function (row, id) { if (!seen[id]) retire(id); });
      markLatestAvatar(snap);
      syncChoices(snap);
      if (returned) updateTimes();
    }

    function openTriggerSettings() {
      window.dispatchEvent(new CustomEvent('hylo:open-settings', { detail: { tab: 'agent-bots' } }));
    }

    function closePulsePop() {
      if (!pulseOpen) return;
      pulseOpen = false;
      if (pulsePop) pulsePop.hidden = true;
      if (pulseBtn) pulseBtn.setAttribute('aria-expanded', 'false');
    }

    function renderPulseWave(data, snap) {
      if (!pulsePop || !data) return;
      var mate = snap && snap.mate;
      var botName = data.botName || (mate ? mate.name : 'Hylo');
      if (pulseAvatarEl && root.agentBotAvatarSVG) {
        pulseAvatarEl.innerHTML = root.agentBotAvatarSVG(botName, (snap && snap.mates) || []);
      }
      if (pulseStatEl) {
        pulseStatEl.textContent = botName + ' · ' + (data.summaryText || 'Quiet · 24h');
      }
      if (pulseSvgEl) {
        var NS = 'http://www.w3.org/2000/svg';
        pulseSvgEl.replaceChildren();
        if (data.basePath) {
          var base = document.createElementNS(NS, 'path');
          base.setAttribute('class', 'chat-pulse-base');
          base.setAttribute('d', data.basePath);
          base.setAttribute('vector-effect', 'non-scaling-stroke');
          pulseSvgEl.appendChild(base);
        }
        (data.spokePaths || []).forEach(function (d) {
          var sp = document.createElementNS(NS, 'path');
          sp.setAttribute('class', 'chat-pulse-spoke');
          sp.setAttribute('d', d);
          sp.setAttribute('vector-effect', 'non-scaling-stroke');
          pulseSvgEl.appendChild(sp);
        });
      }
      pulseDefaultRead = data.defaultRead || '';
      if (pulseReadoutEl) {
        pulseReadoutEl.textContent = pulseDefaultRead;
        pulseReadoutEl.hidden = !pulseDefaultRead;
      }
      if (pulsePointsEl) {
        pulsePointsEl.replaceChildren();
        (data.points || []).forEach(function (pt) {
          var hit = el('span', 'chat-pulse-hit chat-pulse-hit--' + (pt.kind || 'silent'));
          hit.style.left = Number(pt.xPct || 0).toFixed(2) + '%';
          hit.style.top = Number(pt.yPct || 0).toFixed(2) + '%';
          if (pt.label) hit.title = pt.label;
          hit.appendChild(el('span', 'chat-pulse-dot'));
          hit.addEventListener('mouseenter', function () {
            if (!pulseReadoutEl || !pt.label) return;
            pulseReadoutEl.textContent = pt.label;
            pulseReadoutEl.hidden = false;
          });
          hit.addEventListener('mouseleave', function () {
            if (!pulseReadoutEl) return;
            pulseReadoutEl.textContent = pulseDefaultRead;
            pulseReadoutEl.hidden = !pulseDefaultRead;
          });
          pulsePointsEl.appendChild(hit);
        });
      }
      if (pulseTicksEl) {
        pulseTicksEl.replaceChildren();
        (data.ticks || []).forEach(function (tk) {
          var s = el('span');
          s.textContent = tk;
          pulseTicksEl.appendChild(s);
        });
      }
    }

    function openPulsePop() {
      if (!pulsePop || !pulseBtn) return;
      pulseOpen = true;
      pulsePop.hidden = false;
      pulseBtn.setAttribute('aria-expanded', 'true');
      var snap = api.state();
      if (pulseAvatarEl && snap.mate && root.agentBotAvatarSVG) {
        pulseAvatarEl.innerHTML = root.agentBotAvatarSVG(snap.mate.name, snap.mates || []);
      }
      var seq = ++pulseFetchSeq;
      fetch('/api/pulse/wave')
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (seq !== pulseFetchSeq || !pulseOpen || !data) return;
          renderPulseWave(data, api.state());
        })
        .catch(function () {
          if (seq !== pulseFetchSeq || !pulseOpen) return;
          if (pulseStatEl) pulseStatEl.textContent = 'Unavailable';
        });
    }

    function updateTimes() {
      var snap = api.state();
      var now = Date.now();
      for (var i = 0; i < snap.messages.length; i++) {
        var msg = snap.messages[i];
        if (!msg || msg.role !== 'assistant' || msg.status === 'running') continue;
        var row = rows.get(msg.id);
        var timeEl = row && row.timeEl;
        if (!timeEl) continue;
        var label = R.formatTime(R.msgAt(msg), now);
        if (timeEl.textContent !== label) timeEl.textContent = label;
      }
    }

    function render() {
      paint();
      restoreLostFocus();
      takeFocus();
      noteSeenSoon();
    }

    // Measured a frame later, once the rows just built have settled into place.
    function noteSeenSoon() {
      if (seenRaf) return;
      seenRaf = requestAnimationFrame(function () {
        seenRaf = 0;
        if (scrollEl) api.noteSeen();
      });
    }

    // Rows in view. The composer floats over the thread's
    // bottom, so a row under it isn't in view; a tall row counts once a fair
    // stretch of it shows.
    var SEEN_MIN_PX = 48;
    function visibleIds() {
      if (!scrollEl || !api.isVisible()) return [];
      var box = scrollEl.getBoundingClientRect();
      var top = box.top;
      var bottom = panel && panel.offsetParent ? Math.min(box.bottom, panel.getBoundingClientRect().top) : box.bottom;
      var out = [];
      for (var n = thread.lastChild; n; n = n.previousSibling) {
        if (!n._msgId) continue;
        var r = n.getBoundingClientRect();
        if (r.bottom <= top) break;
        var shown = Math.min(r.bottom, bottom) - Math.max(r.top, top);
        if (r.height > 0 && shown >= Math.min(r.height, SEEN_MIN_PX)) out.push(n._msgId);
      }
      return out;
    }

    function paint() {
      var snap = api.state();
      renderChrome(snap);
      renderThread(snap);
      syncRetry(snap);
      settle();
      startMorph();
      updateJump();
    }

    function onScroll() {
      if (scrollEl && rows.size) {
        var wasStuck = api.stick();
        // The reader's direction decides: up leaves the bottom at once, down into
        // its last stretch rejoins it. scrollTop grows toward the bottom in both origins.
        if (userScrolling()) {
          if (scrollEl.scrollTop < lastTop - 1) api.setStick(false);
          else if (scrollEl.scrollTop > lastTop + 1 && fromBottom() <= 64) api.setStick(true);
        }
        // Stuck but shoved off the bottom by a reflow the observer hasn't seen yet.
        else if (api.stick()) pin();
        syncOrigin();
        // The reader moves the place only by how far they scrolled. Read from layout, it
        // would also take in rows above that grew since the last settle, and the stale
        // position WebKit reports right after our own scrollTop write.
        if (!api.stick()) {
          var a = api.anchor();
          if (wasStuck || !a) captureAnchor();
          else {
            if (userScrolling()) api.setAnchor({ id: a.id, top: a.top - (scrollEl.scrollTop - lastTop) });
            if (holdAnchor() && userScrolling()) captureAnchor();
          }
        }
        lastTop = scrollEl.scrollTop;
        updateJump();
      }
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(function () {
        scrollRaf = 0;
        if (!scrollEl) return;
        if (fromTop() < 400) void api.loadOlder();
        api.noteSeen();
      });
    }

    if (scrollEl) {
      on(scrollEl, 'scroll', onScroll, { passive: true });
      on(scrollEl, 'wheel', markIntent, { passive: true });
      on(scrollEl, 'touchstart', markIntent, { passive: true });
      on(scrollEl, 'touchmove', markIntent, { passive: true });
      on(scrollEl, 'hylo:scrollbar-drag', function (e) {
        dragging = e.detail;
        if (!dragging) markIntent();
      });
      on(window, 'keydown', function (e) {
        var t = e.target;
        if (SCROLL_KEYS[e.key] && !(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))) markIntent();
      });
      if (typeof ResizeObserver !== 'undefined') {
        contentRo = new ResizeObserver(function () { growHeldColumns(); settle(); });
        contentRo.observe(thread);
        contentRo.observe(scrollEl);
      }
      on(window, 'hylo:split-moving', function (e) { splitMoving(e.detail || {}); });
      on(window, 'hylo:split-settled', splitSettled);
      // Markdown's own images: the sanitizer strips every img class, so a card's (embed) never match.
      var REPLY_IMG = '.msg-body .prose img:not([class])';
      on(scrollEl, 'click', function (e) {
        var img = e.target.closest && e.target.closest(REPLY_IMG);
        if (img && root.openImageLightbox) {
          e.preventDefault();
          img.dataset.imgSrc = img.src;
          img.dataset.imgName = img.alt || img.src.split('/').pop();
          root.openImageLightbox(img);
          return;
        }
        var a = e.target.closest && e.target.closest('a');
        if (!a) return;
        var href = a.getAttribute('href') || '';
        if (href.indexOf('/notes?') !== 0) return;
        e.preventDefault();
        try {
          var name = new URLSearchParams(href.split('?')[1] || '').get('name') || '';
          if (name && typeof root.__hyloContentPaneOpenWikiLink === 'function') {
            void root.__hyloContentPaneOpenWikiLink(name.replace(/\.md$/, ''));
          }
        } catch (err) { /* ignore */ }
      });
    }

    // This bot's skills: its own first, then the built-in ones.
    async function botSkills() {
      var mateId = api.state().mateId;
      var resp = await fetch('/api/skills');
      var data = resp.ok ? await resp.json() : {};
      var enabled = (data.skills || []).filter(function (s) {
        return (s.bots || []).some(function (b) { return b.id === mateId; });
      });
      return enabled.filter(function (s) { return !s.default; })
        .concat(enabled.filter(function (s) { return s.default; }))
        .map(function (s) { return { label: s.name, icon: 'sparkles', sub: s.description, insert: s.name }; });
    }

    // Built per opening; groups fetch only once entered, and cache for the opening.
    function slashCommands() {
      var dirs = {};
      var skills = null;
      return [
        { label: 'Image', icon: 'image', sub: 'Attach images from disk', aliases: ['img', 'photo', 'picture', '图片', '照片'],
          run: function () { if (fileInput) fileInput.click(); } },
        { label: 'Notes', icon: 'note', sub: 'Attach a note', aliases: ['@', 'mention', '笔记'], group: true, mention: true,
          hint: '↑↓ select · Enter attach · ← back', debounce: 160,
          load: async function (query, path, signal) {
            var items = query ? await noteSearch(query, signal) : openTabNotes();
            items.forEach(function (n) { n.icon = 'note'; });
            return { items: items, note: query ? 'No matching notes' : 'Type to search notes' };
          } },
        { label: 'Folders', icon: 'folder', sub: 'Attach a folder', aliases: ['dir', 'directory', '文件夹', '目录'], group: true,
          hint: '↑↓ select · Enter attach · → open · ← up',
          load: async function (query, path, signal) {
            var dir = '/' + path.map(function (p) { return p + '/'; }).join('');
            var names = dirs[dir] || (dirs[dir] = await listDirs(dir, signal));
            var q = query.toLowerCase();
            var items = names.filter(function (n) { return n.toLowerCase().indexOf(q) !== -1; })
              .map(function (n) { return { label: n, icon: 'folder', insert: dir + n + '/', open: n }; });
            if (path.length && !q) items.unshift({ label: 'Attach ' + dir, icon: 'folder', insert: dir });
            return { items: items, note: names.length ? 'No match' : 'No folders' };
          } },
        { label: 'Skills', icon: 'sparkles', sub: 'Insert a skill name', group: true,
          load: async function (query) {
            var all = await (skills || (skills = botSkills()));
            return {
              items: query ? root.__hyloSlashSearch(all, query) : all,
              note: all.length ? 'No match' : 'No skills on for this bot. Turn them on in Settings → Skills.',
            };
          } },
      ];
    }

    if (ta && root.__hyloSlashCreate) {
      slash = root.__hyloSlashCreate({
        input: ta,
        panel: rootEl.querySelector('#chat-cmd-panel'),
        head: rootEl.querySelector('#chat-cmd-head'),
        list: rootEl.querySelector('#chat-cmd-list'),
        hint: rootEl.querySelector('#chat-cmd-hint'),
        commands: slashCommands,
        onOpen: function (open) {
          if (!attachBtn) return;
          attachBtn.classList.toggle('is-open', open);
          attachBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        },
        escKey: 'chat-slash',
        signal: listen.signal,
      });
    }

    if (ta) {
      on(ta, 'input', function (e) {
        if (detaching) return;
        api.setDraft(ta.value);
        root.__hyloAutoResize(ta, e);
        show(hint, !ta.value);
        refreshContext();
        if (sendBtn) sendBtn.disabled = !api.state().canSend;
      });
      var taScroll = ta.parentElement, snapTimer = 0;
      // Scroll origin is the bottom, so text above = range + scrollTop. Text
      // growing past the cap moves this without a scroll event, hence the observer.
      var syncFade = function () {
        var lh = parseFloat(getComputedStyle(taScroll).lineHeight) || 21;
        var above = taScroll.scrollHeight - taScroll.clientHeight + taScroll.scrollTop;
        taScroll.style.setProperty('--fade-top', Math.min(Math.max(above, 0), lh) + 'px');
      };
      if (typeof ResizeObserver !== 'undefined') {
        taRO = new ResizeObserver(syncFade);
        taRO.observe(ta);
      }
      on(taScroll, 'scroll', function () {
        syncFade();
        // A wheel or trackpad comes to rest on a line boundary, so no half line shows.
        clearTimeout(snapTimer);
        snapTimer = setTimeout(function () {
          var lh = parseFloat(getComputedStyle(taScroll).lineHeight) || 21;
          var top = Math.round(taScroll.scrollTop / lh) * lh;
          if (Math.abs(top - taScroll.scrollTop) > 0.5) taScroll.scrollTo({ top: top, behavior: 'smooth' });
        }, 150);
      }, { passive: true });
      on(ta, 'keydown', function (e) {
        if (slash && slash.handleKeydown(e)) return;
        if (e.isComposing || e.keyCode === 229) return;
        var hk = window.__hyloHotkeys;
        if (!hk) return;
        var combo = hk.comboOf(e);
        if (combo !== 'Enter' && !/\+Enter$/.test(combo || '')) return;
        var custom = hk.custom || {};
        if (combo === (custom['chat-send'] || 'Enter')) { e.preventDefault(); void api.send(); }
        // Enter/Shift+Enter already insert a newline natively; only that path
        // reveals a new trailing line in WebKit.
        else if (combo === (custom['chat-newline'] || 'Shift+Enter') && !/^(Shift\+)?Enter$/.test(combo)) {
          e.preventDefault();
          root.__hyloTextareaInsert(ta, ta.selectionStart, ta.selectionEnd, '\n');
        }
      });
    }

    function insertAtCaret(text, spaced) {
      var cur = ta ? ta.value : api.draft();
      var start = ta ? ta.selectionStart : cur.length;
      var end = ta ? ta.selectionEnd : start;
      var before = cur.slice(0, start);
      var after = cur.slice(end);
      var insert = text;
      if (spaced) {
        if (before.length > 0 && !/\s$/.test(before)) insert = ' ' + insert;
        if (after.length > 0 && !/^\s/.test(after)) insert += ' ';
      }
      if (ta) {
        root.__hyloTextareaInsert(ta, start, end, insert);
        return;
      }
      api.setDraft(before + insert + after);
      refreshContext();
    }
    // Offers the active note (and any editor selection) as one-click context chips.
    var usedSelection = '';
    function paneContext() {
      var pane = root.__hyloContentPane;
      var tab = pane && pane.contentPaneOpen && pane.tabs ? pane.tabs[pane.activeTab] : null;
      if (!tab || !tab.path) return null;
      var ed = root.__hyloEditor;
      var text = '';
      if (ed && ed.view && ed.currentPath === tab.path) {
        var sel = ed.view.state.selection.main;
        text = ed.view.state.sliceDoc(sel.from, sel.to).trim();
      }
      var stem = noteStem(tab.path);
      return { stem: stem, title: tab.title || stem, selection: text };
    }
    function contextChip(label, onClick) {
      var b = el('button', 'chat-context-chip');
      b.type = 'button';
      b.appendChild(el('span', 'chat-context-plus')).textContent = '+';
      b.appendChild(el('span', 'chat-context-label')).textContent = label;
      b.addEventListener('click', onClick);
      return b;
    }
    var ctxKey = null;
    function refreshContext() {
      if (!ctxRow || !ta) return;
      var c = ta.disabled ? null : paneContext();
      var chips = [];
      if (c && c.selection && c.selection !== usedSelection) {
        var lines = c.selection.split('\n').filter(function (l) { return l.trim(); }).length;
        chips.push({ key: 's:' + c.selection, label: 'Selection · ' + lines + (lines === 1 ? ' line' : ' lines'), run: function () {
          usedSelection = c.selection;
          var quote = c.selection.split('\n').map(function (l) { return '> ' + l; }).join('\n');
          var lead = ta.value.slice(0, ta.selectionStart);
          insertAtCaret((lead && !/\n$/.test(lead) ? '\n' : '') + '[[' + c.stem + ']]\n' + quote + '\n\n');
        } });
      } else if (c && c.stem && ta.value.indexOf('[[' + c.stem + ']]') === -1) {
        chips.push({ key: 'n:' + c.stem, label: c.title, run: function () {
          insertAtCaret('[[' + c.stem + ']]', true);
          ta.focus({ preventScroll: true });
        } });
      }
      var key = chips.map(function (x) { return x.key; }).join('|');
      if (key === ctxKey) return;
      ctxKey = key;
      ctxRow.replaceChildren.apply(ctxRow, chips.map(function (x) { return contextChip(x.label, x.run); }));
      ctxRow.hidden = !chips.length;
    }
    on(ta, 'focus', refreshContext);
    on(root, 'hylo:active-note', refreshContext);

    // The composer is the chat's resting focus: pointing at a control doesn't take
    // it, a plain click or typing hands it back, and a focused control that vanishes returns it.
    var lastFocus = null;
    // A request waits for the composer to be shown and enabled, unless focus goes elsewhere first.
    var wantFocus = false;
    function isEntry(el) {
      return !!(el && el.closest && el.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])'));
    }
    // WebKit leaves focus on an element that was hidden or removed, so that counts as nowhere too.
    function orphaned(a) {
      return !a || a === document.body || !a.isConnected || a.disabled || !a.getClientRects().length;
    }
    function focusIdle() {
      var a = document.activeElement;
      return orphaned(a) || (rootEl.contains(a) && !isEntry(a));
    }
    function focusComposer() {
      wantFocus = true;
      takeFocus();
    }
    function takeFocus() {
      if (!api.isVisible() || !wantFocus || !ta || ta.disabled || !rootEl.isConnected || !ta.getClientRects().length) return;
      wantFocus = false;
      if (document.activeElement !== ta) ta.focus({ preventScroll: true });
    }
    on(document, 'focusin', function (e) { if (e.target !== ta) wantFocus = false; });
    // Whatever closed over the chat (a dialog, the note pane) and has nowhere to put focus hands it here.
    root.__hyloFocusHome = focusComposer;
    on(rootEl, 'mousedown', function (e) {
      if (e.button !== 0 || isEntry(e.target)) return;
      if (e.target.closest('button, a[href], [role="button"]')) e.preventDefault();
    });
    on(rootEl, 'click', function (e) {
      if (e.detail === 0) return;
      var sel = window.getSelection && window.getSelection();
      if (sel && !sel.isCollapsed) return;
      if (focusIdle()) focusComposer();
    });
    // Typing after selecting text in the thread, where focus rests on the body.
    on(document, 'keydown', function (e) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.length !== 1 && e.keyCode !== 229) return;
      if (!orphaned(document.activeElement) || !rootEl.isConnected) return;
      if (ta && ta.offsetParent) focusComposer();
    });
    on(rootEl, 'focusin', function (e) { lastFocus = e.target; });
    on(rootEl, 'focusout', function (e) {
      if (!orphaned(e.target)) lastFocus = null;
    });
    function restoreLostFocus() {
      var gone = lastFocus;
      if (!gone || gone === ta || !orphaned(gone)) return;
      lastFocus = null;
      if (focusIdle()) focusComposer();
    }

    on(sendBtn, 'click', function () { void api.send(); });
    // Keeps the composer focused, so the palette opens on its caret.
    on(attachBtn, 'mousedown', function (e) { e.preventDefault(); });
    on(attachBtn, 'click', function () { if (slash) slash.toggle(); });
    on(fileInput, 'change', function () {
      var files = Array.prototype.slice.call(fileInput.files || []);
      fileInput.value = '';
      if (files.length) api.addImages(files);
    });
    on(ta, 'paste', function (e) {
      var files = (root.__hyloImageFilesFrom && root.__hyloImageFilesFrom(e.clipboardData)) || [];
      if (!files.length) return;
      e.preventDefault();
      api.addImages(files);
    });
    on(stopBtn, 'click', function () { void api.cancel(); });
    on(switchBtn, 'click', function (e) {
      var snap = api.state();
      var list = [{ icon: 'plus', label: 'New chat', sel: !snap.conversationId, run: function () { void api.openChat(''); } }];
      if (snap.chats.length) list.push('divider');
      var now = Date.now();
      snap.chats.forEach(function (c) {
        list.push({ label: c.title || 'Untitled chat', meta: R.formatTime(c.at, now), sel: c.id === snap.conversationId,
          run: function () { void api.openChat(c.id); } });
      });
      __hyloCardMenu.toggle(switchBtn, list, e, { align: 'start', cls: 'chat-switch-menu' });
    });
    on(triggersBtn, 'click', openTriggerSettings);
    on(pulseBtn, 'click', function (e) {
      e.stopPropagation();
      if (pulseOpen) closePulsePop();
      else openPulsePop();
    });
    on(pulseTriggersBtn, 'click', function () {
      closePulsePop();
      openTriggerSettings();
    });
    on(document, 'mousedown', function (e) {
      if (!pulseOpen) return;
      if (pulsePop && pulsePop.contains(e.target)) return;
      if (pulseBtn && pulseBtn.contains(e.target)) return;
      closePulsePop();
    });
    on(document, 'keydown', function (e) {
      if (pulseOpen && e.key === 'Escape') {
        e.stopPropagation();
        closePulsePop();
      }
    });
    on(jumpBtn, 'click', jumpToBottom);

    if (ta) {
      ta.value = api.draft();
      root.__hyloAutoResize(ta);
    }
    armComposerObserver();
    timeTimer = setInterval(updateTimes, 30000);

    return {
      render: render,
      visibleIds: visibleIds,
      draftValue: function () { return ta ? ta.value : api.draft(); },
      clearComposer: function () {
        if (!ta) return;
        ta.value = '';
        root.__hyloAutoResize(ta);
        show(hint, true);
      },
      focusComposer: focusComposer,
      destroy: function () {
        detaching = true;
        splitSettled();
        if (slash) { slash.close(); slash = null; }
        endGlide();
        if (seenRaf) { cancelAnimationFrame(seenRaf); seenRaf = 0; }
        rows.forEach(function (row) { row.destroy(); });
        shelf.forEach(function (row) { row.destroy(); });
        shelf.clear();
        if (root.__hyloFocusHome === focusComposer) root.__hyloFocusHome = null;
        clearTimeout(quietTimer);
        Rows.onCopied(null);
        listen.abort();
        if (timeTimer) { clearInterval(timeTimer); timeTimer = 0; }
        if (ro) { ro.disconnect(); ro = null; }
        if (taRO) { taRO.disconnect(); taRO = null; }
        if (contentRo) { contentRo.disconnect(); contentRo = null; }
        detaching = false;
      },
    };
  };
})(typeof window !== 'undefined' ? window : global);


// ── Search result selection ────────────────────────────────────────────────
// While Knowledge's graph view is showing, focus the matching node instead of
// opening the content pane; otherwise open the note in the content pane as usual.
// r is a row of GET /notes/search.
window.handleSearchResultSelection = function (r) {
  if (!r || !r.path) return false;
  var path = r.path;

  var hd = window._homeData;
  if (hd && hd.cy && hd.curType() === 'knowledge') {
    var node = hd.cy.getElementById(path);
    if (node && !node.empty()) {
      if (hd._focusedPath === path) hd._clearFocus();
      else hd._applyFocus(node);
      return true;
    }
    // Not in the currently-loaded graph — fall through to open in the content pane.
  }

  if (r.stamp && typeof window.openShortEntry === 'function') {
    void window.openShortEntry(path, r.stamp);
    return true;
  }

  if (window.__hyloContentPane) {
    void window.__hyloContentPane.openNoteInContentPane(path, r.name || 'Note',
      r.isKnowledge, false, r.isIndex, r.canCompile);
    return true;
  }
  return false;
};

// ── Agent bot avatar ────────────────────────────────────────────────────────
// Global (not a homeCtrl method) because the settings modal's agent-bots list
// renders in its own Alpine scope (settingsCtrl(), settings_modal.js)
// which doesn't inherit homeCtrl's methods — both call this directly instead.
function _agentBotHash(name) {
  var h = 0;
  name = name || '';
  for (var i = 0; i < name.length; i++) h = (Math.imul(31, h) + name.charCodeAt(i)) | 0;
  return Math.abs(h);
}
// Hashing each name straight into a bucket collides often at small n (birthday
// paradox: 8 buckets, a handful of bots) even with a good hash. Fed the full
// current list, resolve that by giving every bot its hashed first choice, then
// bumping collisions to the next free bucket — deterministic and collision-free
// as long as the list is no longer than the 8-color palette. Only enabled bots
// take part, so settings (which lists disabled ones too) matches the sidebar.
function _agentBotSlot(name, bots) {
  var n = 8;
  if (!bots || !bots.length) return _agentBotHash(name) % n;
  var used = new Array(n).fill(false);
  var mine = -1;
  for (var i = 0; i < bots.length; i++) {
    if (bots[i].enabled === false) continue;
    var bn = bots[i].name || '';
    var idx = _agentBotHash(bn) % n;
    var tries = 0;
    while (used[idx] && tries < n) { idx = (idx + 1) % n; tries++; }
    used[idx] = true;
    if (mine === -1 && bn === name) mine = idx;
  }
  return mine === -1 ? _agentBotHash(name) % n : mine;
}
// Each color slot has its own cheerful face, so a bot keeps one color and one
// face. A face is just two eyes, each a solid circle or ellipse, set on one of
// five spots; anim names the face's one-shot move in base.css.
var _BOT_EYES = {
  dot: function(x) { return '<circle cx="' + x + '" cy="0" r="5.4"/>'; },
  dotL: function(x) { return '<circle cx="' + x + '" cy="0" r="6.6"/>'; },
  dotS: function(x) { return '<circle cx="' + x + '" cy="0.6" r="3.8"/>'; },
  oval: function(x) { return '<ellipse cx="' + x + '" cy="0" rx="4.3" ry="6.6"/>'; },
  ovalW: function(x) { return '<ellipse cx="' + x + '" cy="0" rx="6.2" ry="4.2"/>'; },
};
// The four corners share one offset so the spot reads even at 20px.
var _BOT_C = [0, 0], _BOT_TL = [-8, -6], _BOT_TR = [8, -6], _BOT_BL = [-8, 6], _BOT_BR = [8, 6];
var _BOT_FACES = [
  { eyes: ['dot', 'dot'], at: _BOT_C, anim: 'squint' },
  { eyes: ['dotL', 'dotL'], at: _BOT_TR, anim: 'hop' },
  { eyes: ['oval', 'oval'], at: _BOT_C, anim: 'look' },
  { eyes: ['oval', 'dot'], at: _BOT_BL, tilt: 6, anim: 'wink' },
  { eyes: ['oval', 'dotS'], gap: 11, at: _BOT_TL, tilt: -8, anim: 'curious' },
  { eyes: ['dotS', 'dotS'], gap: 10, at: _BOT_BR, anim: 'wobble' },
  { eyes: ['dotL', 'dotS'], gap: 13, at: _BOT_BL, tilt: 5, anim: 'giggle' },
  { eyes: ['ovalW', 'ovalW'], gap: 13, at: _BOT_TL, anim: 'wave' },
];

// The avatar's disc colour, for anything else that stands for the bot.
window.agentBotColor = function(name, bots) {
  return 'var(--bot' + _agentBotSlot(name, bots) + ')';
};

window.agentBotAvatarSVG = function(name, bots) {
  var slot = _agentBotSlot(name, bots), f = _BOT_FACES[slot], gap = f.gap || 12;
  var eye = function(k, x) { return '<g class="eye eye--' + k + '">' + _BOT_EYES[k](x) + '</g>'; };
  return '<svg class="bot-face" data-anim="' + f.anim + '" style="--blink-at:' + (slot * 5 % 8) * 0.8 + 's"' +
    ' viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" style="fill:var(--bot' + slot + ')"/>' +
    '<g transform="translate(50 50) scale(1.3) translate(' + f.at[0] + ' ' + f.at[1] + ') rotate(' + (f.tilt || 0) + ')">' +
    '<g class="face"><g class="eyes">' + eye(f.eyes[0], -gap) + eye(f.eyes[1], gap) + '</g></g></g></svg>';
};

// Plays a face's one-shot move; the class clears itself when the move ends. A face
// that wasn't rendered never fires animationend, so a stale class restarts.
window.agentBotAvatarPlay = function(face) {
  if (!face) return;
  if (face.classList.contains('is-playing')) {
    if (Date.now() - face._playAt < 1500) return;
    face.classList.remove('is-playing');
    void face.getBoundingClientRect();
  }
  face._playAt = Date.now();
  face.classList.add('is-playing');
};
document.addEventListener('animationend', function(e) {
  var t = e.target;
  if (t.classList && t.classList.contains('face')) {
    var svg = t.closest('.bot-face');
    if (svg) svg.classList.remove('is-playing');
  }
});
// Rows that carry a bot avatar play it when the pointer comes onto the row.
document.addEventListener('pointerover', function(e) {
  var row = e.target.closest && e.target.closest('[data-avatar-hover]');
  if (!row || (e.relatedTarget && row.contains(e.relatedTarget))) return;
  window.agentBotAvatarPlay(row.querySelector('.bot-face'));
});

// ── Per-section list/grid layout preference ────────────────────────────────
// Knowledge/Memory/Favorites/Folders/Tags/Shorts each get their own list-vs-grid choice
// (all folders share the single 'folder' bucket, all of Knowledge's
// All/category items share the single 'knowledge' bucket, and every tag's
// drilldown shares the single 'tags' bucket — rather than one per selection).
// Knowledge's value can also be 'graph' — see setListView()/listViewKey().
function loadListViewModes() {
  try {
    var saved = JSON.parse(localStorage.getItem('hylo-list-view') || '{}');
    return { knowledge: saved && saved.knowledge === 'graph' ? 'graph' : 'list' };
  } catch (_) {
    return { knowledge: 'list' };
  }
}

// ── Sidebar reflow motion ────────────────────────────────────────────────
// When rows are added or removed (a tab opens or closes, a refresh lands),
// everything that stays slides from where it was instead of jumping, and
// what is new fades in. Capture before the change, play after it renders.
var __hyloSideFlipGen = 0;
function __hyloSideFlipTargets(nav) {
  return Array.prototype.filter.call(
    nav.querySelectorAll(':scope > :not(script), .home-side-child'),
    function (el) { return el.getClientRects().length > 0; });
}
// Content-relative, so a scroll in between doesn't read as movement.
function __hyloSideFlipTops(nav, els) {
  var base = nav.getBoundingClientRect().top - nav.scrollTop;
  var tops = new Map();
  els.forEach(function (el) { tops.set(el, el.getBoundingClientRect().top - base); });
  return tops;
}
function __hyloSideFlipFrame(el) {
  return el.classList.contains('home-side-child') ? el.closest('.home-side-nav > *') : null;
}
function __hyloSideFlipCapture() {
  var nav = document.querySelector('.home-side-nav');
  if (!nav) return null;
  var els = __hyloSideFlipTargets(nav);
  return { nav: nav, gen: ++__hyloSideFlipGen, before: __hyloSideFlipTops(nav, els) };
}
function __hyloSideFlipPlay(snap) {
  // A newer capture owns the motion; this one's "before" is stale.
  if (!snap || snap.gen !== __hyloSideFlipGen) return;
  var nav = snap.nav;
  var els = __hyloSideFlipTargets(nav);
  els.forEach(function (el) { if (el._flip) { el._flip.cancel(); el._flip = null; } });
  var after = __hyloSideFlipTops(nav, els);
  var cs = getComputedStyle(document.documentElement);
  var ms = parseFloat(cs.getPropertyValue('--motion-slow')) || 0;
  var ease = cs.getPropertyValue('--ease-out').trim() || 'ease-out';
  els.forEach(function (el) {
    var frame = __hyloSideFlipFrame(el);
    var b = snap.before.get(el);
    var fb = frame ? snap.before.get(frame) : 0;
    if (b === undefined || fb === undefined) {
      el._flip = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: ease });
      return;
    }
    var dy = (b - fb) - (after.get(el) - (frame ? after.get(frame) : 0));
    if (Math.abs(dy) < 0.5) return;
    el._flip = el.animate([{ transform: 'translateY(' + dy + 'px)' }, { transform: 'none' }], { duration: ms, easing: ease });
  });
}

// ── x-press ───────────────────────────────────────────────────────────────
// x-press="expr" runs on a left mouse press instead of waiting ~80ms for the
// release, like native sidebars and tab strips. Keyboard activation (a click
// with detail 0) and touch/pen taps still go through click, so a scroll
// gesture never activates. A child that must not activate its parent stops
// pointerdown (and click) itself. The press doesn't move focus either: the
// action already ran, and the mousedown that follows would undo any focus it set.
document.addEventListener('alpine:init', function () {
  Alpine.directive('press', function (el, { expression }, { evaluateLater, cleanup }) {
    var run = evaluateLater(expression);
    var pressed = false;
    function onPointerDown(e) {
      // Ctrl+click is the macOS secondary click.
      pressed = e.pointerType === 'mouse' && e.button === 0 && !e.ctrlKey;
      if (pressed) run(function () {}, { scope: { $event: e } });
    }
    function onMouseDown(e) {
      if (pressed) e.preventDefault();
    }
    function onClick(e) {
      if (pressed && e.detail > 0) { pressed = false; return; }
      run(function () {}, { scope: { $event: e } });
    }
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('mousedown', onMouseDown);
    el.addEventListener('click', onClick);
    cleanup(function () {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('mousedown', onMouseDown);
      el.removeEventListener('click', onClick);
    });
  });
});

// ── Home Alpine controller ────────────────────────────────────────────────
function homeCtrl() {
  var boot = JSON.parse(document.getElementById('home-boot').textContent);
  var SIDE_PANELS = [
    { id: 'chat', label: 'AI', autoFocus: true },
    { id: 'preview', label: 'Preview & Share', autoFocus: false },
  ];
  var SIDE_PANEL_MAP = Object.create(null);
  SIDE_PANELS.forEach(function (p) { SIDE_PANEL_MAP[p.id] = p; });
  var SIDE_PANE_WIDTH_KEY = 'hylo.sidePaneWidth';
  var SIDE_PANE_MIN = 320;
  var SIDE_PANE_DEFAULT = 396;
  var SIDE_PANE_MAX = 680;

  function loadSidePaneWidth() {
    try {
      var raw = localStorage.getItem(SIDE_PANE_WIDTH_KEY);
      if (raw == null) raw = localStorage.getItem('hylo.aiWidth');
      var v = parseInt(raw, 10);
      return isFinite(v) ? Math.min(SIDE_PANE_MAX, Math.max(SIDE_PANE_MIN, v)) : SIDE_PANE_DEFAULT;
    } catch (_) { return SIDE_PANE_DEFAULT; }
  }

  var ctrl = Object.assign(contentPaneCtrl(), homeImagesMixin(), homeGraphMixin(), homeShortsMixin(), {
    curKey: __hyloSectionKey(__hyloInitialSectionURL()),
    // Each of Knowledge/Memory/Favorites/Folders keeps its own list-vs-grid
    // choice (all folders share the single 'folder' bucket, and all of
    // Knowledge's All/category items share the single 'knowledge' bucket,
    // rather than one per selection) — see listViewKey()/setListView().
    listViewModes: loadListViewModes(),
    // Whose activity the Activity map shows; a view filter, so refresh drops it.
    activityActor: 'all',
    foldersOpen: true,
    knowledgeOpen: false,
    chatsOpen: false,
    sideCollapsed: (function () {
      try { return localStorage.getItem('hylo.sideCollapsed') === '1'; } catch (_) { return false; }
    })(),
    sidePaneOpen: false,
    sidePaneExpanded: false,
    sidePaneId: 'chat',
    sidePaneWidthPx: loadSidePaneWidth(),
    isSidePaneResizing: false,
    viewportWidth: window.innerWidth,
    sidebarWidth: 220,
    canvasViewingNote: false,
    agentBots: boot.bots || [],
    agentBotsLoaded: !!boot.bots,
    sideEmpty: { folders: false, knowledge: false },
    sideCount: { folders: 0, knowledge: 0 },
    selectedAgentBotId: '',
    isMac: /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent),
    shortcutRevision: 0,
    shortcutHint(id) { this.shortcutRevision; return window.__hyloHotkeys.hint(id); },
    toastText: '',
    toastKind: 'ok',
    toastVisible: false,
    toastAction: null, // {label, run, owner} — one button beside the text
    _toastTimer: null,
    init() {
      window.addEventListener('shortcuts:changed', () => { this.shortcutRevision++; });
      this.initContentPane();
      this.initImages();
      this.initGraph();
      this.initShorts();
      window._homeData = this;
      this.syncSideGroups();
      window.__hyloHotkeys.register('refresh', doHomeRefresh);
      var self = this;
      window.__hyloHotkeys.register('toggle-ai', function () { self.toggleSidePane('chat'); });
      window.__hyloHotkeys.register('toggle-sidebar', function () { self.toggleSidebar(); });
      this.sidebarWidth = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--home-side-w')) || 220;
      window.addEventListener('resize', function () { self.viewportWidth = window.innerWidth; });
      this._chat = window.__hyloChatCreate({
        isVisible: function () { return self.isChatPaneVisible(); },
        onMates: function (mates) { self.agentBots = mates; self.agentBotsLoaded = true; },
        onMate: function (id) {
          self.selectedAgentBotId = id;
        },
        onToast: function (text, kind) { self.showToast(text, kind); },
      });
      this._chat.start();
      var chatRoot = document.querySelector('#side-pane #chat-root');
      if (chatRoot) {
        this._chat.attach(chatRoot);
        void this._chat.bootstrap();
      }
      // The first render isn't an htmx swap, but arrives like one.
      __hyloSectionArrived(__hyloInitialSectionURL(), null);
    },
    botsEmpty() { return this.agentBotsLoaded && this.agentBots.length === 0; },
    botsUnread() { return this.agentBots.reduce(function (n, m) { return n + (m.unread || 0); }, 0); },

    toggleSidebar() {
      this.sideCollapsed = !this.sideCollapsed;
      try { localStorage.setItem('hylo.sideCollapsed', this.sideCollapsed ? '1' : '0'); } catch (_) {}
      this.closeSideFlyout();
      this._hideRailTip();
      this._railTarget = null;
      setTimeout(function () { window.dispatchEvent(new CustomEvent('hylo:split-settled')); }, 340);
    },

    _railTipEl: null,
    _railTipTimer: 0,
    _railTarget: null,
    _railTipAnchor: null,
    _railFlyoutAnchor: null,
    _railFlyoutEl: null,
    _railFlyoutKind: '',
    _railFlyoutCloseTimer: 0,

    _ensureRailTip() {
      if (this._railTipEl) return this._railTipEl;
      var el = document.createElement('div');
      el.className = 'side-tip';
      el.id = 'home-side-tip';
      el.setAttribute('popover', 'manual');
      el.setAttribute('role', 'tooltip');
      document.body.appendChild(el);
      this._railTipEl = el;
      return el;
    },

    _showRailTip(anchor, text) {
      if (!anchor || !text) return;
      var tip = this._ensureRailTip();
      if (this._railTipAnchor && this._railTipAnchor !== anchor) this._railTipAnchor.removeAttribute('aria-describedby');
      tip.textContent = text;
      anchor.setAttribute('aria-describedby', tip.id);
      this._railTipAnchor = anchor;
      if (!tip.matches(':popover-open')) tip.showPopover();
      var r = anchor.getBoundingClientRect();
      tip.style.left = Math.round(r.right + 10) + 'px';
      tip.style.top = Math.round(r.top + (r.height - tip.offsetHeight) / 2) + 'px';
    },

    _hideRailTip() {
      clearTimeout(this._railTipTimer);
      if (this._railTipAnchor) this._railTipAnchor.removeAttribute('aria-describedby');
      this._railTipAnchor = null;
      if (this._railTipEl && this._railTipEl.matches(':popover-open')) this._railTipEl.hidePopover();
    },

    _ensureSideFlyout() {
      if (this._railFlyoutEl) return this._railFlyoutEl;
      var self = this;
      var el = document.createElement('div');
      el.className = 'side-flyout';
      el.setAttribute('popover', 'manual');
      el.addEventListener('pointerenter', function () { clearTimeout(self._railFlyoutCloseTimer); });
      el.addEventListener('pointerleave', function () { self._scheduleFlyoutClose(); });
      el.addEventListener('focusin', function () { clearTimeout(self._railFlyoutCloseTimer); });
      el.addEventListener('focusout', function (e) { if (!el.contains(e.relatedTarget)) self._scheduleFlyoutClose(); });
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        e.preventDefault(); e.stopPropagation();
        var anchor = self._railFlyoutAnchor;
        self.closeSideFlyout();
        if (anchor && anchor.isConnected) anchor.focus();
      });
      document.addEventListener('pointerdown', function (e) {
        if (self._railFlyoutKind && !el.contains(e.target) && !(e.target.closest && e.target.closest('[data-flyout]'))) {
          self._hideRailTip();
          self._railTarget = null;
          self.closeSideFlyout();
        }
      }, true);
      document.body.appendChild(el);
      this._railFlyoutEl = el;
      return el;
    },

    _scheduleFlyoutClose() {
      var self = this;
      clearTimeout(this._railFlyoutCloseTimer);
      this._railFlyoutCloseTimer = setTimeout(function () { self.closeSideFlyout(); }, 150);
    },

    closeSideFlyout() {
      clearTimeout(this._railFlyoutCloseTimer);
      this._railFlyoutKind = '';
      if (this._railFlyoutEl && this._railFlyoutEl.matches(':popover-open')) {
        this._railFlyoutEl.hidePopover();
      }
    },

    openSideFlyout(kind, anchor) {
      if (!this.sideCollapsed || !anchor) return;
      var self = this;
      this._hideRailTip();
      clearTimeout(this._railFlyoutCloseTimer);

      var fly = this._ensureSideFlyout();
      fly.textContent = '';

      var head = document.createElement('div');
      head.className = 'side-flyout-head';
      head.textContent = kind === 'folders' ? 'Folders' : kind === 'knowledge' ? 'Knowledge' : 'Bots';
      fly.appendChild(head);

      var list = document.createElement('div');
      list.className = 'side-flyout-list';

      if (kind === 'folders') {
        var srcF = document.querySelectorAll('#home-side-folders-body .home-side-child');
        if (!srcF.length) return;
        srcF.forEach(function (orig) {
          var dir = orig.dataset.dropDir || '/';
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'side-nav-item home-side-child home-drop-target' + (self.curType() === 'folder' && self.curParam('path') === dir ? ' is-active' : '');
          btn.dataset.dropDir = dir;
          btn.innerHTML = orig.innerHTML;
          btn.addEventListener('click', function () {
            self.closeSideFlyout();
            self.go('/home/section?type=folder&path=' + encodeURIComponent(dir));
          });
          list.appendChild(btn);
        });
      } else if (kind === 'knowledge') {
        var srcK = document.querySelectorAll('#home-side-knowledge-body .home-side-child');
        if (!srcK.length) return;
        srcK.forEach(function (orig) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'side-nav-item home-side-child' + (orig.classList.contains('is-active') ? ' is-active' : '');
          btn.innerHTML = orig.innerHTML;
          btn.addEventListener('click', function () {
            self.closeSideFlyout();
            orig.click();
          });
          list.appendChild(btn);
        });
      } else if (kind === 'bots') {
        if (!this.agentBots.length) return;
        this.agentBots.forEach(function (m) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'side-nav-item home-side-child' + (self.isChatPaneVisible() && self.selectedAgentBotId === m.id ? ' is-active' : '');
          var av = document.createElement('span');
          av.className = 'avatar avatar--sm home-side-child-lead' + (m.working ? ' is-working' : '');
          if (window.agentBotAvatarSVG) av.innerHTML = window.agentBotAvatarSVG(m.name, self.agentBots);
          var name = document.createElement('span');
          name.className = 'home-side-child-name';
          name.textContent = m.name;
          btn.appendChild(av);
          btn.appendChild(name);
          if (m.unread > 0) {
            var cnt = document.createElement('span');
            cnt.className = 'home-side-count home-side-count--unread';
            cnt.textContent = String(m.unread);
            btn.appendChild(cnt);
          }
          btn.addEventListener('click', function () {
            self.closeSideFlyout();
            self.selectChatAgentBot(m.id);
          });
          list.appendChild(btn);
        });
      }

      fly.appendChild(list);
      if (!fly.matches(':popover-open')) fly.showPopover();
      var r = anchor.getBoundingClientRect();
      var top = Math.min(Math.max(8, r.top - 6), window.innerHeight - fly.offsetHeight - 8);
      fly.style.left = Math.round(r.right + 12) + 'px';
      fly.style.top = Math.round(Math.max(8, top)) + 'px';
      this._railFlyoutKind = kind;
      this._railFlyoutAnchor = anchor;
    },

    railHasFlyout(kind) {
      return (kind === 'folders' && !this.sideEmpty.folders) ||
        (kind === 'knowledge' && !this.sideEmpty.knowledge) ||
        (kind === 'bots' && this.agentBots.length > 3);
    },
    railServerLabel() {
      var servers = this.$store.servers;
      var active = servers.active();
      if (!active) return 'Server';
      var state = servers.state(servers.activeId);
      var label = {online: 'Connected', offline: 'Offline', auth_required: 'Sign-in required'}[state] || 'Connecting';
      return active.name + ' · ' + label;
    },
    railTipText(target) {
      var text = target.dataset.railTip || '';
      var key = target.dataset.railShortcut;
      return key ? text + '  ' + this.shortcutHint(key) : text;
    },
    sideRailOver(e) {
      if (!this.sideCollapsed) return;
      var target = e.target && e.target.closest ? e.target.closest('[data-rail-tip]') : null;
      if (target === this._railTarget) return;
      this._hideRailTip();
      this._railTarget = target;
      if (this._railFlyoutKind) {
        if (target === this._railFlyoutAnchor) { clearTimeout(this._railFlyoutCloseTimer); return; }
        this._scheduleFlyoutClose();
      }
      if (!target) return;
      var self = this;
      this._railTipTimer = setTimeout(function () {
        if (!self.sideCollapsed || self._railTarget !== target || !target.isConnected) return;
        var kind = target.dataset.flyout;
        if (self.railHasFlyout(kind)) self.openSideFlyout(kind, target);
        else self._showRailTip(target, self.railTipText(target));
      }, 220);
    },
    sideRailFocus(e) {
      if (!this.sideCollapsed) return;
      var target = e.target.closest('[data-rail-tip]');
      if (!target) return;
      this.closeSideFlyout();
      this._hideRailTip();
      this._showRailTip(target, this.railTipText(target));
    },
    sideRailKey(e) {
      if (!this.sideCollapsed) return;
      if (e.key === 'Escape') { this.closeSideFlyout(); this._hideRailTip(); return; }
      if (e.key !== 'ArrowRight') return;
      var target = e.target.closest('[data-flyout]');
      if (!target || !this.railHasFlyout(target.dataset.flyout)) return;
      e.preventDefault();
      this.openSideFlyout(target.dataset.flyout, target);
      this._railFlyoutEl.querySelector('button')?.focus();
    },
    sideRailLeave() {
      this._hideRailTip();
      this._railTarget = null;
      if (this._railFlyoutKind) this._scheduleFlyoutClose();
    },

    // The groups' bodies are server-rendered and morphed by /home/refresh;
    // each carries a .home-side-meta with its count and emptiness.
    syncSideGroups() {
      for (var k of ['folders', 'knowledge']) {
        var meta = document.querySelector('#home-side-' + k + '-body .home-side-meta');
        this.sideEmpty[k] = !!meta && meta.hasAttribute('data-empty');
        this.sideCount[k] = meta ? Number(meta.dataset.count) || 0 : 0;
      }
    },

    // One list/grid bucket per section type, so every folder (and every tag) shares one.
    listViewKey() { return this.curType(); },
    curParams() { return __hyloSectionParams(this.curKey); },
    curType() { return this.curParams().get('type') || ''; },
    curParam(name) { return this.curParams().get(name) || ''; },
    currentListView() { return this.listViewKey() === 'knowledge' ? (this.listViewModes.knowledge || 'list') : 'list'; },
    setListView(mode) {
      if (this.listViewKey() !== 'knowledge') return;
      this.listViewModes.knowledge = mode === 'graph' ? 'graph' : 'list';
      try { localStorage.setItem('hylo-list-view', JSON.stringify(this.listViewModes)); } catch (_) { /* ignore */ }
      this.go(this._knowledgeURL(this.curParam('index')));
    },
    _knowledgeURL(index) {
      var url = '/home/section?type=knowledge&view=' + (this.listViewModes.knowledge || 'list');
      if (index) url += '&index=' + encodeURIComponent(index);
      return url;
    },

    selectSideGroup(kind) {
      this._hideRailTip();
      this.closeSideFlyout();
      if (kind !== 'folders' && kind !== 'knowledge') return;
      if (!this.sideCollapsed && !this.sideEmpty[kind]) {
        var openKey = kind + 'Open';
        this[openKey] = !this[openKey];
        if (!this[openKey]) return;
      }
      if (kind === 'folders') {
        var first = document.querySelector('#home-side-folders-body .home-side-child');
        this.go('/home/section?type=folder&path=' + encodeURIComponent(first?.dataset.dropDir || '/'));
      } else if (kind === 'knowledge') {
        this.selectKnowledgeIndex('');
      }
    },

    selectKnowledgeIndex(path) { this.go(this._knowledgeURL(path)); },

    // Switching tag from the filtered list's picker skips the tag wall.
    selectTag(tag) { this.go('/home/section?type=tags&tag=' + encodeURIComponent(tag)); },

    tagListClick(e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var more = t.closest('.tag-list-more');
      if (more) {
        e.stopPropagation();
        this.tagMenu(more, more.dataset.tag, e);
        return;
      }
      var row = t.closest('.tag-list-row');
      if (row) this.selectTag(row.dataset.tag);
    },

    tagListKey(e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('tag-list-row')) this.selectTag(t.dataset.tag);
    },

    filterTagList(list, q) {
      if (!list) return false;
      var s = (q || '').trim().toLowerCase();
      var rows = list.children, shown = 0;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (!r.classList.contains('tag-list-row')) continue;
        var hasTag = r.dataset.tag != null;
        var tl = hasTag ? (r._tl || (r._tl = r.dataset.tag.toLowerCase())) : '';
        var ok = !s || (hasTag && tl.indexOf(s) !== -1);
        if (r.hidden === ok) r.hidden = !ok;
        if (ok && hasTag) shown++;
      }
      return !!s && shown === 0;
    },

    tagMenu(btn, tag, e) {
      var self = this;
      __hyloCardMenu.toggle(btn, [
        { icon: 'pencil', label: 'Rename', run: function() { void self.renameTag(tag); } },
        'divider',
        { icon: 'trash', label: 'Delete', danger: true, run: function() { void self.deleteTag(tag); } },
      ], e);
    },

    async renameTag(tag) {
      var to = await window.showConfirm({
        title: 'Rename tag',
        message: 'Every note with #' + tag + ' is rewritten. Renaming to a tag that already exists merges the two.',
        input: { value: tag, placeholder: 'New tag' },
        confirmLabel: 'Rename', danger: false,
      });
      if (!to || to.replace(/^#+/, '') === tag) return;
      var resp = await this._rewriteTag('rename', { tag: tag, to: to });
      if (resp) this._afterTagRewrite(resp.to);
    },

    async deleteTag(tag) {
      var ok = await window.showConfirm({
        titleHTML: '<span class="confirm-title-icon">' + hyloIcon('trash', 'width="13" height="13"') + '</span>Delete tag',
        message: '#' + tag + ' is removed from every note. Inline tags keep their word, without the #. This can\'t be undone.',
        confirmLabel: 'Delete', danger: true,
      });
      if (!ok) return;
      if (await this._rewriteTag('delete', { tag: tag })) this._afterTagRewrite('');
    },

    async _rewriteTag(op, body) {
      var resp = await fetch('/api/tag/' + op, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!resp.ok) {
        if (window.showError) window.showError((await resp.text()).trim() || 'Request failed', op === 'rename' ? 'Could not rename tag' : 'Could not delete tag');
        return null;
      }
      return resp.json();
    },

    // Every parked list may show the old tag; the server is current on return.
    _afterTagRewrite(tag) {
      __hyloSectionCacheInvalidate();
      this.go('/home/section?type=tags' + (tag ? '&tag=' + encodeURIComponent(tag) : ''));
    },

    isCanvasSection() {
      var t = this.curType();
      return t === 'shorts' || t === 'images' || t === 'overview' || t === 'activity';
    },
    isGraphSplit() {
      return this.curType() === 'knowledge' && this.curParam('view') === 'graph';
    },
    isCanvasMode() {
      return this.isCanvasSection() && !this.canvasViewingNote;
    },
    isEditorVisible() {
      return !this.isCanvasMode() && !(this.sidePaneOpen && this.sidePaneExpanded);
    },
    isChatPaneVisible() {
      return this.sidePaneOpen && this.sidePaneId === 'chat';
    },
    isPreviewPaneVisible() {
      return this.sidePaneOpen && this.sidePaneId === 'preview';
    },
    activeSidePanel() {
      if (this.sidePaneId === 'preview' && this.previewPanelTitle) {
        return { id: 'preview', label: this.previewPanelTitle(), autoFocus: false };
      }
      return SIDE_PANEL_MAP[this.sidePaneId] || SIDE_PANELS[0];
    },
    sidePaneWidth() {
      var side = this.sideCollapsed ? 64 : this.sidebarWidth;
      return Math.min(this.sidePaneWidthPx, Math.max(SIDE_PANE_MIN, this.viewportWidth - side - 430));
    },
    isListAutoCollapsed() {
      if (!this.sidePaneOpen || this.sidePaneExpanded || (this.isCanvasSection() && this.curType() !== 'shorts')) return false;
      var side = this.sideCollapsed ? 64 : this.sidebarWidth;
      return this.viewportWidth < side + this.sidePaneWidth() + this.listWidth + 430;
    },
    isListCollapsed() {
      return this.listCollapsed || this.isListAutoCollapsed();
    },
    isListHidden() {
      return this.isCanvasMode() ? false : (this.isListCollapsed() || (this.isCanvasSection() && this.canvasViewingNote));
    },

    _shortsEnterFrom: '',
    go(url) {
      var prevType = this.curType();
      var prevGraph = this.isGraphSplit();
      var prevCollapsed = this.isListCollapsed();
      this.canvasViewingNote = false;
      this.sidePaneExpanded = false;
      this.curKey = __hyloSectionKey(url);
      var nextType = this.curType();

      // Match .home-list-pane's slide motion when entering Shorts from a different side width.
      if (nextType === 'shorts') {
        if (prevType !== 'shorts' && (prevCollapsed || prevType === 'overview' || prevType === 'activity' || prevType === 'images')) {
          this._shortsEnterFrom = '0px';
        } else if (prevGraph) {
          this._shortsEnterFrom = this.graphSplitPct + '%';
        } else {
          this._shortsEnterFrom = '';
        }
      } else {
        this._shortsEnterFrom = '';
      }

      // Leaving Shorts (which lives inside .is-canvas-mode with flex-basis: 0) for a
      // regular list or Graph: seed .home-list-pane from the visible --list-w so it
      // doesn't replay a 0 → 280px slide when the side column was already open.
      if (prevType === 'shorts' && !prevCollapsed && !this.isCanvasSection()) {
        var listPane = document.querySelector('.home-list-pane');
        if (listPane) {
          var w = this.listWidth + 'px';
          listPane.style.transition = 'none';
          listPane.style.width = w;
          listPane.style.flexBasis = w;
          void listPane.offsetWidth;
          requestAnimationFrame(function () {
            listPane.style.transition = '';
            listPane.style.width = '';
            listPane.style.flexBasis = '';
          });
        }
      }

      if ((!this.isCanvasSection() || nextType === 'shorts') && this.listCollapsed) {
        this.listCollapsed = false;
      }
      this.lightbox = null;
      if (this.selectMode) this.exitSelectMode();
      if (!__hyloSectionTryRestore(url)) __hyloSectionFetch(url);
    },

    reloadActiveSection() {
      __hyloSectionCacheInvalidate();
      this.activityActor = 'all';
      if (this._chat && this.isChatPaneVisible()) this._chat.reload();
      var unfiltered = __hyloSectionUnfiltered(this.curKey);
      if (unfiltered !== this.curKey) {
        this.go(unfiltered);
        return;
      }
      __hyloSectionFetch(this.curKey);
    },

    _persistSidePaneWidth() {
      try { localStorage.setItem(SIDE_PANE_WIDTH_KEY, String(this.sidePaneWidthPx)); } catch (_) {}
    },

    _notifySidePanelHidden(id) {
      if (id === 'preview' && this._onPreviewPaneHide) this._onPreviewPaneHide();
    },

    _notifySidePanelShown(id) {
      var panel = SIDE_PANEL_MAP[id];
      if (id === 'chat') {
        if (this._chat) this._chat.visibilityChanged();
        if (panel && panel.autoFocus) {
          var ta = document.querySelector('#side-pane #chat-textarea');
          if (ta) ta.focus({ preventScroll: true });
        }
      } else if (id === 'preview') {
        if (this._onPreviewPaneShow) this._onPreviewPaneShow();
      }
    },

    openSidePane(id, opts) {
      var target = (id && SIDE_PANEL_MAP[id]) ? id : 'chat';
      var wasOpen = this.sidePaneOpen;
      var prevId = this.sidePaneId;
      if (target === 'chat' && opts && opts.agentBotId && this._chat) {
        this._chat.tryOpen(opts.agentBotId);
      }
      if (wasOpen && prevId !== target) this._notifySidePanelHidden(prevId);
      this.sidePaneId = target;
      this.sidePaneOpen = true;
      var self = this;
      this.$nextTick(function () {
        if (!self.sidePaneOpen || self.sidePaneId !== target) return;
        self._notifySidePanelShown(target);
      });
      if (!wasOpen) {
        setTimeout(function () { window.dispatchEvent(new CustomEvent('hylo:split-settled')); }, 340);
      }
    },

    closeSidePane() {
      if (!this.sidePaneOpen) return;
      var prevId = this.sidePaneId;
      this.sidePaneOpen = false;
      this.sidePaneExpanded = false;
      this._notifySidePanelHidden(prevId);
      var pane = document.getElementById('side-pane');
      if (pane && pane.contains(document.activeElement)) {
        document.activeElement.blur();
        if (this.isEditorVisible() && this.activeTab >= 0) __hyloFocusEditor();
      }
      setTimeout(function () { window.dispatchEvent(new CustomEvent('hylo:split-settled')); }, 340);
    },

    toggleSidePane(id) {
      if (id && SIDE_PANEL_MAP[id]) {
        if (this.sidePaneOpen && this.sidePaneId === id) this.closeSidePane();
        else this.openSidePane(id);
        return;
      }
      if (this.sidePaneOpen) this.closeSidePane();
      else this.openSidePane();
    },

    toggleSidePaneExpanded() {
      this.sidePaneExpanded = !this.sidePaneExpanded;
      setTimeout(function () { window.dispatchEvent(new CustomEvent('hylo:split-settled')); }, 340);
    },

    openAiPane(agentBotId) {
      this.openSidePane('chat', agentBotId ? { agentBotId: agentBotId } : null);
    },

    closeAiPane() {
      this.closeSidePane();
    },

    toggleAiPane() {
      this.toggleSidePane('chat');
    },

    startSidePaneResize(e) {
      e.preventDefault();
      var self = this;
      var MAIN_FLOOR = 430;
      if (e.detail === 2) {
        this.sidePaneWidthPx = SIDE_PANE_DEFAULT;
        this._persistSidePaneWidth();
        setTimeout(function () { window.dispatchEvent(new CustomEvent('hylo:split-settled')); }, 340);
        return;
      }
      var shell = document.querySelector('.home-shell');
      var side = shell && shell.querySelector('.home-side');
      if (!shell) return;
      var shellRect = shell.getBoundingClientRect();
      var sideW = side ? side.getBoundingClientRect().width : 0;

      self.isSidePaneResizing = true;
      var prevCursor = document.body.style.cursor;
      var prevUserSelect = document.body.style.userSelect;
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';

      var capture = document.createElement('div');
      capture.style.cssText = 'position:fixed;inset:0;z-index:9999;cursor:col-resize;';
      document.body.appendChild(capture);

      var latestW = self.sidePaneWidth();
      var rafId = null;
      function applyWidth() {
        rafId = null;
        shell.style.setProperty('--side-pane-w', latestW + 'px');
      }
      function onMove(ev) {
        var availMax = Math.max(SIDE_PANE_MIN, Math.min(SIDE_PANE_MAX, Math.floor(shellRect.width - sideW - MAIN_FLOOR)));
        var raw = Math.round(shellRect.right - ev.clientX);
        latestW = Math.min(availMax, Math.max(SIDE_PANE_MIN, raw));
        if (rafId == null) rafId = requestAnimationFrame(applyWidth);
      }
      function onUp() {
        if (rafId != null) { cancelAnimationFrame(rafId); applyWidth(); }
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
        capture.remove();
        document.body.style.cursor = prevCursor;
        document.body.style.userSelect = prevUserSelect;
        self.isSidePaneResizing = false;
        self.sidePaneWidthPx = latestW;
        self._persistSidePaneWidth();
        window.dispatchEvent(new CustomEvent('hylo:split-settled'));
      }
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    },

    selectChatAgentBot(agentBotId) {
      this.openAiPane(agentBotId);
    },

    agentBotAvatar(name) {
      return window.agentBotAvatarSVG(name, this.agentBots);
    },
    // Rewrites the face only when it changed: every list refresh would restart its moves.
    paintAvatar(el, name) {
      var svg = this.agentBotAvatar(name);
      if (el._avatar === svg) return;
      el._avatar = svg;
      el.innerHTML = svg;
    },

    agentBotColor(name) {
      return window.agentBotColor(name, this.agentBots);
    },

    // Any caller (e.g. the drag-to-move flow) can use the .run-toast element, not just agent runs.
    showToast(text, kind, action) {
      this.toastText = text;
      this.toastKind = kind === 'err' ? 'err' : 'ok';
      this.toastAction = action || null;
      this.toastVisible = true;
      if (this._toastTimer) clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => { this.toastVisible = false; }, 6000);
    },
    runToastAction() {
      var a = this.toastAction;
      this.toastVisible = false;
      if (a) a.run();
    },

  });

  return ctrl;
}


document.addEventListener('alpine:init', function() {
  Alpine.directive('truncate-fade', function(el, _binding, { cleanup }) {
    var frame = null, disposed = false, fonts = document.fonts;
    function schedule() {
      if (disposed || frame !== null) return;
      frame = requestAnimationFrame(function() {
        frame = null;
        el.toggleAttribute('data-truncated', el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1);
      });
    }
    var resize = new ResizeObserver(schedule);
    var text = new MutationObserver(schedule);
    resize.observe(el);
    text.observe(el, { childList: true, characterData: true, subtree: true });
    if (fonts) {
      fonts.addEventListener('loadingdone', schedule);
      fonts.ready.then(schedule);
    }
    schedule();
    cleanup(function() {
      disposed = true;
      resize.disconnect();
      text.disconnect();
      if (fonts) fonts.removeEventListener('loadingdone', schedule);
      if (frame !== null) cancelAnimationFrame(frame);
    });
  });
  Alpine.directive('tab-strip', function(strip, { expression }, { evaluateLater, cleanup }) {
    var reveal = evaluateLater(expression);
    var frame = null, dragFrame = null, speed = 0, lastTime = 0, dragSource = null;
    function schedule() {
      if (frame !== null) return;
      frame = requestAnimationFrame(function() {
        frame = null;
        if (!dragSource) reveal();
      });
    }
    var resize = new ResizeObserver(schedule);
    function observeTabs() {
      if (dragSource && !strip.contains(dragSource)) endDrag();
      resize.disconnect();
      resize.observe(strip);
      strip.querySelectorAll('.content-pane-tab').forEach(function(tab) { resize.observe(tab); });
      schedule();
    }
    var mutations = new MutationObserver(observeTabs);
    mutations.observe(strip, { childList: true });
    observeTabs();

    function stopDrag() {
      if (dragFrame !== null) cancelAnimationFrame(dragFrame);
      dragFrame = null;
      speed = 0;
      lastTime = 0;
    }
    function scrollDrag(time) {
      if (!dragSource || !strip.contains(dragSource)) { endDrag(); return; }
      var elapsed = lastTime ? Math.min(32, time - lastTime) : 16;
      lastTime = time;
      strip.scrollLeft += speed * elapsed;
      dragFrame = requestAnimationFrame(scrollDrag);
    }
    function startDrag(e) {
      if (!e.defaultPrevented) dragSource = e.target.closest('.content-pane-tab[draggable="true"]');
    }
    function dragOver(e) {
      if (!dragSource) return;
      if (!strip.contains(dragSource)) { endDrag(); return; }
      e.preventDefault();
      var rect = strip.getBoundingClientRect();
      var edge = Math.min(48, rect.width / 3);
      speed = e.clientX < rect.left + edge ? -0.6 * (1 - Math.max(0, e.clientX - rect.left) / edge)
        : e.clientX > rect.right - edge ? 0.6 * (1 - Math.max(0, rect.right - e.clientX) / edge) : 0;
      if (!speed) stopDrag();
      else if (dragFrame === null) dragFrame = requestAnimationFrame(scrollDrag);
    }
    function endDrag() {
      if (!dragSource) return;
      dragSource = null;
      stopDrag();
      schedule();
    }
    function dragLeave(e) {
      if (!strip.contains(e.relatedTarget)) stopDrag();
    }
    strip.addEventListener('dragstart', startDrag);
    strip.addEventListener('dragover', dragOver);
    strip.addEventListener('dragleave', dragLeave);
    document.addEventListener('dragend', endDrag);
    document.addEventListener('drop', endDrag);
    cleanup(function() {
      resize.disconnect();
      mutations.disconnect();
      if (frame !== null) cancelAnimationFrame(frame);
      stopDrag();
      strip.removeEventListener('dragstart', startDrag);
      strip.removeEventListener('dragover', dragOver);
      strip.removeEventListener('dragleave', dragLeave);
      document.removeEventListener('dragend', endDrag);
      document.removeEventListener('drop', endDrag);
    });
  });
});

  // Content-pane chrome: tabs, split, rename, compile.
  // The editor session is editor_session.js, concatenated just before this file.
  var __hyloEditorTabSeq = 0;
  function __hyloEditorNewTabId() {
    __hyloEditorTabSeq = (__hyloEditorTabSeq + 1) % 1000;
    return Date.now() * 1000 + __hyloEditorTabSeq;
  }

  var CONTENT_PANE_MAX_TABS = 10;
  function __hyloIsKnowledgePath(path) {
    return (path || '').indexOf('/_knowledge/') === 0;
  }

  function __hyloIsIndexPath(path) {
    return (path || '').indexOf('/_knowledge/_indexes/') === 0;
  }

  function __hyloTabKind(path, isKnowledge, isIndex, isShort, isMemory) {
    var p = path || '';
    if (isKnowledge || isIndex || __hyloIsKnowledgePath(p)) return 'knowledge';
    if (isShort || p.indexOf('/_shorts/') === 0) return 'shorts';
    if (isMemory || p.indexOf('/_memory/') === 0) return 'memory';
    return 'note';
  }
  // Oldest evictable tab index, or -1. Skips the active tab and any
  // unmaterialized tab that still has real content (_pendingContent) — an
  // empty one is free to evict, or it'd sit protected forever and push out
  // real notes instead.
  function __hyloOldestEvictableTabIdx(tabs, activeTab) {
    var oldestIdx = -1, oldestId = Infinity;
    for (var j = 0; j < tabs.length; j++) {
      if (j !== activeTab && !tabs[j]._pendingContent && tabs[j].id < oldestId) { oldestIdx = j; oldestId = tabs[j].id; }
    }
    return oldestIdx;
  }

  // ── Global note-card helper ───────────────────────────────────────────────────
  function __hyloOpenNote(el) {
    var d = el && el.dataset; if (!d || !d.notePath) return;
    var pane = window.__hyloContentPane;
    if (pane) void pane.openNoteInContentPane(d.notePath, d.noteTitle || 'Note',
      d.noteIsKnowledge === 'true', d.notePinned === 'true', d.noteIsIndex === 'true',
      d.noteCanCompile === 'true', d.noteIsShort === 'true', d.noteIsMemory === 'true');
  }

  // Note actions by path, shared by the editor and every note card; open tabs
  // and lists then follow the live feed.
  async function __hyloNoteActionFailed(resp, title) {
    var text = ''; try { text = (await resp.text()).trim(); } catch (_) {}
    window.showError(text || 'Server error (' + resp.status + ').', title);
  }

  async function __hyloSetNotePinned(path, pinned) {
    var resp = await fetch('/api/vault/pin', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:path,pinned:!!pinned})});
    if (!resp.ok) { await __hyloNoteActionFailed(resp, pinned ? 'Could not add to favorites' : 'Could not remove from favorites'); return false; }
    if (window.__hyloContentPane) window.__hyloContentPane.notePinned(path, !!pinned);
    return true;
  }

  async function __hyloDeleteNote(path, title) {
    var confirmed = await window.showConfirm({titleHTML:'<span class="confirm-title-icon">' + hyloIcon('trash', 'width="13" height="13"') + '</span>Delete note',message:'"'+title+'" will be permanently deleted.',confirmLabel:'Delete',danger:true});
    if (!confirmed) return false;
    var resp = await fetch('/api/vault/delete', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path:path})});
    if (!resp.ok) { await __hyloNoteActionFailed(resp, 'Could not delete'); return false; }
    if (window.__hyloContentPane) window.__hyloContentPane.noteDeleted(path);
    return true;
  }

  function __hyloNoteCardMenu(btn, e) {
    var card = btn.closest('.note-card');
    var d = card.dataset;
    var path = d.notePath, title = d.noteTitle, pinned = d.notePinned === 'true';
    var items = [
      { icon: 'favorite', label: pinned ? 'Remove from favorites' : 'Add to favorites', run: function() { __hyloSetNotePinned(path, !pinned); } },
    ];
    if (window.__hyloNoteCanMove && __hyloNoteCanMove(card)) {
      items.push({
        icon: 'folder',
        label: 'Move to…',
        trailingIcon: 'chevron-right',
        keepOpen: true,
        run: function() { __hyloOpenNoteMoveMenu(card); },
      });
    }
    items.push('divider');
    items.push({ icon: 'trash', label: 'Delete', danger: true, run: function() { __hyloDeleteNote(path, title); } });
    __hyloCardMenu.toggle(btn, items, e);
  }

  // Strips a trailing .md/.markdown (case-insensitive) — mirrors the server's
  // accepted extensions (internal/util/markdown.go's markdownExts), so the
  // rename box's "bare name" and its no-op check agree with what actually
  // counts as a name change.
  function __hyloStripMdExt(name) {
    return (name || '').replace(/\.(md|markdown)$/i, '');
  }

  var LIST_MIN_PX = 240;
  var LIST_MAX_PX = 420;
  var LIST_DEFAULT_PX = 280;
  var LIST_EDITOR_MIN_PX = 420;
  var PREVIEW_STORE_KEY = 'hylo.preview-panel';
  var PREVIEW_DEFAULT_BOTTOM = 280;
  var PREVIEW_MIN_BOTTOM = 160;
  var PREVIEW_DEFAULT_RIGHT = 380;
  var PREVIEW_MIN_RIGHT = 260;

  function __hyloClampListWidth(px, mainWidth) {
    var cap = mainWidth ? Math.max(LIST_MIN_PX, Math.min(LIST_MAX_PX, mainWidth - LIST_EDITOR_MIN_PX)) : LIST_MAX_PX;
    return Math.round(Math.min(cap, Math.max(LIST_MIN_PX, px)));
  }

  // "/a/b/Note.md" -> "a/b"; "" at the vault root.
  function __hyloNoteDir(path) {
    var p = String(path || '').replace(/^\/+/, '');
    var slash = p.lastIndexOf('/');
    return slash > 0 ? p.slice(0, slash) : '';
  }

  // ── Content-pane controller factory ────────────────────────────────────────────────
  function contentPaneCtrl() {
    return {
      contentPaneOpen: true, tabs: [], activeTab: -1,
      tabFadeL: false, tabFadeR: false,
      tabDragId: null, tabDragOverId: null,
      get tabDragIdx() {
        var id = this.tabDragId;
        return this.tabs.findIndex(function(tab) { return tab.id === id; });
      },
      get tabDragOverIdx() {
        var id = this.tabDragOverId;
        return this.tabs.findIndex(function(tab) { return tab.id === id; });
      },
      agentWriting: false,
      renaming: false,
      _renameSubmitting: false,
      _renameCheckTimer: null,
      listWidth: LIST_DEFAULT_PX, graphSplitPct: 50, listCollapsed: false, isPaneResizing: false,
      previewOpen: false, previewDock: 'bottom',
      previewSize: PREVIEW_DEFAULT_BOTTOM, isPreviewResizing: false,
      _previewBottomH: PREVIEW_DEFAULT_BOTTOM, _previewRightW: PREVIEW_DEFAULT_RIGHT,
      _previewInst: null, _previewRo: null, _previewDocTimer: null,

      toggleListPane() {
        if (this.isCanvasSection && this.isCanvasSection() && this.canvasViewingNote) {
          this.canvasViewingNote = false;
          return;
        }
        if (this.isListAutoCollapsed()) {
          this.closeAiPane();
          this.listCollapsed = false;
        } else {
          this.listCollapsed = !this.listCollapsed;
        }
        try { localStorage.setItem('hylo.listCollapsed', this.listCollapsed ? '1' : '0'); } catch (_) {}
      },

      startPaneResize(e) {
        e.preventDefault();
        var self = this;
        var graphMode = !!(this.isGraphSplit && this.isGraphSplit());
        if (e.detail === 2) {
          if (graphMode) {
            this.graphSplitPct = 50;
            setTimeout(function() { window.dispatchEvent(new CustomEvent('hylo:split-settled')); }, 340);
          } else {
            this.listWidth = LIST_DEFAULT_PX;
            try { localStorage.setItem('hylo.listWidth', String(LIST_DEFAULT_PX)); } catch (_) {}
          }
          return;
        }
        var shell = document.querySelector('.home-shell');
        var main = shell && shell.querySelector('.home-main');
        if (!main) return;
        var mainRect = main.getBoundingClientRect();

        self.isPaneResizing = true;
        var prevCursor = document.body.style.cursor;
        var prevUserSelect = document.body.style.userSelect;
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';

        var capture = document.createElement('div');
        capture.style.cssText = 'position:fixed;inset:0;z-index:9999;cursor:col-resize;';
        document.body.appendChild(capture);

        var latestW = self.listWidth;
        var latestPct = self.graphSplitPct;
        var rafId = null;
        function applyWidth() {
          rafId = null;
          if (graphMode) shell.style.setProperty('--graph-w', latestPct + '%');
          else shell.style.setProperty('--list-w', latestW + 'px');
        }
        function onMove(ev) {
          if (graphMode) {
            var pct = mainRect.width > 0 ? ((ev.clientX - mainRect.left) / mainRect.width) * 100 : 50;
            latestPct = Math.round(Math.min(70, Math.max(30, pct)) * 10) / 10;
          } else {
            latestW = __hyloClampListWidth(ev.clientX - mainRect.left, mainRect.width);
          }
          if (rafId == null) rafId = requestAnimationFrame(applyWidth);
        }
        function onUp() {
          if (rafId != null) { cancelAnimationFrame(rafId); applyWidth(); }
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          capture.remove();
          document.body.style.cursor = prevCursor;
          document.body.style.userSelect = prevUserSelect;
          self.isPaneResizing = false;
          if (graphMode) {
            self.graphSplitPct = latestPct;
            window.dispatchEvent(new CustomEvent('hylo:split-settled'));
          } else {
            self.listWidth = latestW;
            try { localStorage.setItem('hylo.listWidth', String(latestW)); } catch (_) {}
          }
        }
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      },

      // Per vault: switching vaults keeps the origin, and the old tabs would
      // point at notes the new vault doesn't have.
      _storeKey: 'hylo.content-pane',

      _persist() {
        try {
          localStorage.setItem(this._storeKey, JSON.stringify({
            // A not-yet-materialized tab (no path) has nothing worth
            // persisting across a reload: if it's still empty, dropping it
            // is a no-op; if the user typed something,
            // __hyloEditorMaterializeTab already gave it a real path
            // before this next persist call fires.
            tabs: this.tabs.filter(function(t){ return !!t.path; }).map(function(t){
              var isIndex = !!t.isIndex || __hyloIsIndexPath(t.path);
              var isKnowledge = !!t.isKnowledge || (__hyloIsKnowledgePath(t.path) && !isIndex);
              return {id:t.id, title:t.title, path:t.path, isKnowledge:isKnowledge, pinned:!!t.pinned, isIndex:isIndex, canCompile:!isKnowledge && !isIndex && !!t.canCompile, kind:__hyloTabKind(t.path, isKnowledge, isIndex, t.kind === 'shorts', t.kind === 'memory')};
            }),
            // By id: drafts are left out above, so an index would point at the wrong tab.
            activeId: this.tabs[this.activeTab] ? this.tabs[this.activeTab].id : null,
            activeTab: this.activeTab,
          }));
        } catch(_) {}
      },

      scrollActiveTabIntoView() {
        var self = this;
        this.$nextTick(function() {
          var strip = self.$refs && self.$refs.tabStrip;
          if (!strip || !strip.clientWidth) return;
          var active = strip.querySelector('.content-pane-tab.is-active');
          if (active) {
            var viewport = strip.getBoundingClientRect();
            var rect = active.getBoundingClientRect();
            var edge = parseFloat(getComputedStyle(strip).getPropertyValue('--tab-edge')) || 0;
            var left = viewport.left + edge;
            var right = viewport.right - edge;
            var delta = rect.width > right - left || rect.left < left
              ? rect.left - left : Math.max(0, rect.right - right);
            if (Math.abs(delta) > 1) strip.scrollTo({ left: strip.scrollLeft + delta, behavior: 'auto' });
          }
          self.syncTabOverflow();
        });
      },

      tabWheel(e) {
        var strip = this.$refs.tabStrip;
        if (e.ctrlKey || e.metaKey || e.deltaX || !e.deltaY || strip.scrollWidth <= strip.clientWidth) return;
        e.preventDefault();
        var scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? strip.clientWidth : 1;
        strip.scrollLeft += e.deltaY * scale;
      },

      tabKeydown(i, e) {
        if (e.isComposing || e.keyCode === 229 || !this.tabs.length) return;
        if (e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || this.agentWriting) return;
        var next;
        if (e.key === 'ArrowLeft') next = (i + this.tabs.length - 1) % this.tabs.length;
        else if (e.key === 'ArrowRight') next = (i + 1) % this.tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = this.tabs.length - 1;
        else return;
        e.preventDefault();
        e.stopPropagation();
        var origin = e.currentTarget, tabId = this.tabs[next].id;
        void this.selectTab(next, { keepTabFocus: true });
        var self = this;
        this.$nextTick(function() {
          if (!self.tabs[self.activeTab] || self.tabs[self.activeTab].id !== tabId) return;
          if (document.activeElement !== origin && document.activeElement !== document.body) return;
          var active = self.$refs.tabStrip.querySelector('.is-active');
          if (active) active.focus({ preventScroll: true });
        });
      },

      syncTabOverflow() {
        var el = this.$refs && this.$refs.tabStrip;
        if (!el) return;
        var l = el.scrollLeft > 1;
        var r = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
        if (this.tabFadeL !== l) this.tabFadeL = l;
        if (this.tabFadeR !== r) this.tabFadeR = r;
      },

      tabDragStart(i, e) {
        var tab = this.tabs[i];
        if (!tab || this.agentWriting) { e.preventDefault(); return; }
        this.tabDragId = tab.id;
        this.tabDragOverId = tab.id;
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          try { e.dataTransfer.setData('text/plain', String(tab.id)); } catch (_) {}
        }
      },

      tabDragOver(i, e) {
        if (this.tabDragIdx < 0 || !this.tabs[i]) return;
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        this.tabDragOverId = this.tabs[i].id;
      },

      tabDrop(targetIdx) {
        var from = this.tabDragIdx;
        this.tabDragEnd();
        if (this.agentWriting || from < 0 || from === targetIdx || targetIdx < 0 || targetIdx >= this.tabs.length) return;
        var activeId = this.tabs[this.activeTab] ? this.tabs[this.activeTab].id : null;
        var moved = this.tabs.splice(from, 1)[0];
        this.tabs.splice(targetIdx, 0, moved);
        if (activeId !== null) {
          var nextActive = this.tabs.findIndex(function(t) { return t.id === activeId; });
          if (nextActive >= 0) this.activeTab = nextActive;
        }
        this._persist();
      },

      tabDragEnd() {
        this.tabDragId = null;
        this.tabDragOverId = null;
      },

      openTabMenu(i, e) {
        var tab = this.tabs[i];
        if (!tab || !window.__hyloCardMenu) return;
        var self = this;
        var tabIndex = function() { return self.tabs.findIndex(function(t) { return t.id === tab.id; }); };
        var items = [];
        if (tab.path) {
          items.push({ icon: 'pencil', label: 'Rename', run: async function() {
            var idx = tabIndex();
            if (idx < 0) return;
            if (self.activeTab !== idx) await self.contentPaneSwitchTab(idx);
            if (self.tabs[self.activeTab] && self.tabs[self.activeTab].id === tab.id) self.renameActiveNote();
          }});
          items.push('divider');
        }
        items.push({ icon: 'close', label: 'Close', run: function() { void self.contentPaneCloseTab(tabIndex()); } });
        if (this.tabs.length > 1) {
          items.push({ label: 'Close others', run: function() { void self.closeOtherTabs(tabIndex()); } });
        }
        if (i < this.tabs.length - 1) {
          items.push({ label: 'Close to the right', run: function() { void self.closeTabsRight(tabIndex()); } });
        }
        if (this.tabs.length > 1) {
          items.push('divider');
          items.push({ label: 'Close all', danger: true, run: function() { void self.closeAllTabs(); } });
        }
        var target = e.currentTarget || e.target;
        __hyloCardMenu.toggle(target, items, e, { align: 'start' });
      },

      openTabsOverviewMenu(btn, e) {
        if (!window.__hyloCardMenu || !this.tabs.length) return;
        var self = this;
        var kindIcons = { note: 'note', shorts: 'shorts', knowledge: 'knowledge', memory: 'memory' };
        var items = this.tabs.map(function(t, i) {
          return {
            icon: t.path ? (kindIcons[self.tabKind(t)] || 'note') : 'draft',
            label: t.title || 'Untitled',
            meta: self.tabHint(t),
            sel: i === self.activeTab,
            run: function() { self.selectTab(self.tabs.findIndex(function(tab) { return tab.id === t.id; })); },
          };
        });
        if (this.tabs.length > 1) {
          items.push('divider');
          items.push({ label: 'Close other tabs', run: function() { void self.closeOtherTabs(self.activeTab); } });
          items.push({ label: 'Close all tabs', danger: true, run: function() { void self.closeAllTabs(); } });
        }
        __hyloCardMenu.toggle(btn, items, e);
      },

      async closeOtherTabs(keepIdx) {
        if (keepIdx < 0 || keepIdx >= this.tabs.length || this.agentWriting) return;
        var keep = this.tabs[keepIdx];
        if (this.activeTab !== keepIdx) await this.contentPaneSwitchTab(keepIdx);
        for (var j = this.tabs.length - 1; j >= 0; j--) {
          if (this.tabs[j] !== keep) this._removeTab(j);
        }
      },

      async closeTabsRight(fromIdx) {
        if (fromIdx < 0 || fromIdx >= this.tabs.length - 1 || this.agentWriting) return;
        if (this.activeTab > fromIdx) await this.contentPaneSwitchTab(fromIdx);
        for (var j = this.tabs.length - 1; j > fromIdx; j--) {
          this._removeTab(j);
        }
      },

      async closeAllTabs() {
        if (!this.tabs.length || this.agentWriting) return;
        for (var j = this.tabs.length - 1; j >= 0; j--) {
          await this.contentPaneCloseTab(j);
        }
      },

      _restore() {
        try {
          var raw = localStorage.getItem(this._storeKey); if (!raw) return;
          var data = JSON.parse(raw);
          if (!data || !Array.isArray(data.tabs) || !data.tabs.length) return;
          var tabs = data.tabs;
          // Drafts live only in memory; keep this view's where they were, the store never had them.
          var drafts = [];
          this.tabs.forEach(function(t, i){ if (!t.path) drafts.push({ at: i, tab: t }); });
          var cap = Math.max(CONTENT_PANE_MAX_TABS - drafts.length, 0);
          if (tabs.length > cap) {
            var byAge = tabs.slice().sort(function(a,b){return a.id-b.id;});
            var remove = new Set(byAge.slice(0, tabs.length-cap).map(function(t){return t.id;}));
            tabs = tabs.filter(function(t){return !remove.has(t.id);});
          }
          this.tabs = tabs.map(function(t) {
            var path = t.path || '';
            if (!path && t.fragmentUrl) { try { path = new URL(t.fragmentUrl, location.origin).searchParams.get('path') || ''; } catch(_){} }
            if (!path && t.pageUrl)     { try { path = new URL(t.pageUrl,     location.origin).searchParams.get('path') || ''; } catch(_){} }
            var isIndex = !!t.isIndex || __hyloIsIndexPath(path);
            var isKnowledge = !!t.isKnowledge || (__hyloIsKnowledgePath(path) && !isIndex);
            return {id:t.id, title:t.title||'Note', path:path, isKnowledge:isKnowledge, pinned:!!t.pinned, isIndex:isIndex, canCompile:!isKnowledge && !isIndex && !!t.canCompile, kind:__hyloTabKind(path, isKnowledge, isIndex, t.kind === 'shorts', t.kind === 'memory')};
          }).filter(function(t){ return !!t.path; });
          var merged = this.tabs;
          drafts.forEach(function(d){ merged.splice(Math.min(d.at, merged.length), 0, d.tab); });
          if (!this.tabs.length) return;
          var at = this.tabs.findIndex(function(t){ return t.id === data.activeId; });
          this.activeTab = at >= 0 ? at : Math.min(Math.max(data.activeTab||0, 0), this.tabs.length-1);
        } catch(_) {}
      },

      initContentPane() {
        window.__hyloContentPane = this;
        try { this._storeKey += ':' + JSON.parse(document.getElementById('home-boot').textContent).vault; } catch(_) {}
        this._restore();
        try {
          var savedW = parseFloat(localStorage.getItem('hylo.listWidth'));
          if (!isNaN(savedW)) this.listWidth = __hyloClampListWidth(savedW);
          this.listCollapsed = localStorage.getItem('hylo.listCollapsed') === '1';
        } catch(_) {}
        this._initPreviewPanel();

        var self = this;
        var _paneEscClose = function() {
          var moreMenu = document.querySelector('.content-pane-more-menu');
          if (moreMenu && moreMenu.style.display !== 'none') {
            document.dispatchEvent(new CustomEvent('content-pane:close-more'));
            __hyloBlurActive();
            return;
          }
          if (document.querySelector('.hylo-search-panel')) {
            var _s = __hyloEditor;
            if (_s.view && __hyloCM) __hyloCM.closeSearchPanel(_s.view);
            return;
          }
        };
        if (window.__hyloEscPush) window.__hyloEscPush('content-pane', _paneEscClose, document.querySelector('.content-pane'));

        if (this.tabs.length > 0 && this.activeTab >= 0) {
          var initialTab = this.tabs[this.activeTab];
          if (initialTab && initialTab.path) {
            void __hyloContentPaneLoadNote(initialTab.path, initialTab.id, __hyloEditorRestoreTabState(initialTab.id));
          }
        } else {
          var warmEditor = function() { void __hyloEnsureContentPaneEditor(); };
          if (window.requestIdleCallback) requestIdleCallback(warmEditor, { timeout: 2000 });
          else setTimeout(warmEditor, 300);
        }

        this.$watch('tabs', function(){ self._persist(); });
        this.$watch('activeTab', function() { self._persist(); self.scrollActiveTabIntoView(); });
        this.$watch('isEditorVisible()', function(visible) { if (visible) self.scrollActiveTabIntoView(); });
        this.$nextTick(function() { self.scrollActiveTabIntoView(); });
        this.$watch(function() {
          var t = self.tabs[self.activeTab];
          return t && t.path ? t.path + '\n' + (t.title || '') : '';
        }, function() { window.dispatchEvent(new CustomEvent('hylo:active-note')); });

        if (window.__hyloLive) __hyloLive.on('notes', function(changes) {
          changes.forEach(function(c) {
            if (c.op === 'rename') self.noteRenamed(c.oldPath, c.path);
            else if (c.op === 'delete') self.noteDeleted(c.path);
            else if (c.op === 'pin' && c.data) self.notePinned(c.path, !!c.data.pinned);
          });
        });
      },

      // Open an existing note in the pane.
      tabKind(tab) {
        return tab.kind || __hyloTabKind(tab.path || '', tab.isKnowledge, tab.isIndex);
      },

      async openNoteInContentPane(path, title, isKnowledge, pinned, isIndex, canCompile, isShort, isMemory) {
        if (!path || this.agentWriting) return;
        this.cancelRenameActiveNote();
        if (this.isCanvasSection && this.isCanvasSection()) this.canvasViewingNote = true;
        if (this.aiPaneExpanded) this.aiPaneExpanded = false;
        var prevTab = this.tabs[this.activeTab];
        if (prevTab) __hyloEditorSaveTabState(prevTab.id);
        this.upsertTab(path, title, isKnowledge, pinned, isIndex, canCompile, isShort, isMemory);
        __hyloEditorResetCompileBtn();
        if (__hyloEditor.currentPath === path && __hyloEditor.dirty) {
          this.contentPaneOpen = true;
          var heading = __hyloEditor.pendingHeading;
          __hyloEditor.pendingHeading = null;
          if (heading) __hyloCM.jumpToHeading(__hyloEditor.view, heading);
          return;
        }
        var tab = this.tabs[this.activeTab];
        var savedState = tab ? __hyloEditorRestoreTabState(tab.id) : null;
        await this._openWith(__hyloContentPaneLoadNote(path, tab ? tab.id : null, savedState));
      },

      async openNewInContentPane() {
        if (this.agentWriting) return;
        this.cancelRenameActiveNote();
        if (this.isCanvasSection && this.isCanvasSection()) this.canvasViewingNote = true;
        if (this.aiPaneExpanded) this.aiPaneExpanded = false;
        var s = __hyloEditor;
        var prevTab = this.tabs[this.activeTab];
        if (prevTab) __hyloEditorSaveTabState(prevTab.id);
        if (s.dirty && s.currentPath) { clearTimeout(s.saveTimer); s.saveTimer = null; await __hyloEditorDoSave(); }
        else { clearTimeout(s.saveTimer); s.saveTimer = null; }
        __hyloEditorSaveStatus('');

        var newTab = {id:__hyloEditorNewTabId(), title:'Untitled', path:'', isKnowledge:false, pinned:false, kind:'note'};
        this.tabs.push(newTab);
        var idx = this.tabs.length - 1;

        if (this.tabs.length > CONTENT_PANE_MAX_TABS) {
          var oldestIdx = __hyloOldestEvictableTabIdx(this.tabs, this.activeTab);
          if (oldestIdx >= 0) {
            var evictedTab = this.tabs[oldestIdx];
            __hyloEditorClearTabState(evictedTab.id);
            this.tabs.splice(oldestIdx,1);
            if (oldestIdx < idx) idx--;
          }
        }
        this.activeTab = idx;

        s.currentPath = ''; s.currentMd = ''; s.dirty = false;
        await this._openWith(__hyloEditorApplyState({ inSource: false }, newTab.id));
      },

      upsertTab(path, title, isKnowledge, pinned, isIndex, canCompile, isShort, isMemory) {
        var idx = -1;
        for (var i = 0; i < this.tabs.length; i++) { if (this.tabs[i].path === path) { idx=i; break; } }
        var resolvedIndex = !!isIndex || __hyloIsIndexPath(path);
        var resolvedKnowledge = !!isKnowledge || (__hyloIsKnowledgePath(path) && !resolvedIndex);
        if (idx >= 0) {
          this.tabs[idx].title = title || this.tabs[idx].title;
          if (isKnowledge !== undefined || resolvedKnowledge) this.tabs[idx].isKnowledge = resolvedKnowledge;
          if (pinned !== undefined) this.tabs[idx].pinned = !!pinned;
          if (isIndex !== undefined || resolvedIndex) this.tabs[idx].isIndex = resolvedIndex;
          if (resolvedKnowledge || resolvedIndex) this.tabs[idx].canCompile = false;
          else if (canCompile !== undefined) this.tabs[idx].canCompile = !!canCompile;
          this.tabs[idx].kind = __hyloTabKind(path, this.tabs[idx].isKnowledge, this.tabs[idx].isIndex, isShort, isMemory);
        } else {
          this.tabs.push({id:__hyloEditorNewTabId(), title:title||'Note', path:path, isKnowledge:resolvedKnowledge, pinned:!!pinned, isIndex:resolvedIndex, canCompile:!resolvedKnowledge && !resolvedIndex && !!canCompile, kind:__hyloTabKind(path, resolvedKnowledge, resolvedIndex, isShort, isMemory)});
          idx = this.tabs.length - 1;
          if (this.tabs.length > CONTENT_PANE_MAX_TABS) {
            var oldestIdx = __hyloOldestEvictableTabIdx(this.tabs, this.activeTab);
            if (oldestIdx >= 0) {
              var evicted = this.tabs[oldestIdx];
              __hyloEditorClearTabState(evicted.id);
              this.tabs.splice(oldestIdx,1);
              if (oldestIdx < idx) idx--;
            }
          }
        }
        this.activeTab = idx;
        this.scrollActiveTabIntoView();
      },

      async _openWith(load) {
        this.contentPaneOpen = true;
        return load;
      },

      markTabCompiled(path) {
        for (var i = 0; i < this.tabs.length; i++) {
          if (this.tabs[i].path === path) { this.tabs[i].canCompile = false; return; }
        }
      },

      async _openUntitledTab(tab, savedState) {
        await __hyloContentPaneSetContent(tab._pendingContent || '', tab.id, savedState);
      },

      selectTab(i, opts) {
        var tab = this.tabs[i];
        if (!tab || this.agentWriting) return;
        return this.contentPaneSwitchTab(i, opts);
      },

      activeTabDir() {
        var tab = this.tabs[this.activeTab];
        return tab ? __hyloNoteDir(tab.path) : '';
      },

      // Parent folder, shown only when another open tab has the same title.
      tabHint(tab) {
        if (!tab.path || !this.tabs.some(function(t) { return t !== tab && t.title === tab.title; })) return '';
        return __hyloNoteDir(tab.path).split('/').pop() || '/';
      },

      async contentPaneSwitchTab(i, opts) {
        if (this.agentWriting) return;
        this.cancelRenameActiveNote(); // see openNoteInContentPane
        // A sidebar row keeps no focus. The editor keeps its own: regaining it would make
        // WebKit scroll to the caret (cm-live/focus.js).
        if (!(opts && opts.keepTabFocus) && !__hyloFocusInsideEditor()) __hyloBlurActive();
        if (i === this.activeTab) { this.scrollActiveTabIntoView(); return; }

        var prevTab = this.tabs[this.activeTab];
        var nextTab = this.tabs[i];
        if (!nextTab) return;

        // Save current tab's state
        if (prevTab) {
          __hyloEditorSaveTabState(prevTab.id);
        }

        // Switch active tab
        this.activeTab = i;
        __hyloEditorResetCompileBtn();

        // Load next tab's content with saved state
        var savedState = __hyloEditorRestoreTabState(nextTab.id);

        if (!nextTab.path) {
          await this._openUntitledTab(nextTab, savedState);
        } else {
          await __hyloContentPaneLoadNote(nextTab.path, nextTab.id, savedState);
        }
      },

      async contentPaneCloseTab(i) {
        if (i < 0 || i >= this.tabs.length || this.agentWriting) return;
        this.cancelRenameActiveNote(); // see openNoteInContentPane
        var wasActive = (i === this.activeTab);
        var closingTab = this.tabs[i];
        if (wasActive && closingTab.path && __hyloEditor.dirty && __hyloEditor.currentPath === closingTab.path) {
          clearTimeout(__hyloEditor.saveTimer); __hyloEditor.saveTimer = null;
          await __hyloEditorDoSave();
          var liveIdx = this.tabs.indexOf(closingTab);
          if (liveIdx < 0) return;
          i = liveIdx;
        }

        this._removeTab(i);
      },

      _removeTab(i) {
        if (this.tabs[i].id === this.tabDragId) this.tabDragEnd();
        var wasActive = (i === this.activeTab);
        __hyloEditorClearTabState(this.tabs[i].id);
        this.tabs.splice(i, 1);

        if (this.tabs.length === 0) {
          this.activeTab = -1;
          if (this.isCanvasSection && this.isCanvasSection()) this.canvasViewingNote = false;
          clearTimeout(__hyloEditor.saveTimer); __hyloEditor.saveTimer = null;
          __hyloEditor.currentPath = ''; __hyloEditor.currentMd = ''; __hyloEditor.dirty = false;
          __hyloEditorSaveStatus('');
          this._resetPreviewNote();
          if (__hyloEditor.view) {
            __hyloEditor.view.setState(__hyloEditor._buildState('', false, false));
            __hyloEditorSetModeState(false, false);
          }
          return;
        }

        if (i < this.activeTab) {
          this.activeTab -= 1;
        } else if (wasActive) {
          // The next one down inherits activation, as browsers do on close.
          this.activeTab = Math.min(i, this.tabs.length-1);
        }
        // A closed pane loads its active tab when it opens.
        if (wasActive && this.contentPaneOpen) {
          var t = this.tabs[this.activeTab];
          if (!t) return;
          var savedState = __hyloEditorRestoreTabState(t.id);
          if (t.path) {
            void __hyloContentPaneLoadNote(t.path, t.id, savedState);
          } else {
            void this._openUntitledTab(t, savedState);
          }
        }
      },

      _initPreviewPanel() {
        var self = this;
        try {
          var saved = JSON.parse(localStorage.getItem(PREVIEW_STORE_KEY) || 'null');
          if (saved && typeof saved === 'object') {
            if (typeof saved.open === 'boolean') this.previewOpen = saved.open;
            if (saved.dock === 'right' || saved.dock === 'bottom') this.previewDock = saved.dock;
            if (typeof saved.bottomH === 'number' && saved.bottomH >= PREVIEW_MIN_BOTTOM) this._previewBottomH = Math.round(saved.bottomH);
            if (typeof saved.rightW === 'number' && saved.rightW >= PREVIEW_MIN_RIGHT) this._previewRightW = Math.round(saved.rightW);
          }
        } catch(_) {}

        window.__hyloPreview = {
          onDocChange: function(md, immediate) { self._onPreviewDocChange(md, immediate); },
          resetNote: function() { self._resetPreviewNote(); },
        };

        var ws = document.getElementById('content-pane-workspace');
        if (ws && typeof ResizeObserver !== 'undefined') {
          this._previewRo = new ResizeObserver(function() { self._syncPreviewLayout(); });
          this._previewRo.observe(ws);
        }
        this._syncPreviewLayout();
      },

      _persistPreview() {
        try {
          localStorage.setItem(PREVIEW_STORE_KEY, JSON.stringify({
            open: !!this.previewOpen,
            dock: this.previewDock,
            bottomH: this._previewBottomH,
            rightW: this._previewRightW,
          }));
        } catch(_) {}
      },

      _syncPreviewLayout() {
        var ws = document.getElementById('content-pane-workspace');
        if (this.previewDock === 'right') {
          var availW = ws ? ws.clientWidth : 0;
          var maxW = availW ? Math.max(PREVIEW_MIN_RIGHT, Math.floor(availW * 0.65)) : this._previewRightW;
          this.previewSize = Math.max(PREVIEW_MIN_RIGHT, Math.min(maxW, this._previewRightW));
        } else {
          var availH = ws ? ws.clientHeight : 0;
          var maxH = availH ? Math.max(PREVIEW_MIN_BOTTOM, Math.floor(availH * 0.65)) : this._previewBottomH;
          this.previewSize = Math.max(PREVIEW_MIN_BOTTOM, Math.min(maxH, this._previewBottomH));
        }
      },

      _destroyPreviewInst() {
        if (this._previewInst) {
          this._previewInst.destroy();
          this._previewInst = null;
        }
        var actions = document.getElementById('content-pane-preview-view-actions');
        if (actions) actions.replaceChildren();
      },

      _currentDocMarkdown() {
        if (__hyloEditor.view) return __hyloEditor.view.state.doc.toString();
        return __hyloEditor.currentMd || '';
      },

      _buildSharePreviewTarget(md) {
        return {
          kind: 'document',
          id: 'doc:share',
          mode: 'share',
          label: 'Share',
          markdown: typeof md === 'string' ? md : this._currentDocMarkdown(),
        };
      },

      _mountPreviewTarget(target) {
        if (!this.previewOpen || !target || !__hyloCM || !__hyloCM.mountPreviewTarget) return;
        var stage = document.getElementById('content-pane-preview-stage');
        if (!stage) return;
        if (this._previewInst && this._previewInst.id === target.id && this._previewInst.kind === target.kind && this._previewInst.info === target.mode) {
          this._previewInst.update(target);
          return;
        }
        this._destroyPreviewInst();
        this._previewInst = __hyloCM.mountPreviewTarget(stage, target, {
          view: __hyloEditor.view,
          dock: this.previewDock,
          actionsEl: document.getElementById('content-pane-preview-view-actions'),
          resolveImageSrc: __hyloWikiImageSrc,
          resolveMarkdownImageSrc: function(url) { return __hyloNoteImageSrc(url, __hyloEditor.currentPath); },
        });
      },

      _syncPreviewView() {
        if (!this.previewOpen) return;
        var self = this;
        var docTarget = this._buildSharePreviewTarget();
        this.$nextTick(function() { self._mountPreviewTarget(docTarget); });
      },

      _onPreviewDocChange(md, immediate) {
        if (!this.previewOpen) return;
        clearTimeout(this._previewDocTimer);
        this._previewDocTimer = null;
        var self = this;
        var run = function() {
          if (!self.previewOpen) return;
          self._mountPreviewTarget(self._buildSharePreviewTarget(md));
        };
        if (immediate) this.$nextTick(run);
        else this._previewDocTimer = setTimeout(run, 180);
      },

      _resetPreviewNote() {
        clearTimeout(this._previewDocTimer);
        this._previewDocTimer = null;
        this._destroyPreviewInst();
      },

      togglePreviewDock() {
        this.previewDock = this.previewDock === 'right' ? 'bottom' : 'right';
        this._syncPreviewLayout();
        this._persistPreview();
        var self = this;
        this.$nextTick(function() {
          self._syncPreviewLayout();
          if (self._previewInst && self._previewInst.setDock) self._previewInst.setDock(self.previewDock);
        });
      },

      openPreviewPanel() {
        if (this.previewOpen) return;
        this.previewOpen = true;
        this._syncPreviewLayout();
        this._persistPreview();
        var self = this;
        this.$nextTick(function() {
          self._syncPreviewLayout();
          self._syncPreviewView();
        });
      },

      closePreviewPanel() {
        if (!this.previewOpen) return;
        clearTimeout(this._previewDocTimer);
        this._previewDocTimer = null;
        this.previewOpen = false;
        this._destroyPreviewInst();
        this._persistPreview();
      },

      togglePreviewPanel() {
        if (this.previewOpen) this.closePreviewPanel();
        else this.openPreviewPanel();
      },

      startPreviewResize(e) {
        e.preventDefault();
        var self = this;
        var isRight = self.previewDock === 'right';
        if (e.detail === 2) {
          if (isRight) this._previewRightW = PREVIEW_DEFAULT_RIGHT;
          else this._previewBottomH = PREVIEW_DEFAULT_BOTTOM;
          this._syncPreviewLayout();
          this._persistPreview();
          return;
        }
        var ws = document.getElementById('content-pane-workspace');
        if (!ws) return;
        var rect = ws.getBoundingClientRect();
        var minSize = isRight ? PREVIEW_MIN_RIGHT : PREVIEW_MIN_BOTTOM;
        var maxSize = Math.max(minSize, Math.floor((isRight ? rect.width : rect.height) * 0.65));
        var cursor = isRight ? 'col-resize' : 'row-resize';

        self.isPreviewResizing = true;
        var prevCursor = document.body.style.cursor;
        var prevUserSelect = document.body.style.userSelect;
        document.body.style.cursor = cursor;
        document.body.style.userSelect = 'none';

        var capture = document.createElement('div');
        capture.style.cssText = 'position:fixed;inset:0;z-index:9999;cursor:' + cursor + ';';
        document.body.appendChild(capture);

        var latest = self.previewSize;
        var rafId = null;
        function applySize() {
          rafId = null;
          ws.style.setProperty('--preview-size', latest + 'px');
        }
        function onMove(ev) {
          var raw = isRight ? (rect.right - ev.clientX) : (rect.bottom - ev.clientY);
          latest = Math.round(Math.max(minSize, Math.min(maxSize, raw)));
          if (rafId == null) rafId = requestAnimationFrame(applySize);
        }
        function onUp() {
          if (rafId != null) { cancelAnimationFrame(rafId); applySize(); }
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          capture.remove();
          document.body.style.cursor = prevCursor;
          document.body.style.userSelect = prevUserSelect;
          self.isPreviewResizing = false;
          if (isRight) self._previewRightW = latest;
          else self._previewBottomH = latest;
          self.previewSize = latest;
          self._persistPreview();
        }
        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      },

      async togglePinActiveNote() {
        var tab = this.tabs[this.activeTab];
        if (tab && tab.path) await __hyloSetNotePinned(tab.path, !tab.pinned);
      },

      async deleteActiveNote() {
        var tab = this.tabs[this.activeTab];
        if (tab && tab.path) await __hyloDeleteNote(tab.path, tab.title);
      },

      notePinned(path, pinned) {
        var tab = this.tabs.find(function(t) { return t.path === path; });
        if (tab) tab.pinned = pinned;
      },

      noteDeleted(path) {
        var idx = this.tabs.findIndex(function(t) { return t.path === path; });
        if (idx < 0) return;
        if (idx === this.activeTab) this.cancelRenameActiveNote();
        if (__hyloEditor.currentPath === path) {
          // Nothing left to save to; a pending autosave would recreate the note.
          clearTimeout(__hyloEditor.saveTimer); __hyloEditor.saveTimer = null; __hyloEditor.dirty = false;
        }
        this._removeTab(idx);
      },

      // Moving a note is driven from the home list (drag a card onto a
      // sidebar folder — see home_drag.js). It flushes a dirty active tab
      // first so the file that moves has the latest content; the moved note's
      // tab then closes like a deleted one.
      async flushPendingSaveFor(path) {
        if (__hyloEditor.dirty && __hyloEditor.currentPath === path) {
          clearTimeout(__hyloEditor.saveTimer); __hyloEditor.saveTimer = null;
          await __hyloEditorDoSave();
        }
      },
      // Renaming only ever changes the active tab's filename, never its
      // directory (see storage.Vault.RenameNote) — dir+move is drag-and-drop
      // only, from the sidebar (home_drag.js).
      renameActiveNote() {
        var tab = this.tabs[this.activeTab];
        if (!tab || !tab.path || this.renaming) return;
        this.renaming = true;
        // Focus-independent fallback: @keydown.escape only fires while the
        // input has focus, which tryFocus below isn't always able to land.
        var self = this;
        if (window.__hyloEscPush) window.__hyloEscPush('content-pane-rename', function() { self.cancelRenameActiveNote(); });

        var base = __hyloStripMdExt(tab.path.split('/').pop());
        this.$nextTick(function() {
          // Retry a few frames: something else (an Alpine transition,
          // CodeMirror) occasionally wins the focus race right after this.
          var tryFocus = function(attemptsLeft) {
            var input = document.getElementById('content-pane-rename-input');
            if (!input || !self.renaming) return;
            input.disabled = false; // a leftover disabled state silently blocks focus()
            input.value = base;
            input.classList.remove('invalid');
            input.title = '';
            input.focus();
            input.select();
            if (document.activeElement !== input && attemptsLeft > 0) {
              requestAnimationFrame(function() { tryFocus(attemptsLeft - 1); });
            }
          };
          tryFocus(3);
        });
      },

      // Single close path, so the ESC-stack push/pop above always pairs up.
      cancelRenameActiveNote() {
        if (!this.renaming) return;
        this.renaming = false;
        clearTimeout(this._renameCheckTimer);
        if (window.__hyloEscPop) window.__hyloEscPop('content-pane-rename');
      },

      // Advisory-only, debounced "is this name already taken?" hint while the
      // user types — never blocks Enter/submit, which still re-checks
      // server-side atomically with the actual rename (see RenameNote/
      // dbNameTaken). This can only ever be a UX nicety: the check and the
      // eventual submit are two separate requests, so another tab/rename
      // could always take the name in between.
      checkRenameNameAvailable() {
        clearTimeout(this._renameCheckTimer);
        var self = this;
        var input = document.getElementById('content-pane-rename-input');
        var tab = this.tabs[this.activeTab];
        if (!input || !tab || !tab.path) return;

        var newBase = input.value.trim();
        var currentBase = __hyloStripMdExt(tab.path.split('/').pop());
        if (!newBase || newBase === currentBase || /[\/\\]/.test(newBase)) {
          // Unchanged, empty, or a "/" — already handled elsewhere at submit time.
          input.classList.remove('invalid');
          input.title = '';
          return;
        }

        this._renameCheckTimer = setTimeout(async function() {
          var resp;
          try {
            resp = await fetch('/api/vault/check-name?path=' + encodeURIComponent(tab.path) + '&newName=' + encodeURIComponent(newBase));
          } catch (_) { return; } // best-effort hint only — a network hiccup here must never block typing
          // The box may have closed, or the text moved on, while this was in flight.
          if (!self.renaming || input.value.trim() !== newBase) return;
          if (!resp.ok) return;
          var data = await resp.json();
          if (data.available === false) {
            input.classList.add('invalid');
            input.title = 'A note named "' + newBase + '" already exists in the vault.';
          } else {
            input.classList.remove('invalid');
            input.title = '';
          }
        }, 300);
      },

      async submitRenameActiveNote() {
        // input.disabled below synchronously blurs the input, re-entering
        // here via @blur while the first call's fetch is still in flight —
        // without this guard that fires a duplicate POST for the same old
        // path, and whichever the server processes second 404s.
        if (this._renameSubmitting) return;
        if (!this.renaming) return; // already closed (Escape, tab switch, …)
        clearTimeout(this._renameCheckTimer); // the authoritative check below supersedes the advisory one
        var tab = this.tabs[this.activeTab];
        var input = document.getElementById('content-pane-rename-input');
        if (!tab || !tab.path || !input) { this.cancelRenameActiveNote(); return; }

        var newBase = input.value.trim();
        var currentBase = __hyloStripMdExt(tab.path.split('/').pop());
        if (!newBase || newBase === currentBase) { this.cancelRenameActiveNote(); return; }
        if (/[\/\\]/.test(newBase)) {
          window.showError('A file name cannot contain "/".', 'Cannot rename');
          input.classList.add('invalid');
          return;
        }

        this._renameSubmitting = true;
        try {
          await this.flushPendingSaveFor(tab.path); // save the latest content before the file underneath it moves

          input.disabled = true; // triggers the synchronous re-entrant blur the guard above exists for
          var resp = await fetch('/api/vault/rename', {
            method: 'POST', headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({path: tab.path, newName: newBase}),
          });
          if (!resp.ok) {
            var msg = (await resp.text()).trim() || 'Rename failed.';
            if (resp.status === 409) msg = 'A note named "' + newBase + '" already exists in the vault — note names must be unique.';
            else if (resp.status === 403) msg = 'This note can’t be renamed.';
            window.showError(msg, 'Cannot rename');
            input.classList.add('invalid');
            input.disabled = false;
            input.focus();
            return;
          }
          var data = await resp.json();
          input.disabled = false; // undo the disable a few lines up — left true after a successful rename, the *next* rename could never focus this same <input> node again
          var oldPath = tab.path;
          this.noteRenamed(oldPath, data.path);
          this.cancelRenameActiveNote(); // renamed successfully — same box-closing path as a cancel, just after committing
          if (data.renameJobId) void __hyloPollRenameJob(data.renameJobId);
        } catch (e) {
          window.showError((e && e.message) || 'Network error.', 'Cannot rename');
          input.disabled = false;
        } finally {
          this._renameSubmitting = false;
        }
      },

      // Autosave targets __hyloEditor.currentPath, not tab.path — miss it and
      // the next edit recreates the note at the old path.
      noteRenamed(oldPath, newPath) {
        __hyloVisitRenamed(oldPath, newPath);
        var tab = this.tabs.find(function(t) { return t.path === oldPath; });
        if (!tab) return;
        tab.path = newPath;
        tab.title = __hyloStripMdExt(newPath.split('/').pop()) || newPath;
        tab.isIndex = __hyloIsIndexPath(newPath);
        tab.isKnowledge = __hyloIsKnowledgePath(newPath) && !tab.isIndex;
        if (tab.isKnowledge || tab.isIndex) tab.canCompile = false;
        tab.kind = __hyloTabKind(newPath, tab.isKnowledge, tab.isIndex);
        if (__hyloEditor.currentPath === oldPath) __hyloEditor.currentPath = newPath;
      },
    };
  }

  // Best-effort poll for the async wikilink/source_notes sweep a rename
  // enqueues (internal/plugins/renamesync) — purely informational, never
  // blocks or retries the rename itself, which has already fully committed
  // by the time this runs. Silent on success (matches Pin/Unpin's existing
  // no-toast convention here); only speaks up if the sweep itself failed, so
  // the user knows some [[wikilinks]] elsewhere may still say the old name.
  async function __hyloPollRenameJob(jobId) {
    var deadline = Date.now() + 5 * 60 * 1000;
    await new Promise(function(r) { setTimeout(r, 600); });
    while (Date.now() < deadline) {
      var resp;
      try { resp = await fetch('/api/vault/rename-status?id=' + encodeURIComponent(jobId)); }
      catch (_) { return; }
      if (resp.ok) {
        var st = await resp.json();
        if (st.status === 'done') {
          return;
        }
        if (st.status === 'failed') {
          if (window.showError) window.showError('Some [[wikilinks]] to the old name may not have been updated automatically.', 'Rename cleanup incomplete');
          return;
        }
      }
      await new Promise(function(r) { setTimeout(r, 1500); });
    }
  }

  // ── Compile raw note from pane ─────────────────────────────────────────────
  function __hyloEditorCompileLabel(btn, text) {
    var label = btn.querySelector('.content-pane-compile-label');
    if (label) label.textContent = text;
  }
  function __hyloEditorCloseMoreMenu() {
    document.dispatchEvent(new CustomEvent('content-pane:close-more'));
  }
  function __hyloEditorResetCompileBtn() {
    var btn = document.querySelector('.content-pane-compile-btn');
    if (!btn) return;
    btn.classList.remove('is-compiling', 'success');
    btn.disabled = false;
    btn.title = 'Compile to knowledge note';
    __hyloEditorCompileLabel(btn, 'Compile');
  }

  async function compileContentPaneNote(event) {
    var btn = event && event.currentTarget;
    if (!btn || btn.disabled) return;
    var pane = window.__hyloContentPane;
    var tab = pane ? pane.tabs[pane.activeTab] : null;
    if (!tab || !tab.path || !tab.canCompile) return;
    var rawPath = tab.path;

    if (__hyloEditor.dirty && __hyloEditor.currentPath === rawPath) {
      clearTimeout(__hyloEditor.saveTimer);
      __hyloEditor.saveTimer = null;
      await __hyloEditorDoSave();
    }

    var originalTitle = btn.title;
    btn.disabled = true;
    btn.classList.add('is-compiling');
    btn.title = 'Compiling…';
    __hyloEditorCompileLabel(btn, 'Compiling…');

    try {
      var resp = await fetch('/api/compile/trigger', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({path: rawPath}),
      });
      if (!resp.ok && resp.status !== 409) {
        var msg = 'Compile failed';
        try { var data = await resp.json(); if (data && data.error) msg = data.error; } catch (_) {}
        throw new Error(msg);
      }
      if (resp.status === 409) {
        btn.disabled = false;
        btn.title = originalTitle;
        __hyloEditorCompileLabel(btn, 'Compile');
        return;
      }

      var pollURL = '/api/runs/by-ref?path=' + encodeURIComponent(rawPath);
      var deadline = Date.now() + 10 * 60 * 1000;
      await new Promise(function(r) { setTimeout(r, 600); });
      while (Date.now() < deadline) {
        var pr = await fetch(pollURL);
        if (pr.ok) {
          var st = await pr.json();
          if (st.status === 'succeeded') {
            if (pane && pane.markTabCompiled) pane.markTabCompiled(rawPath);
            btn.classList.add('success');
            btn.title = 'Compiled';
            __hyloEditorCompileLabel(btn, 'Compiled');
            setTimeout(function() {
              btn.disabled = false;
              btn.classList.remove('success');
              __hyloEditorCompileLabel(btn, 'Compile');
              __hyloEditorCloseMoreMenu();
            }, 1500);
            return;
          }
          if (st.status === 'busy') {
            throw new Error('The bot has too many tasks waiting; try again later');
          }
          if (st.status === 'failed' || st.status === 'canceled') {
            throw new Error('Compile agent ' + st.status);
          }
          // The bot compiles in its chat once you've paused chatting with it, so the wait doesn't count.
          var queued = st.status === 'queued';
          if (queued) deadline = Date.now() + 10 * 60 * 1000;
          btn.title = queued ? "Queued: compiles once you've paused chatting with the bot" : 'Compiling…';
          __hyloEditorCompileLabel(btn, queued ? 'Queued…' : 'Compiling…');
        }
        await new Promise(function(r) { setTimeout(r, 1500); });
      }
      throw new Error('Compile timed out');
    } catch (err) {
      btn.disabled = false;
      btn.title = err && err.message ? err.message : 'Compile failed';
      __hyloEditorCompileLabel(btn, 'Compile');
    } finally {
      btn.classList.remove('is-compiling');
    }
  }

  // Called by the desktop Edit menu. The editor keeps its own history; native
  // undo would corrupt it, but every other field only has the native one.
  function __hyloHistory(cmd, native) {
    var s = __hyloEditor;
    var ae = document.activeElement;
    // The find panel's input sits inside view.dom but has its own native history.
    var inText = s.view && s.view.contentDOM.contains(ae) && !/^(INPUT|TEXTAREA)$/.test(ae.tagName);
    if (!inText && ae && (ae.isContentEditable || /^(INPUT|TEXTAREA)$/.test(ae.tagName))) {
      document.execCommand(native);
    } else if (s.view && __hyloCM) {
      __hyloCM[cmd](s.view);
    }
  }
  window.__hyloUndo = function() { __hyloHistory('cmUndo', 'undo'); };
  window.__hyloRedo = function() { __hyloHistory('cmRedo', 'redo'); };

  window.__hyloEditorShellHref = function() {
    try {
      var seg = location.pathname.replace(/^\/+/,'').split('/')[0];
      return '/'+(seg||'home');
    } catch(_) { return '/home'; }
  };

  window.__hyloHotkeys.register('new-note', function() {
    if (window.__hyloContentPane) void window.__hyloContentPane.openNewInContentPane();
  });

  window.__hyloHotkeys.register('expand-editor', function() {
    var pane = window.__hyloContentPane;
    if (pane && (pane.isEditorVisible() || pane.curType() === 'shorts')) pane.toggleListPane();
  });

  window.__hyloHotkeys.registerRaw('content-pane-scroll', function(e, mod) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    if (mod || e.altKey) return;
    var ae = document.activeElement;
    var tag = ae && ae.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    var _pane = window.__hyloContentPane;
    if (!_pane || !_pane.isEditorVisible() || _pane.activeTab < 0) return;
    var _editArea = document.getElementById('content-pane-edit-area');
    if (_editArea && _editArea.contains(ae)) return;
    e.preventDefault();
    var _scroller = document.querySelector('#content-pane-edit-area .cm-scroller');
    if (_scroller) _scroller.scrollBy(0, e.key === 'ArrowDown' ? 80 : -80);
    return true;
  });

  // Returning false leaves the event alone so the native close-window still works.
  window.__hyloHotkeys.register('close-tab', function() {
    var pane = window.__hyloContentPane;
    if (!pane || !pane.isEditorVisible() || pane.activeTab < 0) return false;
    var at = pane.tabs[pane.activeTab];
    if (at) void pane.contentPaneCloseTab(pane.activeTab);
  });

  window.__hyloHotkeys.registerRaw('switch-tab-digit', function(e, mod) {
    if (!mod || e.altKey || e.shiftKey) return false;
    var m = /^Digit([1-9])$/.exec(e.code || '');
    if (!m) return false;
    var pane = window.__hyloContentPane;
    if (!pane || !pane.isEditorVisible() || pane.agentWriting) return false;
    var idx = Number(m[1]) - 1;
    if (idx >= pane.tabs.length) return false;
    e.preventDefault();
    pane.selectTab(idx);
    return true;
  });

  // Shared by the Mod-F hotkey below and the editor's "more" menu (Find
  // item, content_pane.html) so there's one place that knows how to open it.
  function __hyloEditorOpenFind() {
    var s = __hyloEditor;
    if (!__hyloCM || !s.view) return;
    __hyloCM.openSearchPanel(s.view);
  }

  async function __hyloEditorCopyText(text) {
    try {
      await window.__hyloClipboard.writeText(text);
      return true;
    } catch (e) {
      if (window.showError) window.showError((e && e.message) || 'Could not copy to clipboard.', 'Copy error');
      return false;
    }
  }

  function __hyloEditorCopyMarkdown() {
    var s = __hyloEditor;
    return __hyloEditorCopyText(s.view ? s.view.state.doc.toString() : s.currentMd);
  }

  // CJK counts per character, everything else per word; frontmatter excluded.
  function __hyloEditorCountWords(text) {
    var body = text.replace(/^---\r?\n[\s\S]*?\r?\n---[ \t]*(\r?\n|$)/, '');
    var cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu;
    var n = (body.match(cjk) || []).length;
    var words = body.replace(cjk, ' ').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu);
    return n + (words ? words.length : 0);
  }

  var __HYLO_INFO_MAX_LINKS = 6;

  function __hyloEditorFormatTime(ms) {
    if (!ms) return '—';
    var d = new Date(ms), p = function(n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  // Info panel model. Editor-side fields are live (include unsaved edits);
  // `meta` is the /api/notes/meta response, null until it arrives or if it fails.
  function __hyloEditorInfo(meta) {
    var s = __hyloEditor;
    var text = s.view ? s.view.state.doc.toString() : (s.currentMd || '');
    var path = s.currentPath || '';
    var links = meta ? meta.links : [];
    var label = '';
    if (meta && meta.kind !== 'index') {
      label = meta.kind === 'knowledge' ? 'Sources' : (links.length ? 'Compiled' : 'Not compiled');
    }
    return {
      path: path,
      dir: path.replace(/\/[^/]*$/, '') || '/',
      words: __hyloEditorCountWords(text).toLocaleString(),
      lines: (s.view ? s.view.state.doc.lines : text.split('\n').length).toLocaleString(),
      created: meta ? __hyloEditorFormatTime(meta.createdAt) : '…',
      modified: s.dirty ? 'Unsaved changes' : (meta ? __hyloEditorFormatTime(meta.updatedAt) : '…'),
      linksLabel: label,
      linkCount: links.length,
      links: links.slice(0, __HYLO_INFO_MAX_LINKS),
      linksMore: Math.max(0, links.length - __HYLO_INFO_MAX_LINKS),
      linksAreKnowledge: !!meta && meta.kind !== 'knowledge',
    };
  }

  async function __hyloEditorFetchNoteMeta(path) {
    try {
      var resp = await fetch('/api/notes/meta', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({path: path}),
      });
      return resp.ok ? await resp.json() : null;
    } catch (_) {
      return null;
    }
  }

  window.__hyloHotkeys.register('reading-mode', function() {
    var pane = window.__hyloContentPane;
    if (!pane || !pane.isEditorVisible() || pane.agentWriting || !__hyloEditor.view) return;
    var tab = pane.tabs[pane.activeTab];
    if (!tab || !tab.path) return;
    editorMode.toggleReading();
  });

  window.__hyloHotkeys.register('preview-panel', function() {
    var pane = window.__hyloContentPane;
    if (!pane || !pane.isEditorVisible() || pane.activeTab < 0 || pane.agentWriting) return;
    pane.togglePreviewPanel();
  });

  window.__hyloHotkeys.register('find', function() {
    var _fContentPane = window.__hyloContentPane;
    if (!_fContentPane || !_fContentPane.isEditorVisible() || _fContentPane.agentWriting) return false;
    if (!__hyloCM || !__hyloEditor.view) return false;
    __hyloEditorOpenFind();
  });

  // Intercept mouse back/forward buttons (button 3/4) to switch pane tabs.
  window.addEventListener('mousedown', function(e) {
    var _pane = window.__hyloContentPane;
    if (!_pane || !_pane.isEditorVisible() || _pane.tabs.length <= 1) return;
    if (e.button === 3) {
      e.preventDefault();
      if (_pane.activeTab > 0) void _pane.contentPaneSwitchTab(_pane.activeTab - 1);
    } else if (e.button === 4) {
      e.preventDefault();
      if (_pane.activeTab < _pane.tabs.length - 1) void _pane.contentPaneSwitchTab(_pane.activeTab + 1);
    }
  }, true);


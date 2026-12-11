// The foundational keyboard runtime injected first on every page.
// It sets up two capture-phase listeners so both run before any element
// handler and fire regardless of which element currently has focus.
//
// Global hotkeys — window.__hyloHotkeys
//   Features register shortcuts via .register(id, fn) and remove
//   them with .unregister(id). The id is looked up in the user's custom
//   bindings (localStorage) before falling back to the shared definition.
//   Last-registered wins when two entries share a combo.
//   Handlers own their own open/close state; this registry just dispatches.
//
// ESC stack — window.__hyloEscPush / __hyloEscPop
//   Overlays push a named closer when they open and pop it when they close.
//   Escape dismisses only the topmost entry (strict LIFO order).
//   An overlay that takes focus passes its element too: when it closes with
//   focus left nowhere or inside it, focus goes back to whatever had it
//   before, or to the page's home surface (window.__hyloFocusHome).
//
// Overlay base — window.hyloOverlay(escId, extra)
//   Shared Alpine x-data factory for every dialog/overlay (confirm, info,
//   short note, …): bundles an `open` flag with the ESC-stack bookkeeping so
//   a dialog can't leave a stale entry on the stack by forgetting to call
//   __hyloEscPush/Pop by hand. openOverlay()/closeOverlay() always move
//   both together; extra's own methods are merged on top and may still read/
//   write `open` directly for cases (e.g. an animated close) where hiding
//   needs to lag behind the ESC-stack pop.
  (function() {
    var _isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    var _reg = [];
    var _rawReg = [];
    var _cap = null;
    var definitions = [
      {id:'dismiss', label:'Dismiss', desc:'Close the topmost overlay or dialog', key:'Esc', group:'Navigation'},
      {id:'toggle-search', label:'Search', desc:'Open quick search', key:'Mod+K', group:'Navigation'},
      {id:'new-note', label:'New Note', desc:'Open a blank note', key:'Mod+N', editable:true, group:'Navigation'},
      {id:'toggle-ai', label:'Toggle AI Companion', desc:'Open or close the AI panel', key:'Mod+J', editable:true, group:'Navigation'},
      {id:'toggle-sidebar', label:'Toggle Sidebar', desc:'Collapse or expand the sidebar', key:'Mod+Shift+\\', editable:true, group:'Navigation'},
      {id:'expand-editor', label:'Toggle Note List', desc:'Hide or show navigation beside the editor or Shorts', key:'Mod+\\', editable:true, group:'Navigation'},
      {id:'refresh', label:'Refresh', desc:'Refresh the current view', key:'Mod+R', group:'Navigation'},
      {id:'open-settings', label:'Settings', desc:'Open settings', key:'Mod+,', group:'Navigation'},
      {id:'close-tab', label:'Close Editor Tab', desc:'Close the active editor tab; otherwise close the window', key:'Mod+W', editable:true, group:'Editor'},
      {id:'reading-mode', label:'Reading Mode', desc:'Toggle reading view for a saved note; unavailable while AI is writing', key:'Mod+L', editable:true, group:'Editor'},
      {id:'preview-panel', label:'Preview & Share', desc:'Toggle the editor preview and share panel; unavailable while AI is writing', key:'Mod+P', editable:true, group:'Editor'},
      {id:'find', label:'Find in Note', desc:'Search within the open editor', key:'Mod+F', group:'Editor'},
      {id:'switch-tab', label:'Switch Editor Tab', desc:'Select an open tab by position', key:'Mod+1–9', combos:Array.from({length:9}, (_,i) => 'Mod+'+(i+1)), group:'Editor'},
      {id:'undo', label:'Undo', desc:'Undo in the focused editor or text field', key:'Mod+Z', group:'Editing'},
      {id:'redo', label:'Redo', desc:'Redo in the focused editor or text field', key:_isMac ? 'Mod+Shift+Z' : 'Mod+Y', combos:['Mod+Shift+Z','Mod+Y'], group:'Editing'},
      {id:'format-bold', label:'Bold', key:'Mod+B', group:'Formatting'},
      {id:'format-italic', label:'Italic', key:'Mod+I', group:'Formatting'},
      {id:'format-strike', label:'Strikethrough', key:'Mod+Shift+X', group:'Formatting'},
      {id:'format-highlight', label:'Highlight', key:'Mod+Shift+H', group:'Formatting'},
      {id:'format-code', label:'Inline Code', key:'Mod+Shift+E', group:'Formatting'},
      {id:'format-link', label:'Insert Link', key:'Mod+Shift+K', group:'Formatting'},
      {id:'chat-send', label:'Send Message', desc:'In the chat input', key:'Enter', editable:true, chat:true, group:'Chat'},
      {id:'chat-newline', label:'New Line', desc:'In the chat input; other Enter combinations do nothing', key:'Shift+Enter', editable:true, chat:true, group:'Chat'},
      {id:'search-select', label:'Select Result', desc:'While quick search is open', key:'↑ / ↓', group:'Search'},
      {id:'search-open', label:'Open Result', desc:'While quick search is open', key:'Enter', group:'Search', contextual:true},
      {id:'search-preview', label:'Toggle Preview', desc:'While quick search is open', key:'Tab', group:'Search', contextual:true},
    ];
    var byId = Object.fromEntries(definitions.map(function(d) { return [d.id,d]; }));
    var reserved = ['Mod+Q','Mod+H','Mod+Alt+H','Mod+M','Mod+X','Mod+C','Mod+V','Mod+A','Mod+Ctrl+F'];
    function binding(id) { return _custom[id] || (byId[id] && byId[id].key) || ''; }
    function format(combo) {
      var parts = combo.split('+'), key = parts.pop();
      if (!_isMac) return parts.map(function(p) { return p === 'Mod' ? 'Ctrl' : p; }).concat(key).join('+');
      var symbols = {Mod:'⌘',Alt:'⌥',Shift:'⇧',Ctrl:'⌃'};
      return ['Ctrl','Alt','Shift','Mod'].filter(function(p) { return parts.includes(p); }).map(function(p) { return symbols[p]; }).join('') + key.replace('Arrow','');
    }
    function validate(id, combo) {
      var def = byId[id];
      if (!def || !def.editable) return 'This shortcut cannot be changed';
      if (/(^|\+)(Ctrl|Meta)\+/.test(combo)) return 'Unsupported modifier';
      if (def.chat) {
        if (!/^(Mod\+)?(Alt\+)?(Shift\+)?Enter$/.test(combo)) return 'Chat shortcuts must use Enter';
      } else if (!/^Mod\+/.test(combo) && !/^F\d+$/.test(combo)) return 'Include ' + (_isMac ? '⌘' : 'Ctrl') + ' or use a function key';
      if (reserved.includes(combo)) return format(combo) + ' is reserved by the system';
      var other = definitions.find(function(d) {
        return d.id !== id && !d.contextual && (d.combos || [binding(d.id)]).includes(combo);
      });
      return other ? format(combo) + ' is already used by ' + other.label : '';
    }
    var _custom = {};
    function loadCustom(raw) {
      var saved;
      try { saved = JSON.parse(raw || '{}'); } catch (_) { saved = {}; }
      _custom = {};
      if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
        definitions.filter(function(d) { return d.editable; }).forEach(function(d) {
          if (typeof saved[d.id] === 'string') _custom[d.id] = saved[d.id];
        });
      }
      // Invalid older bindings must not shadow a working default.
      var removed;
      do {
        removed = false;
        Object.keys(_custom).forEach(function(id) {
          if (validate(id, _custom[id])) { delete _custom[id]; removed = true; }
        });
      } while (removed);
    }
    try { loadCustom(localStorage.getItem('hylo-custom-keys')); } catch (_) {}
    window.addEventListener('storage', function(event) {
      if (event.key !== 'hylo-custom-keys' && event.key !== null) return;
      try { loadCustom(localStorage.getItem('hylo-custom-keys')); } catch (_) { return; }
      window.dispatchEvent(new CustomEvent('shortcuts:changed'));
    });
    var _punct = {
      Backslash: '\\', Comma: ',', Period: '.', Slash: '/', Minus: '-', Equal: '=',
      Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backquote: '\x60',
    };
    // Combos are platform-neutral ("Mod+Shift+K"); derived from e.code so
    // Alt/Shift can't change the key name.
    function _combo(e) {
      var c = e.code || '', key = '';
      if (/^Key[A-Z]$/.test(c)) key = c.slice(3);
      else if (/^Digit\d$/.test(c)) key = c.slice(5);
      else if (_punct[c]) key = _punct[c];
      else if (c === 'Escape') key = 'Esc';
      else if (/^(F\d+|Arrow\w+|Enter|Space|Tab|Backspace)$/.test(c)) key = c;
      if (!key) return null;
      var parts = [];
      if (_isMac ? e.metaKey : e.ctrlKey) parts.push('Mod');
      if (_isMac ? e.ctrlKey : e.metaKey) parts.push(_isMac ? 'Ctrl' : 'Meta');
      if (e.altKey) parts.push('Alt');
      if (e.shiftKey) parts.push('Shift');
      parts.push(key);
      return parts.join('+');
    }
    window.__hyloHotkeys = {
      isMac: _isMac,
      get custom() { return _custom; },
      definitions: definitions,
      binding: binding,
      format: format,
      hint: function(id) { return format(binding(id)); },
      chatAction: function(e) {
        if (e.isComposing || e.keyCode === 229) return null;
        var combo = _combo(e);
        if (combo !== 'Enter' && !/\+Enter$/.test(combo || '')) return null;
        return combo === binding('chat-send') ? 'send' : combo === binding('chat-newline') ? 'newline' : 'ignore';
      },
      validate: validate,
      comboOf: _combo,
      setCustom: function(id, combo) {
        var def = byId[id];
        var error = validate(id, combo || (def && def.key) || '');
        if (error) return error;
        if (combo && combo !== def.key) _custom[id] = combo; else delete _custom[id];
        try { localStorage.setItem('hylo-custom-keys', JSON.stringify(_custom)); } catch (_) {}
        window.dispatchEvent(new CustomEvent('shortcuts:changed'));
        return '';
      },
      // While set, every keydown goes to cb(event, combo|null) and nothing else
      // sees it. combo is null for bare modifier presses.
      capture: function(cb) { _cap = cb; },
      // fn may return false to decline the event (it then propagates untouched).
      register: function(id, fn) {
        _reg = _reg.filter(function(r) { return r.id !== id; });
        if (!byId[id]) throw new Error('Unknown shortcut: ' + id);
        _reg.push({ id: id, fn: fn });
      },
      unregister: function(id) {
        _reg = _reg.filter(function(r) { return r.id !== id; });
      },
      // The desktop menu runs actions by id, so a menu item and its hotkey share one handler.
      run: function(id) {
        for (var i = _reg.length - 1; i >= 0; i--) {
          if (_reg[i].id === id) { _reg[i].fn(); return; }
        }
      },
      // Raw handlers receive (event, mod) and fire before mod+key handlers.
      // Return true to stop further hotkey processing for that keydown.
      registerRaw: function(id, fn) {
        _rawReg = _rawReg.filter(function(r) { return r.id !== id; });
        _rawReg.push({ id: id, fn: fn });
      },
      unregisterRaw: function(id) {
        _rawReg = _rawReg.filter(function(r) { return r.id !== id; });
      },
    };
    document.addEventListener('keydown', function(e) {
      if (_cap) {
        e.preventDefault();
        e.stopImmediatePropagation();
        _cap(e, _combo(e));
        return;
      }
      if (e.isComposing || e.keyCode === 229) return;
      var mod = _isMac ? e.metaKey : e.ctrlKey;
      for (var i = _rawReg.length - 1; i >= 0; i--) {
        if (_rawReg[i].fn(e, mod) === true) return;
      }
      var combo = _combo(e);
      if (!combo) return;
      for (var i = _reg.length - 1; i >= 0; i--) {
        if (binding(_reg[i].id) === combo) {
          if (_reg[i].fn(e) === false) return;
          e.preventDefault();
          return;
        }
      }
    }, true);
  })();

  (function() {
    var _stk = [];
    // Recent focus, newest last (null = the body), so an opener survives a trap that moved focus in first.
    var _trail = [];
    document.addEventListener('focusin', function(e) { _note(e.target); }, true);
    document.addEventListener('focusout', function(e) { if (!e.relatedTarget) _note(null); }, true);
    function _note(el) {
      if (_trail[_trail.length - 1] === el) return;
      _trail.push(el);
      if (_trail.length > 8) _trail.shift();
    }
    function _opener(surface) {
      for (var i = _trail.length - 1; i >= 0; i--) {
        if (!_trail[i] || !surface.contains(_trail[i])) return _trail[i];
      }
      return null;
    }
    // WebKit keeps focus on hidden or removed elements, so those count as nowhere.
    function _shown(el) {
      return !!el && el !== document.body && el.isConnected && !el.disabled && el.getClientRects().length > 0;
    }
    function _settle(entry) {
      var now = document.activeElement;
      if (_shown(now) && !entry.surface.contains(now)) return;
      var back = entry.opener;
      if (_shown(back) && !entry.surface.contains(back)) {
        var view = typeof __hyloEditor !== 'undefined' && __hyloEditor.view;
        // Native focus(), and CM's own, scroll CodeMirror to its caret in WebKit.
        if (view && view.dom.contains(back)) __hyloFocusEditor();
        else back.focus({ preventScroll: true });
      } else if (!_stk.length && window.__hyloFocusHome) {
        window.__hyloFocusHome();
      }
    }
    window.__hyloEscPush = function(id, fn, surface) {
      var prev = null;
      _stk = _stk.filter(function(e) { if (e.id === id) prev = e; return e.id !== id; });
      var entry = { id: id, close: fn, surface: surface || null, opener: null };
      if (surface) entry.opener = prev && prev.surface ? prev.opener : _opener(surface);
      _stk.push(entry);
    };
    window.__hyloEscPop = function(id) {
      var gone = null;
      _stk = _stk.filter(function(e) { if (e.id === id) gone = e; return e.id !== id; });
      // After the closer's own updates, and x-trap lifting inert from the page.
      if (gone && gone.surface) setTimeout(function() { _settle(gone); }, 0);
    };
    window.__hyloAnyModalOpen = function() { return _stk.length > 0; };
    document.addEventListener('keydown', function(e) {
      if (e.key !== 'Escape' || !_stk.length || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      e.stopPropagation();
      _stk[_stk.length - 1].close();
    }, true);
  })();

  // Centres a dialog card on whole pixels. Its height follows its content, so
  // CSS centring lands on a fraction, where WebKit draws it a pixel off while
  // it or anything in it animates.
  window.__hyloCenterWhole = function(card) {
    var overlay = card.parentElement;
    var ro = new ResizeObserver(function() {
      card.style.left = Math.floor((overlay.clientWidth - card.offsetWidth) / 2) + 'px';
      card.style.top = Math.max(0, Math.floor((overlay.clientHeight - card.offsetHeight) / 2)) + 'px';
    });
    ro.observe(overlay);
    ro.observe(card);
  };

  window.hyloOverlay = function(escId, extra) {
    var base = {
      open: false,
      openOverlay: function(onEscClose) {
        this.open = true;
        var self = this;
        if (window.__hyloEscPush) {
          window.__hyloEscPush(escId, onEscClose || function() { self.closeOverlay(); }, this.$el);
        }
      },
      closeOverlay: function() {
        this.open = false;
        if (window.__hyloEscPop) window.__hyloEscPop(escId);
      },
    };
    for (var k in extra) base[k] = extra[k];
    return base;
  };

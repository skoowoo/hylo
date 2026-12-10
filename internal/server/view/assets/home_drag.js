// ── Drag a note card onto a sidebar folder to move it ──────────────────────
// Folder-view only — Knowledge/Shorts have their own
// list views and no drop path here, by design (backend Vault.MoveNote has no
// such restriction; this is a UI-only choice). Cards are htmx-swapped in/out
// of #home-list-pane on every section/page change, so this is delegated on
// document rather than bound per-card — a per-card listener would silently
// stop working the moment htmx replaces the card it was attached to.
var __hyloDragSourcePath = null;
var __hyloDragSourceCard = null;
var __hyloDragOverTarget = null;
var __hyloDragFlyoutTimer = 0;

function __hyloNoteCanMove(card) {
  return !!(card && card.dataset.notePath &&
    card.dataset.noteIsKnowledge !== 'true' && card.dataset.noteIsIndex !== 'true' &&
    card.dataset.noteIsShort !== 'true' && card.dataset.noteIsMemory !== 'true');
}

function __hyloDragNoteEligible(card) {
  return __hyloNoteCanMove(card);
}

// Reflects the current section onto every visible card's draggable property
// (not just gating it at dragstart) so the cursor/affordance is honest —
// hovering a card outside folder view no longer shows a grab cursor for a
// drag that was never going to start. Native `draggable` is a reflected
// attribute, so home.css's [draggable="true"] selectors track this for free.
// Called from __hyloSectionArrived, so after every section arrival.
function __hyloUpdateDraggableCards() {
  var pane = document.getElementById('home-list-pane');
  if (!pane) return;
  var isFolderView = !!(window._homeData && window._homeData.curType() === 'folder');
  var cards = pane.querySelectorAll('.note-card');
  for (var i = 0; i < cards.length; i++) {
    cards[i].draggable = isFolderView && __hyloDragNoteEligible(cards[i]);
  }
}

if (typeof document !== 'undefined') {
document.addEventListener('dragstart', function (e) {
  var card = e.target.closest ? e.target.closest('.note-card') : null;
  if (!card) return;
  // A card mid-move (is-move-pending) is also pointer-events:none (home.css),
  // so it can't be the drag source here — this check is defense in depth.
  if (!card.draggable || card.classList.contains('is-move-pending')) { e.preventDefault(); return; }
  __hyloDragSourcePath = card.dataset.notePath;
  __hyloDragSourceCard = card;
  e.dataTransfer.effectAllowed = 'move';
  try { e.dataTransfer.setData('text/plain', __hyloDragSourcePath); } catch (_) { /* ignore */ }
  card.classList.add('is-dragging');
  // Without this, the drag image defaults to a full-size snapshot of the
  // card (as wide as the whole list) — swap in a small title-only chip that
  // sizes to its own text instead. Has to be in the DOM (even off-screen)
  // for setDragImage to snapshot it, then comes back out next tick.
  var ghost = document.createElement('div');
  ghost.className = 'home-drag-ghost';
  ghost.textContent = card.dataset.noteTitle || 'Note';
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage(ghost, 12, 14);
  setTimeout(function () { ghost.remove(); }, 0);
});

document.addEventListener('dragend', function () {
  // Only clears the *gesture* state — if drop actually kicked off a move,
  // the card keeps is-move-pending (added there) until the request settles,
  // so a second drag can't fire a second move on the same file mid-flight.
  clearTimeout(__hyloDragFlyoutTimer);
  if (window._homeData && window._homeData.closeSideFlyout) window._homeData.closeSideFlyout();
  var card = __hyloDragSourceCard;
  if (card && !card.classList.contains('is-move-pending')) card.classList.remove('is-dragging');
  if (__hyloDragOverTarget) { __hyloDragOverTarget.classList.remove('drag-over'); __hyloDragOverTarget = null; }
  __hyloDragSourcePath = null;
  __hyloDragSourceCard = null;
});

// Per spec, both dragenter and dragover need preventDefault() for an element
// to register as a valid drop target — dragover alone is enough in most
// browsers but not guaranteed, so both get the same handling.
document.addEventListener('dragenter', function (e) {
  if (!__hyloDragSourcePath) return;
  var target = e.target.closest ? e.target.closest('.home-drop-target') : null;
  if (target) e.preventDefault();
});

document.addEventListener('dragover', function (e) {
  if (!__hyloDragSourcePath) return;
  var flyBtn = e.target.closest ? e.target.closest('.home-shell.is-side-collapsed [data-flyout="folders"]') : null;
  if (flyBtn) {
    e.preventDefault();
    if (!__hyloDragFlyoutTimer) {
      __hyloDragFlyoutTimer = setTimeout(function () {
        __hyloDragFlyoutTimer = 0;
        if (__hyloDragSourcePath && window._homeData) window._homeData.openSideFlyout('folders', flyBtn);
      }, 220);
    }
    return;
  }
  clearTimeout(__hyloDragFlyoutTimer);
  __hyloDragFlyoutTimer = 0;
  var target = e.target.closest ? e.target.closest('.home-drop-target') : null;
  if (target !== __hyloDragOverTarget) {
    if (__hyloDragOverTarget) __hyloDragOverTarget.classList.remove('drag-over');
    if (target) target.classList.add('drag-over');
    __hyloDragOverTarget = target;
  }
  if (target) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
});

document.addEventListener('drop', function (e) {
  if (!__hyloDragSourcePath) return;
  // Always suppress the browser's own drop handling while our drag is live —
  // dropping outside a valid target (e.g. onto the open editor) would
  // otherwise insert the dragged path as plain text into it.
  e.preventDefault();
  var target = e.target.closest ? e.target.closest('.home-drop-target') : null;
  var sourcePath = __hyloDragSourcePath;
  clearTimeout(__hyloDragFlyoutTimer);
  if (window._homeData && window._homeData.closeSideFlyout) window._homeData.closeSideFlyout();
  var card = __hyloDragSourceCard;
  var hoverTarget = __hyloDragOverTarget;
  __hyloDragOverTarget = null;
  __hyloDragSourcePath = null;
  if (!target) { if (hoverTarget) hoverTarget.classList.remove('drag-over'); __hyloShakeCard(card, false); return; }
  var targetDir = target.dataset.dropDir;
  var slash = sourcePath.lastIndexOf('/');
  var currentDir = slash <= 0 ? '/' : sourcePath.slice(0, slash);
  if (currentDir === targetDir) { target.classList.remove('drag-over'); __hyloShakeCard(card, false); return; }
  if (card) { card.classList.remove('is-dragging'); card.classList.add('is-move-pending'); }
  // .drag-over stays through the request itself (its breathing glow doubles
  // as "still working on it") — __hyloDragMoveNote swaps it for a receipt
  // bounce on success or clears it on failure.
  void __hyloDragMoveNote(sourcePath, targetDir, card, target);
});
}

// Plain "that didn't do anything" feedback — dropped outside any folder, or
// back into the folder the note is already in. rejected=false, no color.
function __hyloShakeCard(card, rejected) {
  if (!card) return;
  card.classList.remove('is-dragging', 'is-move-pending');
  var cls = rejected ? 'is-move-rejected' : 'is-move-noop';
  card.classList.add(cls);
  // 500ms comfortably outlasts both animations home.css puts on these
  // classes (home-shake: --motion-base*2.5 = 400ms; the rejected variant's
  // extra home-reject-flash: --motion-base*3 = 480ms).
  setTimeout(function () { card.classList.remove(cls); }, 500);
}

// Move actually landed — flies the card toward the drop target and shrinks
// it away, then removes it from the DOM itself rather than waiting for
// reloadActiveSection()'s round trip to do it. Also gives the target a quick
// receipt bounce. Safe to no-op if either element isn't in the document any
// more (e.g. the section changed mid-request).
function __hyloFlyCardToTarget(card, targetEl) {
  if (targetEl && targetEl.isConnected) {
    targetEl.classList.remove('drag-over');
    targetEl.classList.add('just-received');
    // home-drop-received runs --motion-base*2 = 320ms — 340ms clears a beat after.
    setTimeout(function () { targetEl.classList.remove('just-received'); }, 340);
  }
  if (!card || !card.isConnected) return;
  card.classList.remove('is-move-pending');
  if (!targetEl || !targetEl.isConnected) { card.remove(); return; }
  var cardRect = card.getBoundingClientRect();
  var targetRect = targetEl.getBoundingClientRect();
  card.style.setProperty('--fly-dx', ((targetRect.left + targetRect.width / 2) - (cardRect.left + cardRect.width / 2)) + 'px');
  card.style.setProperty('--fly-dy', ((targetRect.top + targetRect.height / 2) - (cardRect.top + cardRect.height / 2)) + 'px');
  card.classList.add('is-move-success');
  var done = false;
  var remove = function () { if (done) return; done = true; card.remove(); };
  card.addEventListener('transitionend', remove, { once: true });
  // .is-move-success's longer transition (transform) runs --motion-base*2 =
  // 320ms — 400ms is the fallback in case transitionend never fires.
  setTimeout(remove, 400);
}

function __hyloFindFolderDropTarget(dir) {
  var body = document.getElementById('home-side-folders-body');
  if (!body) return null;
  var targets = body.querySelectorAll('.home-drop-target');
  for (var i = 0; i < targets.length; i++) {
    if (targets[i].dataset.dropDir === dir) return targets[i];
  }
  return null;
}

async function __hyloMoveNote(sourcePath, targetDir, card, targetEl) {
  var isFolderView = !!(window._homeData && window._homeData.curType() === 'folder');
  if (isFolderView && !targetEl) targetEl = __hyloFindFolderDropTarget(targetDir);
  if (card && !card.classList.contains('is-move-pending')) card.classList.add('is-move-pending');
  // The move's change can arrive before its response; hold refetch so any
  // fly-out animation finishes cleanly before the list reloads.
  var release = __hyloHoldRefetch();
  var moved = false;
  var flying = false;
  try {
    if (window.__hyloContentPane) await window.__hyloContentPane.flushPendingSaveFor(sourcePath);
    var resp = await fetch('/api/vault/move', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: sourcePath, newDir: targetDir }),
    });
    if (!resp.ok) {
      var msg = (await resp.text()).trim() || 'Move failed.';
      throw new Error(resp.status === 409 ? 'A note already exists at that location.' : msg);
    }
    moved = true;
    if (isFolderView) {
      flying = !!(card && card.isConnected && targetEl && targetEl.isConnected);
      __hyloFlyCardToTarget(card, targetEl);
    } else if (card) {
      card.classList.remove('is-move-pending');
    }
    if (window.__hyloContentPane) window.__hyloContentPane.noteDeleted(sourcePath);
  } catch (e) {
    if (moved) { console.error(e); return; }
    if (targetEl) targetEl.classList.remove('drag-over');
    if (card) { card.classList.remove('is-move-pending'); __hyloShakeCard(card, true); }
    if (window.showError) window.showError((e && e.message) || 'Network error.', 'Cannot move');
  } finally {
    if (moved && flying) setTimeout(release, 420);
    else release();
  }
}

function __hyloDragMoveNote(sourcePath, targetDir, card, targetEl) {
  return __hyloMoveNote(sourcePath, targetDir, card, targetEl);
}

// ── In-place "Move to…" subview inside card_menu.js ────────────────────────
var __hyloReservedFolderRoots = { _knowledge: true, _shorts: true, _memory: true };

function __hyloFolderDisplayLabel(dir) {
  if (!dir || dir === '/') return '/';
  return dir.charAt(0) === '/' ? dir.slice(1) : dir;
}

function __hyloPathDir(notePath) {
  var slash = (notePath || '').lastIndexOf('/');
  return slash <= 0 ? '/' : notePath.slice(0, slash);
}

function __hyloNormalizeFolderInput(raw) {
  var s = String(raw || '').trim();
  if (!s) return { empty: true, valid: false, dir: '', label: '' };
  s = s.replace(/\\/g, '/').replace(/\/+/g, '/');
  var stripped = s.replace(/^\/+|\/+$/g, '');
  if (!stripped) return { empty: false, valid: true, dir: '/', label: '/' };
  var segs = stripped.split('/');
  for (var i = 0; i < segs.length; i++) {
    var seg = segs[i];
    if (!seg || seg === '.' || seg === '..' || seg.charAt(0) === '.') {
      return { empty: false, valid: false, reason: 'Invalid folder name' };
    }
    if (/[\x00-\x1f:*?"<>|]/.test(seg)) {
      return { empty: false, valid: false, reason: 'Invalid characters in folder name' };
    }
  }
  if (__hyloReservedFolderRoots[segs[0].toLowerCase()]) {
    return { empty: false, valid: false, reason: 'Reserved folder name' };
  }
  var clean = segs.join('/');
  return { empty: false, valid: true, dir: '/' + clean, label: clean };
}

function __hyloCollectVaultFolders() {
  var seen = Object.create(null);
  var dirs = ['/'];
  seen['/'] = true;
  var body = document.getElementById('home-side-folders-body');
  if (body) {
    var nodes = body.querySelectorAll('.home-drop-target[data-drop-dir]');
    for (var i = 0; i < nodes.length; i++) {
      var d = nodes[i].dataset.dropDir;
      if (d && !seen[d]) {
        seen[d] = true;
        dirs.push(d);
      }
    }
  }
  return dirs;
}

function __hyloBuildFolderChoices(dirs, currentDir, rawQuery) {
  var trimmed = String(rawQuery || '').trim();
  var q = trimmed.toLowerCase();
  var qClean = q.replace(/^\/+|\/+$/g, '');
  var tokens = qClean ? qClean.split(/\s+/).filter(Boolean) : [];
  var items = [];
  var exactMatch = false;
  var parsed = __hyloNormalizeFolderInput(trimmed);

  for (var i = 0; i < dirs.length; i++) {
    var dir = dirs[i];
    var label = __hyloFolderDisplayLabel(dir);
    if (parsed.valid && dir.toLowerCase() === parsed.dir.toLowerCase()) exactMatch = true;
    if (q) {
      var matched = true;
      if (tokens.length) {
        var hay = label.toLowerCase();
        for (var t = 0; t < tokens.length; t++) {
          if (hay.indexOf(tokens[t]) < 0) { matched = false; break; }
        }
      } else if (q.indexOf('/') < 0) {
        matched = false;
      }
      if (!matched) continue;
    }
    items.push({
      dir: dir,
      label: label,
      meta: dir === '/' ? 'Root' : '',
      current: dir === currentDir,
      create: false,
    });
  }

  var createItem = null;
  var error = '';
  if (!parsed.empty) {
    if (!parsed.valid) {
      error = parsed.reason;
    } else if (!exactMatch && parsed.dir !== '/') {
      createItem = {
        dir: parsed.dir,
        label: parsed.label,
        current: false,
        create: true,
      };
    }
  }
  return { items: items, createItem: createItem, error: error, query: qClean };
}

function __hyloOpenNoteMoveMenu(card) {
  if (!card || !window.__hyloCardMenu || !window.__hyloCardMenu.showView) return;
  var sourcePath = card.dataset.notePath;
  if (!sourcePath) return;
  var currentDir = __hyloPathDir(sourcePath);
  var folders = __hyloCollectVaultFolders();

  __hyloCardMenu.showView(function (menuEl, ctl) {
    var backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'cselect-option card-menu-back';
    backBtn.innerHTML = hyloIcon('chevron-left');
    var backLabel = document.createElement('span');
    backLabel.className = 'card-menu-label';
    backLabel.textContent = 'Move to';
    backBtn.appendChild(backLabel);
    backBtn.addEventListener('click', function () { ctl.back(); });
    menuEl.appendChild(backBtn);

    var searchWrap = document.createElement('div');
    searchWrap.className = 'card-menu-search';
    var input = document.createElement('input');
    input.type = 'text';
    input.className = 'card-menu-input';
    input.placeholder = 'Filter or create folder…';
    input.autocomplete = 'off';
    input.autocorrect = 'off';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'Filter or create folder');
    searchWrap.appendChild(input);
    menuEl.appendChild(searchWrap);

    var div = document.createElement('div');
    div.className = 'cselect-divider';
    menuEl.appendChild(div);

    var listEl = document.createElement('div');
    listEl.className = 'card-menu-list';
    listEl.setAttribute('role', 'listbox');
    menuEl.appendChild(listEl);

    var actionable = [];
    var activeIdx = -1;
    var lastPointerX = -1, lastPointerY = -1;

    function setActive(idx, scroll) {
      if (activeIdx >= 0 && actionable[activeIdx]) {
        actionable[activeIdx].el.classList.remove('is-active');
      }
      activeIdx = idx;
      if (activeIdx >= 0 && actionable[activeIdx]) {
        var el = actionable[activeIdx].el;
        el.classList.add('is-active');
        if (scroll) el.scrollIntoView({ block: 'nearest' });
      }
    }

    function commit(dir) {
      if (!dir || dir === currentDir) return;
      ctl.close();
      void __hyloMoveNote(sourcePath, dir, card, null);
    }

    function appendHighlighted(parent, text, query) {
      if (!query) { parent.textContent = text; return; }
      var lower = text.toLowerCase();
      var at = lower.indexOf(query);
      if (at < 0) { parent.textContent = text; return; }
      if (at > 0) parent.appendChild(document.createTextNode(text.slice(0, at)));
      var m = document.createElement('span');
      m.className = 'card-menu-match';
      m.textContent = text.slice(at, at + query.length);
      parent.appendChild(m);
      if (at + query.length < text.length) {
        parent.appendChild(document.createTextNode(text.slice(at + query.length)));
      }
    }

    function makeOption(entry, query) {
      var b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      b.className = 'cselect-option' +
        (entry.current ? ' is-current' : '') +
        (entry.create ? ' card-menu-create' : '');
      b.setAttribute('role', 'option');
      if (entry.current) {
        b.disabled = true;
        b.setAttribute('aria-disabled', 'true');
      }
      b.innerHTML = hyloIcon(entry.create ? 'plus' : 'folder');
      var lbl = document.createElement('span');
      lbl.className = 'card-menu-label';
      if (entry.create) {
        var verb = document.createElement('span');
        verb.className = 'card-menu-create-verb';
        verb.textContent = 'Create ';
        lbl.appendChild(verb);
        lbl.appendChild(document.createTextNode('"' + entry.label + '"'));
      } else {
        appendHighlighted(lbl, entry.label, query);
      }
      b.appendChild(lbl);
      if (entry.current) {
        var chk = document.createElement('span');
        chk.className = 'card-menu-trail';
        chk.innerHTML = hyloIcon('check');
        b.appendChild(chk);
      } else if (entry.meta) {
        var m = document.createElement('span');
        m.className = 'card-menu-meta';
        m.textContent = entry.meta;
        b.appendChild(m);
      }
      if (!entry.current) {
        var idx = actionable.length;
        actionable.push({ dir: entry.dir, el: b });
        b.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        b.addEventListener('mousemove', function (ev) {
          if (ev.clientX === lastPointerX && ev.clientY === lastPointerY) return;
          lastPointerX = ev.clientX;
          lastPointerY = ev.clientY;
          if (activeIdx !== idx) setActive(idx, false);
        });
        b.addEventListener('click', function () { commit(entry.dir); });
      }
      return b;
    }

    function render() {
      var res = __hyloBuildFolderChoices(folders, currentDir, input.value);
      listEl.textContent = '';
      actionable = [];
      activeIdx = -1;

      for (var i = 0; i < res.items.length; i++) {
        listEl.appendChild(makeOption(res.items[i], res.query));
      }
      if (res.createItem) {
        if (res.items.length > 0) {
          var sep = document.createElement('div');
          sep.className = 'cselect-divider';
          listEl.appendChild(sep);
        }
        listEl.appendChild(makeOption(res.createItem, ''));
      } else if (res.error && res.items.length === 0) {
        var errEl = document.createElement('div');
        errEl.className = 'card-menu-empty';
        errEl.textContent = res.error;
        listEl.appendChild(errEl);
      } else if (res.items.length === 0) {
        var emptyEl = document.createElement('div');
        emptyEl.className = 'card-menu-empty';
        emptyEl.textContent = 'No matching folders';
        listEl.appendChild(emptyEl);
      }

      if (actionable.length > 0) setActive(0, false);
    }

    input.addEventListener('input', function (ev) {
      if (ev.isComposing) return;
      render();
    });
    input.addEventListener('compositionend', render);
    input.addEventListener('keydown', function (ev) {
      if (ev.isComposing || ev.keyCode === 229) {
        if (ev.key === 'Escape') ev.stopPropagation();
        return;
      }
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        if (actionable.length) setActive((activeIdx + 1) % actionable.length, true);
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (actionable.length) setActive((activeIdx - 1 + actionable.length) % actionable.length, true);
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (activeIdx >= 0 && actionable[activeIdx]) commit(actionable[activeIdx].dir);
      }
    });

    render();
    requestAnimationFrame(function () { input.focus({ preventScroll: true }); });
  }, { cls: 'card-menu--picker', reserveHeight: 300 });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    normalizeFolderInput: __hyloNormalizeFolderInput,
    buildFolderChoices: __hyloBuildFolderChoices,
    pathDir: __hyloPathDir,
  };
}

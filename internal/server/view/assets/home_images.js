// ── Images gallery embedded in the list pane (lightbox + select mode) ─────
var _lbOpen = null; // set by homeCtrl.init; receives the lightbox data object

window._imgSelectMode = false;
window._imgUpdateSelected = null;

// An element without data-img-dir is not a gallery image (e.g. a chat upload):
// the lightbox shows it without the vault-only actions and fields.
window.openImageLightbox = function (el) {
  if (window._imgSelectMode && el.classList.contains('img-card')) {
    el.classList.toggle('is-selected');
    if (window._imgUpdateSelected) window._imgUpdateSelected();
    return;
  }
  var d = el.dataset;
  var notes = [];
  try {
    var parsed = JSON.parse(d.imgNotes || '[]');
    if (Array.isArray(parsed)) notes = parsed;
  } catch (_) { /* ignore */ }
  if (_lbOpen) _lbOpen({
    src: d.imgSrc, name: d.imgName, dir: d.imgDir,
    size: d.imgSize, time: d.imgTime, ext: d.imgExt,
    notes: notes,
  });
};

// A short opens as its images, switchable, beside its own text.
window.openShortViewer = function (card, index) {
  var prose = card.querySelector('.shorts-entry-prose');
  if (_lbOpen) _lbOpen({
    short: {
      id: card.dataset.id,
      quote: card.classList.contains('shorts-entry--quote'),
      html: prose ? prose.innerHTML : '',
      date: card.dataset.date || '',
      time: card.querySelector('.shorts-entry-time').textContent.trim(),
    },
    images: Array.from(card.querySelectorAll('.shorts-img-cell'), function (c) {
      return { src: c.dataset.imgSrc, name: c.dataset.imgName };
    }),
    index: index || 0,
  });
};

window.openOverviewShort = function (el) {
  var tpl = el.querySelector('.ov-quote-html');
  if (_lbOpen) _lbOpen({
    short: {
      id: '',
      path: el.dataset.path || '',
      stamp: el.dataset.stamp || '',
      quote: el.dataset.quote === 'true',
      html: tpl ? tpl.innerHTML : '',
      date: el.dataset.date || '',
      time: el.dataset.time || '',
    },
    images: Array.from(el.querySelectorAll('.ov-quote-img'), function (c) {
      return { src: c.dataset.imgSrc, name: c.dataset.imgName };
    }),
    index: 0,
  });
};

function extToType(ext) {
  var m = {
    '.jpg': 'JPEG Image', '.jpeg': 'JPEG Image', '.png': 'PNG Image',
    '.gif': 'GIF Image', '.webp': 'WebP Image', '.avif': 'AVIF Image', '.svg': 'SVG Vector',
  };
  return m[(ext || '').toLowerCase()] || ((ext || '').toUpperCase().replace('.', '') + ' Image');
}

var __hyloTrashIcon = '<span class="confirm-title-icon">' + hyloIcon('trash', 'width="13" height="13"') + '</span>';

function __hyloConfirmDelete(title, message) {
  return window.showConfirm({ titleHTML: __hyloTrashIcon + title, message: message, confirmLabel: 'Delete', danger: true });
}

function __hyloDeleteImage(dir, name) {
  return fetch('/api/images/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ dir: dir, name: name }),
  });
}

function __hyloImgGridEmptyCheck() {
  var grid = document.getElementById('img-grid');
  var empty = document.getElementById('img-empty');
  if (!grid || !empty || grid.querySelector('.img-card, .img-sentinel')) return;
  empty.hidden = false;
}

function homeImagesMixin() {
  return {
    lightbox: null,
    lbData: null, // what the panel shows; outlives `lightbox` through the close fade
    selectMode: false,
    selectedCount: 0,
    initImages() {
      _lbOpen = (data) => { this.lbData = data; this.lightbox = data; };
      // Route both overlays through the shared ESC stack (keys.js)
      // instead of @keydown.escape.window: that binding fires on window's
      // bubble phase, but the stack's document-capture listener runs first
      // and swallows Escape whenever the editor's content pane (or any other
      // stack entry) is open, so window never sees the key.
      this.$watch('lightbox', (val) => {
        if (val) { if (window.__hyloEscPush) window.__hyloEscPush('lightbox', () => { this.lightbox = null; }, document.querySelector('.lb-overlay')); }
        else if (window.__hyloEscPop) window.__hyloEscPop('lightbox');
      });
      window._imgUpdateSelected = () => {
        this.selectedCount = document.querySelectorAll('.img-card.is-selected').length;
      };
    },
    // ── Images: select mode + bulk delete ──────────────────────────────────
    enterSelectMode() {
      this.lightbox = null;
      this.selectMode = true;
      window._imgSelectMode = true;
    },
    exitSelectMode() {
      this.selectMode = false;
      window._imgSelectMode = false;
      document.querySelectorAll('.img-card.is-selected').forEach((c) => c.classList.remove('is-selected'));
      this.selectedCount = 0;
    },
    async deleteSelected() {
      var cards = Array.from(document.querySelectorAll('.img-card.is-selected'));
      if (!cards.length) return;
      var n = cards.length;
      var noun = n + ' image' + (n > 1 ? 's' : '');
      var ok = await __hyloConfirmDelete('Delete ' + noun, 'Permanently delete ' + noun + '? This cannot be undone.');
      if (!ok) return;
      var results = await Promise.allSettled(cards.map((card) =>
        __hyloDeleteImage(card.dataset.imgDir, card.dataset.imgName).then((r) => ({ ok: r.ok, card }))
      ));
      results.forEach((r) => {
        if (r.status === 'fulfilled' && r.value.ok) r.value.card.remove();
      });
      this.exitSelectMode();
      __hyloImgGridEmptyCheck();
    },
    closeLightbox() { this.lightbox = null; },
    lbImage() {
      var lb = this.lbData;
      if (!lb) return null;
      return lb.images ? lb.images[lb.index] || null : lb;
    },
    lbStep(d) {
      var lb = this.lbData, i = lb && lb.images ? lb.index + d : -1;
      if (i < 0 || i >= lb.images.length) return;
      lb.index = i;
      if (lb.images[i + d]) new Image().src = lb.images[i + d].src;
    },
    lbKey(e) {
      if (!this.lightbox || !this.lightbox.images || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target.closest && e.target.closest('input, textarea, [contenteditable]')) return;
      var d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (!d) return;
      e.preventDefault();
      this.lbStep(d);
    },
    _lbShortCard() {
      var id = this.lbData && this.lbData.short && this.lbData.short.id;
      this.lightbox = null;
      return id ? document.querySelector('.shorts-entry[data-id="' + CSS.escape(id) + '"]') : null;
    },
    lbEditShort() {
      var card = this._lbShortCard();
      if (!card) return;
      card.scrollIntoView({ block: 'nearest' });
      this.editShort(card);
    },
    async lbCopyShort() {
      var short = this.lbData && this.lbData.short;
      if (!short) return;
      if (short.id) {
        var card = document.querySelector('.shorts-entry[data-id="' + CSS.escape(short.id) + '"]');
        if (card) { await this.copyShort(card); return; }
      }
      var el = document.querySelector('.lb-short-body .shorts-entry-prose');
      var text = el ? el.innerText.trim() : '';
      if (!text) return;
      try {
        await window.__hyloClipboard.writeText(text);
        this.showToast('Copied', 'ok');
      } catch (err) {
        window.showError('Could not copy: ' + err.message, 'Copy failed');
      }
    },
    lbShortMenu(btn, e) {
      var short = this.lbData && this.lbData.short;
      if (!short) return;
      var items = [
        { icon: 'external-link', label: 'Show in daily note', run: () => this.lbOpenShortDay() },
      ];
      if (short.id) {
        items.push('divider', {
          icon: 'trash', label: 'Delete', danger: true,
          run: () => {
            var card = this._lbShortCard();
            if (card) this.deleteShort(card);
          },
        });
      }
      __hyloCardMenu.toggle(btn, items, e);
    },
    lbOpenShortDay() {
      var short = this.lbData && this.lbData.short;
      var card = this._lbShortCard();
      if (card) this.openShortDay(card, true);
      else if (short && short.path && window.openShortEntry) window.openShortEntry(short.path, short.stamp || '');
    },
    async deleteLightboxImage() {
      var lb = this.lightbox;
      if (!lb || !lb.name || lb.dir == null) return;
      var linkHint = (lb.notes && lb.notes.length)
        ? (' It is still referenced from ' + lb.notes.length + ' note(s); those embeds will break.')
        : '';
      var ok = await __hyloConfirmDelete('Delete image', 'Permanently delete "' + lb.name + '" from the vault?' + linkHint);
      if (!ok) return;
      try {
        var resp = await __hyloDeleteImage(lb.dir, lb.name);
        if (!resp.ok) {
          window.showError((await resp.text()).trim() || 'Delete failed.', 'Delete failed');
          return;
        }
        var dir = lb.dir, name = lb.name;
        this.closeLightbox();
        document.querySelectorAll('#img-grid .img-card').forEach(function (c) {
          if (c.dataset.imgDir === dir && c.dataset.imgName === name) c.remove();
        });
        __hyloImgGridEmptyCheck();
      } catch (e) {
        window.showError((e && e.message) ? e.message : 'Delete failed.', 'Delete failed');
      }
    },
    // Close lightbox first, then open the note in the content pane after the
    // leave animation (160 ms) finishes so the two panels don't collide.
    async openLinkedNote(noteName) {
      this.lightbox = null;
      try {
        var resp = await fetch('/api/notes/resolve', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: noteName + '.md' }),
        });
        if (!resp.ok) return;
        var data = await resp.json();
        var matches = data.matches;
        if (!Array.isArray(matches) || matches.length === 0) return;
        var n = matches[0];
        var notePath = n.dir === '/' ? '/' + n.name : n.dir + '/' + n.name;
        var isK = n.kind === 'knowledge';
        var isI = n.kind === 'index';
        var isS = n.kind === 'short';
        await new Promise(function (r) { setTimeout(r, 180); });
        if (window.__hyloContentPane) {
          void window.__hyloContentPane.openNoteInContentPane(notePath, noteName, isK, !!n.pinned, isI,
            !isK && !isI && !n.compile_count, isS);
        }
      } catch (e) { /* ignore */ }
    }
  };
}

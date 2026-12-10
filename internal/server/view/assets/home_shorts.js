function shortsCalendar(el) {
  var initial = JSON.parse(el.dataset.calendar);
  return {
    month: initial.month, today: initial.today, days: initial.days, firstYear: initial.firstYear,
    selected: el.dataset.selected || '', picker: false, pickerYear: Number(initial.month.slice(0, 4)), busy: false, error: '', request: 0,
    monthNames: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    pad(n) { return String(n).padStart(2, '0'); },
    get label() { return this.monthNames[Number(this.month.slice(5)) - 1] + ' ' + this.month.slice(0, 4); },
    togglePicker() {
      var menu = this.$refs.monthPicker;
      if (menu.matches(':popover-open')) { this.closePicker(); return; }
      this.pickerYear = Number(this.month.slice(0, 4));
      menu.showPopover();
      this.picker = true;
      this.placePicker();
      this.$nextTick(() => {
        var option = menu.querySelector('.cselect-option.sel:not(:disabled)') || menu.querySelector('.cselect-option:not(:disabled)');
        if (option) option.focus();
      });
    },
    closePicker(focus) {
      var menu = this.$refs.monthPicker;
      if (menu.matches(':popover-open')) menu.hidePopover();
      this.picker = false;
      if (focus) this.$refs.calendarTitle.focus();
    },
    placePicker() {
      var menu = this.$refs.monthPicker;
      var anchor = this.$refs.calendarTitle.getBoundingClientRect();
      var rect = menu.getBoundingClientRect();
      var top = anchor.bottom + 3;
      if (top + rect.height > window.innerHeight - 8) top = anchor.top - rect.height - 3;
      menu.style.left = Math.round(Math.max(8, Math.min(anchor.left, window.innerWidth - rect.width - 8))) + 'px';
      menu.style.top = Math.round(Math.max(8, top)) + 'px';
    },
    pickMonth(month) {
      var target = this.pickerYear + '-' + this.pad(month);
      this.closePicker(true);
      if (target !== this.month) return this.load(target);
    },
    get activityLabel() {
      return this.total + (this.total === 1 ? ' short' : ' shorts') + ' · ' + this.activeDays + (this.activeDays === 1 ? ' active day' : ' active days');
    },
    get total() { return Object.values(this.days).reduce((a, b) => a + b, 0); },
    get activeDays() { return Object.keys(this.days).length; },
    get cells() {
      var year = Number(this.month.slice(0, 4)), month = Number(this.month.slice(5));
      var offset = (new Date(year, month - 1, 1).getDay() + 6) % 7;
      var count = new Date(year, month, 0).getDate();
      return Array.from({length: 42}, (_, i) => {
        var day = i - offset + 1;
        if (day < 1 || day > count) return {day: '', date: '', count: 0};
        var date = this.month + '-' + this.pad(day);
        return {day: day, date: date, count: this.days[date] || 0};
      });
    },
    async load(month) {
      var request = ++this.request;
      this.busy = true;
      this.error = '';
      var tag = el.dataset.tag || '';
      try {
        var response = await fetch('/shorts/calendar?month=' + encodeURIComponent(month) + '&tag=' + encodeURIComponent(tag));
        if (!response.ok) throw new Error('calendar');
        var data = await response.json();
        if (request !== this.request || !el.isConnected) return;
        this.month = data.month;
        this.today = data.today;
        this.days = data.days;
        this.firstYear = data.firstYear;
      } catch (_) {
        if (request === this.request) this.error = 'Could not load';
      } finally {
        if (request === this.request) this.busy = false;
      }
    },
    refresh() {
      if (el.closest('#home-list-pane')) return this.load(this.month);
    },
    move(delta) {
      var date = new Date(Number(this.month.slice(0, 4)), Number(this.month.slice(5)) - 1 + delta, 1);
      return this.load(date.getFullYear() + '-' + this.pad(date.getMonth() + 1));
    },
    jump(cell) {
      if (!cell.count || this.busy || !window._homeData) return;
      var params = new URLSearchParams(window._homeData.curParams());
      params.set('from', cell.date);
      params.set('calendar', this.month);
      window._homeData.go('/home/section?' + params.toString());
    },
    destroy() {
      this.request++;
      if (this.$refs.monthPicker.matches(':popover-open')) this.$refs.monthPicker.hidePopover();
    },
  };
}

// ── Image files from a paste or drop ──────────────────────────────────────
// Like editor_session.js's __hyloEditorFindImageFile, but collects every
// image file instead of just the first: a short or a chat message takes
// several at once (e.g. copying multiple files in Finder).
function __hyloImageFilesFrom(dt) {
  if (!dt) return [];
  var items = Array.from(dt.items || []);
  var files = [];
  for (var i = 0; i < items.length; i++) {
    if (items[i].kind === 'file' && items[i].type.indexOf('image/') === 0) {
      var f = items[i].getAsFile();
      if (f) files.push(f);
    }
  }
  return files;
}

// ── Links in a short (card or viewer): intercept internal ones ────────────
// A #tag filters the feed; wikilinks (/notes?…) → open in the content pane;
// external → new tab.
document.addEventListener('click', function (e) {
  var hashtag = e.target.closest ? e.target.closest('.shorts-entry-prose .hashtag') : null;
  if (hashtag && window._homeData) {
    e.preventDefault();
    e.stopPropagation();
    if (hashtag.closest('.lb-overlay')) window._homeData.closeLightbox();
    window._homeData.filterShorts(hashtag.dataset.tag, true);
    return;
  }
  var a = e.target.closest ? e.target.closest('a') : null;
  if (!a || !a.closest('.shorts-entry-prose')) return;
  var href = a.getAttribute('href');
  if (!href) return;
  e.preventDefault();
  e.stopPropagation();
  if (a.closest('.lb-overlay') && window._homeData) window._homeData.closeLightbox();
  if (href.indexOf('/notes?') === 0) {
    try {
      var u = new URL(href, window.location.origin);
      var name = u.searchParams.get('name') || '';
      var path = u.searchParams.get('path') || '';
      if (path && window.__hyloContentPane) {
        var title = a.textContent.trim() || path.split('/').pop().replace(/\.md$/, '');
        void window.__hyloContentPane.openNoteInContentPane(path, title, false, false);
      } else if (name) {
        void __hyloContentPaneOpenWikiLink(name.replace(/\.md$/, ''));
      }
    } catch (_) { /* ignore */ }
  } else if (/^https?:\/\//.test(href)) {
    window.open(href, '_blank', 'noopener,noreferrer');
  }
}, true);

// Clicking an image opens the viewer at that image.
document.addEventListener('click', function (e) {
  var t = e.target;
  var card = t.closest ? t.closest('.shorts-stream-groups .shorts-entry') : null;
  if (!card || card.classList.contains('is-editing')) return;
  var cell = t.closest('.shorts-img-cell');
  if (!cell) return;
  if (t.closest('a, button, .shorts-entry-actions')) return;
  window.openShortViewer(card, Array.prototype.indexOf.call(card.querySelectorAll('.shorts-img-cell'), cell));
});

// A delete still waiting out its undo window is sent before the page goes.
window.addEventListener('pagehide', function () {
  if (window._homeData && window._homeData.commitShortDelete) window._homeData.commitShortDelete();
});

// Kept outside Alpine's reactive state: its proxy would break identity checks.
var __hyloShortPendingDelete = null;
var __hyloShortDragImg = null;
var __hyloShortDraftTimer = 0;
var __hyloShortTagsCache = { at: 0, items: null };

var __hyloShortImageRe = /!\[\[([^\]\[]+?)\]\]/g;
var __hyloShortTagTriggerRe = /(?:^|\s)#([\p{L}\p{N}\p{M}_\-/]*)$/u;
var __hyloShortWikiTriggerRe = /\[\[([^[\]|#\n]*)$/;

function __hyloShortDraftKey() {
  try {
    var boot = document.getElementById('home-boot');
    var vault = boot ? (JSON.parse(boot.textContent).vault || 'default') : 'default';
    return 'hylo.short-draft:' + vault;
  } catch (_) {
    return 'hylo.short-draft:default';
  }
}

function __hyloShortLoadDraft() {
  try {
    var raw = localStorage.getItem(__hyloShortDraftKey());
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    var text = typeof parsed.text === 'string' ? parsed.text : '';
    var imgs = Array.isArray(parsed.images) ? parsed.images.filter((i) => i && i.src && i.name).map((i, idx) => ({
      id: 'sd-' + idx + '-' + Date.now().toString(36),
      name: i.name, previewUrl: '', src: i.src, uploading: false, failed: false, file: null,
    })) : [];
    if (!text.trim() && !imgs.length) return null;
    return { text: text, images: imgs };
  } catch (_) {
    return null;
  }
}

function __hyloShortPersistDraft(d) {
  try {
    var key = __hyloShortDraftKey();
    var imgs = (d.images || []).filter((i) => i.src && !i.failed).map((i) => ({ name: i.name, src: i.src }));
    if (!d.text.trim() && !imgs.length) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ text: d.text, images: imgs }));
  } catch (_) { /* ignore quota errors */ }
}

function __hyloShortDraft(extra) {
  return Object.assign({
    text: '', images: [], saving: false, dropping: false,
    dragOverId: '', date: '', time: '',
  }, extra || {});
}

// Images are stored as trailing wikilinks wherever they were attached;
// rendering (ExtractShortImages) always shows them below the text.
function __hyloShortDraftContent(d, extraTag) {
  var content = d.text.trim();
  if (extraTag && !__hyloShortHasTag(content, extraTag)) {
    content = content ? content + ' #' + extraTag : '#' + extraTag;
  }
  var links = d.images.filter((i) => i.src && !i.failed).map((i) => '![[' + i.name + ']]').join('\n');
  return links ? (content ? content + '\n\n' + links : links) : content;
}

function __hyloShortHasTag(text, tag) {
  if (!text || !tag) return false;
  var escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(?:^|\\s)#' + escaped + '(?=$|[\\s.,!?;:)\\u3000-\\u303F\\uFF00-\\uFFEF])', 'i').test(text);
}

function __hyloShortFitInput(root) {
  var el = root && root.querySelector('.shorts-compose-input');
  if (el) __hyloAutoResize(el);
  return el;
}

// Continue "- ", "* ", "- [ ] ", or "1. " on plain Enter; exit on an empty item.
function __hyloShortContinueList(input) {
  if (input.selectionStart !== input.selectionEnd) return false;
  var pos = input.selectionStart;
  var val = input.value;
  var lineStart = val.lastIndexOf('\n', pos - 1) + 1;
  var line = val.slice(lineStart, pos);
  var m = /^([ \t]*)([-*]\s+\[[ xX]\]\s+|[-*]\s+|(\d+)\.\s+)(.*)$/.exec(line);
  if (!m) return false;
  var indent = m[1], marker = m[2], num = m[3], rest = m[4];
  if (!rest.trim() && (pos === val.length || val[pos] === '\n')) {
    __hyloTextareaInsert(input, lineStart, pos, '');
    return true;
  }
  var next = num
    ? indent + (Number(num) + 1) + '. '
    : indent + marker.replace(/\[[xX]\]/, '[ ]');
  __hyloTextareaInsert(input, pos, pos, '\n' + next);
  return true;
}

// ── Lightweight #tag and [[note]] autocomplete for shorts <textarea> ──────
async function __hyloShortFetchTags() {
  var now = Date.now();
  if (__hyloShortTagsCache.items && now - __hyloShortTagsCache.at < 60000) {
    return __hyloShortTagsCache.items;
  }
  // Shorts' own popular tags (already rendered in the tag bar) come first.
  var shortTags = [];
  var seen = Object.create(null);
  document.querySelectorAll('#home-list-pane .shorts-tags [data-tag]').forEach(function (btn) {
    var t = btn.dataset.tag;
    if (t && !seen[t.toLowerCase()]) {
      seen[t.toLowerCase()] = true;
      shortTags.push({ label: t, detail: 'short' });
    }
  });
  try {
    var resp = await fetch('/api/tag/list', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ limit: 500 }),
    });
    if (resp.ok) {
      var data = await resp.json();
      (data.tags || []).forEach(function (t) {
        var key = String(t.tag || '').toLowerCase();
        if (!key) return;
        if (seen[key]) {
          var existing = shortTags.find(function (x) { return x.label.toLowerCase() === key; });
          if (existing) existing.detail = String(t.count);
        } else {
          seen[key] = true;
          shortTags.push({ label: t.tag, detail: String(t.count) });
        }
      });
    }
  } catch (_) { /* keep DOM tags */ }
  __hyloShortTagsCache = { at: now, items: shortTags };
  return shortTags;
}

async function __hyloShortSearchNotes(query, signal) {
  if (!query.trim()) {
    var pane = window.__hyloContentPane;
    var tabs = pane && Array.isArray(pane.tabs) ? pane.tabs : [];
    var seen = Object.create(null);
    return tabs.filter(function (t) {
      if (!t || !t.path || seen[t.path]) return false;
      seen[t.path] = true;
      return true;
    }).map(function (t) {
      var stem = String(t.path).split('/').pop().replace(/\.md$/i, '');
      return { label: stem, detail: '' };
    });
  }
  var resp = await fetch('/api/search', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: query, type: 'name', limit: 16 }), signal: signal,
  });
  if (!resp.ok) return [];
  var data = await resp.json();
  return (data.results || []).map(function (r) {
    var stem = String(r.name || '').replace(/\.md$/i, '');
    return { label: stem, detail: r.dir && r.dir !== '/' ? r.dir : '' };
  });
}

function __hyloShortParseAc(val, caret) {
  var left = val.slice(0, caret);
  var wm = __hyloShortWikiTriggerRe.exec(left);
  if (wm && (wm.index === 0 || left[wm.index - 1] !== '!')) {
    return { mode: 'wiki', start: wm.index, query: wm[1] };
  }
  var tm = __hyloShortTagTriggerRe.exec(left);
  if (tm) {
    var hashPos = left.lastIndexOf('#');
    return { mode: 'tag', start: hashPos, query: tm[1] };
  }
  return null;
}

function __hyloShortAttachAc(card, draft) {
  if (card._shortAc) card._shortAc.destroy();
  var input = card.querySelector('.shorts-compose-input');
  var panel = card.querySelector('.shorts-ac-panel');
  var head = card.querySelector('.shorts-ac-head');
  var list = card.querySelector('.shorts-ac-list');
  if (!input || !panel || !list || !window.__hyloAcList) return;

  var ac = new AbortController();
  var sig = ac.signal;
  var escKey = 'short-ac-' + (draft.id || 'compose');
  var st = { open: false, composing: false, seq: 0, tick: 0, abort: null, ctx: null, dismissedAt: -1 };

  var ui = window.__hyloAcList({
    head: head, list: list, signal: sig,
    onPick: function () { applyPick(); },
  });

  function setOpen(open) {
    if (st.open === open) return;
    st.open = open;
    panel.hidden = !open;
    if (open) { if (window.__hyloEscPush) window.__hyloEscPush(escKey, dismiss); }
    else if (window.__hyloEscPop) window.__hyloEscPop(escKey);
  }

  function stop() {
    st.seq++;
    clearTimeout(st.tick);
    if (st.abort) { st.abort.abort(); st.abort = null; }
  }

  function close() {
    stop();
    st.ctx = null;
    setOpen(false);
    ui.clear();
  }

  function dismiss() {
    var cur = st.ctx;
    close();
    if (cur) st.dismissedAt = cur.start;
  }

  function applyPick() {
    var item = ui.item();
    var c = st.ctx;
    if (!item || !c) { close(); return; }
    var caret = input.selectionStart;
    var text = c.mode === 'tag' ? ('#' + item.label + ' ') : ('[[' + item.label + ']]');
    close();
    st.dismissedAt = -1;
    __hyloTextareaInsert(input, c.start, caret, text);
    __hyloAutoResize(input);
    input.focus();
  }

  function renderItems(mode, items) {
    if (!items.length) { close(); return; }
    ui.show({
      items: items,
      row: function (item, li) {
        li.className = 'shorts-ac-row';
        var main = document.createElement('span');
        main.className = 'shorts-ac-main';
        main.textContent = mode === 'tag' ? ('#' + item.label) : item.label;
        li.appendChild(main);
        if (item.detail) {
          var sub = document.createElement('span');
          sub.className = 'shorts-ac-sub';
          sub.textContent = item.detail;
          li.appendChild(sub);
        }
      },
    });
    var rect = card.getBoundingClientRect();
    panel.classList.toggle('is-above', window.innerHeight - rect.bottom < 220 && rect.top > 220);
    setOpen(true);
  }

  function refresh() {
    if (st.composing) return;
    if (input.selectionStart !== input.selectionEnd) { close(); return; }
    var c = __hyloShortParseAc(input.value, input.selectionStart);
    if (!c) { st.dismissedAt = -1; close(); return; }
    if (st.dismissedAt === c.start) return;
    st.dismissedAt = -1;
    st.ctx = c;
    stop();
    var seq = ++st.seq;

    if (c.mode === 'tag') {
      __hyloShortFetchTags().then(function (all) {
        if (seq !== st.seq) return;
        var q = c.query.toLowerCase();
        var starts = [], contains = [];
        for (var i = 0; i < all.length; i++) {
          var lbl = all[i].label.toLowerCase();
          if (!q || lbl.indexOf(q) === 0) starts.push(all[i]);
          else if (lbl.indexOf(q) > 0) contains.push(all[i]);
        }
        renderItems('tag', starts.concat(contains).slice(0, 12));
      });
      return;
    }

    st.tick = setTimeout(function () {
      var abort = new AbortController();
      st.abort = abort;
      __hyloShortSearchNotes(c.query, abort.signal).then(function (items) {
        if (seq !== st.seq) return;
        renderItems('wiki', items.slice(0, 10));
      }).catch(function () {});
    }, c.query ? 80 : 0);
  }

  input.addEventListener('compositionstart', function () { st.composing = true; }, { signal: sig });
  input.addEventListener('compositionend', function () { st.composing = false; refresh(); }, { signal: sig });
  input.addEventListener('input', refresh, { signal: sig });
  input.addEventListener('click', refresh, { signal: sig });
  input.addEventListener('keyup', function (e) {
    if (/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) refresh();
  }, { signal: sig });
  input.addEventListener('blur', function () {
    setTimeout(function () { if (document.activeElement !== input) close(); }, 160);
  }, { signal: sig });

  card._shortAc = {
    isOpen: function () { return st.open; },
    onKeydown: function (e) {
      if (!st.open) return false;
      if (e.key === 'ArrowDown') { e.preventDefault(); ui.move(1); return true; }
      if (e.key === 'ArrowUp') { e.preventDefault(); ui.move(-1); return true; }
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (ui.count() > 0) { e.preventDefault(); applyPick(); return true; }
      }
      if (e.key === 'Escape') { e.preventDefault(); dismiss(); return true; }
      return false;
    },
    refresh: refresh,
    close: close,
    destroy: function () { close(); ac.abort(); delete card._shortAc; },
  };
}

// The rendered card for one entry, wrapped in its day group.
async function __hyloShortFetchDay(id) {
  var resp = await fetch('/shorts/entry?id=' + encodeURIComponent(id), { headers: { 'HX-Request': 'true' } });
  if (!resp.ok) return null;
  var tpl = document.createElement('template');
  tpl.innerHTML = (await resp.text()).trim();
  return tpl.content.querySelector('.shorts-day');
}

async function __hyloShortGet(id) {
  var resp = await fetch('/api/vault/shorts/get', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: id }),
  });
  if (!resp.ok) throw new Error((await resp.text()) || 'Not found');
  return resp.json();
}

// The shown feed only: a parked shorts section (another tag or month) keeps its cards in <body>.
function __hyloShortCard(id) {
  return document.querySelector('#home-list-pane .shorts-stream-groups .shorts-entry[data-id="' + CSS.escape(id) + '"]');
}

// Latest known hash per short id ('' once deleted): a render that comes back
// older than that is dropped, so out-of-order fetches can't undo a newer edit.
var __hyloShortLatest = new Map();

async function __hyloShortRender(id) {
  var day = await __hyloShortFetchDay(id);
  return day && day.querySelector('.shorts-entry').dataset.hash === __hyloShortLatest.get(id) ? day : null;
}

// Puts a freshly rendered card (in its day group) in the feed: over its old
// self, or newest-first at the top; out of a feed filtered to a tag it no
// longer carries. A card being edited waits for its editor.
function __hyloShortPut(day) {
  var fresh = day.querySelector('.shorts-entry');
  var old = __hyloShortCard(fresh.dataset.id);
  var tag = window._homeData ? window._homeData.curParam('tag') : '';
  if (tag && !fresh.dataset.tags.split(' ').includes(tag)) {
    if (old && !old.classList.contains('is-editing')) __hyloShortRemoveCard(old);
    return;
  }
  if (old) {
    if (!old.classList.contains('is-editing') && old.dataset.hash !== fresh.dataset.hash) old.replaceWith(fresh);
    return;
  }
  var groups = document.getElementById('shorts-stream-groups');
  if (!groups) return;
  var existing = groups.querySelector('.shorts-day[data-day="' + CSS.escape(day.dataset.day) + '"]');
  if (existing) {
    var next = Array.from(existing.querySelectorAll('.shorts-entry')).find((card) => card.dataset.stamp < fresh.dataset.stamp);
    if (next) next.before(fresh);
    else existing.append(fresh);
  } else {
    var nextDay = Array.from(groups.querySelectorAll('.shorts-day')).find((group) => group.dataset.day < day.dataset.day);
    if (nextDay) nextDay.before(day);
    else groups.append(day);
  }
  document.querySelector('#home-list-pane .shorts-empty')?.remove();
}

// Re-renders the shown feed's tag row once a burst of short changes settles.
var __hyloShortTagsTimer = 0;
function __hyloShortTagsRefresh() {
  __hyloShortTagsCache.at = 0;
  clearTimeout(__hyloShortTagsTimer);
  __hyloShortTagsTimer = setTimeout(async function () {
    window.dispatchEvent(new CustomEvent('shorts-changed'));
    var tag = window._homeData ? window._homeData.curParam('tag') : '';
    var resp = await fetch('/shorts/tags?tag=' + encodeURIComponent(tag), { headers: { 'HX-Request': 'true' } });
    var row = document.querySelector('#home-list-pane .shorts-tags');
    if (!resp.ok || !row || (window._homeData && window._homeData.curParam('tag') !== tag)) return;
    var tpl = document.createElement('template');
    tpl.innerHTML = (await resp.text()).trim();
    var next = tpl.content.firstElementChild;
    if (!next) return;
    row.innerHTML = next.innerHTML;
    var cnt = document.getElementById('shorts-tags-count');
    if (cnt && next.dataset.tagCount != null) cnt.textContent = next.dataset.tagCount;
    var inp = document.querySelector('#home-list-pane .shorts-side-pane .tag-filter-input');
    if (inp && inp.value && window._homeData) window._homeData.filterTagList(row, inp.value);
  }, 300);
}

function __hyloShortRemoveCard(card) {
  var day = card.parentElement;
  card.remove();
  if (day && day.classList.contains('shorts-day') && !day.querySelector('.shorts-entry')) day.remove();
}

function homeShortsMixin() {
  return {
    // ── Shorts composer and card actions ────────────────────────────────
    // One draft shape serves the composer (shortCompose) and the card being
    // edited (shortEdit, which carries the entry's id and hash). Cards follow
    // saves card by card (syncShort), so the section never reloads under the user.
    shortCompose: __hyloShortDraft(),
    shortEdit: null,
    shortCtxDismissed: '',

    initShorts() {
      var saved = __hyloShortLoadDraft();
      if (saved) {
        this.shortCompose.text = saved.text;
        this.shortCompose.images = saved.images;
        this.shortCompose.draftSaved = true;
      }
      this.$watch('curKey', () => {
        this.shortCtxDismissed = '';
      });
    },

    initShortComposer(card, d) {
      if (!card || !d) return;
      __hyloShortAttachAc(card, d);
    },

    scheduleShortDraftSave(d) {
      if (!d || d.id) return;
      clearTimeout(__hyloShortDraftTimer);
      __hyloShortDraftTimer = setTimeout(() => {
        __hyloShortPersistDraft(this.shortCompose);
        this.shortCompose.draftSaved = !!(this.shortCompose.text.trim() || this.shortCompose.images.some((i) => i.src && !i.failed));
      }, 280);
    },

    shortContextTag(d) {
      if (!d || d.id) return '';
      var tag = this.curType && this.curType() === 'shorts' ? (this.curParam('tag') || '') : '';
      if (!tag || this.shortCtxDismissed === tag) return '';
      if (__hyloShortHasTag(d.text, tag)) return '';
      return tag;
    },

    dismissShortContextTag() {
      this.shortCtxDismissed = this.curParam('tag') || '';
    },

    shortDraftReady(d) {
      return !!d && !d.saving && !d.images.some((i) => i.uploading) &&
        (!!d.text.trim() || d.images.some((i) => i.src && !i.failed));
    },

    shortUploadingCount(d) {
      return d ? d.images.filter((i) => i.uploading).length : 0;
    },

    insertShortTagTrigger(card) {
      var input = card && card.querySelector('.shorts-compose-input');
      if (!input) return;
      input.focus();
      var pos = input.selectionStart;
      var before = pos > 0 ? input.value[pos - 1] : '';
      var prefix = before && !/\s/.test(before) ? ' #' : '#';
      __hyloTextareaInsert(input, pos, input.selectionEnd, prefix);
      __hyloAutoResize(input);
    },

    handleShortInput(e, d) {
      __hyloAutoResize(e.target, e);
      this.scheduleShortDraftSave(d);
    },

    handleShortKeydown(e, d) {
      if (e.isComposing || e.keyCode === 229) return;
      var card = e.target.closest('.shorts-compose-card');
      if (card && card._shortAc && card._shortAc.onKeydown(e)) return;
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        this.submitShortDraft(d);
      } else if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey) {
        if (__hyloShortContinueList(e.target)) {
          e.preventDefault();
          __hyloAutoResize(e.target);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (d.id) this.cancelShortEdit();
        else e.target.blur();
      }
    },

    // Only intercepts the paste when it actually carries image file(s) —
    // a plain text paste (the common case) falls through untouched.
    handleShortPaste(e, d) {
      var files = __hyloImageFilesFrom(e.clipboardData);
      if (!files.length) return;
      e.preventDefault();
      files.forEach((f) => this.addShortImage(d, f));
    },
    handleShortDragOver(e, d) {
      if (__hyloShortDragImg) return;
      if (!Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
      d.dropping = true;
    },
    handleShortDragLeave(e, d) {
      if (!e.currentTarget.contains(e.relatedTarget)) d.dropping = false;
    },
    handleShortDrop(e, d) {
      d.dropping = false;
      if (__hyloShortDragImg) return;
      if (!Array.from(e.dataTransfer.types || []).includes('Files')) return;
      e.preventDefault();
      __hyloImageFilesFrom(e.dataTransfer).forEach((f) => this.addShortImage(d, f));
      e.currentTarget.querySelector('.shorts-compose-input')?.focus();
    },
    handleShortFilePick(e, d) {
      Array.from(e.target.files || []).forEach((f) => { if (f.type.indexOf('image/') === 0) this.addShortImage(d, f); });
      e.target.value = ''; // same file re-pickable next time
    },

    // ── Image upload, retry, preview, and drag-to-reorder ───────────────
    _uploadShortImage(d, id, file) {
      var find = () => d.images.find((i) => i.id === id);
      __hyloEditorUploadImage(file).then((src) => {
        var cur = find();
        if (!cur) return; // removed while the upload was still in flight
        cur.src = src;
        cur.name = src.split('/').pop();
        cur.uploading = false;
        cur.failed = false;
        cur.file = null;
        this.scheduleShortDraftSave(d);
      }).catch((err) => {
        var cur = find();
        if (cur) { cur.uploading = false; cur.failed = true; }
        window.showError((err && err.message) || 'Image upload failed.', 'Upload error');
      });
    },
    addShortImage(d, file) {
      var id = 'si-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      d.images.push({
        id: id, name: file.name || 'image', previewUrl: URL.createObjectURL(file),
        src: '', uploading: true, failed: false, file: file,
      });
      this._uploadShortImage(d, id, file);
    },
    retryShortImage(d, id) {
      var cur = d.images.find((i) => i.id === id);
      if (!cur || !cur.failed || !cur.file) return;
      cur.failed = false;
      cur.uploading = true;
      this._uploadShortImage(d, id, cur.file);
    },
    removeShortImage(d, id) {
      var idx = d.images.findIndex((i) => i.id === id);
      if (idx < 0) return;
      if (d.images[idx].previewUrl) URL.revokeObjectURL(d.images[idx].previewUrl);
      d.images.splice(idx, 1);
      this.scheduleShortDraftSave(d);
    },
    previewShortImage(d, id) {
      var ready = d.images.filter((i) => !i.failed && (i.previewUrl || i.src));
      var index = ready.findIndex((i) => i.id === id);
      if (index < 0 || !ready.length) return;
      var active = ready[index];
      var extMatch = /\.[^.]+$/.exec(active.name || '');
      this.lbData = {
        src: active.previewUrl || active.src,
        name: active.name || 'image',
        ext: extMatch ? extMatch[0] : '.png',
        images: ready.map((i) => ({ src: i.previewUrl || i.src, name: i.name })),
        index: index,
      };
      this.lightbox = this.lbData;
    },
    startShortImageDrag(e, d, id) {
      __hyloShortDragImg = { draft: d, id: id };
      e.dataTransfer.effectAllowed = 'move';
      try { e.dataTransfer.setData('text/plain', id); } catch (_) {}
    },
    overShortImageDrag(e, d, targetId) {
      if (!__hyloShortDragImg || __hyloShortDragImg.draft !== d || __hyloShortDragImg.id === targetId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      d.dragOverId = targetId;
    },
    leaveShortImageDrag(e, d, targetId) {
      if (d && d.dragOverId === targetId && !e.currentTarget.contains(e.relatedTarget)) d.dragOverId = '';
    },
    dropShortImage(e, d, targetId) {
      d.dragOverId = '';
      if (!__hyloShortDragImg || __hyloShortDragImg.draft !== d) return;
      e.preventDefault();
      var fromId = __hyloShortDragImg.id;
      __hyloShortDragImg = null;
      var fromIdx = d.images.findIndex((i) => i.id === fromId);
      var toIdx = d.images.findIndex((i) => i.id === targetId);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
      var moved = d.images.splice(fromIdx, 1)[0];
      d.images.splice(toIdx, 0, moved);
      this.scheduleShortDraftSave(d);
    },
    endShortImageDrag(d) {
      __hyloShortDragImg = null;
      if (d) d.dragOverId = '';
    },

    submitShortDraft(d) {
      if (!this.shortDraftReady(d)) return;
      if (d.id) this.saveShortEdit();
      else this.saveShortCompose();
    },

    // Clears the field at once and keeps focus there; on failure the draft
    // comes back if nothing new was typed meanwhile.
    async saveShortCompose() {
      var draft = this.shortCompose;
      var ctxTag = this.shortContextTag(draft);
      var content = __hyloShortDraftContent(draft, ctxTag);
      var activeTag = this.curParam('tag') || '';
      clearTimeout(__hyloShortDraftTimer);
      this.shortCompose = __hyloShortDraft({ saving: true });
      __hyloShortPersistDraft(this.shortCompose);
      this.$nextTick(() => __hyloShortFitInput(document.querySelector('#home-list-pane .shorts-stream-inner')));
      try {
        var resp = await fetch('/api/vault/shorts', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: content }),
        });
        if (!resp.ok) throw new Error((await resp.text()) || 'Save failed');
        var entry = await resp.json();
        __hyloVisitWrote(entry.path);
        draft.images.forEach((i) => { if (i.previewUrl) URL.revokeObjectURL(i.previewUrl); });
        // Stay on the filtered tag view when the new short carries that tag.
        var activeLower = activeTag.toLowerCase();
        var keepFilter = activeTag && this._shortsAtTop() &&
          (Array.isArray(entry.tags)
            ? entry.tags.some((t) => String(t).toLowerCase() === activeLower)
            : __hyloShortHasTag(content, activeTag));
        var unfiltered = __hyloSectionUnfiltered(this.curKey);
        if (keepFilter || unfiltered === this.curKey) await this.syncShort(entry);
        else this.go(unfiltered);
      } catch (err) {
        if (!this.shortCompose.text && !this.shortCompose.images.length) {
          draft.saving = false;
          this.shortCompose = draft;
          __hyloShortPersistDraft(draft);
          this.$nextTick(() => __hyloShortFitInput(document.querySelector('#home-list-pane .shorts-stream-inner')));
        } else {
          draft.images.forEach((i) => { if (i.previewUrl) URL.revokeObjectURL(i.previewUrl); });
        }
        window.showError('Failed to save: ' + (err && err.message ? err.message : String(err)), 'Save failed');
      } finally {
        this.shortCompose.saving = false;
      }
    },
    // The tag list toggles its tag; a #tag in a short always filters to it.
    // A month picked meanwhile stays, as the tag does when picking a month.
    filterShorts(tag, keep) {
      var params = new URLSearchParams(this.curParams());
      var calendar = document.querySelector('#home-list-pane .shorts-calendar');
      if (calendar && calendar.dataset.month) params.set('calendar', calendar.dataset.month);
      if (!tag) params.delete('tag');
      else if (keep || tag !== params.get('tag')) params.set('tag', tag);
      else params.delete('tag');
      this.go('/home/section?' + params.toString());
    },
    shortsTagListClick(e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var row = t.closest('.tag-list-row');
      if (!row) return;
      if (row.dataset.all) {
        if (this.curParam('tag')) this.filterShorts('');
        return;
      }
      if (row.dataset.tag != null) this.filterShorts(row.dataset.tag);
    },
    shortsTagListKey(e) {
      var t = e.target;
      if (!t || !t.classList || !t.classList.contains('tag-list-row')) return;
      if (t.dataset.all) {
        if (this.curParam('tag')) this.filterShorts('');
        return;
      }
      if (t.dataset.tag != null) this.filterShorts(t.dataset.tag);
    },
    // A new short belongs at the top of the feed, which a jump to an earlier
    // month has scrolled out of the view.
    _shortsAtTop() {
      var now = new Date();
      var from = this.curParam('from');
      var month = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      return !from || from === month || from === month + '-' + String(now.getDate()).padStart(2, '0');
    },
    // Brings the shown feed's card for one short in line with a change
    // ({id, hash}, no hash once deleted), whoever made it.
    async syncShort(s) {
      __hyloShortLatest.set(s.id, s.hash || '');
      __hyloShortTagsRefresh();
      var card = __hyloShortCard(s.id);
      if (!s.hash) {
        if (card) __hyloShortRemoveCard(card);
        return;
      }
      if (card ? card.dataset.hash === s.hash : !this._shortsAtTop()) return;
      var day = await __hyloShortRender(s.id);
      if (day) {
        __hyloShortPut(day);
        this.resumeShortEdit();
      }
    },

    // ── Edit: inline inside the card ─────────────────────────────────────
    async editShort(card) {
      if (this.shortEdit && this.shortEdit.id === card.dataset.id) {
        this._mountShortEdit(card, true);
        return;
      }
      var seq = (this._shortEditSeq = (this._shortEditSeq || 0) + 1);
      if (this.shortEdit && !(await this.cancelShortEdit())) return;
      if (seq !== this._shortEditSeq) return;
      var entry;
      try { entry = await __hyloShortGet(card.dataset.id); } catch (err) {
        if (seq === this._shortEditSeq) window.showError('Could not open this short: ' + err.message, 'Edit failed');
        return;
      }
      if (seq !== this._shortEditSeq || !card.isConnected) return;
      var thumbs = {};
      card.querySelectorAll('.shorts-img-cell').forEach((c) => { thumbs[c.dataset.imgName] = c.dataset.imgSrc; });
      var images = Array.from(entry.content.matchAll(__hyloShortImageRe), (m, i) => {
        var name = m[1].trim();
        return { id: 'se-' + i, name: name, previewUrl: '', src: thumbs[name] || '/api/images/serve?name=' + encodeURIComponent(name), uploading: false, failed: false, file: null };
      });
      var timeEl = card.querySelector('.shorts-entry-time');
      this.shortEdit = __hyloShortDraft({
        id: entry.id, hash: entry.hash, original: entry.content, card: card,
        date: card.dataset.date || '',
        time: timeEl ? timeEl.textContent.trim() : '',
        text: entry.content.replace(__hyloShortImageRe, '').trim(), images: images,
      });
      this._mountShortEdit(card, true);
    },

    _mountShortEdit(card, focus) {
      if (!this.shortEdit || !card) return;
      if (this.shortEdit.card !== card) this._unmountShortEdit();
      this.shortEdit.card = card;
      var existing = card.querySelector(':scope > .shorts-compose-card');
      var tpl = document.getElementById('shorts-edit-tpl');
      if (!tpl) return;
      if (!existing) card.append(tpl.content.firstElementChild.cloneNode(true));
      card.classList.add('is-editing');
      this.$nextTick(() => {
        var el = __hyloShortFitInput(card);
        if (!el || !focus) return;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      });
    },

    _unmountShortEdit() {
      var d = this.shortEdit;
      if (!d || !d.card) return;
      var inlineCard = d.card.querySelector(':scope > .shorts-compose-card');
      if (inlineCard && inlineCard._shortAc) inlineCard._shortAc.destroy();
      inlineCard?.remove();
      d.card.classList.remove('is-editing');
      d.card = null;
    },

    resumeShortEdit() {
      if (!this.shortEdit || this.shortEdit.card) return;
      var card = __hyloShortCard(this.shortEdit.id);
      if (card) this._mountShortEdit(card, false);
    },

    _shortEditDirty() {
      var d = this.shortEdit;
      return !!(d && (d.images.some((i) => i.uploading || i.failed) || __hyloShortDraftContent(d) !== d.original.trim()));
    },
    // Resolves false when the user keeps editing.
    async cancelShortEdit() {
      var d = this.shortEdit;
      if (!d) return true;
      if (d.saving) return false;
      if (this._shortEditDirty()) {
        var ok = await window.showConfirm({ title: 'Discard changes?', message: 'Your edits to this short will be lost.', confirmLabel: 'Discard', danger: true });
        if (!ok) return false;
      }
      this._closeShortEdit();
      return true;
    },
    // day: the card a save just rendered, put in place as the editor goes.
    _closeShortEdit(day) {
      var d = this.shortEdit;
      if (!d) return;
      d.images.forEach((i) => { if (i.previewUrl) URL.revokeObjectURL(i.previewUrl); });
      this._unmountShortEdit();
      this.shortEdit = null;
      if (day) __hyloShortPut(day);
      // A change from elsewhere that arrived while editing was held for the editor.
      var latest = __hyloShortLatest.get(d.id);
      var card = __hyloShortCard(d.id);
      if (latest !== undefined && card && card.dataset.hash !== latest) void this.syncShort({ id: d.id, hash: latest });
    },
    async saveShortEdit() {
      var d = this.shortEdit;
      var content = __hyloShortDraftContent(d);
      if (content === d.original.trim()) { this._closeShortEdit(); return; }
      d.saving = true;
      try {
        var resp = await fetch('/api/vault/shorts/update', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: d.id, hash: d.hash, content: content }),
        });
        if (resp.status === 409) {
          d.saving = false;
          var reload = await window.showConfirm({
            title: 'Changed elsewhere',
            message: 'This short was edited somewhere else since you opened it. Load that version? Your edits here will be replaced.',
            confirmLabel: 'Load latest', danger: false,
          });
          if (reload) {
            // The card is brought up to date first: the editor opens on its replacement.
            this._closeShortEdit();
            var latest = await __hyloShortGet(d.id).catch(() => null);
            await this.syncShort({ id: d.id, hash: latest ? latest.hash : '' });
            var card = __hyloShortCard(d.id);
            if (card) this.editShort(card);
          }
          return;
        }
        if (!resp.ok) throw new Error((await resp.text()) || 'Save failed');
        var entry = await resp.json();
        __hyloVisitWrote(entry.path);
        __hyloShortLatest.set(entry.id, entry.hash);
        __hyloShortTagsRefresh();
        this._closeShortEdit(await __hyloShortRender(entry.id));
      } catch (err) {
        d.saving = false;
        window.showError('Failed to save: ' + (err && err.message ? err.message : String(err)), 'Save failed');
      }
    },

    // ── Delete with undo: the card hides at once and the delete is sent
    // when the toast's undo window closes (or the page goes away first). ──
    deleteShort(card) {
      this.commitShortDelete();
      if (this.shortEdit && this.shortEdit.card === card) this._closeShortEdit();
      card.hidden = true;
      var pending = { card: card, id: card.dataset.id, hash: card.dataset.hash };
      pending.timer = setTimeout(() => this.commitShortDelete(), 6000);
      __hyloShortPendingDelete = pending;
      this.showToast('Short deleted', 'ok', { label: 'Undo', run: () => this.undoShortDelete(pending), owner: 'short:' + pending.id });
    },
    undoShortDelete(pending) {
      if (__hyloShortPendingDelete !== pending) return;
      clearTimeout(pending.timer);
      __hyloShortPendingDelete = null;
      pending.card.hidden = false;
    },
    commitShortDelete() {
      var p = __hyloShortPendingDelete;
      if (!p) return;
      clearTimeout(p.timer);
      __hyloShortPendingDelete = null;
      if (this.toastAction && this.toastAction.owner === 'short:' + p.id) this.toastVisible = false;
      fetch('/api/vault/shorts/delete', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ id: p.id, hash: p.hash }),
      }).then(async (resp) => {
        // Already gone (deleted elsewhere meanwhile) is what was asked for.
        if (!resp.ok && resp.status !== 404) throw new Error((await resp.text()) || 'Delete failed');
        if (resp.ok) __hyloVisitWrote(p.card.dataset.path);
        __hyloShortRemoveCard(p.card);
        __hyloShortTagsRefresh();
      }).catch((err) => {
        p.card.hidden = false;
        window.showError('Failed to delete: ' + err.message, 'Delete failed');
      });
    },

    shortMenu(btn, e) {
      var card = btn.closest('.shorts-entry');
      __hyloCardMenu.toggle(btn, [
        { icon: 'external-link', label: 'Show in daily note', run: () => this.openShortDay(card, true) },
        'divider',
        { icon: 'trash', label: 'Delete', danger: true, run: () => this.deleteShort(card) },
      ], e);
    },
    async copyShort(card) {
      try {
        var entry = await __hyloShortGet(card.dataset.id);
        var text = (entry.content || '').replace(__hyloShortImageRe, '').trim();
        if (!text) return;
        await window.__hyloClipboard.writeText(text);
        this.showToast('Copied', 'ok');
      } catch (err) {
        window.showError('Could not copy: ' + err.message, 'Copy failed');
      }
    },
    // Opens the daily file; atEntry also scrolls to this entry's heading.
    openShortDay(card, atEntry) {
      return window.openShortEntry(card.dataset.path, atEntry ? card.dataset.stamp : '');
    },
  };
}

// Opens a daily short file and optionally scrolls to the entry with stamp.
window.openShortEntry = async function (path, stamp) {
  var pane = window.__hyloContentPane;
  if (!path || !pane) return;
  __hyloEditor.pendingHeading = stamp ? 'Short Note: ' + stamp : null;
  await pane.openNoteInContentPane(path, path.split('/').pop().replace(/\.md$/, ''), false, false);
  // Consumed by the open, or it bailed; either way it mustn't leak into the next one.
  __hyloEditor.pendingHeading = null;
};

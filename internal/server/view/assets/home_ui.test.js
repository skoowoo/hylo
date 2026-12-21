const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function environment() {
  const listeners = {};
  const nodes = {};
  const ctx = {
    URL, URLSearchParams, AbortController, CustomEvent,
    console, setTimeout, clearTimeout,
    navigator: { platform: 'MacIntel' },
    location: { origin: 'http://hylo.test', href: 'http://hylo.test/home' },
    localStorage: { getItem: () => null, setItem() {} },
    document: {
      documentElement: {},
      activeElement: null,
      getElementById: (id) => id === 'home-boot' ? { textContent: '{}' } : nodes[id] || null,
      querySelector: () => null,
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    },
    innerWidth: 960,
    addEventListener() {},
    dispatchEvent() {},
    getComputedStyle: () => ({ getPropertyValue: () => '220px' }),
    __hyloHotkeys: { register() {}, registerRaw() {} },
    __hyloLive: { on() {} },
    htmx: { registerExtension() {} },
    homeImagesMixin: () => ({}),
    homeGraphMixin: () => ({}),
    __hyloFocusEditor() {},
    __hyloAutoResize() {},
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  function load(file) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), ctx, { filename: file });
  }
  load('content_pane.js');
  load('home_shorts.js');
  load('section_cache.js');
  load('home.js');
  const home = ctx.homeCtrl();
  home.$nextTick = (fn) => fn();
  ctx._homeData = home;
  return { ctx, home, nodes, listeners, load };
}

test('Shorts shares responsive list collapse without changing the saved preference', () => {
  const { home } = environment();
  home.curKey = '/home/section?type=shorts';
  home.sidePaneOpen = true;
  assert.equal(home.sidePaneWidth(), 320);
  assert.equal(home.isListCollapsed(), true);
  assert.equal(home.listCollapsed, false);
  home.viewportWidth = 1600;
  assert.equal(home.isListCollapsed(), false);
  home.viewportWidth = 960;
  home.toggleListPane();
  assert.equal(home.sidePaneOpen, false);
  assert.equal(home.isListCollapsed(), false);
  home.listCollapsed = true;
  home.openAiPane();
  home.closeAiPane();
  assert.equal(home.listCollapsed, true);
});

test('closing side pane releases its input focus and returns to a visible editor', () => {
  const { ctx, home, nodes } = environment();
  let blurred = false, focused = false;
  ctx.document.activeElement = { blur() { blurred = true; } };
  nodes['side-pane'] = { contains: () => true };
  ctx.__hyloFocusEditor = () => { focused = true; };
  home.sidePaneOpen = true;
  home.activeTab = 0;
  home.closeSidePane();
  assert.equal(blurred, true);
  assert.equal(focused, true);
});

test('side pane defaults to bot chat, lets PDF and Share borrow it independently, and resets on close', () => {
  const { home } = environment();
  home.viewportWidth = 1600;
  assert.equal(home.sidePaneOpen, false);
  assert.equal(home.sidePaneId, 'chat');

  home.togglePreviewPanel('pdf');
  assert.equal(home.sidePaneOpen, true);
  assert.equal(home.sidePaneId, 'preview');
  assert.equal(home.isPdfPaneVisible(), true);
  assert.equal(home.isSharePaneVisible(), false);
  assert.equal(home.previewPanelTitle(), 'Export PDF');
  assert.equal(home.isChatPaneVisible(), false);
  assert.equal(home.sidePaneWidth(), 396);

  // Switching from Export PDF to Share keeps the pane open and updates mode/title.
  home.sidePaneWidthPx = 540;
  home.togglePreviewPanel('share');
  assert.equal(home.sidePaneOpen, true);
  assert.equal(home.isSharePaneVisible(), true);
  assert.equal(home.isPdfPaneVisible(), false);
  assert.equal(home.previewPanelTitle(), 'Share');
  assert.equal(home.sidePaneWidth(), 540);

  // Bot button switches straight from Share back to bot chat, keeping shared width.
  home.toggleAiPane();
  assert.equal(home.sidePaneOpen, true);
  assert.equal(home.sidePaneId, 'chat');
  assert.equal(home.sidePaneWidth(), 540);

  // Toggling Share opens it; toggling Share again closes the pane and does not stick.
  home.togglePreviewPanel('share');
  assert.equal(home.isSharePaneVisible(), true);
  home.togglePreviewPanel('share');
  assert.equal(home.sidePaneOpen, false);

  home.toggleSidePane();
  assert.equal(home.sidePaneOpen, true);
  assert.equal(home.sidePaneId, 'chat');

  // Closing the last note tab also closes an open PDF/Share panel.
  home.togglePreviewPanel('pdf');
  assert.equal(home.isPdfPaneVisible(), true);
  home.activeTab = -1;
  home._resetPreviewNote();
  assert.equal(home.sidePaneOpen, false);
});

test('destroying a cached Shorts section preserves its draft and upload state for remount', () => {
  const { ctx, home, nodes } = environment();
  let editor = null;
  const card = {
    dataset: { id: 'entry-1' },
    classList: { add() {}, remove() {} },
    querySelector: () => editor,
    append(node) { editor = node; },
  };
  const draft = home.shortEdit = {
    id: 'entry-1', hash: 'old-version', original: 'old text', text: 'new text', card,
    images: [{ id: 'upload', uploading: true, previewUrl: 'blob:pending' }],
  };
  ctx.__hyloCleanupShortsIn({ querySelectorAll: () => [], contains: (el) => el === card }, true);
  assert.equal(home.shortEdit, draft);
  assert.equal(draft.card, null);
  assert.equal(draft.images[0].uploading, true);
  assert.equal(draft.images[0].previewUrl, 'blob:pending');

  nodes['shorts-edit-tpl'] = { content: { firstElementChild: { cloneNode: () => ({}) } } };
  ctx.__hyloShortCard = () => card;
  home.resumeShortEdit();
  assert.equal(draft.card, card);
  assert.ok(editor);
  assert.equal(draft.text, 'new text');
  assert.equal(draft.hash, 'old-version', 'preserve optimistic concurrency against external changes');
});

test('an uploading image alone protects a short edit during teardown', () => {
  const { ctx, home } = environment();
  const card = { querySelector: () => null, classList: { remove() {} } };
  home.shortEdit = { id: 'entry', original: 'text', text: 'text', card, images: [{ uploading: true }] };
  ctx.__hyloCleanupShortsIn({ querySelectorAll: () => [], contains: () => true }, true);
  assert.ok(home.shortEdit);
  assert.equal(home.shortEdit.card, null);
});

test('the sidebar shortcut registered by home init matches the runtime key event', () => {
  const { ctx, home, listeners, load } = environment();
  load('keys.js');
  home.initContentPane = home.initImages = home.initGraph = home.initShorts = home.syncSideGroups = () => {};
  ctx.__hyloChatCreate = () => ({ start() {} });
  ctx.__hyloSectionArrived = () => {};
  home.init();
  const event = { code: 'Backslash', metaKey: true, shiftKey: true, preventDefault() {} };
  for (const fn of listeners.keydown) fn(event);
  assert.equal(home.sideCollapsed, true);
});

test('a hidden editor does not keep accumulating reading activity', () => {
  const { ctx, home, load } = environment();
  ctx.setInterval = () => 0;
  ctx.document.hasFocus = () => true;
  ctx.document.visibilityState = 'visible';
  ctx.__hyloContentPane = home;
  ctx.__hyloEditor = { currentPath: '/note.md' };
  load('note_activity.js');
  home.tabs = [{ path: '/note.md' }];
  home.activeTab = 0;
  ctx.__hyloVisitTouched();
  assert.equal(ctx.__hyloVisitViewing(), '/note.md');
  home.curKey = '/home/section?type=shorts';
  assert.equal(ctx.__hyloVisitViewing(), '');
  home.canvasViewingNote = true;
  assert.equal(ctx.__hyloVisitViewing(), '/note.md');
  home.sidePaneOpen = home.sidePaneExpanded = true;
  assert.equal(ctx.__hyloVisitViewing(), '');
});

test('Shorts calendar lays out leap days and month boundaries in six stable weeks', () => {
  const { ctx } = environment();
  const calendar = ctx.shortsCalendar({ dataset: {
    calendar: JSON.stringify({month: '2024-02', today: '2026-12-10', firstYear: 2024, days: {'2024-02-29': 2}}),
  }});
  assert.equal(calendar.cells.length, 42);
  assert.equal(calendar.cells[3].date, '2024-02-01');
  assert.equal(calendar.cells[31].date, '2024-02-29');
  assert.equal(calendar.cells[31].count, 2);
  assert.equal(calendar.cells[32].day, '');
  assert.equal(calendar.total, 2);
  assert.equal(calendar.activeDays, 1);
  calendar.month = '2026-03';
  assert.equal(calendar.cells[6].date, '2026-03-01');
  assert.equal(calendar.cells[36].date, '2026-03-31');
});

test('Shorts calendar ignores stale responses and uses its own tag when cached', async () => {
  const { ctx } = environment();
  const pending = [];
  ctx.fetch = (url) => new Promise((resolve) => pending.push({url, resolve}));
  const calendar = ctx.shortsCalendar({ isConnected: true, dataset: {
    tag: 'ideas', calendar: JSON.stringify({month: '2026-12', today: '2026-12-10', firstYear: 2024, days: {}}),
  }});
  const first = calendar.load('2026-11');
  const second = calendar.load('2026-10');
  assert.match(pending[0].url, /tag=ideas/);
  pending[1].resolve({ok: true, json: async () => ({month: '2026-10', today: '2026-12-10', firstYear: 2024, days: {'2026-10-01': 1}})});
  await second;
  pending[0].resolve({ok: true, json: async () => ({month: '2026-11', days: {}})});
  await first;
  assert.equal(calendar.month, '2026-10');
  assert.equal(calendar.total, 1);
  assert.equal(calendar.busy, false);
});

test('Shorts date navigation preserves tags and drops calendar state on returning to latest', () => {
  const { ctx, home } = environment();
  home.curKey = '/home/section?type=shorts&tag=ideas';
  let destination;
  home.go = (url) => { destination = new URL(url, 'http://hylo.test'); };
  const calendar = ctx.shortsCalendar({dataset: {
    calendar: JSON.stringify({month: '2026-11', today: '2026-12-10', firstYear: 2024, days: {}}),
  }});
  calendar.jump({date: '2026-11-17', count: 2});
  assert.equal(destination.searchParams.get('from'), '2026-11-17');
  assert.equal(destination.searchParams.get('tag'), 'ideas');
  assert.equal(destination.searchParams.get('calendar'), '2026-11');
  assert.equal(ctx.__hyloSectionUnfiltered(destination.pathname + destination.search), '/home/section?type=shorts');
});

test('rail hover cancels stale targets and keeps the next flyout scheduled while the old one closes', () => {
  const { ctx, home } = environment();
  let id = 0;
  const timers = new Map();
  ctx.setTimeout = (fn, delay) => { timers.set(++id, {fn, delay}); return id; };
  ctx.clearTimeout = (key) => timers.delete(key);
  home.sideCollapsed = true;
  home.sideEmpty = {folders: false, knowledge: false};
  const shown = [];
  home.openSideFlyout = (kind) => shown.push(kind);
  home._showRailTip = (_, text) => shown.push(text);
  const target = (dataset) => ({dataset, isConnected: true, closest() { return this; }});
  const folder = target({flyout: 'folders', railTip: 'Folders'});
  const knowledge = target({flyout: 'knowledge', railTip: 'Knowledge'});
  home.sideRailOver({target: folder});
  assert.equal(timers.size, 1);
  home.sideRailOver({target: folder});
  assert.equal(timers.size, 1, 'moving over the same button must not restart the delay');
  home.sideRailLeave();
  assert.equal(timers.size, 0);
  home._railFlyoutKind = 'folders';
  home._railFlyoutAnchor = folder;
  home.sideRailOver({target: knowledge});
  const close = [...timers].find(([, task]) => task.delay === 150);
  timers.delete(close[0]); close[1].fn();
  assert.equal(timers.size, 1, 'closing the old menu must preserve the next hover');
  const open = [...timers][0];
  timers.delete(open[0]); open[1].fn();
  assert.deepEqual(shown, ['knowledge']);
});

test('rail submenu affordances and keyboard opening follow actual contents', () => {
  const { ctx, home } = environment();
  home.sideCollapsed = true;
  home.sideEmpty = {folders: true, knowledge: false};
  home.agentBots = [{}, {}];
  assert.equal(home.railHasFlyout('folders'), false);
  assert.equal(home.railHasFlyout('knowledge'), true);
  assert.equal(home.railHasFlyout('bots'), false);
  let opened = '', focused = false, prevented = false;
  home.openSideFlyout = (kind) => { opened = kind; };
  home._railFlyoutEl = {querySelector: () => ({focus() { focused = true; }})};
  const target = {dataset: {flyout: 'knowledge'}, closest() { return this; }};
  home.sideRailKey({key: 'ArrowRight', target, preventDefault() { prevented = true; }});
  assert.equal(opened, 'knowledge');
  assert.equal(focused, true);
  assert.equal(prevented, true);
  ctx.__hyloHotkeys.hint = id => id === 'toggle-search' ? '⌘K' : '';
  assert.equal(home.railTipText({dataset: {railTip: 'Search', railShortcut: 'toggle-search'}}), 'Search  ⌘K');
});


test('expanded groups toggle, navigating only when opening', () => {
  for (const kind of ['folders', 'knowledge']) {
    const { ctx, home } = environment();
    home.sideCollapsed = false;
    home.listViewModes = {knowledge: 'graph'};
    home[kind + 'Open'] = false;
    ctx.document.querySelector = () => ({dataset: {dropDir: '/研究 & notes'}});
    const destinations = [];
    home.go = (url) => destinations.push(url);
    const expected = kind === 'folders'
      ? '/home/section?type=folder&path=' + encodeURIComponent('/研究 & notes')
      : '/home/section?type=knowledge&view=graph';

    home.selectSideGroup(kind);
    assert.equal(home[kind + 'Open'], true);
    assert.deepEqual(destinations, [expected]);
    home.selectSideGroup(kind);
    assert.equal(home[kind + 'Open'], false);
    assert.deepEqual(destinations, [expected], 'closing must preserve the current page');
    home.selectSideGroup(kind);
    assert.equal(home[kind + 'Open'], true);
    assert.deepEqual(destinations, [expected, expected]);
  }
});

test('collapsed group clicks navigate without changing expanded sidebar state', () => {
  const { ctx, home } = environment();
  home.sideCollapsed = true;
  home.listViewModes = {knowledge: 'graph'};
  let firstDir = '/研究 & notes', destination = '';
  ctx.document.querySelector = () => firstDir ? {dataset: {dropDir: firstDir}} : null;
  home.go = (url) => { destination = url; };
  home.foldersOpen = false;
  home.knowledgeOpen = true;
  home._railFlyoutKind = 'folders';

  home.selectSideGroup('folders');
  assert.equal(destination, '/home/section?type=folder&path=' + encodeURIComponent(firstDir));
  assert.equal(home.foldersOpen, false);
  assert.equal(home._railFlyoutKind, '');
  firstDir = '/new-first';
  home.selectSideGroup('folders');
  assert.equal(destination, '/home/section?type=folder&path=%2Fnew-first');
  firstDir = '';
  home.selectSideGroup('folders');
  assert.equal(destination, '/home/section?type=folder&path=%2F');
  home.selectSideGroup('knowledge');
  assert.equal(destination, '/home/section?type=knowledge&view=graph');
  assert.equal(home.knowledgeOpen, true);
});

test('empty expanded groups remain navigation targets without toggling hidden children', () => {
  const { home } = environment();
  home.sideCollapsed = false;
  home.sideEmpty = {folders: true, knowledge: true};
  home.foldersOpen = false;
  home.knowledgeOpen = false;
  const destinations = [];
  home.go = (url) => destinations.push(url);
  for (const kind of ['folders', 'knowledge']) {
    home.selectSideGroup(kind);
    home.selectSideGroup(kind);
    assert.equal(home[kind + 'Open'], false);
  }
  assert.deepEqual(destinations, [
    '/home/section?type=folder&path=%2F', '/home/section?type=folder&path=%2F',
    '/home/section?type=knowledge&view=list', '/home/section?type=knowledge&view=list',
  ]);
});

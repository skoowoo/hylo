const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function setup({ width = 400, scroll = 0, index = 4 } = {}) {
  const listeners = {}, frames = new Map(), directives = {}, watchers = {};
  const body = {}, document = { body, activeElement: body };
  let seq = 0, time = 0, resizeCallback, mutationCallback;
  const tabs = Array.from({ length: 10 }, (_, i) => ({ id: i + 1, title: 'Note ' + i, path: '/' + i + '.md' }));
  const nodes = tabs.map((_, i) => ({ getBoundingClientRect: () => ({ left: 120 + i * 140 - strip.scrollLeft, right: 256 + i * 140 - strip.scrollLeft, width: 136 }), focus() { strip.focused = i; document.activeElement = nodes[i]; } }));
  const strip = {
    clientWidth: width, scrollWidth: 1436, scrollLeft: scroll,
    getBoundingClientRect: () => ({ left: 100, right: 100 + strip.clientWidth, width: strip.clientWidth }),
    querySelector: selector => selector === '.is-dragging' ? (strip.dragging ? nodes[0] : null) : nodes[pane.activeTab],
    querySelectorAll: () => nodes,
    scrollTo({ left, behavior }) { this.behavior = behavior; this.scrollLeft = Math.max(0, Math.min(this.scrollWidth - this.clientWidth, left)); },
    events: {},
    addEventListener(type, fn) { this.events[type] = fn; }, removeEventListener(type) { delete this.events[type]; }, contains: node => strip.querySelectorAll().includes(node),
  };
  const context = {
    console, setTimeout, clearTimeout, URL,
    document: Object.assign(document, { addEventListener(type, fn) { listeners[type] = fn; }, removeEventListener() {}, querySelector: () => null, getElementById: () => null }),
    localStorage: { getItem: () => null, setItem() {} },
    __hyloHotkeys: { register() {}, registerRaw() {} },
    __hyloFocusInsideEditor: () => false, __hyloBlurActive() {},
    __hyloEditor: {}, __hyloEditorSaveTabState() {}, __hyloEditorClearTabState() {}, __hyloEditorResetCompileBtn() {}, __hyloEditorRestoreTabState: () => null, __hyloContentPaneLoadNote: async () => {},
    getComputedStyle: () => ({ getPropertyValue: () => '20px' }),
    addEventListener() {}, dispatchEvent() {},
    requestAnimationFrame(fn) { frames.set(++seq, fn); return seq; },
    cancelAnimationFrame(id) { frames.delete(id); },
    ResizeObserver: class { constructor(fn) { resizeCallback = fn; } observe() {} disconnect() {} },
    MutationObserver: class { constructor(fn) { mutationCallback = fn; } observe() {} disconnect() {} },
    Alpine: { directive(name, fn) { directives[name] = fn; } },
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(__dirname + '/content_pane.js', 'utf8'), context);
  const pane = context.contentPaneCtrl();
  pane.tabs = tabs;
  pane.activeTab = index;
  pane.$refs = { tabStrip: strip };
  pane.$nextTick = fn => fn();
  pane.$watch = (key, fn) => { watchers[key] = fn; };
  pane._restore = pane._initPreviewPanel = pane._persist = () => {};
  function flush() { time += 16; const pending = [...frames.values()]; frames.clear(); pending.forEach(fn => fn(time)); }
  function attach() {
    listeners['alpine:init']();
    let cleanup;
    directives['tab-strip'](strip, { expression: '' }, { evaluateLater: () => () => pane.scrollActiveTabIntoView(), cleanup: fn => { cleanup = fn; } });
    return cleanup;
  }
  return { pane, strip, nodes, watchers, context, listeners, directives, flush, attach, resize: () => resizeCallback(), mutate: () => mutationCallback() };
}

function assertVisible({ pane, strip, nodes }) {
  const rect = nodes[pane.activeTab].getBoundingClientRect();
  assert.ok(rect.left >= 119 && rect.right <= 81 + strip.clientWidth, JSON.stringify(rect));
}

test('active tabs at either end and in the middle clear the actual viewport masks', () => {
  for (const index of [0, 4, 9]) for (const scroll of [0, 480, 1036]) {
    const env = setup({ index, scroll });
    env.pane.scrollActiveTabIntoView();
    assertVisible(env);
    assert.notEqual(env.strip.behavior, 'smooth');
  }
});

test('opening an already active note explicitly reveals it without an index change', async () => {
  const env = setup();
  await env.pane.openNoteInContentPane('/4.md', 'Note 4');
  assertVisible(env);
  env.strip.scrollLeft = 0;
  await env.pane.contentPaneSwitchTab(4);
  assertVisible(env);
});

test('viewport resize and tab replacement share visibility management, with cleanup', () => {
  const env = setup();
  const cleanup = env.attach();
  env.flush();
  assertVisible(env);
  env.strip.clientWidth = 240;
  env.resize();
  env.flush();
  assertVisible(env);
  env.pane.activeTab = 9;
  env.mutate();
  env.flush();
  assertVisible(env);
  env.strip.scrollLeft = 0;
  env.resize();
  cleanup();
  env.flush();
  assert.equal(env.strip.scrollLeft, 0);
});

test('metadata persistence preserves manual scrolling, while reopening reveals the active tab', () => {
  const env = setup();
  env.pane.initContentPane();
  env.strip.scrollLeft = 0;
  env.watchers.tabs();
  assert.equal(env.strip.scrollLeft, 0);
  env.watchers['isEditorVisible()'](true);
  assertVisible(env);
});

test('wheel supports line and page deltas and preserves pinch zoom and horizontal input', () => {
  const { pane, strip } = setup();
  let prevented = 0;
  const event = { deltaY: 2, deltaX: 0, deltaMode: 1, preventDefault() { prevented++; } };
  pane.tabWheel(event);
  assert.equal(strip.scrollLeft, 32);
  pane.tabWheel({ ...event, deltaMode: 2 });
  assert.equal(strip.scrollLeft, 832);
  for (const extra of [{ ctrlKey: true }, { metaKey: true }, { deltaX: 1 }]) pane.tabWheel({ ...event, ...extra });
  assert.equal(strip.scrollLeft, 832);
  assert.equal(prevented, 2);
});

test('keyboard wraps and focuses the selected tab without intercepting rename input', async () => {
  const env = setup({ index: 9 });
  env.pane.selectTab = async i => { env.pane.activeTab = i; env.pane.scrollActiveTabIntoView(); };
  const target = {};
  const e = { target, currentTarget: target, preventDefault() {}, stopPropagation() {} };
  for (const [key, index] of [['ArrowRight', 0], ['ArrowLeft', 9], ['Home', 0], ['End', 9]]) {
    const origin = env.nodes[env.pane.activeTab];
    env.context.document.activeElement = origin;
    await env.pane.tabKeydown(env.pane.activeTab, { ...e, key, target: origin, currentTarget: origin });
    assert.equal(env.pane.activeTab, index);
    assert.equal(env.strip.focused, index);
    assertVisible(env);
  }
  await env.pane.tabKeydown(9, { ...e, target: {}, key: 'Home' });
  assert.equal(env.pane.activeTab, 9);
});


test('dragging scrolls near an edge, pauses in the middle and releases its frame on cleanup', () => {
  const env = setup();
  const cleanup = env.attach();
  env.flush();
  env.strip.dragging = true;
  env.strip.events.dragstart({ target: { closest: () => env.nodes[0] } });
  const start = env.strip.scrollLeft;
  env.strip.events.dragover({ clientX: 499, preventDefault() {} });
  env.flush();
  assert.ok(env.strip.scrollLeft > start);
  env.strip.events.dragover({ clientX: 300, preventDefault() {} });
  const paused = env.strip.scrollLeft;
  env.flush();
  assert.equal(env.strip.scrollLeft, paused);
  env.strip.events.dragover({ clientX: 101, preventDefault() {} });
  env.flush();
  assert.ok(env.strip.scrollLeft < paused);
  cleanup();
  const stopped = env.strip.scrollLeft;
  env.flush();
  assert.equal(env.strip.scrollLeft, stopped);
});

test('open menus target stable tab identities after reordering or removal', () => {
  const { pane, context } = setup();
  let menu, selected;
  context.__hyloCardMenu = { toggle(_btn, items) { menu = items; } };
  pane.openTabMenu(4, { target: {} });
  const closing = pane.tabs[4];
  pane.tabs.unshift(pane.tabs.pop());
  pane.contentPaneCloseTab = i => { selected = pane.tabs[i]; };
  menu.find(item => item.label === 'Close').run();
  assert.equal(selected, closing);
  pane.openTabsOverviewMenu({}, {});
  const target = pane.tabs[0];
  pane.tabs.reverse();
  pane.selectTab = i => { selected = pane.tabs[i]; };
  menu[0].run();
  assert.equal(selected, target);
  pane.tabs.splice(pane.tabs.indexOf(target), 1);
  menu[0].run();
  assert.equal(selected, undefined);
});


test('unrelated document drops and drag endings preserve manual tab browsing', () => {
  const env = setup();
  env.attach();
  env.flush();
  env.strip.scrollLeft = 0;
  env.listeners.drop();
  env.listeners.dragend();
  env.flush();
  assert.equal(env.strip.scrollLeft, 0);
});


test('drag source and target identities survive tab insertions and deletions', () => {
  const { pane } = setup();
  const source = pane.tabs[4], active = pane.tabs[pane.activeTab];
  pane.tabDragStart(4, {});
  pane.tabDragOver(7, {});
  const target = pane.tabs[7];
  pane.tabs.shift();
  assert.equal(pane.tabs[pane.tabDragIdx], source);
  assert.equal(pane.tabs[pane.tabDragOverIdx], target);
  pane.activeTab = pane.tabs.indexOf(active);
  pane.tabDrop(pane.tabs.indexOf(target));
  assert.equal(pane.tabs[7 - 1], source);
  assert.equal(pane.tabs[pane.activeTab], active);
  assert.equal(pane.tabDragIdx, -1);
  pane.tabDragStart(2, {});
  pane.tabs.splice(2, 1);
  const ids = pane.tabs.map(t => t.id);
  pane.tabDrop(4);
  assert.deepEqual(pane.tabs.map(t => t.id), ids);
});

test('keyboard focus moves before a slow load and does not return after the user leaves', async () => {
  const { pane, strip, nodes, context } = setup();
  let finish;
  pane.selectTab = i => { pane.activeTab = i; return new Promise(resolve => { finish = resolve; }); };
  const origin = nodes[4];
  context.document.activeElement = origin;
  pane.tabKeydown(4, { key: 'ArrowRight', target: origin, currentTarget: origin, preventDefault() {}, stopPropagation() {} });
  assert.equal(strip.focused, 5);
  const field = {};
  context.document.activeElement = field;
  finish();
  await Promise.resolve();
  assert.equal(context.document.activeElement, field);
  pane.tabKeydown(5, { key: 'ArrowRight', target: nodes[5], currentTarget: nodes[5], isComposing: true });
  assert.equal(pane.activeTab, 5);
});


test('the real editor load completion preserves tab focus and still focuses normal note openings', async () => {
  const env = setup();
  const ctx = env.context;
  vm.runInContext(fs.readFileSync(__dirname + '/editor_session.js', 'utf8'), ctx);
  let focused = 0;
  ctx.__hyloContentPane = env.pane;
  env.pane.isEditorVisible = () => true;
  ctx.__hyloEnsureContentPaneEditor = async () => {};
  ctx.__hyloEditor.view = { setState() {}, state: { doc: { length: 0 } } };
  ctx.__hyloEditor._buildState = () => ({});
  ctx.__hyloCM = { forceParsing() {}, focusInPlace() { focused++; } };
  ctx.__hyloEditorSetModeState = ctx.__hyloEditorRestoreScroll = () => {};
  ctx.__hyloEditorRevalidateWikiLinks = async () => {};
  ctx.__hyloFocusInsideEditor = () => false;
  ctx.document.activeElement = { closest: () => env.strip };
  await ctx.__hyloEditorApplyState({}, env.pane.tabs[env.pane.activeTab].id);
  env.flush();
  assert.equal(focused, 0);
  ctx.document.activeElement = { closest: () => null };
  await ctx.__hyloEditorApplyState({}, env.pane.tabs[env.pane.activeTab].id);
  env.flush();
  assert.equal(focused, 1);
});


test('keyboard navigation keeps tab focus through the gap before Alpine updates the DOM', () => {
  const { pane, context, nodes } = setup();
  const pending = [];
  pane.$nextTick = fn => pending.push(fn);
  const origin = nodes[4];
  context.document.activeElement = origin;
  let blurred = 0;
  context.__hyloBlurActive = () => { blurred++; context.document.activeElement = context.document.body; };
  pane.tabKeydown(4, { key: 'ArrowRight', target: origin, currentTarget: origin, preventDefault() {}, stopPropagation() {} });
  assert.equal(blurred, 0);
  assert.equal(context.document.activeElement, origin);
  pending.forEach(fn => fn());
  assert.equal(context.document.activeElement, nodes[5]);
});


test('title fading follows actual clipping and text changes, and cancels pending work on removal', () => {
  const env = setup();
  env.listeners['alpine:init']();
  let truncated = false, cleanup;
  const title = { clientWidth: 100, scrollWidth: 90, toggleAttribute(_name, value) { truncated = value; } };
  env.directives['truncate-fade'](title, {}, { cleanup(fn) { cleanup = fn; } });
  env.flush();
  assert.equal(truncated, false);
  title.scrollWidth = 160;
  env.mutate();
  env.flush();
  assert.equal(truncated, true);
  title.clientWidth = 180;
  env.resize();
  env.flush();
  assert.equal(truncated, false);
  title.scrollWidth = 240;
  env.mutate();
  cleanup();
  env.flush();
  assert.equal(truncated, false);
});


test('removing the dragged tab cancels scrolling and restores active-tab visibility without dragend', () => {
  const env = setup();
  let reveals = 0;
  env.pane.scrollActiveTabIntoView = () => { reveals++; };
  env.attach();
  env.flush();
  const source = env.nodes[4];
  env.pane.tabDragStart(4, {});
  env.strip.events.dragstart({ target: { closest: () => source } });
  env.strip.events.dragover({ clientX: 499, preventDefault() {} });
  env.flush();
  const before = env.strip.scrollLeft;
  env.pane._removeTab(4);
  env.strip.querySelectorAll = () => env.nodes.filter(n => n !== source);
  env.mutate();
  env.flush();
  env.flush();
  assert.equal(env.strip.scrollLeft, before);
  assert.equal(env.pane.tabDragId, null);
  assert.equal(reveals, 2);
  env.strip.events.dragover({ clientX: 499, preventDefault() { assert.fail('removed source accepted'); } });
  env.flush();
  assert.equal(env.strip.scrollLeft, before);
});

test('font readiness and later font loads refresh truncation without resizing the title', async () => {
  const env = setup();
  env.listeners['alpine:init']();
  const events = new Map();
  let ready, cleanup, truncated = false;
  env.context.document.fonts = {
    ready: new Promise(resolve => { ready = resolve; }),
    addEventListener(type, fn) { events.set(type, fn); },
    removeEventListener(type) { events.delete(type); },
  };
  const title = { clientWidth: 100, scrollWidth: 90, toggleAttribute(_name, value) { truncated = value; } };
  env.directives['truncate-fade'](title, {}, { cleanup(fn) { cleanup = fn; } });
  env.flush();
  assert.equal(truncated, false);
  title.scrollWidth = 120;
  ready();
  await Promise.resolve();
  env.flush();
  assert.equal(truncated, true);
  title.scrollWidth = 80;
  events.get('loadingdone')();
  env.flush();
  assert.equal(truncated, false);
  title.scrollWidth = 140;
  events.get('loadingdone')();
  cleanup();
  env.flush();
  assert.equal(truncated, false);
  assert.equal(events.size, 0);
});

test('font readiness after title removal cannot queue another measurement', async () => {
  const env = setup();
  env.listeners['alpine:init']();
  let ready, cleanup, measurements = 0;
  env.context.document.fonts = {
    ready: new Promise(resolve => { ready = resolve; }),
    addEventListener() {}, removeEventListener() {},
  };
  const title = { clientWidth: 100, scrollWidth: 120, toggleAttribute() { measurements++; } };
  env.directives['truncate-fade'](title, {}, { cleanup(fn) { cleanup = fn; } });
  cleanup();
  ready();
  await Promise.resolve();
  env.flush();
  assert.equal(measurements, 0);
});

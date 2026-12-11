const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

function environment(platform = 'MacIntel', saved = '{}') {
  const events = {}, storage = {'hylo-custom-keys': saved};
  const document = {addEventListener(name, fn) { (events[name] ||= []).push(fn); }};
  const windowEvents = {};
  const ctx = {document, navigator: {platform}, setTimeout,
    CustomEvent: class {constructor(type) { this.type = type; }},
    window: {addEventListener(name, fn) { (windowEvents[name] ||= []).push(fn); },
      removeEventListener() {}, dispatchEvent(e) { for (const fn of windowEvents[e.type] || []) fn(e); }},
    localStorage: {getItem: key => storage[key], setItem: (key, value) => { storage[key] = value; }}};
  vm.createContext(ctx);
  const load = name => vm.runInContext(fs.readFileSync(path.join(__dirname, name), 'utf8'), ctx);
  load('keys.js'); load('settings_shortcuts.js');
  const hk = ctx.window.__hyloHotkeys;
  function event(code, props = {}) {
    return {code, key: code, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false,
      preventDefault() { this.defaultPrevented = true; }, stopImmediatePropagation() {}, ...props};
  }
  return {ctx, hk, event, events, settings: ctx.settingsShortcutsTab(), fire(e) { events.keydown[0](e); }};
}

test('function keys dispatch without Mod, including from text fields', () => {
  const {hk, event, fire} = environment(); let hits = 0;
  hk.register('new-note', () => hits++);
  assert.equal(hk.setCustom('new-note', 'F6'), '');
  const e = event('F6', {target: {tagName: 'TEXTAREA'}}); fire(e);
  assert.equal(hits, 1); assert.equal(e.defaultPrevented, true);
});

test('runtime and displayed hints share the same live binding on both platforms', () => {
  for (const platform of ['MacIntel', 'Win32']) {
    const {hk, event, fire} = environment(platform); let hits = 0;
    hk.register('new-note', () => hits++);
    assert.equal(hk.setCustom('new-note', 'Mod+Alt+N'), '');
    fire(event('KeyN', {altKey: true, [platform === 'MacIntel' ? 'metaKey' : 'ctrlKey']: true}));
    assert.equal(hits, 1);
    assert.equal(hk.hint('new-note'), platform === 'MacIntel' ? '⌥⌘N' : 'Ctrl+Alt+N');
  }
});

test('fixed editor bindings and tab digits cannot be shadowed by custom bindings', () => {
  const {hk} = environment();
  for (const combo of ['Mod+1', 'Mod+9', 'Mod+F', 'Mod+B', 'Mod+Shift+K', 'Mod+Z']) {
    assert.notEqual(hk.setCustom('new-note', combo), '', combo);
  }
  assert.equal(hk.binding('new-note'), 'Mod+N');
});

test('reset rejects a conflict and preserves both working bindings', () => {
  const {hk, settings} = environment();
  assert.equal(hk.setCustom('chat-send', 'Mod+Enter'), '');
  assert.equal(hk.setCustom('chat-newline', 'Enter'), '');
  settings.resetCombo(settings.shortcutDefs.find(d => d.id === 'chat-send'));
  assert.match(settings.shortcutError, /already used/);
  assert.equal(hk.binding('chat-send'), 'Mod+Enter');
  assert.equal(hk.binding('chat-newline'), 'Enter');
});

test('chat Enter combinations follow the configured actions and respect IME', () => {
  const {hk, event} = environment();
  assert.equal(hk.chatAction(event('Enter')), 'send');
  assert.equal(hk.chatAction(event('Enter', {shiftKey: true})), 'newline');
  assert.equal(hk.chatAction(event('Enter', {isComposing: true})), null);
  assert.equal(hk.setCustom('chat-send', 'Mod+Enter'), '');
  assert.equal(hk.setCustom('chat-newline', 'Alt+Enter'), '');
  assert.equal(hk.chatAction(event('Enter')), 'ignore');
  assert.equal(hk.chatAction(event('Enter', {shiftKey: true})), 'ignore');
  assert.equal(hk.chatAction(event('Enter', {metaKey: true})), 'send');
  assert.equal(hk.chatAction(event('Enter', {altKey: true})), 'newline');
});

test('composition does not trigger global shortcuts', () => {
  const {hk, event, fire} = environment(); let hits = 0;
  hk.register('new-note', () => hits++);
  fire(event('KeyN', {metaKey: true, isComposing: true}));
  fire(event('KeyN', {metaKey: true, keyCode: 229}));
  assert.equal(hits, 0);
});

test('legacy unknown, fixed, and conflicting bindings are ignored', () => {
  const {hk} = environment('MacIntel', JSON.stringify({'toggle-editor': 'Mod+T', 'toggle-search': 'Mod+O', 'new-note': 'Mod+1'}));
  assert.equal(hk.binding('toggle-search'), 'Mod+K');
  assert.equal(hk.binding('new-note'), 'Mod+N');
  assert.equal(Object.keys(hk.custom).length, 0);
});

test('closing an unsaved blank tab uses the regular tab closer', () => {
  const {hk, event, fire, ctx} = environment(); let closed = -1;
  ctx.window.__hyloContentPane = {isEditorVisible: () => true, activeTab: 0,
    tabs: [{path: '', title: 'Untitled'}], contentPaneCloseTab: i => { closed = i; }};
  const source = fs.readFileSync(path.join(__dirname, 'content_pane.js'), 'utf8');
  const begin = source.indexOf("window.__hyloHotkeys.register('close-tab'");
  vm.runInContext(source.slice(begin, source.indexOf('\n  });', begin) + 6), ctx);
  fire(event('KeyW', {metaKey: true})); assert.equal(closed, 0);
  ctx.window.__hyloContentPane.isEditorVisible = () => false;
  const e = event('KeyW', {metaKey: true}); fire(e);
  assert.equal(e.defaultPrevented, undefined);
});

test('formatting reference matches the editor keymap', () => {
  const {hk} = environment();
  const source = fs.readFileSync(path.join(__dirname, '../../../../editor/src/cm-live/format-keymap.js'), 'utf8');
  for (const key of ['Mod-b', 'Mod-i', 'Mod-Shift-x', 'Mod-Shift-h', 'Mod-Shift-e', 'Mod-Shift-k']) {
    assert.ok(source.includes("'" + key + "'"));
    const combo = key.replace(/-/g, '+').replace(/[bixhek]$/, c => c.toUpperCase());
    assert.ok(hk.definitions.some(d => d.group === 'Formatting' && d.key === combo), combo);
  }
});

test('chat keeps native plain Enter newline behavior and suppresses unbound combinations', () => {
  const {ctx, hk, event} = environment(); let handler, sends = 0, inserts = 0;
  Object.assign(ctx, {ta: {}, slash: null, on: (_el, _type, fn) => { handler = fn; },
    api: {send: () => sends++}, root: {__hyloTextareaInsert: () => inserts++}});
  const source = fs.readFileSync(path.join(__dirname, 'chat_view.js'), 'utf8');
  const begin = source.indexOf("on(ta, 'keydown', function (e)");
  vm.runInContext(source.slice(begin, source.indexOf('\n      });', begin) + 10), ctx);
  let e = event('Enter', {shiftKey: true}); handler(e);
  assert.equal(e.defaultPrevented, undefined); assert.equal(inserts, 0);
  e = event('Enter'); handler(e); assert.equal(sends, 1); assert.equal(e.defaultPrevented, true);
  hk.setCustom('chat-send', 'Mod+Enter'); hk.setCustom('chat-newline', 'Alt+Enter');
  e = event('Enter'); handler(e); assert.equal(e.defaultPrevented, true); assert.equal(sends, 1);
  e = event('Enter', {altKey: true}); handler(e); assert.equal(inserts, 1);
});

test('restoring a default cannot leave another legacy binding in conflict', () => {
  const {hk} = environment('MacIntel', JSON.stringify({'new-note': 'Mod+J', 'toggle-ai': 'Mod+1'}));
  assert.equal(hk.binding('new-note'), 'Mod+N');
  assert.equal(hk.binding('toggle-ai'), 'Mod+J');
});

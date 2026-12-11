const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(__dirname + '/runtime.js', 'utf8');

function environment({stored, legacy, light = true, desktop, seed} = {}) {
  const attributes = new Map(), storage = new Map(), events = [], handlers = {}, mediaHandlers = [], nativeCalls = [];
  if (stored) storage.set('hylo-appearance', JSON.stringify(stored));
  if (legacy) storage.set('hylo-theme', legacy);
  const catalog = [
    {id: 'default-light', name: 'Default Light', mode: 'light'},
    {id: 'paper', name: 'Paper', mode: 'light'},
    {id: 'ivory', name: 'Ivory', mode: 'light'},
    {id: 'default-dark', name: 'Default Dark', mode: 'dark'},
    {id: 'midnight', name: 'Midnight', mode: 'dark'},
  ];
  const media = {matches: light, addEventListener(_, fn) { mediaHandlers.push(fn); }};
  const ctx = {Set, Promise, console,
    __hyloThemeCatalog: catalog, __HYLO_APPEARANCE__: seed,
    document: {documentElement: {setAttribute: (k, v) => attributes.set(k, v), removeAttribute: (k) => attributes.delete(k), style: {removeProperty() {}}}},
    localStorage: {getItem: (k) => storage.get(k) || null, setItem: (k, v) => storage.set(k, v)},
    matchMedia: () => media,
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
    dispatchEvent: (event) => events.push(event),
    addEventListener: (type, fn) => { handlers[type] = fn; },
  };
  ctx.window = ctx;
  if (desktop) ctx.hyloDesktop = {appearance: desktop, setAppearanceMode(mode) { nativeCalls.push({mode}); return Promise.resolve(); }};
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  return {api: ctx.hyloAppearance, nativeCalls, attributes, storage, events, handlers, media,
    osLight(value) { media.matches = value; mediaHandlers.forEach((fn) => fn()); }};
}

test('system mode selects independent light and dark themes without changing preferences', async () => {
  const env = environment({stored: {mode: 'system', lightTheme: 'paper', darkTheme: 'midnight'}});
  assert.equal(env.attributes.get('data-skin'), 'paper');
  env.osLight(false);
  assert.equal(env.attributes.get('data-skin'), 'midnight');
  assert.equal(env.api.preferences.mode, 'system');
  assert.equal(env.storage.size, 1);
  await env.api.set({mode: 'light'});
  env.osLight(false);
  assert.equal(env.attributes.get('data-skin'), 'paper');
});

test('missing or wrong-mode themes fall back without overwriting stored choices', async () => {
  const env = environment({stored: {mode: 'light', lightTheme: 'midnight', darkTheme: 'not-installed'}});
  assert.equal(env.attributes.get('data-skin'), 'default-light');
  await env.api.set({mode: 'dark'});
  assert.equal(env.attributes.get('data-skin'), 'default-dark');
  assert.equal(env.api.preferences.lightTheme, 'midnight');
  assert.equal(env.api.preferences.darkTheme, 'not-installed');
});

test('legacy mode migrates while color preferences are absent from the new model', async () => {
  const env = environment({legacy: 'dark'});
  assert.equal(env.attributes.get('data-skin'), 'default-dark');
  await env.api.set({lightTheme: 'paper'});
  const saved = JSON.parse(env.storage.get('hylo-appearance'));
  assert.deepEqual(Object.keys(saved).sort(), ['darkTheme', 'lightTheme', 'mode']);
  assert.equal(saved.mode, 'dark');
});

test('a theme change within the same mode notifies renderers and preview does not persist', async () => {
  const env = environment({stored: {mode: 'light', lightTheme: 'paper'}});
  const seen = [];
  const unsubscribe = env.api.subscribe((snapshot) => seen.push(snapshot.theme.id));
  await env.api.set({lightTheme: 'ivory'});
  env.api.preview('midnight');
  assert.deepEqual(seen, ['ivory', 'midnight']);
  assert.equal(JSON.parse(env.storage.get('hylo-appearance')).lightTheme, 'ivory');
  unsubscribe();
  env.api.preview('paper');
  assert.equal(seen.length, 2);
});

test('desktop authority wins over origin storage and bootstrap never persists preferences', async () => {
  let resolve, writes = 0;
  const env = environment({stored: {mode: 'light'}, seed: {mode: 'light'}, desktop: {
    get: () => new Promise((done) => { resolve = done; }), set() { writes++; }, subscribe() {},
  }});
  assert.equal(env.attributes.has('data-appearance-pending'), true);
  await Promise.resolve();
  resolve({mode: 'dark', lightTheme: 'paper', darkTheme: 'midnight'});
  await env.api.ready;
  assert.equal(env.attributes.get('data-skin'), 'midnight');
  assert.equal(env.attributes.has('data-appearance-pending'), false);
  assert.equal(writes, 0);
});

test('desktop broadcasts beat stale bootstrap responses', async () => {
  let resolve, receive;
  const env = environment({desktop: {
    get: () => new Promise((done) => { resolve = done; }), subscribe(fn) { receive = fn; },
  }});
  receive({mode: 'dark', darkTheme: 'midnight'});
  await Promise.resolve();
  resolve({mode: 'light'});
  await env.api.ready;
  assert.equal(env.attributes.get('data-skin'), 'midnight');
});

test('failed native reads reveal a safe theme; failed saves do not overwrite preferences', async () => {
  const env = environment({seed: {mode: 'dark'}, desktop: {
    get: () => Promise.reject(new Error('offline')), subscribe() {}, set: () => Promise.reject(new Error('disk full')),
  }});
  await env.api.ready;
  assert.equal(env.attributes.has('data-appearance-pending'), false);
  assert.equal(env.attributes.get('data-skin'), 'default-dark');
  await assert.rejects(env.api.set({mode: 'light'}), /disk full/);
  assert.equal(env.api.preferences.mode, 'dark');
});

test('rapid changes are serialized and preserve both independent selections', async () => {
  const saved = [];
  let current = {mode: 'system', lightTheme: 'default-light', darkTheme: 'default-dark'};
  const env = environment({desktop: {get: async () => current, subscribe() {}, set: async (patch) => { current = {...current, ...patch}; saved.push(current); return current; }}});
  await env.api.ready;
  await Promise.all([env.api.set({lightTheme: 'paper'}), env.api.set({darkTheme: 'midnight'})]);
  assert.equal(saved.length, 2);
  assert.equal(saved[1].lightTheme, 'paper');
  assert.equal(saved[1].darkTheme, 'midnight');
});


test('theme switching only updates native appearance mode', async () => {
  let current = {mode: 'light', lightTheme: 'ivory', darkTheme: 'default-dark'};
  const env = environment({desktop: {
    get: async () => current, subscribe() {}, set: async (patch) => (current = {...current, ...patch}),
  }});
  await env.api.ready;
  assert.deepEqual(env.nativeCalls.at(-1), {mode: 'light'});
  await env.api.set({lightTheme: 'paper'});
  assert.deepEqual(env.nativeCalls.at(-1), {mode: 'light'});
  await env.api.set({mode: 'dark'});
  assert.deepEqual(env.nativeCalls.at(-1), {mode: 'dark'});
  assert.deepEqual(Object.keys(current).sort(), ['darkTheme', 'lightTheme', 'mode']);
});

test('rapid previews only send the final queued native appearance', async () => {
  const env = environment({desktop: {get: async () => ({mode: 'light'}), subscribe() {}}});
  await env.api.ready;
  const count = env.nativeCalls.length;
  env.api.preview('ivory');
  env.api.preview('paper');
  await new Promise((done) => setImmediate(done));
  assert.equal(env.nativeCalls.length, count + 1);
  assert.deepEqual(env.nativeCalls.at(-1), {mode: 'light'});
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { swiftBrand } from './lib/brand-swift.mjs';
import vm from 'node:vm';
import { manifest, svg, webCatalog } from './lib/brand.mjs';

function runtime(initial = 'chromatic') {
  const attrs = {}, images = [{}], definitions = {}, paints = {};
  const slots = ['tile', 'back', 'middle', 'front'].map(name => ({ getAttribute: () => name, set innerHTML(value) { paints[name] = value; } }));
  const mark = { querySelector: () => definitions, querySelectorAll: () => slots };
  let id = initial, callback, fail = false, resolveGet;
  const window = { __HYLO_LOGO__: initial, __HYLO_LOGOS__: webCatalog(), hyloDesktop: { logo: {
    get: () => new Promise(resolve => { resolveGet = resolve; }),
    set: async next => { if (fail) throw new Error('save failed'); id = next; callback(next); return id; },
    subscribe: fn => { callback = fn; },
  } } };
  const context = vm.createContext({ window, document: { documentElement: { setAttribute: (k, v) => attrs[k] = v }, querySelectorAll: selector => selector === '[data-hylo-logo]' ? images : [mark], addEventListener() {} } });
  vm.runInContext(readFileSync(new URL('./lib/brand-runtime.js', import.meta.url), 'utf8'), context);
  return { brand: window.hyloBrand, attrs, images, definitions, paints, event: next => callback(next), fail: () => fail = true, completeGet: value => resolveGet(value) };
}

function cardGeometry(source) {
  const shapes = new Map();
  for (const match of source.matchAll(/<rect ([^>]+)>/g)) {
    const attrs = Object.fromEntries([...match[1].matchAll(/(?:^|\s)(x|y|width|height|rx)="([\d.]+)"/g)].map(item => [item[1], Number(item[2])]));
    if (attrs.width >= 200) continue;
    const bounds = ['x', 'y', 'width', 'height'].map(key => attrs[key]);
    const key = JSON.stringify(bounds);
    shapes.set(key, { bounds, radius: Math.max(shapes.get(key)?.radius || 0, attrs.rx || 0) });
  }
  return [...shapes.values()].sort((a, b) => a.bounds[0] - b.bounds[0]);
}

test('both variants and platforms share card geometry; iOS artwork remains full bleed', () => {
  assert.deepEqual(cardGeometry(svg('classic')), cardGeometry(svg('chromatic')));
  assert.match(svg('classic', 'ios'), /<rect x="26" y="26" width="204" height="204" fill=/);
  for (const id of Object.keys(manifest.variants)) {
    assert.equal(cardGeometry(svg(id)).length, 3);
    assert.deepEqual(cardGeometry(svg(id, 'ios')), cardGeometry(svg(id)));
  }
  assert.throws(() => svg('unknown'));
});

test('logo state follows native changes and preserves the last successful choice on failure', async () => {
  const env = runtime();
  await Promise.resolve(); env.completeGet('chromatic'); await env.brand.ready;
  await env.brand.set('classic');
  assert.equal(env.brand.selected, 'classic');
  assert.match(env.definitions.innerHTML, /#1A1A1D/);
  assert.equal(env.paints.front, webCatalog().classic.paints.front);
  assert.equal(env.images[0].src, webCatalog().classic.image);
  await env.brand.set('chromatic');
  assert.match(env.definitions.innerHTML, /radialGradient/);
  assert.match(env.paints.front, /clip-path/);
  await env.brand.set('classic');
  env.fail();
  await assert.rejects(env.brand.set('chromatic'), /save failed/);
  assert.equal(env.brand.selected, 'classic');
  await assert.rejects(env.brand.set('unknown'), /Unknown logo/);
});

test('a late startup read cannot overwrite a newer native selection', async () => {
  const env = runtime();
  await Promise.resolve();
  env.event('classic'); env.completeGet('chromatic'); await env.brand.ready;
  assert.equal(env.brand.selected, 'classic');
});

test('both desktop surfaces receive identical assets and native permissions', () => {
  const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
  assert.equal(read('desktop-tauri/ui/brand.js'), read('internal/server/view/assets/shared_brand.js'));
  for (const surface of ['default', 'remote']) {
    const capability = JSON.parse(read(`desktop-tauri/src-tauri/capabilities/${surface}.json`));
    assert.ok(capability.permissions.includes('allow-logo-get'));
    assert.ok(capability.permissions.includes('allow-logo-set'));
  }
  assert.deepEqual(JSON.parse(read('desktop-tauri/src-tauri/tauri.conf.json')).bundle.icon, ['icons/icon.icns']);
});


test('generated vector and native paints are up to date with the manifest', () => {
  for (const id of Object.keys(manifest.variants)) {
    assert.equal(readFileSync(new URL(`../docs/brand/${id}.svg`, import.meta.url), 'utf8'), svg(id));
  }
  const native = new URL('../ios/Hylo/Design/Theme+Brand.swift', import.meta.url);
  if (existsSync(native)) assert.equal(readFileSync(native, 'utf8'), swiftBrand());
});

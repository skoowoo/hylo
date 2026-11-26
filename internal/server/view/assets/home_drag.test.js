const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeFolderInput, buildFolderChoices, pathDir } = require('./home_drag.js');

test('pathDir extracts parent folder or root', () => {
  assert.equal(pathDir('/note.md'), '/');
  assert.equal(pathDir('/work/note.md'), '/work');
  assert.equal(pathDir('/work/2026/note.md'), '/work/2026');
});

test('normalizeFolderInput cleans slashes and accepts nested paths', () => {
  assert.deepEqual(normalizeFolderInput(''), { empty: true, valid: false, dir: '', label: '' });
  assert.deepEqual(normalizeFolderInput('   '), { empty: true, valid: false, dir: '', label: '' });
  assert.deepEqual(normalizeFolderInput('/'), { empty: false, valid: true, dir: '/', label: '/' });
  assert.deepEqual(normalizeFolderInput('work'), { empty: false, valid: true, dir: '/work', label: 'work' });
  assert.deepEqual(normalizeFolderInput('/work//2026/'), { empty: false, valid: true, dir: '/work/2026', label: 'work/2026' });
  assert.deepEqual(normalizeFolderInput('工作\\周报'), { empty: false, valid: true, dir: '/工作/周报', label: '工作/周报' });
});

test('normalizeFolderInput rejects hidden, traversal, and reserved folders', () => {
  assert.equal(normalizeFolderInput('..').valid, false);
  assert.equal(normalizeFolderInput('a/../b').valid, false);
  assert.equal(normalizeFolderInput('.hylo').valid, false);
  assert.equal(normalizeFolderInput('a/.hidden').valid, false);
  assert.equal(normalizeFolderInput('_knowledge/foo').valid, false);
  assert.equal(normalizeFolderInput('_Shorts').valid, false);
  assert.equal(normalizeFolderInput('_memory').valid, false);
  assert.equal(normalizeFolderInput('bad:name').valid, false);
});

test('buildFolderChoices filters existing folders and offers create when missing', () => {
  const dirs = ['/', '/life', '/work', '/work/2026'];

  const all = buildFolderChoices(dirs, '/work', '');
  assert.equal(all.items.length, 4);
  assert.equal(all.items[0].meta, 'Root');
  assert.equal(all.items[2].current, true);
  assert.equal(all.createItem, null);

  const partial = buildFolderChoices(dirs, '/work', 'lif');
  assert.deepEqual(partial.items.map((x) => x.dir), ['/life']);
  assert.equal(partial.createItem.dir, '/lif');
  assert.equal(partial.createItem.label, 'lif');

  const exactCaseInsensitive = buildFolderChoices(dirs, '/work', 'LIFE');
  assert.deepEqual(exactCaseInsensitive.items.map((x) => x.dir), ['/life']);
  assert.equal(exactCaseInsensitive.createItem, null);

  const brandNew = buildFolderChoices(dirs, '/work', 'projects/alpha');
  assert.equal(brandNew.items.length, 0);
  assert.deepEqual(brandNew.createItem, {
    dir: '/projects/alpha',
    label: 'projects/alpha',
    current: false,
    create: true,
  });

  const invalid = buildFolderChoices(dirs, '/work', '../escape');
  assert.equal(invalid.createItem, null);
  assert.ok(invalid.error);

  const multiToken = buildFolderChoices(dirs, '/life', 'work 26');
  assert.deepEqual(multiToken.items.map((x) => x.dir), ['/work/2026']);

  const trailingSlash = buildFolderChoices(dirs, '/life', 'work/');
  assert.deepEqual(trailingSlash.items.map((x) => x.dir), ['/work', '/work/2026']);
  assert.equal(trailingSlash.createItem, null);
});

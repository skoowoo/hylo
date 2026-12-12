import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webkit } from 'playwright-core';

const assets = new URL('../../internal/server/view/assets/', import.meta.url);
let browser;
before(async () => { browser = await webkit.launch(); });
after(async () => { await browser?.close(); });

async function open() {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const template = await readFile(new URL('content_pane.html', assets), 'utf8');
  const tabs = template.slice(template.indexOf('<div class="content-pane-tabs-wrap">'), template.indexOf('<span id="content-pane-save-status"')).replace(/\{\{[\s\S]*?\}\}/g, '');
  await page.setContent(`<style>* { box-sizing:border-box } :root { --bg:white; --fg:black; --accent:blue; --toolbar-h:44px; } [x-cloak] { display:none!important } #host { width:700px; transition:width 180ms; } button { width:26px; height:26px; flex:none; }</style><div id="host" x-data="tabsTest()" x-init="initContentPane()"><div class="content-pane-tool-bar">${tabs}</div></div><textarea id="test-editor"></textarea>`);
  for (const file of ['base.css', 'content_pane.css']) {
    await page.addStyleTag({ content: await readFile(new URL(file, assets), 'utf8') });
  }
  await page.addScriptTag({ content: await readFile(new URL('editor_session.js', assets), 'utf8') });
  await page.addScriptTag({ content: `
    window.__hyloHotkeys = { register() {}, registerRaw() {} };
    window.__hyloEditor = { dirty:false, currentMd:'', view: { setState() {}, state: { doc: { length:0 } } }, _buildState: () => ({}) };
    window.__hyloCM = { forceParsing() {}, focusInPlace() { document.getElementById('test-editor').focus(); } };
    window.__hyloEnsureContentPaneEditor = async () => {};
    window.__hyloEditorSetModeState = window.__hyloEditorRestoreScroll = () => {};
    window.__hyloEditorRevalidateWikiLinks = async () => {};
    window.__hyloEditorRestoreTabState = () => null;
    window.__hyloEditorSaveTabState = window.__hyloEditorClearTabState = () => {};
    window.__hyloContentPaneLoadNote = async (_path, id, state) => __hyloEditorApplyState(state || {}, id);
    window.__hyloEditorResetCompileBtn = () => {};
    window.__hyloFocusInsideEditor = () => document.activeElement === document.getElementById('test-editor');
  ` });
  await page.addScriptTag({ content: await readFile(new URL('content_pane.js', assets), 'utf8') });
  const home = await readFile(new URL('home.js', assets), 'utf8');
  await page.addScriptTag({ content: home.slice(home.indexOf("document.addEventListener('alpine:init'"), home.indexOf('// ── Home Alpine controller')) });
  await page.addScriptTag({ content: `function tabsTest() {
    const pane = contentPaneCtrl();
    pane.tabs = Array.from({length:10}, (_,i) => ({ id:i+1, title:'Note '+i, path:'/note-'+i+'.md' }));
    pane.activeTab = 7;
    pane._initPreviewPanel = () => {};
    pane._restore = () => {};
    pane._persist = () => {};
    pane.visible = true;
    pane.isEditorVisible = function() { return this.visible; };
    pane.shortcutHint = () => '';
    return pane;
  }` });
  await page.addScriptTag({ content: await readFile(new URL('../../internal/server/static/vendor/alpine.min.js', import.meta.url), 'utf8') });
  await page.waitForFunction(() => window.__hyloContentPane?.$refs.tabStrip?.scrollLeft > 0);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return { page, errors };
}

async function visible(page) {
  await page.waitForFunction(() => {
    const strip = window.__hyloContentPane.$refs.tabStrip;
    const a = strip.querySelector('.is-active').getBoundingClientRect();
    const b = strip.getBoundingClientRect();
    const edge = parseFloat(getComputedStyle(strip).getPropertyValue('--tab-edge'));
    return a.left >= b.left + edge - 1 && a.right <= b.right - edge + 1;
  });
}

test('restored, reopened and newly opened tabs remain clear of both masks', async () => {
  const { page, errors } = await open();
  try {
    await visible(page);
    await page.evaluate(() => { const p = __hyloContentPane; p.$refs.tabStrip.scrollLeft = 0; });
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => __hyloContentPane.$refs.tabStrip.scrollLeft), 0, 'manual browsing must not snap back');
    await page.evaluate(() => __hyloContentPane.openNoteInContentPane('/note-7.md', 'Note 7'));
    await visible(page);
    await page.evaluate(() => __hyloContentPane.upsertTab('/new.md', 'New note'));
    await visible(page);
    await page.evaluate(() => { __hyloContentPane.activeTab = 0; });
    await visible(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('animated resizing, hidden reopening and renaming reveal the active tab', async () => {
  const { page, errors } = await open();
  try {
    await page.evaluate(() => { document.getElementById('host').style.width = '380px'; });
    await page.waitForTimeout(280);
    await visible(page);
    await page.evaluate(() => { __hyloContentPane.visible = false; document.getElementById('host').style.display = 'none'; });
    await page.waitForTimeout(30);
    await page.evaluate(() => { document.getElementById('host').style.display = ''; __hyloContentPane.visible = true; });
    await visible(page);
    await page.evaluate(() => { __hyloContentPane.renaming = true; });
    await visible(page);
    await page.evaluate(() => { __hyloContentPane.renaming = false; });
    await visible(page);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('keyboard navigation wraps, reveals the tab and retains tab focus', async () => {
  const { page, errors } = await open();
  try {
    await page.locator('.is-active').focus();
    for (const [key, idx] of [['End', 9], ['ArrowRight', 0], ['ArrowLeft', 9], ['Home', 0]]) {
      await page.keyboard.press(key);
      await page.waitForFunction(i => __hyloContentPane.activeTab === i && document.activeElement?.getAttribute('aria-selected') === 'true', idx);
      await visible(page);
      await page.evaluate(() => new Promise(requestAnimationFrame));
      assert.equal(await page.locator('.is-active').evaluate(el => el === document.activeElement), true);
    }
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

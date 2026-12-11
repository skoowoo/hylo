import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webkit } from 'playwright-core';
import { getShareTheme } from '../src/cm-live/doc-preview/share/formats/cards/themes.js';

let browser, launchError;
before(async () => {
  try { browser = await webkit.launch(); }
  catch (error) { launchError = error; }
});
after(async () => { if (browser) await browser.close(); });

const graphSource = fs.readFileSync(new URL('../../internal/server/view/assets/home_graph.js', import.meta.url), 'utf8');

test('graph palettes render CSS color formats in both type and cluster modes', async (t) => {
  if (!browser) return t.skip('WebKit unavailable: ' + launchError.message.split('\n')[0]);
  const page = await browser.newPage();
  try {
    await page.setContent('<style>:root{--palette-alias:rgb(113,148,107)}</style>');
    await page.addScriptTag({content: graphSource});
    const cases = [
      ['#71946b', 'rgba(113,148,107,1)'],
      ['rgb(113,148,107)', 'rgba(113,148,107,1)'],
      ['rgb(113 148 107)', 'rgba(113,148,107,1)'],
      ['var(--palette-alias)', 'rgba(113,148,107,1)'],
      ['oklch(0.5 0 0)', 'rgba(99,99,99,1)'],
      ['color-mix(in srgb, red 50%, blue)', 'rgba(128,0,128,1)'],
    ];
    for (const [color, expected] of cases) {
      const result = await page.evaluate((color) => {
        document.documentElement.style.setProperty('--data-blue', color);
        const graph = homeGraphMixin();
        graph._readGraphColors();
        graph.graphColorMode = 'type';
        const type = graph._nodeColors('person', 0, 2);
        graph.graphColorMode = 'cluster';
        return {type, cluster: graph._nodeColors('person', 0, 2)};
      }, color);
      for (const node of [result.type, result.cluster]) {
        assert.equal(node.stroke, expected, color);
        assert.equal(node.fill, expected.replace(',1)', ',0.3)'), color);
      }
    }
  } finally { await page.close(); }
});

test('share highlights follow matching appearance and stay independent across schemes', async (t) => {
  if (!browser) return t.skip('WebKit unavailable: ' + launchError.message.split('\n')[0]);
  const page = await browser.newPage();
  try {
    await page.setContent(`<style>${getShareTheme('light').css}${getShareTheme('dark').css}
      mark{background:var(--share-mark-bg)}
      </style><div class="hy-share-canvas" data-theme="light"><mark id="light">Light</mark></div>
      <div class="hy-share-canvas" data-theme="dark"><mark id="dark">Dark</mark></div>`);
    const colors = async (mode, highlight) => page.evaluate(({mode, highlight}) => {
      document.documentElement.dataset.theme = mode;
      document.documentElement.style.setProperty('--highlight-bg', highlight);
      return ['light', 'dark'].map((id) => getComputedStyle(document.getElementById(id)).backgroundColor);
    }, {mode, highlight});
    assert.deepEqual(await colors('light', '#EDE0AF'), ['rgb(237, 224, 175)', 'rgba(250, 204, 21, 0.24)']);
    assert.deepEqual(await colors('light', '#CCDD99'), ['rgb(204, 221, 153)', 'rgba(250, 204, 21, 0.24)']);
    assert.deepEqual(await colors('dark', '#556633'), ['rgba(250, 204, 21, 0.34)', 'rgb(85, 102, 51)']);
  } finally { await page.close(); }
});

test('content roles remain independent in editor, reader and labels across themes', async (t) => {
  if (!browser) return t.skip('WebKit unavailable: ' + launchError.message.split('\n')[0]);
  const { build } = await import('esbuild');
  const bundle = await build({
    stdin: {resolveDir: process.cwd(), contents: `
      import { EditorView } from '@codemirror/view';
      import { livePreviewTheme } from './src/cm-live/theme.js';
      export function mount(parent, html) {
        const view = new EditorView({parent, extensions: [livePreviewTheme]});
        const probe = document.createElement('div');
        probe.innerHTML = html;
        view.dom.appendChild(probe);
        return view;
      }`},
    bundle: true, write: false, format: 'iife', globalName: 'themeProbe',
  });
  const css = ['../../desktop-tauri/ui/tokens.css',
    '../../internal/server/view/assets/base.css',
    '../../internal/server/view/assets/note_shared_prose.css',
    '../../internal/server/view/assets/shorts.css']
    .map((path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n');
  const page = await browser.newPage();
  try {
    await page.setContent(`<style>${css}</style><div class="prose">
      <a id="read-link" href="https://example.com">Link</a>
      <a id="read-wiki" href="/notes?path=note">Note</a>
      <p><code id="read-code">inline</code></p><pre id="read-block"><code>block</code></pre>
      <blockquote><p id="read-quote">Quote</p><ul><li id="quote-item">Item</li></ul></blockquote>
      <table><tr><th id="read-table">Heading</th></tr></table></div>
      <span id="badge" class="badge">Label</span>
      <div class="shorts-entry-prose"><span id="short-tag" class="hashtag">#tag</span></div>
      <div id="editor"></div>`);
    await page.addScriptTag({content: bundle.outputFiles[0].text});
    await page.evaluate(() => {
      window.probeView = themeProbe.mount(document.getElementById('editor'), `
        <span id="edit-link" class="cm-lp-link">Link</span>
        <span id="edit-wiki" class="cm-lp-wikilink">Note</span>
        <span id="edit-code" class="cm-lp-code">inline</span>
        <div id="edit-block" class="cm-lp-codeblock">block</div>
        <span id="edit-tag" class="cm-lp-tag">#tag</span>
        <span id="edit-chip" class="cm-fm-chip">Metadata</span>`);
    });
    for (const skin of ['default-light', 'default-dark', 'paper', 'nord']) {
      const colors = await page.evaluate((skin) => {
        const root = document.documentElement;
        root.dataset.skin = skin;
        const roles = {'--link':'#164e63', '--code-bg':'#e1e7eb', '--th-bg':'#fff1db',
          '--cnt-bg':'#e9e1eb', '--cnt-tx':'#56336b', '--accent-text':'#cc3300', '--bq-tx':'#345678'};
        for (const [key, value] of Object.entries(roles)) root.style.setProperty(key, value);
        return Object.fromEntries(['read-link','read-wiki','edit-link','edit-wiki','read-code','read-block',
          'edit-code','edit-block','read-table','badge','short-tag','edit-tag','edit-chip','read-quote','quote-item'].map((id) => {
          const style = getComputedStyle(document.getElementById(id));
          return [id, {color: style.color, background: style.backgroundColor}];
        }));
      }, skin);
      for (const id of ['read-link','read-wiki','edit-link','edit-wiki'])
        assert.equal(colors[id].color, 'rgb(22, 78, 99)', `${skin}: ${id}`);
      for (const id of ['read-code','read-block','edit-code','edit-block'])
        assert.equal(colors[id].background, 'rgb(225, 231, 235)', `${skin}: ${id}`);
      assert.equal(colors['read-table'].background, 'rgb(255, 241, 219)', skin);
      for (const id of ['read-quote','quote-item'])
        assert.equal(colors[id].color, 'rgb(52, 86, 120)', `${skin}: ${id}`);
      for (const id of ['badge','short-tag','edit-tag','edit-chip']) {
        assert.equal(colors[id].background, 'rgb(233, 225, 235)', `${skin}: ${id}`);
        assert.equal(colors[id].color, 'rgb(86, 51, 107)', `${skin}: ${id}`);
      }
    }
  } finally { await page.close(); }
});

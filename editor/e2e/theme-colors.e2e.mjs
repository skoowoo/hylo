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

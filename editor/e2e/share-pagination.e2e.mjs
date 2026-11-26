import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { webkit } from 'playwright-core';
import { startServer } from './server.mjs';

let browser;
let server;

before(async () => {
  browser = await webkit.launch();
  server = await startServer();
});

after(async () => {
  if (browser) await browser.close();
  if (server) await server.close();
});

test('quote pagination fits the rendered canvas in every ratio and dock', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(server.url + '/?f=mixed.md');
    await page.waitForFunction(() => window.ready);
    const results = await page.evaluate(async () => {
      const cm = await import('/bundle/editor.js');
      document.body.innerHTML = '<div id="actions"></div><div id="preview" style="width:600px;height:600px"></div>';
      const results = [];
      for (const ratio of ['3:4', '1:1', '16:9', 'auto']) {
        for (const dock of ['bottom', 'right']) {
          for (const length of [320, 380, 1000]) {
            for (const prefix of ['', 'Intro.\n\n', 'Intro.\n\n---\n\n']) {
              localStorage.setItem('hylo.share.prefs.v1', JSON.stringify({ theme: 'light', ratio }));
              const inst = cm.mountPreviewTarget(document.getElementById('preview'), {
                kind: 'document', mode: 'share', id: 'doc:share',
                markdown: prefix + '> ' + '中'.repeat(length),
              }, { dock, actionsEl: document.getElementById('actions') });
              await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
              const cards = [...document.querySelectorAll('.hy-share-canvas')];
              results.push({
                ratio, dock, length, prefix,
                quoteLength: cards.reduce((n, c) => n + [...c.querySelectorAll('blockquote')].reduce((sum, q) => sum + q.textContent.length, 0), 0),
                fits: cards.every((c) => {
                  const body = c.querySelector('.hy-share-body');
                  const surface = c.querySelector('.hy-share-surface');
                  const bounds = body.getBoundingClientRect();
                  return body.scrollHeight <= body.clientHeight + 2
                    && surface.scrollHeight <= surface.clientHeight + 2
                    && [...body.children].every((child) => {
                      const rect = child.getBoundingClientRect();
                      return rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1;
                    });
                }),
              });
              inst.destroy();
            }
          }
        }
      }
      return results;
    });
    for (const result of results) {
      assert.equal(result.quoteLength, result.length, JSON.stringify(result));
      assert.ok(result.fits, JSON.stringify(result));
    }
  } finally {
    await page.close();
  }
});

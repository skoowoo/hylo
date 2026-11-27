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

async function mountWechat(page, markdown) {
  await page.goto(server.url + '/?f=mixed.md');
  await page.waitForFunction(() => window.ready);
  await page.evaluate(async (markdown) => {
    const cm = await import('/bundle/editor.js');
    localStorage.setItem('hylo.share.format.v1', 'wechat');
    document.body.innerHTML = '<div id="outside">Outside</div><div id="actions"></div><div id="preview" style="width:600px;height:600px"></div>';
    window.copiedArticles = [];
    window.hyloDesktop = { clipboard: { writeHtml(html, text) {
      window.copiedArticles.push({ html, text });
      if (window.holdCopy) return new Promise((resolve) => { window.finishCopy = resolve; });
      return Promise.resolve();
    } } };
    window.shareTarget = (markdown) => ({ kind: 'document', mode: 'share', id: 'doc:share', markdown });
    window.shareInst = cm.mountPreviewTarget(document.getElementById('preview'), window.shareTarget(markdown), {
      actionsEl: document.getElementById('actions'),
    });
  }, markdown);
  await page.waitForFunction(() => document.querySelector('.hy-wx-paper #wenyan'));
}

test('WeChat HTML and decoded footnotes cannot execute code or restyle the shell', async () => {
  const page = await browser.newPage();
  try {
    await page.route('**/missing*', (route) => route.fulfill({ status: 404, body: '' }));
    await mountWechat(page, [
      '# Safe article',
      '<img src="/missing.png" onerror="window.articleScriptRan=true">',
      '<style>#outside{display:none}</style>',
      '<svg onload="window.articleScriptRan=true"></svg>',
      '[&lt;img src=/missing-footnote onerror=window.articleScriptRan=true&gt;](https://example.com)',
      '<a href="javascript:window.articleScriptRan=true">Unsafe URL</a>',
      '<span style="position:fixed;inset:0">Untrusted styling</span>',
      'Inline $x^2$ and **bold**.',
      '```js\nconst n = 42;\n```',
    ].join('\n\n'));
    const result = await page.evaluate(async () => {
      document.querySelector('#actions button[title="Copy for WeChat"]').click();
      await new Promise((resolve) => setTimeout(resolve, 100));
      const root = document.querySelector('#wenyan');
      const unsafe = [...root.querySelectorAll('*')].some((el) => [...el.attributes].some((a) => /^on/i.test(a.name) || /^javascript:/i.test(a.value)));
      const copied = document.createElement('div');
      copied.innerHTML = window.copiedArticles[0].html;
      return {
        executed: !!window.articleScriptRan,
        outsideVisible: getComputedStyle(document.getElementById('outside')).display !== 'none',
        unsafe, styleTags: root.querySelectorAll('style').length,
        fixed: [...root.querySelectorAll('*')].some((el) => el.style.position === 'fixed'),
        math: root.querySelectorAll('svg path').length,
        highlighted: !!root.querySelector('pre code .hljs-keyword'),
        headingStyle: root.querySelector('h1').style.fontSize,
        copiedUnsafe: !!copied.querySelector('style') || [...copied.querySelectorAll('*')].some((el) => [...el.attributes].some((a) => /^on/i.test(a.name) || /^javascript:/i.test(a.value))),
        copied: window.copiedArticles[0],
      };
    });
    assert.equal(result.executed, false);
    assert.equal(result.outsideVisible, true);
    assert.equal(result.unsafe, false);
    assert.equal(result.styleTags, 0);
    assert.equal(result.fixed, false);
    assert.ok(result.math > 0, 'MathJax SVG should survive sanitization');
    assert.equal(result.highlighted, true);
    assert.ok(result.headingStyle);
    assert.equal(result.copiedUnsafe, false);
    assert.ok(result.copied.text.includes('<img src=/missing-footnote'), 'escaped link text should remain readable text');
  } finally {
    await page.close();
  }
});

test('linked images remain images in both the WeChat preview and clipboard', async () => {
  const page = await browser.newPage();
  try {
    await page.route('**/api/images/serve?name=photo.png', (route) => route.fulfill({
      contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>',
    }));
    await mountWechat(page, '[![Photo](/api/images/serve?name=photo.png)](https://example.com/photo)\n\n[External](https://example.com/post)');
    const result = await page.evaluate(async () => {
      document.querySelector('#actions button[title="Copy for WeChat"]').click();
      while (!window.copiedArticles.length) await new Promise((resolve) => setTimeout(resolve, 10));
      const root = document.querySelector('#wenyan');
      const copied = document.createElement('div');
      copied.innerHTML = window.copiedArticles[0].html;
      return {
        images: root.querySelectorAll('img').length,
        src: root.querySelector('a img')?.getAttribute('src'),
        href: root.querySelector('a:has(img)')?.getAttribute('href'),
        footnotes: root.querySelectorAll('.footnote').length,
        copiedSrc: copied.querySelector('a img')?.getAttribute('src'),
        copiedText: copied.textContent,
      };
    });
    assert.equal(result.images, 1);
    assert.equal(result.src, '/api/images/serve?name=photo.png');
    assert.equal(result.href, 'https://example.com/photo');
    assert.equal(result.footnotes, 2);
    assert.ok(result.copiedSrc?.startsWith('data:image/'));
    assert.ok(!result.copiedText.includes('![Photo'));
  } finally {
    await page.close();
  }
});

test('editing invalidates the copy version even when an earlier copy finishes during rendering', async () => {
  const page = await browser.newPage();
  let pendingRoute;
  let requested;
  const embedRequested = new Promise((resolve) => { requested = resolve; });
  try {
    await page.route('**/api/embeds', (route) => { pendingRoute = route; requested(); });
    await mountWechat(page, 'OLD ARTICLE');
    await page.evaluate(() => {
      window.holdCopy = true;
      const btn = document.querySelector('#actions button[title="Copy for WeChat"]');
      btn.click();
      window.shareInst.update(window.shareTarget('NEW ARTICLE\n\n```embed\nhttps://example.com/slow-copy-test\n```'));
    });
    await embedRequested;
    await page.evaluate(async () => {
      window.holdCopy = false;
      window.finishCopy();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const pending = await page.evaluate(() => {
      const btn = document.querySelector('#actions button[title="Copy for WeChat"]');
      btn.click();
      return { disabled: btn.disabled, copies: window.copiedArticles.length, busy: document.querySelector('.hy-wx-paper').getAttribute('aria-busy') };
    });
    assert.deepEqual(pending, { disabled: true, copies: 1, busy: 'true' });
    await pendingRoute.fulfill({ contentType: 'application/x-ndjson', body: JSON.stringify({ url: 'https://example.com/slow-copy-test', status: 'ok', title: 'New embed' }) + '\n' });
    pendingRoute = null;
    await page.waitForFunction(() => document.querySelector('#wenyan')?.textContent.includes('NEW ARTICLE') && !document.querySelector('#actions button[title="Copy for WeChat"]').disabled);
    await page.evaluate(() => document.querySelector('#actions button[title="Copy for WeChat"]').click());
    await page.waitForFunction(() => window.copiedArticles.length === 2);
    const copied = await page.evaluate(() => window.copiedArticles[1].html);
    assert.ok(copied.includes('NEW ARTICLE'));
    assert.ok(!copied.includes('OLD ARTICLE'));
  } finally {
    if (pendingRoute) await pendingRoute.abort();
    await page.close();
  }
});

test('share format switcher mounts WeChat renderer with inline styles, footnotes, and live accent color', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(server.url + '/?f=mixed.md');
    await page.waitForFunction(() => window.ready);

    const res = await page.evaluate(async () => {
      const cm = await import('/bundle/editor.js');
      document.documentElement.style.setProperty('--accent', '#d9534f');
      localStorage.removeItem('hylo.share.format.v1');

      document.body.innerHTML = '<div id="actions"></div><div id="preview" style="width:600px;height:600px"></div>';
      const md = [
        '---',
        'title: Ignored Frontmatter',
        '---',
        '',
        '# Hylo Minimal Article',
        '',
        'A paragraph with ==highlight==, [[Wiki Note|clean link]], and [External](https://example.com/post).',
        '',
        '> A restrained quote.',
        '',
        '- First bullet',
        '- Second bullet',
        '',
        '1. First item',
        '2. Second item',
        '',
        '```embed',
        'https://podwise.ai',
        '```',
        '',
        '```js',
        'const n = 42;',
        '```',
      ].join('\n');

      const inst = cm.mountPreviewTarget(document.getElementById('preview'), {
        kind: 'document',
        mode: 'share',
        id: 'doc:share',
        markdown: md,
      }, { dock: 'right', actionsEl: document.getElementById('actions') });

      const waitFor = async (pred, timeout = 3000) => {
        const start = Date.now();
        while (Date.now() - start < timeout) {
          if (pred()) return true;
          await new Promise((r) => setTimeout(r, 25));
        }
        return false;
      };

      const cardsMounted = await waitFor(() => !!document.querySelector('.hy-share-canvas'));

      // Open format picker and switch to WeChat.
      const formatBtn = document.querySelector('.hy-share-chip--format');
      const hasCaret = !!formatBtn.querySelector('.hy-share-chip-caret .line-icon');
      formatBtn.click();
      const wechatOpt = [...document.querySelectorAll('.hy-share-opt')].find((b) => b.textContent.trim() === 'WeChat');
      wechatOpt.click();

      const wxMounted = await waitFor(() => !!document.querySelector('.hy-wx-paper #wenyan'));
      const paperHtml = document.querySelector('.hy-wx-paper')?.innerHTML || '';
      const h1Style = document.querySelector('.hy-wx-paper h1')?.getAttribute('style') || '';
      const ulListStyle = document.querySelector('.hy-wx-paper ul')?.style.listStyleType || '';
      const olListStyle = document.querySelector('.hy-wx-paper ol')?.style.listStyleType || '';
      const footnoteColor = getComputedStyle(document.querySelector('.hy-wx-paper .footnote')).color;
      const footnoteCount = document.querySelectorAll('.hy-wx-paper .footnote').length;
      const hasFootnotes = !!document.querySelector('.hy-wx-paper #footnotes');
      const storedFormat = localStorage.getItem('hylo.share.format.v1');

      // Verify clicking copy calls clipboard.write synchronously with text/html + text/plain.
      let syncWriteCalled = false;
      let copiedHtml = '';
      let copiedText = '';
      const origClipboard = navigator.clipboard;
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          write(items) {
            syncWriteCalled = true;
            return Promise.all([
              items[0].getType('text/html').then((b) => b.text()),
              items[0].getType('text/plain').then((b) => b.text()),
            ]).then(([h, t]) => {
              copiedHtml = h;
              copiedText = t;
            });
          },
        },
      });
      const copyBtn = document.querySelector('#actions button[title="Copy for WeChat"]');
      copyBtn.click();
      const calledImmediately = syncWriteCalled;
      await waitFor(() => copiedHtml.length > 0);
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: origClipboard });

      // Update accent live and verify WeChat view re-renders with the new accent color.
      document.documentElement.style.setProperty('--accent', '#059669');
      const accentUpdated = await waitFor(() => {
        const el = document.querySelector('.hy-wx-paper .footnote');
        return !!el && getComputedStyle(el).color === 'rgb(5, 150, 105)';
      });

      inst.destroy();
      return {
        cardsMounted, hasCaret, wxMounted, paperHtml, h1Style, ulListStyle, olListStyle, footnoteColor, footnoteCount, hasFootnotes, storedFormat,
        calledImmediately, copiedHtml, copiedText, accentUpdated,
      };
    });

    assert.equal(res.cardsMounted, true);
    assert.equal(res.hasCaret, true, 'format chip should show a dropdown chevron');
    assert.equal(res.wxMounted, true);
    assert.equal(res.storedFormat, 'wechat');
    assert.equal(res.hasFootnotes, true);
    assert.equal(res.footnoteCount, 1, 'only the normal external link should become a footnote, not the embed card');
    assert.ok(res.paperHtml.includes('podwise.ai'), 'embed card should render URL');
    assert.ok(res.h1Style.includes('font-size'), `expected inline style on h1, got: ${res.h1Style}`);
    assert.equal(res.ulListStyle, 'disc', 'ul should carry explicit disc list-style-type');
    assert.equal(res.olListStyle, 'decimal', 'ol should carry explicit decimal list-style-type');
    assert.equal(res.footnoteColor, 'rgb(217, 83, 79)', 'expected initial accent color on footnote');
    assert.ok(res.paperHtml.includes('clean link'), 'expected wikilink alias');
    assert.ok(!res.paperHtml.includes('<blockquote'), 'blockquote should be converted to section to avoid WeChat double border');
    assert.ok(!res.paperHtml.includes('Ignored Frontmatter'), 'frontmatter should be stripped');
    assert.equal(res.calledImmediately, true, 'clipboard.write must be invoked synchronously inside click');
    assert.ok(res.copiedHtml.includes('<section id="wenyan"'), 'copied HTML should include styled wenyan root');
    assert.ok(res.copiedText.includes('Hylo Minimal Article'), 'copied plain text should include article text');
    assert.equal(res.accentUpdated, true, 'expected live accent update to re-render WeChat HTML');
  } finally {
    await page.close();
  }
});

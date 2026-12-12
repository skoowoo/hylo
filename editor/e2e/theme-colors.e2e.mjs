import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webkit, chromium } from 'playwright-core';
import { getShareTheme } from '../src/cm-live/doc-preview/share/formats/cards/themes.js';

let browser, launchError;
before(async () => {
  try { browser = await webkit.launch(); }
  catch (error) {
    launchError = error;
    try { browser = await chromium.launch({channel: 'chrome'}); }
    catch (fallbackError) { launchError = fallbackError; }
  }
});
after(async () => { if (browser) await browser.close(); });

const graphSource = fs.readFileSync(new URL('../../internal/server/view/assets/home_graph.js', import.meta.url), 'utf8');

test('graph palettes render CSS color formats in both type and cluster modes', async (t) => {
  if (!browser) return t.skip('Browser unavailable: ' + launchError.message.split('\n')[0]);
  const page = await browser.newPage();
  try {
    await page.setContent('<style>:root{--palette-alias:rgb(113,148,107)}</style>');
    await page.addScriptTag({content: graphSource});
    const cases = [
      ['#71946b', 'rgb(113,148,107)'],
      ['rgb(113,148,107)', 'rgb(113,148,107)'],
      ['rgb(113 148 107)', 'rgb(113,148,107)'],
      ['var(--palette-alias)', 'rgb(113,148,107)'],
      ['oklch(0.5 0 0)', 'rgb(99,99,99)'],
      ['color-mix(in srgb, red 50%, blue)', 'rgb(128,0,128)'],
      ['rgba(113,148,107,0.5)', null, 128 / 255],
    ];
    for (const [color, expected, opacity = 1] of cases) {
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
        if (expected) assert.equal(node.stroke, expected, color);
        assert.equal(node.fill, node.stroke, color);
        assert.ok(Math.abs(node.strokeOpacity - opacity * 0.7) < 0.002, color);
        assert.ok(Math.abs(node.fillOpacity - opacity * 0.3) < 0.002, color);
      }
    }
  } finally { await page.close(); }
});

test('share highlights follow matching appearance and stay independent across schemes', async (t) => {
  if (!browser) return t.skip('Browser unavailable: ' + launchError.message.split('\n')[0]);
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
  if (!browser) return t.skip('Browser unavailable: ' + launchError.message.split('\n')[0]);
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
    for (const skin of ['default-light', 'default-dark', 'paper', 'nord', 'catppuccin-latte', 'catppuccin-mocha', 'rose-pine-dawn', 'tokyo-night-moon', 'ayu-light', 'ayu-mirage', 'horizon-peach']) {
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

test('note hover actions and editor toggles stay consistent across the complete theme catalog', async (t) => {
  if (!browser) return t.skip('Browser unavailable: ' + launchError.message.split('\n')[0]);
  const css = ['../../desktop-tauri/ui/tokens.css',
    '../../internal/server/view/assets/base.css',
    '../../internal/server/view/assets/home.css',
    '../../internal/server/view/assets/content_pane.css']
    .map((path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')).join('\n');
  const themes = fs.readdirSync(new URL('../../internal/ui/theme/themes/', import.meta.url))
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(fs.readFileSync(new URL('../../internal/ui/theme/themes/' + name, import.meta.url), 'utf8')));
  const page = await browser.newPage();
  try {
    await page.setContent(`<style>${css}
      #fixture {width:320px} .home-list-body{padding:0}
      </style><div id="fixture"><div class="home-list-body"><div class="list-card note-card">
      <div class="note-card-main"><div class="note-card-head">
        <span class="note-card-lead"><span class="note-card-title">A long note title that must truncate before the menu button</span></span>
        <span class="note-card-end"><span class="note-badge">★</span><span class="note-badge">✓</span></span>
        <button class="icon-btn-ghost icon-btn-ghost--sm card-more card-reveal">⋮</button>
      </div><p class="note-card-preview">Preview stays in the same place while hovering</p></div></div></div></div>
      <button id="reading-toggle" class="icon-btn-ghost icon-btn-ghost--toggle content-pane-reading-btn active">Read</button>
      <button id="ai-toggle" class="icon-btn-ghost icon-btn-ghost--toggle content-pane-ai-btn active">AI</button>`);
    const metrics = () => page.evaluate(() => {
      const rect = (selector) => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right};
      };
      const button = document.querySelector('.card-more');
      return {title:rect('.note-card-title'), preview:rect('.note-card-preview'), menu:rect('.card-more'),
        background:getComputedStyle(button).backgroundColor,
        mask:getComputedStyle(button, '::before').content};
    });
    for (const theme of themes) {
      await page.evaluate(({id,mode}) => {
        document.documentElement.dataset.skin = id;
        document.documentElement.dataset.theme = mode;
      }, theme);
      for (const width of [180,320]) {
        await page.locator('#fixture').evaluate((el,width) => {el.style.width=width+'px';},width);
        for (const selected of [false,true]) {
          await page.locator('.note-card').evaluate((el,selected) => el.classList.toggle('is-active',selected),selected);
          await page.mouse.move(1000,700);
          const before = await metrics();
          await page.locator('.note-card').hover({position:{x:4,y:36}});
          const hovered = await metrics();
          assert.deepEqual(hovered.title,before.title,`${theme.id}: title shifts on hover`);
          assert.deepEqual(hovered.preview,before.preview,`${theme.id}: preview shifts on hover`);
          assert.ok(hovered.title.right <= hovered.menu.x,`${theme.id}: title overlaps menu`);
          assert.equal(hovered.background,'rgba(0, 0, 0, 0)',`${theme.id}: duplicate card surface`);
          assert.ok(['none','normal'].includes(hovered.mask),`${theme.id}: menu gradient remains`);
          const hitsMenu = await page.evaluate(() => {
            const button = document.querySelector('.card-more');
            const r = button.getBoundingClientRect();
            return [2,r.width/2,r.width-2].every((offset) => {
              const target = document.elementFromPoint(r.x+offset,r.y+r.height/2);
              return target && target.closest('.card-more') === button;
            });
          });
          assert.ok(hitsMenu,`${theme.id}: hidden badges block menu hit area`);
          await page.evaluate(() => {
            window.menuClicks = 0;
            document.querySelector('.card-more').onclick = (event) => {event.stopPropagation();window.menuClicks++;};
          });
          await page.mouse.click(hovered.menu.x+hovered.menu.width/2,hovered.menu.y+hovered.menu.height/2);
          assert.equal(await page.evaluate(() => window.menuClicks),1,`${theme.id}: menu center click missed`);
          await page.locator('.card-more').focus();
          assert.equal(await page.locator('.card-more').evaluate((el)=>getComputedStyle(el).opacity),'1');
          await page.locator('.card-more').evaluate((el)=>el.blur());
        }
      }
      const togglePaint = (id) => page.locator(id).evaluate((el) => {
        const s=getComputedStyle(el);return {color:s.color,background:s.backgroundColor};
      });
      const paint = await togglePaint('#reading-toggle');
      assert.deepEqual(await togglePaint('#ai-toggle'),paint,`${theme.id}: active toggle mismatch`);
      const expectedPaint = (background) => page.evaluate((background) => {
        const probe = document.createElement('span');
        probe.style.color = 'var(--accent-text)';
        probe.style.backgroundColor = 'var(' + background + ')';
        document.body.appendChild(probe);
        const style = getComputedStyle(probe);
        const paint = {color:style.color,background:style.backgroundColor};
        probe.remove();
        return paint;
      }, background);
      assert.deepEqual(paint,await expectedPaint('--tint-soft'),`${theme.id}: active toolbar tone`);
      await page.locator('#reading-toggle').hover();
      const hoverPaint = await togglePaint('#reading-toggle');
      assert.deepEqual(hoverPaint,await expectedPaint('--tint-md'),`${theme.id}: active hover tone`);
      assert.notEqual(hoverPaint.background,paint.background,`${theme.id}: missing hover feedback`);
      await page.locator('#ai-toggle').hover();
      assert.deepEqual(await togglePaint('#ai-toggle'),hoverPaint,`${theme.id}: AI active hover mismatch`);
      await page.mouse.move(1000,700);
      for (const id of ['#reading-toggle','#ai-toggle']) {
        await page.locator(id).evaluate((el) => el.classList.remove('active'));
        assert.equal((await togglePaint(id)).background,'rgba(0, 0, 0, 0)',`${theme.id}: inactive toggle fill`);
        await page.locator(id).evaluate((el) => el.classList.add('active'));
      }
    }
  } finally { await page.close(); }
});

test('theme thumbnails keep independent palettes when the active appearance changes', async (t) => {
  if (!browser) return t.skip('Browser unavailable: ' + launchError.message.split('\n')[0]);
  const css = fs.readFileSync(new URL('../../desktop-tauri/ui/tokens.css',import.meta.url),'utf8');
  const themes = fs.readdirSync(new URL('../../internal/ui/theme/themes/',import.meta.url))
    .filter((name)=>name.endsWith('.json'))
    .map((name)=>JSON.parse(fs.readFileSync(new URL('../../internal/ui/theme/themes/'+name,import.meta.url),'utf8')));
  const page = await browser.newPage();
  try {
    await page.setContent(`<style>${css}.preview{background:var(--bg);color:var(--fg)}.accent{background:var(--accent)}.sidebar{background:var(--shell-bg)}</style>`+
      themes.map((theme)=>`<div class="preview" data-theme-preview="${theme.id}"><i class="accent"></i><i class="sidebar"></i></div>`).join('')+
      '<div id="root-probe" class="preview"><i class="accent"></i><i class="sidebar"></i></div>');
    const paint = (selector) => page.locator(selector).evaluate((el)=>({
      background:getComputedStyle(el).backgroundColor,
      foreground:getComputedStyle(el).color,
      accent:getComputedStyle(el.querySelector('.accent')).backgroundColor,
      sidebar:getComputedStyle(el.querySelector('.sidebar')).backgroundColor,
    }));
    for (const theme of themes) {
      await page.evaluate((theme)=>{document.documentElement.dataset.skin=theme.id;document.documentElement.dataset.theme=theme.mode;},theme);
      const expected=await paint('#root-probe');
      for (const host of ['default-light','default-dark']) {
        await page.evaluate((host)=>{document.documentElement.dataset.skin=host;},host);
        assert.deepEqual(await paint(`[data-theme-preview="${theme.id}"]`),expected,`${theme.id}: preview inherited ${host}`);
      }
    }
  } finally {await page.close();}
});

test('sidebar tint stays independent of workspace gaps across split layouts', async (t) => {
  if (!browser) return t.skip('Browser unavailable: ' + launchError.message.split('\n')[0]);
  const css=['../../desktop-tauri/ui/tokens.css','../../internal/server/view/assets/home.css']
    .map((path)=>fs.readFileSync(new URL(path,import.meta.url),'utf8')).join('\n');
  const page=await browser.newPage();
  try {
    await page.setContent(`<style>${css}*{box-sizing:border-box;transition:none!important}
      .home-shell{width:1000px;height:500px;flex:none;--home-side-w:200px;--ai-w:300px}</style>
      <div class="home-shell"><aside class="home-side"></aside><div class="home-workspace">
      <div class="home-main"></div><div class="home-ai-resizer"></div><aside class="ai-pane"><div class="ai-pane-panel"></div></aside>
      </div></div><i id="shell-probe" style="background:var(--shell-glass-bg)"></i>
      <i id="sidebar-probe" style="background:var(--sidebar-glass-bg)"></i>`);
    for(const skin of ['default-light','default-dark','paper','nord','catppuccin-latte','catppuccin-mocha','rose-pine-dawn','tokyo-night-moon','ayu-light','ayu-mirage','horizon-peach']){
      await page.evaluate((skin)=>{document.documentElement.dataset.skin=skin;document.documentElement.classList.add('macos');},skin);
      for(const state of ['', 'is-side-collapsed','ai-pane-open','is-side-collapsed ai-pane-open','ai-pane-open ai-pane-expanded']){
        const result=await page.evaluate((state)=>{
          const shell=document.querySelector('.home-shell');shell.className='home-shell '+state;
          const side=document.querySelector('.home-side'),workspace=document.querySelector('.home-workspace');
          const bounds=(el)=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height};};
          const bg=(el)=>getComputedStyle(el).backgroundColor;
          return {shell:bounds(shell),side:bounds(side),workspace:bounds(workspace),parentBg:bg(shell),sidebarBg:bg(side),workspaceBg:bg(workspace),
            expectedSidebar:bg(document.querySelector('#sidebar-probe')),expectedWorkspace:bg(document.querySelector('#shell-probe'))};
        },state);
        assert.ok(Math.abs(result.side.right-result.workspace.left)<1,`${skin}: sidebar/workspace gap in ${state}`);
        assert.ok(Math.abs(result.workspace.right-result.shell.right)<1,`${skin}: workspace overflow in ${state}`);
        assert.equal(result.parentBg,'rgba(0, 0, 0, 0)',`${skin}: duplicate tint behind sidebar`);
        assert.equal(result.sidebarBg,result.expectedSidebar,skin);
        assert.equal(result.workspaceBg,result.expectedWorkspace,skin);
      }
      await page.evaluate(()=>document.documentElement.classList.remove('macos'));
      assert.equal(await page.locator('.home-side').evaluate((el)=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)',`${skin}: desktop-only tint leaked into browser`);
    }
  } finally {await page.close();}
});

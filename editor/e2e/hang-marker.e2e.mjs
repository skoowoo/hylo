// A revealed "## " / "> " hangs in the margin. It must not move while the
// caret steps around it or text is typed after it, and the caret must stay
// out of it at the text start (WebKit composes IME text into whatever box
// holds the caret, which used to nudge the "#"s mid-input).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { webkit } from 'playwright-core';
import { startServer } from './server.mjs';

let browser = null;
let server = null;
let launchError = null;

before(async () => {
  try {
    browser = await webkit.launch();
  } catch (e) {
    launchError = e;
    return;
  }
  server = await startServer();
});

after(async () => {
  if (browser) await browser.close();
  if (server) await server.close();
});

async function openBlankLine(t) {
  if (launchError) {
    t.skip('WebKit unavailable — run `npx playwright-core install webkit` (' + launchError.message.split('\n')[0] + ')');
    return null;
  }
  const page = await browser.newPage({ viewport: { width: 700, height: 300 } });
  await page.goto(server.url + '/?f=mixed.md');
  await page.waitForFunction(() => window.ready);
  await page.evaluate(() => {
    const v = window.view;
    v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: '测试\n\n' }, selection: { anchor: 4 } });
    v.focus();
  });
  return page;
}

const probe = (page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => {
    const v = window.view;
    const head = v.state.selection.main.head;
    const marker = v.contentDOM.querySelector('.cm-lp-hang-mark, .cm-lp-hang');
    const focus = getSelection().focusNode;
    const focusEl = focus.nodeType === 3 ? focus.parentElement : focus;
    resolve({
      head,
      text: v.state.doc.lineAt(head).text,
      markerFont: getComputedStyle(marker).fontSize,
      markerTop: marker.getBoundingClientRect().top,
      markerLeft: marker.getBoundingClientRect().left,
      markerRight: marker.getBoundingClientRect().right,
      caretX: v.coordsAtPos(head).left,
      textStartX: v.coordsAtPos(v.state.doc.lineAt(head).to).left,
      caretInMarker: !!focusEl.closest('.cm-lp-hang-anchor, .cm-lp-hang'),
    });
  })));

for (const prefix of ['# ', '## ', '### ', '#### ', '##### ', '###### ', '> ', '> > ', '> > > ', '> > > > ']) {
  test(`${prefix.trim()} marker survives composition but hides for ordinary selection`, async (t) => {
    const page = await openBlankLine(t);
    if (!page) return;
    try {
      const result = await page.evaluate(async (prefix) => {
        const tick = () => new Promise((resolve) => requestAnimationFrame(resolve));
        const v = window.view;
        const text = prefix + '标题中文';
        v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: text }, selection: { anchor: text.length } });
        cm.forceParsing(v, text.length, 200);
        await tick();
        const marker = v.contentDOM.querySelector('.cm-lp-hang-mark');
        const sameMarker = () => marker && marker === v.contentDOM.querySelector('.cm-lp-hang-mark');
        v.contentDOM.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
        v.dispatch({ selection: { anchor: prefix.length + 2, head: text.length } });
        await tick();
        const composing = sameMarker();
        v.dispatch({ changes: { from: prefix.length + 2, to: text.length, insert: '输入' }, selection: { anchor: prefix.length + 2, head: text.length } });
        await tick();
        const updated = sameMarker();
        v.contentDOM.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
        v.dispatch({ selection: { anchor: text.length } });
        await tick();
        const committed = sameMarker();
        v.dispatch({ selection: { anchor: prefix.length + 2, head: text.length } });
        await tick();
        const ordinaryHidden = !v.contentDOM.querySelector('.cm-lp-hang-mark');
        return { composing, updated, committed, ordinaryHidden };
      }, prefix);
      assert.deepEqual(result, { composing: true, updated: true, committed: true, ordinaryHidden: true });
    } finally {
      await page.close();
    }
  });
}

for (const [name, syntax] of [...Array.from({ length: 6 }, (_, i) => ['heading H' + (i + 1), '#'.repeat(i + 1) + ' ']), ...Array.from({ length: 4 }, (_, i) => ['quote depth ' + (i + 1), '> '.repeat(i + 1)])]) {
  test(`${name} marker stays put while typing and stepping into it`, async (t) => {
    const page = await openBlankLine(t);
    if (!page) return;
    try {
      await page.keyboard.type(syntax);
      const empty = await probe(page);
      assert.equal(empty.markerFont, '11px');
      assert.equal(empty.caretInMarker, false, 'caret at the text start sits inside the marker box');
      assert.ok(empty.markerRight <= empty.caretX + 1, 'marker overlaps the text start');

      await page.keyboard.type('测试');
      const typed = await probe(page);
      assert.ok(Math.abs(typed.markerRight - empty.markerRight) < 1, 'marker moved once text was typed');

      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowLeft');
      const start = await probe(page);
      assert.ok(Math.abs(start.caretX - empty.caretX) < 1, 'text start moved');
      await page.keyboard.press('ArrowLeft');
      const inside = await probe(page);
      assert.equal(inside.markerFont, empty.markerFont, 'marker font changed while editing its syntax');
      assert.equal(inside.head, start.head - 1, '← from the text start should step into the marker');
      assert.ok(Math.abs(inside.markerRight - empty.markerRight) < 1, 'marker moved when the caret stepped in');
      assert.ok(Math.abs(inside.markerTop - typed.markerTop) < 1, 'widget and source markers use different baselines');
    } finally {
      await page.close();
    }
  });
}

test('clicking a hung heading marker puts the caret in it', async (t) => {
  const page = await openBlankLine(t);
  if (!page) return;
  try {
    await page.keyboard.type('## 标题');
    const box = await page.locator('.cm-lp-hang-mark').boundingBox();
    // Just right of the first "#": between the two.
    const x = await page.evaluate(() => {
      const r = document.createRange();
      const t = document.querySelector('.cm-lp-hang-mark').firstChild;
      r.setStart(t, 0);
      r.setEnd(t, 1);
      return r.getBoundingClientRect().right + 1;
    });
    await page.mouse.click(x, box.y + box.height / 2);
    const after = await probe(page);
    assert.equal(after.head, 5, 'click between the "#"s');
    assert.equal(after.caretInMarker, true);
  } finally {
    await page.close();
  }
});


for (let level = 1; level <= 6; level++) {
  test(`H${level} insertion, editing, deletion and history keep the text anchored`, async (t) => {
    const page = await openBlankLine(t);
    if (!page) return;
    try {
      const stages = await page.evaluate(async (level) => {
        const v = window.view, prefix = '#'.repeat(level) + ' ';
        const stages = [];
        const reset = (heading) => {
          const doc = '上文\n\n' + (heading ? prefix : '') + '标题中文\n\n下文';
          v.setState(cm.EditorState.create({
            doc, selection: { anchor: doc.indexOf('标题中文') + 4 },
            extensions: [cm.wikiMarkdownLanguage(), cm.history(), cm.EditorView.lineWrapping, cm.liveDecorations()],
          }));
          cm.forceParsing(v, doc.length, 200);
        };
        const record = async (name) => {
          const frames = [];
          for (let i = 0; i < 8; i++) {
            await new Promise(requestAnimationFrame);
            const line = v.state.doc.line(3);
            const lead = /^#{1,6} /.exec(line.text)?.[0].length || 0;
            const title = v.coordsAtPos(line.from + lead, 1);
            const next = v.coordsAtPos(v.state.doc.line(5).from, 1);
            frames.push({ x: title.left, y: title.top, height: v.lineBlockAt(line.from).height,
              nextY: next.top, scroll: v.scrollDOM.scrollTop });
          }
          stages.push({ name, frames });
        };
        reset(false);
        await record('paragraph');
        let line = v.state.doc.line(3);
        v.dispatch({ changes: { from: line.from, insert: prefix }, selection: { anchor: line.to + prefix.length } });
        await record('insert');
        line = v.state.doc.line(3);
        v.dispatch({ changes: { from: line.to, insert: '补充' }, selection: { anchor: line.to + 2 } });
        await record('edit-text');
        v.dispatch({ selection: { anchor: line.from + level - 1 } });
        await record('edit-marker');
        v.dispatch({ selection: { anchor: line.from + prefix.length } });
        await record('leave-marker');
        line = v.state.doc.line(3);
        v.dispatch({ selection: { anchor: line.from + prefix.length, head: line.to } });
        await record('select-title');
        v.dispatch({ selection: { anchor: line.to } });
        await record('collapse-selection');
        v.dispatch({ changes: { from: line.to - 2, to: line.to }, selection: { anchor: line.to - 2 } });
        await record('delete-text');
        reset(true);
        await record('before-history');
        line = v.state.doc.line(3);
        v.dispatch({ changes: { from: line.from, to: line.from + prefix.length }, selection: { anchor: line.to - prefix.length } });
        await record('remove-heading');
        cm.cmUndo(v);
        await record('undo');
        cm.cmRedo(v);
        await record('redo');
        return stages;
      }, level);
      const keys = ['x', 'y', 'height', 'nextY', 'scroll'];
      for (const stage of stages) {
        for (const key of keys) {
          const values = stage.frames.map(frame => frame[key]);
          assert.ok(Math.max(...values) - Math.min(...values) < 1, `${stage.name}: ${key} bounced: ${values}`);
        }
        assert.ok(Math.abs(stage.frames[0].x - stages[0].frames[0].x) < 1, `${stage.name}: title shifted horizontally`);
      }
      const heading = stages.find(stage => stage.name === 'insert').frames[0];
      for (const name of ['edit-text', 'edit-marker', 'leave-marker', 'select-title', 'collapse-selection', 'delete-text', 'undo']) {
        const sample = stages.find(stage => stage.name === name).frames[0];
        for (const key of keys) assert.ok(Math.abs(sample[key] - heading[key]) < 1, `${name}: ${key} shifted`);
      }
    } finally {
      await page.close();
    }
  });
}

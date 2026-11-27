import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EditorState, EditorSelection } from '@codemirror/state';
import { ensureSyntaxTree } from '@codemirror/language';
import { wikiMarkdownLanguage } from '../src/cm-live/index.js';
import { toggleHighlight, toggleBold, inlineFormatActiveAt } from '../src/cm-live/inline-format.js';
import { readingMode } from '../src/cm-live/selection.js';
import { tokenizeInline } from '../src/cm-live/doc-preview/share/formats/cards/parse.js';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.marked = require('../../internal/server/static/vendor/marked.min.js');
globalThis.__hyloHighlight = require('../../internal/server/view/assets/highlight.js');
require('../../internal/server/view/assets/chat_text.js');

const lang = wikiMarkdownLanguage();

function highlights(doc) {
  const state = EditorState.create({ doc, extensions: [lang] });
  const out = [];
  ensureSyntaxTree(state, doc.length, 5000).iterate({
    enter(node) {
      if (node.name === 'Highlight') out.push(state.sliceDoc(node.from, node.to));
    },
  });
  return out;
}

function makeMockView(doc, anchor, head = anchor, extra = []) {
  let state = EditorState.create({
    doc,
    selection: EditorSelection.range(anchor, head),
    extensions: [lang, ...extra],
  });
  ensureSyntaxTree(state, doc.length, 5000);
  return {
    get state() { return state; },
    dispatch(tr) {
      state = tr.state;
      ensureSyntaxTree(state, state.doc.length, 5000);
    },
  };
}

test('Highlight syntax: basic, CJK, intraword, and nesting', () => {
  assert.deepEqual(highlights('hello ==world==!'), ['==world==']);
  assert.deepEqual(highlights('这是==“高亮”==文本'), ['==“高亮”==']);
  assert.deepEqual(highlights('a==b==c'), ['==b==']);
  assert.deepEqual(highlights('==**bold**=='), ['==**bold**==']);
  assert.deepEqual(highlights('**==bold==**'), ['==bold==']);
  assert.deepEqual(highlights('==one== ==two=='), ['==one==', '==two==']);
  assert.deepEqual(highlights('==a = b=='), ['==a = b==']);
});

test('Highlight syntax: ignores spaces, escapes, triple equals, and code', () => {
  assert.deepEqual(highlights('== spaced =='), []);
  assert.deepEqual(highlights('===='), []);
  assert.deepEqual(highlights('===nope==='), []);
  assert.deepEqual(highlights('a == b == c'), []);
  assert.deepEqual(highlights('\\==escaped=='), []);
  assert.deepEqual(highlights('`==code==`'), []);
  assert.deepEqual(highlights('```\n==fenced==\n```'), []);
});

test('toggleHighlight wraps, unwraps, and reports active state', () => {
  const view = makeMockView('hello world', 6, 11);
  assert.equal(inlineFormatActiveAt(view.state, view.state.selection.main).highlight, false);

  toggleHighlight(view);
  assert.equal(view.state.doc.toString(), 'hello ==world==');
  assert.equal(inlineFormatActiveAt(view.state, view.state.selection.main).highlight, true);

  toggleHighlight(view);
  assert.equal(view.state.doc.toString(), 'hello world');
  assert.equal(inlineFormatActiveAt(view.state, view.state.selection.main).highlight, false);
});

test('toggleHighlight works in reading mode (and collapses selection), blocked in non-reading readOnly', () => {
  const reading = [readingMode.of(true), EditorState.readOnly.of(true)];
  const view = makeMockView('hello world', 6, 11, reading);
  assert.equal(toggleBold(view), false);
  assert.equal(toggleHighlight(view), true);
  assert.equal(view.state.doc.toString(), 'hello ==world==');
  assert.equal(view.state.selection.main.empty, true);

  // Bare caret outside a highlight does not insert empty ==== in reading mode.
  const bare = makeMockView('hello world', 0, 0, reading);
  toggleHighlight(bare);
  assert.equal(bare.state.doc.toString(), 'hello world');

  // Non-reading readOnly (e.g. agent typing) blocks highlight.
  const ro = makeMockView('hello world', 6, 11, [EditorState.readOnly.of(true)]);
  assert.equal(toggleHighlight(ro), false);
  assert.equal(ro.state.doc.toString(), 'hello world');
});


test('toggleHighlight merges adjacent and overlapping spans without exposing markers', () => {
  const cases = [
    ['==one==two', 7, 10, '==onetwo=='],
    ['one==two==', 0, 3, '==onetwo=='],
    ['==one==two==three==', 7, 10, '==onetwothree=='],
    ['==one== two', 4, 11, '==one two=='],
    ['one ==two==', 0, 7, '==one two=='],
    ['a==one==b==two==c', 0, 17, '==aonebtwoc=='],
  ];
  for (const [doc, from, to, expected] of cases) {
    const view = makeMockView(doc, from, to);
    toggleHighlight(view);
    assert.equal(view.state.doc.toString(), expected, doc);
    assert.deepEqual(highlights(expected), [expected], doc);
    toggleHighlight(view);
    assert.equal(view.state.doc.toString(), expected.slice(2, -2), doc);
  }
  const reading = makeMockView('==one==two', 7, 10, [readingMode.of(true), EditorState.readOnly.of(true)]);
  toggleHighlight(reading);
  assert.equal(reading.state.doc.toString(), '==onetwo==');
  assert.equal(reading.state.selection.main.empty, true);
});

test('editor, chat, and share agree on highlight boundaries', () => {
  const cases = [
    ['==a ==a==b==', ['==a ==a==b==', '==a==']],
    ['==a==\\===b==', ['==a==']],
    ['==a===', []],
    ['===a==', []],
    ['===nope===', []],
    ['====', []],
    ['== spaced ==', []],
    ['\\==escaped==', []],
    ['\\\\==real==', ['==real==']],
    ['==a\\==b==', ['==a\\==b==']],
    ['==a===b==', ['==a===b==']],
    ['==one====two==', ['==one====two==']],
    ['==a = b==', ['==a = b==']],
    ['==a\nb==', ['==a\nb==']],
    ['==a\n\nb==', []],
    ['==`a\n\nb`==', []],
    ['`==code==`', []],
    ['``==code==``', []],
    ['==a `==` b==', ['==a `==` b==']],
    ['==a \\` b==', ['==a \\` b==']],
    ['==**bold**== and **==nested==**', ['==**bold**==', '==nested==']],
  ];
  function marks(tokens) {
    return tokens.flatMap(token => [
      ...(token.type === 'mark' ? [token] : []),
      ...marks(token.children || []),
    ]);
  }
  for (const [doc, expected] of cases) {
    assert.deepEqual(highlights(doc), expected, doc);
    const html = globalThis.__hyloRenderMarkdown(doc, { cache: false });
    assert.equal((html.match(/<mark>/g) || []).length, expected.length, 'chat: ' + doc);
    assert.equal(marks(tokenizeInline(doc)).length, expected.length, 'share: ' + doc);
  }
  assert.deepEqual(tokenizeInline('==a\\==b=='), [{ type: 'mark', children: [{ type: 'text', text: 'a==b' }] }]);
  assert.match(globalThis.__hyloRenderMarkdown('==a\\==b==', { cache: false }), /<mark>a==b<\/mark>/);
});

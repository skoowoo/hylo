const test = require('node:test');
const assert = require('node:assert');

global.marked = require('../../static/vendor/marked.min.js');
global.__hyloHighlight = require('./highlight.js');
require('./chat_text.js');

test('image embeds render as vault images, wikilinks as note links', () => {
  const html = global.__hyloRenderMarkdown('see ![[grug-2026-11-03.jpg]] and [[Hylo 设计]]', { cache: false });
  assert.match(html, /<img src="\/api\/images\/serve\?name=grug-2026-11-03\.jpg" alt="grug-2026-11-03\.jpg">/);
  assert.match(html, /<a href="\/notes\?name=Hylo%20%E8%AE%BE%E8%AE%A1\.md">Hylo 设计<\/a>/);
  assert.doesNotMatch(html, /\.jpg\.md/);
});

test('==highlight== renders as <mark> and respects boundaries', () => {
  const html = global.__hyloRenderMarkdown('hello ==world== and ==**bold**== and **==nested==**', { cache: false });
  assert.match(html, /<mark>world<\/mark>/);
  assert.match(html, /<mark><strong>bold<\/strong><\/mark>/);
  assert.match(html, /<strong><mark>nested<\/mark><\/strong>/);

  const ignored = global.__hyloRenderMarkdown('===triple=== ==== == spaced == `==code==` \\==escaped==', { cache: false });
  assert.doesNotMatch(ignored, /<mark>/);
});

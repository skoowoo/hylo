import test from 'node:test';
import assert from 'node:assert/strict';
import { Text } from '@codemirror/state';
import { parser } from '@lezer/markdown';
import { cardEntry, cardFence } from '../src/cm-live/fence-card/registry.js';
import { parseShare, tokenizeInline, updateShareHeader } from '../src/cm-live/fence-card/share-parse.js';
import { getShareTheme, listShareThemes, registerShareTheme } from '../src/cm-live/fence-card/share-themes.js';
import { convertToShareFence, paginateShareText } from '../src/cm-live/fence-card/share-convert.js';

test('share fence is registered as an autosized, non-zoomable editor card', () => {
  const entry = cardEntry('share');
  assert.ok(entry);
  assert.equal(entry.lang, 'share');
  assert.equal(entry.editor, true);
  assert.equal(entry.inline, false);
  assert.equal(entry.zoomable, false);
  assert.equal(entry.autosize, true);
  assert.equal(entry.preview, true);

  const src = '```share\n# Hello\n```';
  const doc = Text.of(src.split('\n'));
  let hit = null;
  parser.parse(src).iterate({
    enter(n) {
      if (n.name === 'FencedCode') hit = cardFence(doc, n.node);
    },
  });
  assert.equal(hit.info, 'share');
  assert.equal(hit.body, '# Hello');
});

test('zero-config share card uses defaults and parses heading, list, paragraph', () => {
  const parsed = parseShare('# Title\n\nFirst paragraph\n\n- item 1\n- item 2');
  assert.equal(parsed.meta.ratio, '3:4');
  assert.equal(parsed.meta.theme, 'light');
  assert.equal(parsed.meta.layout, 'auto');
  assert.deepEqual(
    parsed.blocks.map((b) => b.type),
    ['heading', 'paragraph', 'list'],
  );
});

test('header fields before --- are parsed cleanly', () => {
  const src = [
    'ratio: 1:1',
    'theme: editorial',
    'layout: cover',
    'kicker: 笔记方法 · 01/04',
    'footer: @skoowu',
    '---',
    '# 标题',
    '',
    '正文内容',
  ].join('\n');
  const parsed = parseShare(src);
  assert.equal(parsed.meta.ratio, '1:1');
  assert.equal(parsed.meta.theme, 'editorial');
  assert.equal(parsed.meta.layout, 'cover');
  assert.equal(parsed.meta.kicker, '笔记方法 · 01/04');
  assert.equal(parsed.meta.footer, '@skoowu');
  assert.equal(parsed.blocks.length, 2);
});

test('standalone http(s) URL lines become embed blocks without nesting fences', () => {
  const src = [
    'https://techcrunch.com/2026/decart',
    '',
    '**亚马逊 75 亿美元买下 Decart**：点评正文。',
    '',
    '竞争正从造芯片转向效率。',
  ].join('\n');
  const parsed = parseShare(src);
  assert.deepEqual(
    parsed.blocks.map((b) => b.type),
    ['embed', 'paragraph', 'paragraph'],
  );
  assert.deepEqual(parsed.blocks[0].urls, ['https://techcrunch.com/2026/decart']);
});

test('header embed shortcut prepends an embed block', () => {
  const parsed = parseShare('embed: https://example.com/post\n---\nSummary text');
  assert.equal(parsed.blocks[0].type, 'embed');
  assert.deepEqual(parsed.blocks[0].urls, ['https://example.com/post']);
  assert.equal(parsed.blocks[1].type, 'paragraph');
});

test('--- splits body into multiple slides with or without a header', () => {
  const noHeader = parseShare('# Slide 1\n\nBody 1\n---\n# Slide 2\n\n- point a');
  assert.equal(noHeader.slides.length, 2);
  assert.deepEqual(noHeader.slides[0].blocks.map((b) => b.type), ['heading', 'paragraph']);
  assert.deepEqual(noHeader.slides[1].blocks.map((b) => b.type), ['heading', 'list']);

  const withHeader = parseShare('ratio: 3:4\ntheme: dark\n---\nPage 1\n---\nPage 2\n---\nPage 3');
  assert.equal(withHeader.meta.theme, 'dark');
  assert.equal(withHeader.slides.length, 3);
  assert.equal(withHeader.slides[2].blocks[0].text, 'Page 3');
});

test('inline tokenizer handles only bold and highlight', () => {
  const toks = tokenizeInline('**粗体** 和 ==高亮== 与 *原样* `原样`');
  assert.deepEqual(
    toks.map((t) => t.type),
    ['strong', 'text', 'mark', 'text'],
  );
});

test('updateShareHeader inserts or updates fields without losing body or custom keys', () => {
  const inserted = updateShareHeader('# Hello\n\nBody', { theme: 'dark' });
  assert.equal(inserted, 'theme: dark\n---\n# Hello\n\nBody');

  const updated = updateShareHeader('ratio: 3:4\ntheme: light\nkicker: 01/04\n---\nBody', { theme: 'frame', ratio: '16:9' });
  assert.equal(updated, 'ratio: 16:9\ntheme: frame\nkicker: 01/04\n---\nBody');
});

test('share theme registry includes light/dark built-ins and supports custom registration', () => {
  const ids = listShareThemes().map((t) => t.id);
  assert.deepEqual(ids, ['light', 'dark']);
  registerShareTheme({ id: 'custom-brand', label: 'Brand', scheme: 'light', css: '' });
  assert.equal(getShareTheme('custom-brand').label, 'Brand');
  assert.equal(getShareTheme('nonexistent').id, 'light');
});

test('convertToShareFence unwraps embed fences and keeps short note on one slide', () => {
  const input = '```embed\nhttps://techcrunch.com/2026/decart\n```\n\n**亚马逊收购 Decart**：一段简短点评。';
  const out = convertToShareFence(input);
  assert.ok(out.startsWith('```share\n'));
  assert.ok(out.endsWith('\n```'));
  const parsed = parseShare(out.slice('```share\n'.length, -'\n```'.length));
  assert.equal(parsed.slides.length, 1);
  assert.deepEqual(parsed.slides[0].blocks.map((b) => b.type), ['embed', 'paragraph']);
});

test('paginateShareText splits long content cleanly without orphan headings or mid-sentence cuts', () => {
  const para = '这是一段用于测试自动分页能力的中文长句子，用来模拟真实笔记里的深度观点拆解。'.repeat(6);
  const input = [
    '# 第一部分',
    '',
    para,
    '',
    '# 第二部分',
    '',
    para,
  ].join('\n');
  const slides = paginateShareText(input);
  assert.ok(slides.length >= 2, `expected >= 2 slides, got ${slides.length}`);
  for (const s of slides) {
    assert.ok(!s.trimEnd().endsWith('# 第二部分'), 'heading should not be orphaned at slide bottom');
  }
});

test('paginateShareText splits long ordered lists while preserving numbering', () => {
  const items = Array.from({ length: 20 }, (_, i) => `${i + 1}. 第 ${i + 1} 条关于个人知识管理和卡片写作的实践经验总结`);
  const slides = paginateShareText(items.join('\n'));
  assert.ok(slides.length >= 2);
  assert.ok(slides[0].startsWith('1. '));
  assert.match(slides[1], /^\d+\. /);
  assert.ok(!slides[1].startsWith('1. '), 'second slide should continue numbering');
});

test('share parses single and consecutive images into media blocks and preserves them on convert', () => {
  const parsed = parseShare('![[hero.png|封面说明]]\n\n# 标题\n\n![图1](a.png)\n![图2](b.png)');
  assert.deepEqual(
    parsed.slides[0].blocks.map((b) => b.type),
    ['media', 'heading', 'media'],
  );
  assert.equal(parsed.slides[0].blocks[0].items[0].wiki, true);
  assert.equal(parsed.slides[0].blocks[0].items[0].alt, '封面说明');
  assert.equal(parsed.slides[0].blocks[2].items.length, 2);

  const fenced = convertToShareFence('![[cover.png]]\n\n一段图文笔记正文。');
  assert.ok(fenced.includes('![[cover.png]]'));
});

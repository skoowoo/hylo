import test from 'node:test';
import assert from 'node:assert/strict';
import { cardEntry } from '../src/cm-live/fence-card/registry.js';
import { parseShareDocument, stripFrontmatter, tokenizeInline, estimateLines, splitSentences } from '../src/cm-live/doc-preview/share/formats/cards/parse.js';
import { getShareTheme, listShareThemes, registerShareTheme } from '../src/cm-live/doc-preview/share/formats/cards/themes.js';
import { getShareFormat, listShareFormats, registerShareFormat } from '../src/cm-live/doc-preview/share/registry.js';
import { docPreviewEntry } from '../src/cm-live/doc-preview/registry.js';
import { preprocessWechatMarkdown } from '../src/cm-live/doc-preview/share/formats/wechat/preprocess.js';
import { buildWechatThemeCss } from '../src/cm-live/doc-preview/share/formats/wechat/theme.js';

test('share is no longer registered as a fence card', () => {
  assert.equal(cardEntry('share'), undefined);
});

test('stripFrontmatter removes leading YAML frontmatter only', () => {
  const md = '---\ntitle: Test\ntags: [a, b]\n---\n\n# Body\n\nHello';
  assert.equal(stripFrontmatter(md), '# Body\n\nHello');
  assert.equal(stripFrontmatter('# No frontmatter\n---\nSlide 2'), '# No frontmatter\n---\nSlide 2');
});

test('parseShareDocument respects explicit --- hard breaks', () => {
  const md = [
    '---',
    'tags: [writing]',
    '---',
    '# Cover Title',
    '',
    '---',
    '',
    '> A short quote.',
    '',
    '---',
    '',
    'Final paragraph.',
  ].join('\n');

  const parsed = parseShareDocument(md, { ratio: '3:4' });
  assert.equal(parsed.slides.length, 3);
  assert.equal(parsed.slides[0].layout, 'cover');
  assert.equal(parsed.slides[1].layout, 'quote');
  assert.equal(parsed.slides[2].layout, 'auto');
});

test('parseShareDocument auto-paginates long content for fixed ratios and keeps auto single-card', () => {
  const para = '这是一段用来测试自动分片功能的中文正文内容，它包含多个完整的句子。每一张卡片都应该保持舒适的留白和可读性，不会出现溢出截断的问题。当内容超过单张画布容量时，系统会自动把后续内容切分到下一张卡片。';
  const longDoc = [para, para, para, para, para].join('\n\n');

  const portrait = parseShareDocument(longDoc, { ratio: '3:4' });
  assert.ok(portrait.slides.length >= 2, `expected multiple 3:4 cards, got ${portrait.slides.length}`);

  const landscape = parseShareDocument(longDoc, { ratio: '16:9' });
  assert.ok(landscape.slides.length >= portrait.slides.length, '16:9 has less vertical budget than 3:4');

  const auto = parseShareDocument(longDoc, { ratio: 'auto' });
  assert.equal(auto.slides.length, 1);
});

test('quote sections paginate with their final typography and preserve all text', () => {
  const text = '中'.repeat(1000);
  for (const ratio of ['3:4', '1:1', '16:9']) {
    const parsed = parseShareDocument('> ' + text, { ratio });
    assert.ok(parsed.slides.length > 1);
    assert.ok(parsed.slides.every((s) => s.layout === 'quote'));
    assert.equal(parsed.slides.flatMap((s) => s.blocks.map((b) => b.text)).join(''), text);
  }
  assert.equal(parseShareDocument('> ' + text, { ratio: 'auto' }).slides.length, 1);
});

test('pagination keeps mixed-section typography stable and respects explicit quote sections', () => {
  const mixed = parseShareDocument('Intro.\n\n> ' + '中'.repeat(1000));
  assert.ok(mixed.slides.length > 1);
  assert.ok(mixed.slides.every((s) => s.layout === 'auto'));
  const separated = parseShareDocument('Intro.\n\n---\n\n> Short quote.');
  assert.deepEqual(separated.slides.map((s) => s.layout), ['auto', 'quote']);
});

test('parseShareDocument parses headings, blockquotes, code, lists, tasks, embeds, and images', () => {
  const md = [
    '# Heading',
    '',
    '> Quoted line',
    '',
    '```embed',
    'https://example.com/post',
    '```',
    '',
    '```js',
    'const x = 1;',
    '```',
    '',
    '- [x] Done task',
    '- [ ] Open task',
    '',
    '![Caption](photo.png)',
    '![[wiki.png|Alt]]',
  ].join('\n');

  const parsed = parseShareDocument(md, { ratio: 'auto' });
  const types = parsed.slides[0].blocks.map((b) => b.type);
  assert.deepEqual(types, ['heading', 'blockquote', 'embed', 'code', 'list', 'media']);
  assert.equal(parsed.slides[0].blocks[4].items[0].checked, true);
  assert.equal(parsed.slides[0].blocks[4].items[1].checked, false);
  assert.equal(parsed.slides[0].blocks[5].items.length, 2);
});

test('tokenizeInline handles bold, italic, strikethrough, highlight, and inline code', () => {
  assert.deepEqual(tokenizeInline('**bold** *em* _em2_ ~~del~~ ==mark== `code` snake_case_id'), [
    { type: 'strong', children: [{ type: 'text', text: 'bold' }] },
    { type: 'text', text: ' ' },
    { type: 'em', children: [{ type: 'text', text: 'em' }] },
    { type: 'text', text: ' ' },
    { type: 'em', children: [{ type: 'text', text: 'em2' }] },
    { type: 'text', text: ' ' },
    { type: 'del', children: [{ type: 'text', text: 'del' }] },
    { type: 'text', text: ' ' },
    { type: 'mark', children: [{ type: 'text', text: 'mark' }] },
    { type: 'text', text: ' ' },
    { type: 'code', text: 'code' },
    { type: 'text', text: ' snake_case_id' },
  ]);
});

test('only --- triggers hard breaks; headings stay on the same card when they fit', () => {
  const md = [
    '# First Heading',
    'Short intro.',
    '',
    '## Second Heading',
    'Short body.',
    '',
    '***',
    '',
    'Still same card.',
    '',
    '---',
    '',
    'Next card after dash rule.',
  ].join('\n');

  const parsed = parseShareDocument(md, { ratio: '3:4' });
  assert.equal(parsed.slides.length, 2);
  assert.equal(parsed.slides[0].blocks.filter((b) => b.type === 'heading').length, 2);
});

test('estimateLines accounts for English word wrapping and CJK/Latin mixed widths', () => {
  // Three ~6.5-unit words: total width ~20 (< 24), but at cpl=12 two words do not fit on one line.
  const words = 'architecture implementation optimization';
  assert.equal(estimateLines(words, 12), 3);
  assert.equal(estimateLines('中文测试十个字左右', 22.8), 1);
});

test('auto-pagination splits multi-embed blocks, long English paragraphs without cutting words, and long code blocks', () => {
  const embeds = [
    'https://example.com/1',
    'https://example.com/2',
    'https://example.com/3',
    'https://example.com/4',
    'https://example.com/5',
  ].join('\n');
  const embedParsed = parseShareDocument(embeds, { ratio: '3:4' });
  assert.ok(embedParsed.slides.length >= 2, '5 embeds should paginate across cards');

  const longEn = Array.from({ length: 18 }, () => 'Distributed architecture requires careful pagination across cards.').join(' ');
  const enParsed = parseShareDocument(longEn, { ratio: '1:1' });
  assert.ok(enParsed.slides.length >= 2);
  for (const s of enParsed.slides) {
    for (const b of s.blocks) {
      assert.ok(!b.text.endsWith('archi'), 'must not slice mid-word');
    }
  }

  const longCode = '```js\n' + Array.from({ length: 30 }, (_, i) => `const line${i} = ${i};`).join('\n') + '\n```';
  const codeParsed = parseShareDocument(longCode, { ratio: '3:4' });
  assert.ok(codeParsed.slides.length >= 2, 'long code block should split by lines');
});

test('splitSentences keeps decimals like 111.5 intact', () => {
  assert.deepEqual(
    splitSentences('它上周才以 111.5 美元在纳斯达克挂牌。第二句在这里。'),
    ['它上周才以 111.5 美元在纳斯达克挂牌。', '第二句在这里。'],
  );
});

test('English article paginates cleanly without cramming list items onto an already-full card', () => {
  const md = [
    '# Why Small Teams Keep Winning',
    '',
    'Source: Field Notes (demo article) · clipped 2026-10-10',
    '',
    'The argument is familiar but worth restating: coordination cost grows faster than headcount. A team of four can hold its whole plan in one conversation; a team of forty needs rituals, documents and meetings that exist only to keep the plan legible.',
    '',
    'Field\'s claim is sharper than the usual "small is nimble" line. She argues the real advantage is *decision latency* — how long it takes between noticing a problem and doing something about it. Small teams do not decide better. They decide sooner, and they get more chances to be wrong in public.',
    '',
    'Three mechanisms she names:',
    '',
    '- **Shared context.** Everyone already knows why the work exists, so a plan does not need to be re-explained at every handoff.',
    '- **Cheap reversals.** A small team can undo a decision in an afternoon. Big teams build review processes that make reversal expensive, then mistake the expense for rigor.',
    '- **A single owner per outcome.** Not consensus. One person who can say yes.',
    '',
    'What she is less clear about: how a small team turns into a large one without losing all three. Her answer is "don\'t" — stay small, buy the rest. It feels like an answer from someone who has never been on the buying side.',
    '',
    '**My hesitation:** decision latency can also be recklessness. The teams I have seen move fastest are the ones with the least to lose.',
  ].join('\n');

  const parsed = parseShareDocument(md, { ratio: '3:4' });
  assert.equal(parsed.slides.length, 2);
  assert.equal(parsed.slides[0].blocks.at(-1).type, 'paragraph');
  assert.equal(parsed.slides[1].blocks[0].type, 'list');
  assert.equal(parsed.slides[1].blocks[0].items.length, 3);
});

test('share theme registry supports built-in and custom themes', () => {
  assert.ok(listShareThemes().some((t) => t.id === 'light'));
  assert.ok(listShareThemes().some((t) => t.id === 'dark'));
  registerShareTheme({ id: 'custom-test', label: 'Custom', scheme: 'light' });
  assert.equal(getShareTheme('custom-test').label, 'Custom');
});

test('share format registry registers cards and wechat while pdf is a standalone doc preview mode', () => {
  const ids = listShareFormats().map((f) => f.id);
  assert.ok(ids.includes('cards'));
  assert.ok(ids.includes('wechat'));
  assert.ok(!ids.includes('pdf'));
  assert.equal(docPreviewEntry('pdf')?.label, 'Export PDF');
  assert.equal(docPreviewEntry('share')?.label, 'Share');
  assert.equal(getShareFormat('unknown').id, 'cards');
  registerShareFormat({ id: 'slides-test', label: 'Slides', load: async () => ({}) });
  assert.equal(getShareFormat('slides-test').label, 'Slides');
});

test('preprocessWechatMarkdown strips frontmatter, resolves images/wikilinks, keeps code intact, and handles custom fences', () => {
  const md = [
    '---',
    'title: Demo',
    '---',
    '',
    '# Title',
    '',
    'See [[Design Doc|the spec]] and [[Plain Note]] with ==focus== and `==literal==`.',
    '',
    '![[cover.png|Cover]]',
    '![Local](img/shot.png)',
    '',
    '```embed',
    'https://example.com/article',
    '```',
    '',
    '```mindmap',
    '# Root',
    '```',
    '',
    '```js',
    'const x = "[[keep]]";',
    '```',
  ].join('\n');

  const out = preprocessWechatMarkdown(md, {
    resolveImageSrc: (name) => `/wiki/${name}`,
    resolveMarkdownImageSrc: (url) => `/md/${url}`,
  });

  assert.ok(!out.includes('title: Demo'));
  assert.ok(out.includes('See the spec and Plain Note with <mark>focus</mark> and `==literal==`.'));
  assert.ok(out.includes('![Cover](/wiki/cover.png)'));
  assert.ok(out.includes('![Local](/md/img/shot.png)'));
  assert.ok(out.includes('<section data-hylo-embed="https://example.com/article"></section>'));
  assert.ok(!out.includes('# Root'));
  assert.ok(out.includes('```js\nconst x = "[[keep]]";\n```'));
});

test('buildWechatThemeCss injects dynamic accent hex and uses 17px body with headings capped at 20px', () => {
  const css = buildWechatThemeCss('#e05a2b');
  assert.ok(css.includes('color: #e05a2b;'));
  assert.ok(!css.includes('var(--'));
  assert.ok(!css.includes('oklch('));
  assert.match(css, /#wenyan p \{[^}]*font-size: 17px;/);
  assert.match(css, /#wenyan li \{[^}]*font-size: 17px;/);
  assert.match(css, /#wenyan h1 \{[^}]*font-size: 20px;/);
  assert.match(css, /#wenyan h2 \{[^}]*font-size: 19px;/);
  assert.match(css, /#wenyan h3 \{[^}]*font-size: 18px;/);
});

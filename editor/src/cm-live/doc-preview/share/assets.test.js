import test from 'node:test';
import assert from 'node:assert/strict';
import { collectMarkdownAssets, collectEmbedUrls, suggestPdfFilename } from './assets.js';

test('collectMarkdownAssets resolves markdown and wiki images while skipping code fences and inline code', () => {
  const md = [
    '![diagram](imgs/arch.png "arch")',
    '![[photo.jpg|400]]',
    'Inline `![inline](skip.png)` and `![[skip-wiki.png]]`',
    '```md',
    '![ignored](fake.png)',
    '![[ignored.png]]',
    '```',
    '~~~',
    '![ignored-tilde](fake2.png)',
    '~~~',
  ].join('\n');

  const out = collectMarkdownAssets(md, {
    resolveMarkdownImageSrc: (u) => `http://127.0.0.1:8080/vault/${u}`,
    resolveImageSrc: (t) => `http://127.0.0.1:8080/wiki/${t}`,
  });

  assert.deepEqual(out, {
    'imgs/arch.png': 'http://127.0.0.1:8080/vault/imgs/arch.png',
    'wiki:photo.jpg': 'http://127.0.0.1:8080/wiki/photo.jpg',
  });
});

test('collectEmbedUrls matches exact embed fences and optional bare URL lines', () => {
  const md = [
    '```embed',
    'https://example.com/ok',
    '```',
    '```embedded',
    'https://example.com/wrong',
    '```',
    'https://example.com/bare',
  ].join('\n');
  assert.deepEqual(collectEmbedUrls(md), ['https://example.com/ok']);
  assert.deepEqual(collectEmbedUrls(md, { includeBareUrls: true }), [
    'https://example.com/ok',
    'https://example.com/bare',
  ]);
});

test('suggestPdfFilename prefers frontmatter title then H1 (ignoring code fences) then fallback', () => {
  assert.equal(
    suggestPdfFilename('\uFEFF---\ntitle: "Q4 设计方案 / 终稿"\n---\n# Ignored'),
    'Q4 设计方案 终稿.pdf',
  );
  assert.equal(suggestPdfFilename('# 周报 2026\n\n正文'), '周报 2026.pdf');
  assert.equal(suggestPdfFilename('```sh\n# shell comment\n```\nplain body'), 'document.pdf');
  assert.equal(suggestPdfFilename('plain body'), 'document.pdf');
});

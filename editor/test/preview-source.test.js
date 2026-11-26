import test from 'node:test';
import assert from 'node:assert/strict';
import { EditorState } from '@codemirror/state';
import { wikiMarkdownLanguage } from '../src/cm-live/index.js';
import { cardState } from '../src/cm-live/fence-card/card-field.js';
import { activePreviewTarget, resolvePreviewFence } from '../src/cm-live/fence-card/preview-source.js';

function stateAt(doc, pos, extra = []) {
  return EditorState.create({
    doc,
    selection: { anchor: pos },
    extensions: [wikiMarkdownLanguage(), cardState, ...extra],
  });
}

test('activePreviewTarget resolves mindmap fences when caret is inside and ignores share/embed', () => {
  const doc = 'Intro\n\n```mindmap\n# Root\n- a\n```\n\n```share\n# Card\n```\n\n```embed\nhttps://example.com\n```\n';
  const outside = stateAt(doc, 2);
  assert.equal(activePreviewTarget(outside, cardState), null);

  const inMindmap = stateAt(doc, doc.indexOf('# Root'));
  const mmTarget = activePreviewTarget(inMindmap, cardState);
  assert.equal(mmTarget.kind, 'fence-card');
  assert.equal(mmTarget.id, 'mindmap#0');
  assert.equal(mmTarget.lang, 'mindmap');
  assert.equal(mmTarget.label, 'Mindmap');
  assert.equal(mmTarget.body, '# Root\n- a');

  const inShare = stateAt(doc, doc.indexOf('# Card'));
  assert.equal(activePreviewTarget(inShare, cardState), null);

  const inEmbed = stateAt(doc, doc.indexOf('https://example.com'));
  assert.equal(activePreviewTarget(inEmbed, cardState), null);
});

test('resolvePreviewFence tracks shifted offsets and blocks read-only or source states', () => {
  const doc = 'Intro\n\n```mindmap\n# Root\n- a\n```\n';
  const s1 = stateAt(doc, doc.indexOf('# Root'));
  const target = activePreviewTarget(s1, cardState);
  assert.ok(target);

  // Inserting text above shifts the fence; resolvePreviewFence must find the new range.
  const tr = s1.update({ changes: { from: 0, insert: 'Prepended paragraph\n\n' } });
  const live = resolvePreviewFence(tr.state, cardState, target);
  assert.ok(live);
  assert.equal(live.from, target.from + 'Prepended paragraph\n\n'.length);
  assert.equal(live.body, '# Root\n- a');

  // Read-only (reading view) refuses writeback.
  const ro = stateAt(doc, 0, [EditorState.readOnly.of(true)]);
  assert.equal(resolvePreviewFence(ro, cardState, target), null);

  // Source mode (no cardState field) returns null without throwing.
  const srcMode = EditorState.create({ doc, extensions: [wikiMarkdownLanguage()] });
  assert.equal(resolvePreviewFence(srcMode, cardState, target), null);
});

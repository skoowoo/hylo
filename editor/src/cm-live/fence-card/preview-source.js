// Emits the active previewable fence target while the caret is inside its source,
// and mounts any preview target into a host-owned docked preview container.
import { ViewPlugin } from '@codemirror/view';
import { headInBlock } from '../selection.js';
import { mountCard, returnEditorFocus } from './host.js';
import { cardEntry } from './registry.js';

const UPDATE_DELAY = 180;

export function replaceFenceBody(view, from, to, nextBody) {
  const doc = view.state.doc;
  const open = doc.lineAt(Math.min(from, doc.length));
  const close = doc.lineAt(Math.min(to, doc.length));
  if (close.number <= open.number) return;
  const prefix = (/^[ \t>]*/.exec(open.text) || [''])[0];
  const bodyLines = String(nextBody || '').split('\n').map((l) => (prefix ? prefix + l : l)).join('\n');
  view.dispatch({ changes: { from: open.to, to: close.from, insert: '\n' + bodyLines + '\n' } });
}

export function activePreviewTarget(state, cardState) {
  const field = state.field(cardState, false);
  if (!field) return null;
  const counts = new Map();
  for (const f of field.found) {
    const entry = cardEntry(f.info);
    if (!entry || !entry.preview) continue;
    const langIndex = counts.get(entry.lang) || 0;
    counts.set(entry.lang, langIndex + 1);
    if (headInBlock(state, f.from, f.to)) {
      return {
        kind: 'fence-card',
        id: `${entry.lang}#${langIndex}`,
        lang: entry.lang,
        langIndex,
        label: entry.label,
        info: f.info,
        body: f.body,
        from: f.from,
        to: f.to,
      };
    }
  }
  return null;
}

// Resolves a previously emitted target against the live document so edits made
// elsewhere (shifting offsets) or mode switches (read-only / source) never corrupt text.
export function resolvePreviewFence(state, cardState, target) {
  if (!state || state.readOnly || !cardState || !target || target.kind !== 'fence-card') return null;
  const field = state.field(cardState, false);
  if (!field) return null;
  const sameLang = field.found.filter((f) => {
    const entry = cardEntry(f.info);
    return entry && entry.lang === target.lang;
  });
  const byIdx = sameLang[target.langIndex];
  if (byIdx && byIdx.info === target.info) return byIdx;
  return sameLang.find((f) => f.info === target.info && f.body === target.body) || null;
}

export function cardPreviewSource(cardState, onTarget) {
  if (!onTarget) return [];
  return ViewPlugin.fromClass(class {
    constructor(view) {
      this.timer = null;
      this.last = null;
      this.sync(view);
    }

    update(u) {
      if (u.selectionSet || u.state.field(cardState) !== u.startState.field(cardState)) this.sync(u.view);
    }

    sync(view) {
      const next = activePreviewTarget(view.state, cardState);
      clearTimeout(this.timer);
      this.timer = null;

      if (!next) {
        if (this.last) {
          this.last = null;
          onTarget(null);
        }
        return;
      }

      if (this.last && this.last.id === next.id && this.last.info === next.info) {
        if (this.last.body === next.body && this.last.from === next.from && this.last.to === next.to) return;
        this.timer = setTimeout(() => {
          this.last = next;
          onTarget(next);
        }, UPDATE_DELAY);
        return;
      }

      this.last = next;
      onTarget(next);
    }

    destroy() {
      clearTimeout(this.timer);
      this.timer = null;
      if (this.last) {
        this.last = null;
        onTarget(null);
      }
    }
  });
}

export function mountPreviewTarget(container, target, { view, cardState, onChange } = {}) {
  if (!target || target.kind !== 'fence-card') return null;
  let current = target;
  const card = mountCard(target.info, target.body, {
    mode: 'preview',
    onChange: (nextBody) => {
      if (onChange) {
        onChange(nextBody, current);
        return;
      }
      if (!view) return;
      const live = cardState ? resolvePreviewFence(view.state, cardState, current) : null;
      if (live) replaceFenceBody(view, live.from, live.to, nextBody);
    },
    returnFocus: (el) => (view ? returnEditorFocus(view, el) : false),
  });
  container.replaceChildren(card.el);
  return {
    get id() {
      return current.id;
    },
    get info() {
      return current.info;
    },
    get kind() {
      return current.kind;
    },
    update(next) {
      const prevBody = current.body;
      current = next;
      if (next.body !== prevBody) card.update(next.body);
    },
    destroy() {
      card.destroy();
      container.replaceChildren();
    },
  };
}

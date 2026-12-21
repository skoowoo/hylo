// Registry for document-level preview modes (share, future slides, etc.).
const modes = new Map();

export function registerDocPreview({ id, label, load }) {
  const key = String(id || '').trim().toLowerCase();
  const entry = { id: key, label: label || key, renderer: null };
  let pending = null;
  entry.load = () => (pending = pending || load().then((r) => (entry.renderer = r), (e) => { pending = null; throw e; }));
  modes.set(key, entry);
}

export function docPreviewEntry(id) {
  return modes.get(String(id || '').trim().toLowerCase()) || null;
}

registerDocPreview({ id: 'share', label: 'Share', load: () => import('./share/index.js') });
registerDocPreview({ id: 'pdf', label: 'Export PDF', load: () => import('./share/formats/pdf/index.js') });

export function mountDocPreview(container, target, opts = {}) {
  const entry = docPreviewEntry(target && target.mode);
  if (!entry) return null;

  let current = target;
  let inst = null;
  let alive = true;
  let dock = opts.dock === 'right' ? 'right' : 'bottom';

  const mountWith = (renderer) => {
    if (!alive) return;
    inst = renderer.mount(container, current.markdown || '', {
      dock,
      actionsEl: opts.actionsEl || null,
      resolveImageSrc: opts.resolveImageSrc,
      resolveMarkdownImageSrc: opts.resolveMarkdownImageSrc,
    });
  };

  if (entry.renderer) {
    mountWith(entry.renderer);
  } else {
    container.replaceChildren();
    entry.load().then(mountWith, () => {});
  }

  return {
    get id() {
      return current.id;
    },
    get kind() {
      return 'document';
    },
    get info() {
      return current.mode;
    },
    update(next) {
      const prevMd = current.markdown;
      current = next;
      if (inst && next.markdown !== prevMd) inst.update(next.markdown || '');
    },
    setDock(nextDock) {
      dock = nextDock === 'right' ? 'right' : 'bottom';
      if (inst && inst.setDock) inst.setDock(dock);
    },
    destroy() {
      alive = false;
      if (inst) inst.destroy();
      inst = null;
      container.replaceChildren();
    },
  };
}

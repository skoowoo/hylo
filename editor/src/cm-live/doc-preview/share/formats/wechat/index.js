import { injectStyle } from '../../../../fence-card/fields.js';
import { iconButton } from '../../../../fence-card/shell.js';
import { lineIconNode } from '../../../../../line-icons.js';
import { ensureShareToolbarStyle } from '../../toolbar.js';
import { renderWechatArticle } from './render.js';
import { copyWechatHtml, inlineLocalImagesForWechat } from './clipboard.js';
import { resolveCurrentAccentHex } from './theme.js';

const STYLE_ID = 'hy-share-wechat-style';

const CSS = `
.hy-wx-view{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-wx-stage{
  flex:1;min-height:0;min-width:0;
  overflow:auto;
  padding:14px 16px 24px;
  box-sizing:border-box;
  display:flex;
  justify-content:center;
  align-items:flex-start;
}
.hy-wx-paper{
  width:100%;
  max-width:420px;
  min-height:180px;
  box-sizing:border-box;
  padding:24px 20px 32px;
  background:#ffffff;
  color:#3e3f46;
  border-radius:var(--r-lg,12px);
  box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12));
  -webkit-font-smoothing:antialiased;
}
.hy-wx-empty{
  color:#696b75;
  font:400 13px/1.6 var(--font-ui,system-ui,sans-serif);
  font-style:italic;
}
`;

export function mount(el, markdown, ctx = {}) {
  ensureShareToolbarStyle();
  injectStyle(STYLE_ID, CSS);

  const view = document.createElement('div');
  view.className = 'hy-wx-view';
  const stage = document.createElement('div');
  stage.className = 'hy-wx-stage';
  const paper = document.createElement('div');
  paper.className = 'hy-wx-paper';
  stage.appendChild(paper);
  view.appendChild(stage);
  el.replaceChildren(view);

  let currentMd = String(markdown || '');
  let rendered = null;
  let copying = false;
  let lastAccent = resolveCurrentAccentHex();
  let renderSeq = 0;
  let alive = true;
  let copiedTimer = 0;

  const copyBtn = iconButton('copy', 'Copy for WeChat', (e) => {
    e.stopPropagation();
    if (copyBtn.disabled || !rendered) return;
    const snapshot = rendered;
    copying = true;
    syncCopyButton();
    // Call copyWechatHtml synchronously inside the click handler to preserve WebKit user activation.
    Promise.resolve(copyWechatHtml(snapshot.html, snapshot.prepared)).then((ok) => {
      if (!alive || !ok || rendered !== snapshot) return;
      clearTimeout(copiedTimer);
      copyBtn.replaceChildren(lineIconNode('check'));
      copiedTimer = setTimeout(() => {
        if (alive) copyBtn.replaceChildren(lineIconNode('copy'));
      }, 1500);
    }, () => {}).finally(() => {
      copying = false;
      if (alive) syncCopyButton();
    });
  });

  const syncCopyButton = () => {
    copyBtn.disabled = copying || !rendered || !rendered.html;
  };

  if (ctx.actionsEl) ctx.actionsEl.replaceChildren(copyBtn);

  const render = async (md) => {
    currentMd = String(md || '');
    const seq = ++renderSeq;
    lastAccent = resolveCurrentAccentHex();
    rendered = null;
    syncCopyButton();
    clearTimeout(copiedTimer);
    copyBtn.replaceChildren(lineIconNode('copy'));
    paper.setAttribute('aria-busy', 'true');

    try {
      const res = await renderWechatArticle(currentMd, {
        accentHex: lastAccent,
        resolveImageSrc: ctx.resolveImageSrc,
        resolveMarkdownImageSrc: ctx.resolveMarkdownImageSrc,
      });
      if (!alive || seq !== renderSeq) return;
      rendered = { html: res.html, prepared: null };
      syncCopyButton();
      paper.setAttribute('aria-busy', 'false');
      if (res.isEmpty) {
        paper.innerHTML = '<div class="hy-wx-empty">写下要分享的内容…</div>';
      } else {
        paper.innerHTML = res.html;
        const snapshot = rendered;
        // Pre-inline local images in the background so fallback copy stays synchronous too.
        inlineLocalImagesForWechat(res.html).then((ready) => {
          if (alive && rendered === snapshot) snapshot.prepared = ready;
        }, () => {});
      }
    } catch (_) {
      if (!alive || seq !== renderSeq) return;
      rendered = null;
      syncCopyButton();
      paper.setAttribute('aria-busy', 'false');
      paper.innerHTML = '<div class="hy-wx-empty">渲染失败，请检查 Markdown 内容。</div>';
    }
  };

  // Follow Hylo's live accent changes on <html>.
  const themeMo = new MutationObserver(() => {
    const next = resolveCurrentAccentHex();
    if (next !== lastAccent) render(currentMd);
  });
  themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme', 'data-skin'] });

  render(currentMd);

  return {
    update(nextMd) {
      render(nextMd);
    },
    setDock() {},
    destroy() {
      alive = false;
      ++renderSeq;
      clearTimeout(copiedTimer);
      themeMo.disconnect();
      copyBtn.remove();
    },
  };
}

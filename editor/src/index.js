// Bundled to internal/server/static/editor.js; the host imports only what is exported here.
export { EditorView, keymap } from '@codemirror/view';
export { drawnSelection } from './cm-live/drawn-selection.js';
export { selectionWatch } from './cm-live/selection-watch.js';
export { clickSelection } from './cm-live/click-selection.js';
export { EditorState, EditorSelection, Compartment } from '@codemirror/state';
export { HighlightStyle, syntaxHighlighting, forceParsing } from '@codemirror/language';
export { tags } from '@lezer/highlight';
export { defaultKeymap, history, historyKeymap, undo as cmUndo, redo as cmRedo } from '@codemirror/commands';
export {
  search, openSearchPanel, closeSearchPanel, findNext, findPrevious, replaceNext,
  replaceAll as cmReplaceAll, SearchQuery, setSearchQuery,
} from '@codemirror/search';
export {
  liveDecorations,
  wikiMarkdownLanguage,
  wikiLinksRevalidated,
  frontmatterCollapseField,
  linkClickHandler,
  jumpToHeading,
  listIndentExtension,
  readingExtensions,
  initialCursorOffset,
  selectionFormatMenu,
  formatKeymap,
  tableKeymap,
  fenceAutoClose,
  cjkWordSelection,
  wikiLinkCompletion,
  preloadCodeLanguages,
  agentWritingExtension,
  planAgentInsert,
  planAgentRewrite,
  readAgentDoc,
  agentType,
  stableTextMetrics,
  syncDoc,
  docSynced,
  preloadImageSizes,
  editorScroll,
  focusInPlace,
  mountPreviewTarget,
  replaceFenceBody,
} from './cm-live/index.js';

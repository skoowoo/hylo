// Obsidian ==highlight== → Highlight / HighlightMark syntax nodes.
import { tags } from '@lezer/highlight';
import highlight from '../../../internal/server/view/assets/highlight.js';

const CH_EQ = 61; // '='
const HighlightDelim = { resolve: 'Highlight', mark: 'HighlightMark' };

export const highlightSyntax = {
  defineNodes: [
    { name: 'Highlight' },
    { name: 'HighlightMark', style: tags.processingInstruction },
  ],
  parseInline: [
    {
      name: 'Highlight',
      after: 'Emphasis',
      parse(cx, next, pos) {
        if (next !== CH_EQ) return -1;
        const mark = highlight.delimiter(cx.text, pos - cx.offset);
        return mark ? cx.addDelimiter(HighlightDelim, pos, pos + 2, mark.open, mark.close) : -1;
      },
    },
  ],
};

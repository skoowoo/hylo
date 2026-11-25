(function (root) {
  function delimiter(src, pos) {
    if (src.slice(pos, pos + 2) !== '==' || src[pos - 1] === '=' || src[pos + 2] === '=') return null;
    var backslashes = 0;
    for (var i = pos - 1; i >= 0 && src[i] === '\\'; i--) backslashes++;
    if (backslashes % 2) return null;
    return { open: !!src[pos + 2] && !/\s/.test(src[pos + 2]), close: pos > 0 && !/\s/.test(src[pos - 1]) };
  }

  function codeEnd(src, pos) {
    if (src[pos] !== '`') return null;
    var run = /^`+/.exec(src.slice(pos))[0];
    var end = pos + run.length;
    while ((end = src.indexOf(run, end)) >= 0) {
      if (src[end - 1] !== '`' && src[end + run.length] !== '`') return end + run.length;
      end += run.length;
    }
    return pos + run.length;
  }

  function match(src) {
    var first = delimiter(src, 0);
    if (!first || !first.open) return null;
    var blank = /\n[ \t]*\n/.exec(src);
    var limit = blank ? blank.index : src.length;
    var depth = 1;
    for (var i = 2; i < limit; i++) {
      if (src[i] === '\\') { i++; continue; }
      if (src[i] === '`') {
        i = codeEnd(src, i) - 1;
        continue;
      }
      var mark = delimiter(src, i);
      if (!mark) continue;
      if (mark.close) {
        if (--depth === 0) return { raw: src.slice(0, i + 2), text: src.slice(2, i) };
      } else if (mark.open) depth++;
      i++;
    }
    return null;
  }

  var highlight = { delimiter: delimiter, match: match, codeEnd: codeEnd };
  if (typeof module !== 'undefined' && module.exports) module.exports = highlight;
  else root.__hyloHighlight = highlight;
})(typeof window !== 'undefined' ? window : globalThis);

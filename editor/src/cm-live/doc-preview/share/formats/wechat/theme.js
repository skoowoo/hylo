export const DEFAULT_ACCENT_HEX = '#5e6ad2';

function rgbToHex(r, g, b) {
  const hex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

// Resolves the live Hylo --accent CSS variable into a static #rrggbb hex safe for WeChat HTML.
export function resolveCurrentAccentHex(fallback = DEFAULT_ACCENT_HEX) {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return fallback;
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    if (!raw) return fallback;
    if (/^#[0-9a-f]{6}$/i.test(raw)) return raw.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(raw)) {
      return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toLowerCase();
    }
    const probe = document.createElement('span');
    probe.style.color = raw;
    probe.style.display = 'none';
    document.body.appendChild(probe);
    const computed = getComputedStyle(probe).color;
    probe.remove();
    const m = computed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
    if (m) return rgbToHex(Number(m[1]), Number(m[2]), Number(m[3]));
  } catch (_) {}
  return fallback;
}

export function buildWechatThemeCss(accentHex = DEFAULT_ACCENT_HEX) {
  const accent = /^#[0-9a-f]{6}$/i.test(accentHex) ? accentHex : DEFAULT_ACCENT_HEX;
  return `
#wenyan {
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif;
  font-size: 15px;
  line-height: 1.75;
  letter-spacing: 0.02em;
  color: #3e3f46;
  word-break: break-word;
  padding: 0;
}

#wenyan p {
  margin: 0 0 18px 0;
  line-height: 1.75;
  color: #3e3f46;
  font-size: 15px;
}

#wenyan h1 {
  font-size: 20px;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.01em;
  color: #17181b;
  margin: 28px 0 14px 0;
}

#wenyan h2 {
  font-size: 17px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.008em;
  color: #17181b;
  margin: 26px 0 12px 0;
}

#wenyan h3 {
  font-size: 15.5px;
  font-weight: 600;
  line-height: 1.45;
  color: #17181b;
  margin: 20px 0 8px 0;
}

#wenyan h4 {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  color: #696b75;
  margin: 16px 0 6px 0;
}

#wenyan h5, #wenyan h6 {
  font-size: 14px;
  font-weight: 600;
  line-height: 1.5;
  color: #696b75;
  margin: 14px 0 6px 0;
}

#wenyan strong {
  color: #17181b;
  font-weight: 600;
}

#wenyan em {
  font-style: italic;
  color: #3e3f46;
}

#wenyan del {
  text-decoration: line-through;
  color: #8c8e96;
}

#wenyan mark {
  background-color: rgba(250, 204, 21, 0.28);
  color: inherit;
  padding: 1px 3px;
  border-radius: 3px;
}

#wenyan a {
  color: ${accent};
  text-decoration: none;
  border-bottom: 1px solid ${accent};
  word-break: break-all;
}

#wenyan blockquote {
  margin: 0 0 18px 0;
  padding: 2px 0 2px 14px;
  border-left: 2px solid rgba(128, 128, 128, 0.38);
  background-color: transparent;
  color: #696b75;
}

#wenyan blockquote p {
  margin: 0 0 8px 0;
  color: #696b75;
  font-size: 14.5px;
  line-height: 1.7;
}

#wenyan blockquote p:last-child {
  margin-bottom: 0;
}

#wenyan ul, #wenyan ol {
  margin: 0 0 18px 0;
  padding-left: 22px;
  color: #3e3f46;
  list-style-position: outside;
}

#wenyan ul {
  list-style-type: disc;
}

#wenyan ul ul {
  list-style-type: circle;
  margin-top: 4px;
  margin-bottom: 4px;
}

#wenyan ul ul ul {
  list-style-type: square;
}

#wenyan ol {
  list-style-type: decimal;
}

#wenyan ol ol, #wenyan ul ol, #wenyan ol ul {
  margin-top: 4px;
  margin-bottom: 4px;
}

#wenyan li {
  margin: 5px 0;
  line-height: 1.72;
  color: #3e3f46;
  font-size: 15px;
}

#wenyan li p {
  margin: 0;
}

#wenyan p code, #wenyan li code, #wenyan td code, #wenyan th code, #wenyan blockquote code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 13px;
  color: #17181b;
  background-color: rgba(128, 128, 128, 0.10);
  padding: 2px 5px;
  border-radius: 4px;
}

#wenyan pre {
  margin: 18px 0;
  padding: 14px 16px;
  background-color: rgba(128, 128, 128, 0.08);
  border: 1px solid rgba(128, 128, 128, 0.20);
  border-radius: 6px;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.6;
}

#wenyan pre code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 13px;
  line-height: 1.6;
  color: #17181b;
  background-color: transparent;
  padding: 0;
}

#wenyan table {
  border-collapse: collapse;
  width: 100%;
  margin: 18px 0;
  font-size: 13.5px;
  line-height: 1.55;
}

#wenyan th {
  background-color: rgba(128, 128, 128, 0.09);
  color: #17181b;
  font-weight: 600;
  text-align: left;
  padding: 8px 10px;
  border: 1px solid rgba(128, 128, 128, 0.22);
}

#wenyan td {
  color: #3e3f46;
  padding: 8px 10px;
  border: 1px solid rgba(128, 128, 128, 0.22);
}

#wenyan hr {
  border: none;
  border-top: 1px solid rgba(128, 128, 128, 0.22);
  margin: 28px 0;
}

#wenyan img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 18px auto;
  border-radius: 6px;
  border: 1px solid rgba(128, 128, 128, 0.18);
}

#wenyan figcaption {
  text-align: center;
  font-size: 12px;
  line-height: 1.4;
  color: #696b75;
  margin-top: -10px;
  margin-bottom: 18px;
}

#wenyan .footnote {
  color: ${accent};
  font-size: 12px;
  font-weight: 500;
}

#wenyan #footnotes {
  margin-top: 28px;
  padding-top: 14px;
  border-top: 1px solid rgba(128, 128, 128, 0.22);
}

#wenyan #footnotes p {
  margin: 4px 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: #696b75;
  word-break: break-all;
}

#wenyan .footnote-num {
  color: ${accent};
  margin-right: 4px;
}

#wenyan .footnote-txt {
  color: #696b75;
}
`;
}

// Restrained light syntax palette matching Hylo's clean editorial aesthetic.
export const HYLO_WECHAT_HL_CSS = `
.hljs { color: #17181b; }
.hljs-comment, .hljs-quote { color: #8c8e96; font-style: italic; }
.hljs-keyword, .hljs-selector-tag, .hljs-subst { color: #5e6ad2; font-weight: 500; }
.hljs-number, .hljs-literal, .hljs-variable, .hljs-template-variable, .hljs-tag .hljs-attr { color: #059669; }
.hljs-string, .hljs-doctag { color: #2f6f4f; }
.hljs-title, .hljs-section, .hljs-selector-id { color: #17181b; font-weight: 600; }
.hljs-type, .hljs-class .hljs-title, .hljs-built_in { color: #4c56c8; }
.hljs-tag, .hljs-name, .hljs-attribute { color: #3e3f46; }
.hljs-regexp, .hljs-link { color: #059669; }
.hljs-symbol, .hljs-bullet { color: #5e6ad2; }
.hljs-meta { color: #696b75; }
.hljs-deletion { color: #dc2626; }
.hljs-addition { color: #059669; }
`;

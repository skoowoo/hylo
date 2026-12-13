var l="#5e6ad2";function a(e,o,n){let r=t=>Math.max(0,Math.min(255,Math.round(t))).toString(16).padStart(2,"0");return`#${r(e)}${r(o)}${r(n)}`}function i(e=l){if(typeof document>"u"||typeof getComputedStyle!="function")return e;try{let o=getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();if(!o)return e;if(/^#[0-9a-f]{6}$/i.test(o))return o.toLowerCase();if(/^#[0-9a-f]{3}$/i.test(o))return`#${o[1]}${o[1]}${o[2]}${o[2]}${o[3]}${o[3]}`.toLowerCase();let n=document.createElement("span");n.style.color=o,n.style.display="none",document.body.appendChild(n);let r=getComputedStyle(n).color;n.remove();let t=r.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);if(t)return a(Number(t[1]),Number(t[2]),Number(t[3]))}catch{}return e}function s(e=l){let o=/^#[0-9a-f]{6}$/i.test(e)?e:l;return`
#wenyan {
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Helvetica Neue", Arial, sans-serif;
  font-size: 17px;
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
  font-size: 17px;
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
  font-size: 19px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.008em;
  color: #17181b;
  margin: 26px 0 12px 0;
}

#wenyan h3 {
  font-size: 18px;
  font-weight: 600;
  line-height: 1.45;
  color: #17181b;
  margin: 22px 0 10px 0;
}

#wenyan h4 {
  font-size: 17px;
  font-weight: 600;
  line-height: 1.5;
  color: #696b75;
  margin: 18px 0 8px 0;
}

#wenyan h5, #wenyan h6 {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.5;
  color: #696b75;
  margin: 16px 0 6px 0;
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
  color: ${o};
  text-decoration: none;
  border-bottom: 1px solid ${o};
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
  font-size: 16px;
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
  font-size: 17px;
}

#wenyan li p {
  margin: 0;
}

#wenyan p code, #wenyan li code, #wenyan td code, #wenyan th code, #wenyan blockquote code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 15px;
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
  font-size: 14px;
  line-height: 1.6;
}

#wenyan pre code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
  font-size: 14px;
  line-height: 1.6;
  color: #17181b;
  background-color: transparent;
  padding: 0;
}

#wenyan table {
  border-collapse: collapse;
  width: 100%;
  margin: 18px 0;
  font-size: 15px;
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
  font-size: 13px;
  line-height: 1.4;
  color: #696b75;
  margin-top: -10px;
  margin-bottom: 18px;
}

#wenyan .footnote {
  color: ${o};
  font-size: 13px;
  font-weight: 500;
}

#wenyan #footnotes {
  margin-top: 28px;
  padding-top: 14px;
  border-top: 1px solid rgba(128, 128, 128, 0.22);
}

#wenyan #footnotes p {
  margin: 4px 0;
  font-size: 14px;
  line-height: 1.6;
  color: #696b75;
  word-break: break-all;
}

#wenyan .footnote-num {
  color: ${o};
  margin-right: 4px;
}

#wenyan .footnote-txt {
  color: #696b75;
}
`}var p=`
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
`;export{i as a,s as b,p as c};

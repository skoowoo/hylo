import{a as ye,b as xe}from"./chunk-WBKG3KJC.js";import{a as Oe}from"./chunk-7U5KIKVB.js";import{b as ge}from"./chunk-IAXBPZFX.js";import{c as me}from"./chunk-VTTYYOVD.js";import{d as J,g as X}from"./chunk-MXLFDHZ5.js";import{d as Ne}from"./chunk-FSRPMVAS.js";var G=Ne(Oe(),1);var A={fontSize:17,leading:1.6,markerSize:48,markerLeading:.8,markerMarginBottom:-4,gap:14};var ie=["3:4","1:1","16:9","auto"],be=/^\s*---+\s*$/,qe=/^---[ \t]*$/,ze=/^(?:---|\.\.\.)[ \t]*$/,F=/^https?:\/\/\S+$/i,ve=/^(#{1,4})\s+(.+?)\s*#*\s*$/,Y=/^\s*[-*+]\s+(.*)$/,O=/^\s*(\d+)[.)]\s+(.*)$/,We=/^\[([ xX])\]\s+(.*)$/,j=/^\s*>\s?(.*)$/,Qe=/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/,Xe=/^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/,we=/^\s*(`{3,}|~{3,})\s*([^\s`~]*).*$/,Fe={"3:4":{budget:454,cplBody:23,cplList:21.4,cplQuote:21.6,cplCode:35,h1Cpl:18,h2Cpl:20.8,h3Cpl:22,h4Cpl:24,heroH:188},"1:1":{budget:322,cplBody:23,cplList:21.4,cplQuote:21.6,cplCode:35,h1Cpl:18,h2Cpl:20.8,h3Cpl:22,h4Cpl:24,heroH:152},"16:9":{budget:240,cplBody:33.8,cplList:31.8,cplQuote:32.2,cplCode:52,h1Cpl:27,h2Cpl:30.8,h3Cpl:32.8,h4Cpl:35.5,heroH:122}},Se=10,Ce=128,re=8,Ye=21,I=24.3,je=25.7,Ge=23.1,Ve=22.5,Ze=20.3,ae=18,ne=22,Le=4;function he(r){let t=String(r||"").trim().toLowerCase();return ie.includes(t)?t:"3:4"}function Ke(r){let t=String(r||"").replace(/\r\n?/g,`
`),a=t.split(`
`);if(a.length<2||!qe.test(a[0]))return t;for(let e=1;e<a.length;e++)if(ze.test(a[e]))return a.slice(e+1).join(`
`).replace(/^\n+/,"");return t}function ee(r){let t=r.trim(),a=Qe.exec(t);if(a)return{src:a[2],alt:a[1].trim(),wiki:!1};let e=Xe.exec(t);return e?{src:e[1].trim(),alt:(e[2]||"").trim(),wiki:!0}:null}function $(r){return String(r||"").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,"$1").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(t,a,e)=>e||a)}function Je(r){let t=String(r||"").replace(/\r\n?/g,`
`).split(`
`),a=[],e=0;for(;e<t.length;){let n=t[e];if(!n.trim()){e++;continue}let o=we.exec(n);if(o){let s=o[1],c=(o[2]||"").toLowerCase(),d=new RegExp(`^\\s*${s[0]}{${s.length},}\\s*$`),u=[];for(e++;e<t.length&&!d.test(t[e]);)u.push(t[e]),e++;if(e<t.length&&e++,c==="embed"){let g=u.map(f=>f.trim()).filter(f=>F.test(f));g.length&&a.push({type:"embed",urls:g})}else if(!(c==="mindmap"||c==="choices"||c==="proposal"||c==="receipt"||c==="sources")){let g=u.join(`
`).replace(/\n+$/,"");g.trim()&&a.push({type:"code",lang:c,text:g})}continue}if(be.test(n)){a.push({type:"break"}),e++;continue}if(F.test(n.trim())){let s=[];for(;e<t.length&&F.test(t[e].trim());)s.push(t[e].trim()),e++;a.push({type:"embed",urls:s});continue}if(ee(n)){let s=[];for(;e<t.length;){let c=ee(t[e]);if(!c)break;s.push(c),e++}a.push({type:"media",items:s});continue}let i=ve.exec(n);if(i){a.push({type:"heading",level:i[1].length,text:$(i[2])}),e++;continue}if(j.test(n)){let s=[];for(;e<t.length&&j.test(t[e]);)s.push(j.exec(t[e])[1]),e++;let c=$(s.join(`
`).trim());c&&a.push({type:"blockquote",text:c});continue}if(Y.test(n)){let s=[];for(;e<t.length&&Y.test(t[e]);){let c=Y.exec(t[e])[1],d=We.exec(c);d?s.push({text:$(d[2]),checked:d[1].toLowerCase()==="x"}):s.push({text:$(c),checked:null}),e++}a.push({type:"list",ordered:!1,items:s});continue}if(O.test(n)){let s=[],c=Number(O.exec(n)[1])||1;for(;e<t.length&&O.test(t[e]);)s.push({text:$(O.exec(t[e])[2]),checked:null}),e++;a.push({type:"list",ordered:!0,start:c,items:s});continue}let l=[n];for(e++;e<t.length&&t[e].trim()&&!we.test(t[e])&&!be.test(t[e])&&!F.test(t[e].trim())&&!ee(t[e])&&!ve.test(t[e])&&!j.test(t[e])&&!Y.test(t[e])&&!O.test(t[e]);)l.push(t[e]),e++;let h=$(l.join(`
`));h.trim()&&a.push({type:"paragraph",text:h})}return a}function q(r){return r>=11904&&r<=40959||r>=44032&&r<=55215||r>=63744&&r<=64255||r>=65072&&r<=65135||r>=65280&&r<=65376||r>=126976}var et=new Set([" ","i","l","I","j","!","|",":",";",",",".","'",'"']),tt=new Set(["t","f","r","1","(",")","[","]","-","/"]),rt=new Set(["W","M","m","w","@","%","&","\u2014","\u2013"]);function oe(r){let t=r.codePointAt(0);return q(t)?1:et.has(r)?.32:tt.has(r)?.44:rt.has(r)||t>=65&&t<=90?.76:.61}function Pe(r){return String(r||"").replace(/\*\*|__|==|`|~~/g,"").replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g,"$1").replace(/(?<![A-Za-z0-9])_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/g,"$1")}function at(r){let t=0;for(let a of Pe(r))t+=oe(a);return t}function nt(r){let t=[],a=[...Pe(r)],e=0;for(;e<a.length;){let n=a[e];if(q(n.codePointAt(0))){t.push({text:n,w:1,space:!1,cjk:!0}),e++;continue}if(/\s/.test(n)){let l="",h=0;for(;e<a.length&&/\s/.test(a[e]);)l+=a[e],h+=oe(" "),e++;t.push({text:l,w:h,space:!0,cjk:!1});continue}let o="",i=0;for(;e<a.length&&!/\s/.test(a[e])&&!q(a[e].codePointAt(0));)o+=a[e],i+=oe(a[e]),e++;t.push({text:o,w:i,space:!1,cjk:!1})}return t}function R(r,t){let a=0;for(let e of String(r||"").split(`
`)){let n=nt(e);if(!n.length){a+=1;continue}let o=1,i=0;for(let l of n)if(!(l.space&&i===0)){if(i>0&&i+l.w>t){if(l.space){i=0;continue}o+=1,i=0}if(l.w>t){let h=Math.floor(l.w/t),s=l.w-h*t;o+=h,i=s}else i+=l.w}a+=o}return a}function Ee(r,t,{atTop:a=!1,hasMore:e=!1}={}){if(r.type==="embed")return r.urls.length*Ce+Math.max(0,r.urls.length-1)*re;if(r.type==="media"){let n=Math.min(r.items.length,4),i=n===1&&!!r.items[0].alt?Ye:0;return n===1?(a&&e?t.heroH:182)+i:n===2?168:n===3?213:201}if(r.type==="heading"){let n=r.level===1?t.h1Cpl:r.level===2?t.h2Cpl:r.level===3?t.h3Cpl:t.h4Cpl,o=r.level===1?je:r.level===2?Ge:r.level===3?Ve:Ze;return R(r.text,n)*o}if(r.type==="blockquote")return R(r.text,t.cplQuote)*(t.quoteLineHeight||I)+(t.quotePadding??6);if(r.type==="code")return R(r.text,t.cplCode)*ae+ne;if(r.type==="list"){let n=0;for(let o=0;o<r.items.length;o++)o>0&&(n+=Le),n+=R(r.items[o].text,t.cplList)*I;return n}return R(r.text,t.cplBody)*I}function te(r){let t="";for(let a of r){if(!a)continue;if(!t){t=a;continue}let e=[...t].at(-1),n=[...a][0],o=e&&n&&!q(e.codePointAt(0))&&!q(n.codePointAt(0))&&!/\s/.test(e)&&!/\s/.test(n);t+=(o?" ":"")+a}return t}var ot=new Set(["\u3002","\uFF01","\uFF1F","\uFF1B"]),st=new Set([".","!","?",";"]),ke=new Set(["\u201D",'"',"\u2019","'","\uFF09",")","]","\u300D","\u300F"]);function it(r){let t=[];for(let a of String(r||"").split(`
`)){let e=a.trim();if(!e)continue;let n=0;for(let i=0;i<e.length;i++){let l=e[i],h=ot.has(l),s=st.has(l)&&(i+1===e.length||/\s/.test(e[i+1])||ke.has(e[i+1]))&&!(l==="."&&/\d/.test(e[i-1]||"")&&/\d/.test(e[i+1]||""));if(!h&&!s)continue;let c=i+1;for(;c<e.length&&ke.has(e[c]);)c++;let d=e.slice(n,c).trim();d&&t.push(d),n=c,i=c-1}let o=e.slice(n).trim();o&&t.push(o)}return t.length?t:[String(r||"").trim()]}function ht(r,t,a){let e=String(r||"").trim(),n=e.match(/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]|[^\s\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]+|\s+/g)||[e],o="",i=0;for(let l=0;l<n.length;l++){let h=o+n[l];if(R(h.trim(),a)<=t)o=h,i=l+1;else break}return i>0&&i<n.length?[o.trim(),n.slice(i).join("").trim()]:[e,""]}function _e(r,t,a,e=I){let n=Math.max(1,Math.floor(t/e)),o=it(r),i=[],l=0;for(;l<o.length;){let h=te([...i,o[l]]);if(R(h,a)<=n)i.push(o[l]),l++;else break}return i.length>0&&l<o.length?[te(i),te(o.slice(l))]:i.length===0?ht(r,n,a):[r,""]}function lt(r,t){let a=[],e=[],n=0,o=()=>{e.length&&(a.push(e),e=[],n=0)},i=()=>e.length?Se:0,l=r.slice();for(let h=0;h<l.length;h++){let s=l[h],c=h+1<l.length,d=Ee(s,t,{atTop:e.length===0,hasMore:c}),u=i();if(s.type==="heading"&&e.length>0&&c){let g=l[h+1],f=Math.min(Ee(g,t),I*1.5);if(n+u+d+Se+f>t.budget){o(),h--;continue}}if(n+u+d<=t.budget){e.push(s),n+=u+d;continue}if(s.type==="embed"&&s.urls.length>1){let g=t.budget-n-u,f=Math.floor((g+re)/(Ce+re));if(f>0&&f<s.urls.length){e.push({type:"embed",urls:s.urls.slice(0,f)}),o(),l.splice(h+1,0,{type:"embed",urls:s.urls.slice(f)});continue}}if(s.type==="code"){let g=t.budget-n-u,f=s.text.split(`
`);if(f.length>1&&g>=ne+ae*2){let y=0,C=ne;for(let b=0;b<f.length;b++){let B=R(f[b],t.cplCode)*ae;if(C+B<=g)C+=B,y++;else break}if(y>0&&y<f.length){e.push({type:"code",lang:s.lang,text:f.slice(0,y).join(`
`)}),o(),l.splice(h+1,0,{type:"code",lang:s.lang,text:f.slice(y).join(`
`)});continue}}}if(s.type==="list"&&s.items.length>1){let g=t.budget-n-u,f=0,y=0;for(let C=0;C<s.items.length;C++){let b=R(s.items[C].text,t.cplList)*I+(C>0?Le:0);if(y+b<=g)y+=b,f++;else break}if(f>0&&f<s.items.length){e.push({type:"list",ordered:s.ordered,start:s.start,items:s.items.slice(0,f)}),o(),l.splice(h+1,0,{type:"list",ordered:s.ordered,start:s.ordered?(s.start||1)+f:void 0,items:s.items.slice(f)});continue}}if(s.type==="paragraph"||s.type==="blockquote"){let g=s.type==="blockquote",f=g?t.cplQuote:t.cplBody,y=g&&t.quoteLineHeight||I,C=g?t.quotePadding??6:0,b=t.budget-n-u-C;if(b>=y*2){let[D,N]=_e(s.text,b,f,y);if(D&&N){e.push({type:s.type,text:D}),o(),l.splice(h+1,0,{type:s.type,text:N});continue}}if(e.length>0){o(),h--;continue}let[B,H]=_e(s.text,t.budget-C,f,y);if(B&&H){e.push({type:s.type,text:B}),o(),l.splice(h+1,0,{type:s.type,text:H});continue}}if(e.length>0){o(),h--;continue}e.push(s),n+=d}return o(),a}function ct(r){return r.length?r.length===1&&r[0].type==="blockquote"?"quote":r.length<=2&&r[0].type==="heading"&&r[0].level===1&&r.every(a=>a.type==="heading"||a.type==="paragraph")&&r.reduce((a,e)=>a+at(e.text),0)<=60?"cover":"auto":"auto"}function Te(r,{ratio:t="3:4"}={}){let a=he(t),e=Ke(r),n=Je(e),o=[],i=[];for(let c of n)c.type==="break"?(i.length&&o.push(i),i=[]):i.push(c);i.length&&o.push(i);let l=Fe[a],h=[];o.forEach((c,d)=>{let u=ct(c),g=A,f=l&&u==="quote"?{...l,budget:l.budget-(g.markerSize*g.markerLeading+g.markerMarginBottom+g.gap),cplQuote:l.cplBody*15/g.fontSize,quoteLineHeight:g.fontSize*g.leading,quotePadding:0}:l;if(!l)h.push({blocks:c,section:d,layout:u});else for(let y of lt(c,f))h.push({blocks:y,section:d,layout:u})});let s=h.length?h:[{blocks:[],section:0,layout:"auto"}];return{ratio:a,slides:s}}function U(r){let t=[],a=String(r||""),e=o=>{o&&(t.at(-1)?.type==="text"?t.at(-1).text+=o:t.push({type:"text",text:o}))},n=0;for(let o=0;o<a.length;o++){if(a[o]==="\\"){/[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]/.test(a[o+1]||"")&&(e(a.slice(n,o)+a[o+1]),n=o+2),o++;continue}if(a[o]==="`"){let d=G.default.codeEnd(a,o),u=0;for(;a[o+u]==="`";)u++;if(d-o>u*2&&a.slice(d-u,d)==="`".repeat(u)){e(a.slice(n,o));let f=a.slice(o+u,d-u);f.length>=2&&f.startsWith(" ")&&f.endsWith(" ")&&f.trim()&&(f=f.slice(1,-1)),t.push({type:"code",text:f})}else e(a.slice(n,d));n=d,o=d-1;continue}let i=a.slice(o),l=/^(?:\*\*([^*]+)\*\*|__([^_]+)__)/.exec(i),h=!l&&/^~~([^~]+)~~/.exec(i),s=!l&&!h&&G.default.delimiter(a,o)?.open&&G.default.match(i),c=null;if(!l&&!h&&!s){if(a[o]==="*"&&a[o+1]!=="*")c=/^\*([^\s*](?:[^*]*[^\s*])?)\*/.exec(i);else if(a[o]==="_"&&a[o+1]!=="_"&&!/[A-Za-z0-9]/.test(a[o-1]||"")){let d=/^_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/.exec(i);d&&(c=d)}}!l&&!h&&!s&&!c||(e(a.slice(n,o)),l?(t.push({type:"strong",children:U(l[1]??l[2])}),o+=l[0].length-1):h?(t.push({type:"del",children:U(h[1])}),o+=h[0].length-1):s?(t.push({type:"mark",children:U(s.text)}),o+=s.raw.length-1):(t.push({type:"em",children:U(c[1])}),o+=c[0].length-1),n=o+1)}return e(a.slice(n)),t}var z=new Map,dt=new Set;function le({id:r,label:t,scheme:a="light",css:e="",decorate:n=null}){let o=String(r||"").trim().toLowerCase();if(!o)throw new Error("share theme requires an id");let i={id:o,label:t||o,scheme:a,css:e,decorate:n};z.set(o,i),typeof document<"u"&&e&&Be(i);for(let l of dt)l(i);return i}function W(r){let t=String(r||"light").trim().toLowerCase();return z.get(t)||z.get("light")}function ce(){return[...z.values()]}function Be(r){r.css&&X(`hy-share-theme-${r.id}`,r.css)}function Ae(){if(!(typeof document>"u"))for(let r of z.values())Be(r)}le({id:"light",label:"Light",scheme:"light",css:`
.hy-share-canvas[data-theme="light"]{
  --share-frame-bg:#ffffff;
  --share-frame-pad:0px;
  --share-bg:#ffffff;
  --share-surface-soft:oklch(0.9617 0.003 var(--neutral-h,275.2));
  --share-fg:oklch(0.2092 0.0061 var(--neutral-h,275.2));
  --share-body:oklch(0.3694 0.008 var(--neutral-h,275.2));
  --share-muted:oklch(0.5295 0.008 var(--neutral-h,275.2));
  --share-line:oklch(0.2092 0.0061 var(--neutral-h,275.2) / 0.11);
  --share-accent:var(--accent,#5e6ad2);
  --share-mark-bg:rgba(250,204,21,0.34);
  --share-border:1px solid oklch(0.2092 0.0061 var(--neutral-h,275.2) / 0.09);
  --share-radius:0px;
  --share-shadow:none;
}
:root[data-theme="light"] .hy-share-canvas[data-theme="light"]{
  --share-mark-bg:var(--highlight-bg);
}`});le({id:"dark",label:"Dark",scheme:"dark",css:`
.hy-share-canvas[data-theme="dark"]{
  --share-frame-bg:oklch(0.2146 0.004 var(--neutral-h,275.2));
  --share-frame-pad:0px;
  --share-bg:oklch(0.2146 0.004 var(--neutral-h,275.2));
  --share-surface-soft:oklch(0.265 0.004 var(--neutral-h,275.2));
  --share-fg:oklch(0.965 0.004 var(--neutral-h,275.2));
  --share-body:oklch(0.888 0.004 var(--neutral-h,275.2));
  --share-muted:oklch(0.68 0.004 var(--neutral-h,275.2));
  --share-line:oklch(0.965 0.004 var(--neutral-h,275.2) / 0.12);
  --share-accent:#7b86e8;
  --share-mark-bg:rgba(250,204,21,0.24);
  --share-border:1px solid oklch(0.965 0.004 var(--neutral-h,275.2) / 0.10);
  --share-radius:0px;
  --share-shadow:none;
}
:root[data-theme="dark"] .hy-share-canvas[data-theme="dark"]{
  --share-mark-bg:var(--highlight-bg);
  --share-accent:var(--accent-text);
}`});typeof globalThis<"u"&&(globalThis.__hyloShareThemes={register:le,get:W,list:ce});var Re=["box-sizing","display","position","top","right","bottom","left","flex","flex-direction","flex-wrap","align-items","align-self","justify-content","gap","row-gap","column-gap","grid-template-columns","grid-template-rows","grid-column","grid-row","width","min-width","max-width","height","min-height","max-height","margin-top","margin-right","margin-bottom","margin-left","padding-top","padding-right","padding-bottom","padding-left","border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-top-left-radius","border-top-right-radius","border-bottom-right-radius","border-bottom-left-radius","background-color","background-image","background-size","background-position","background-repeat","box-shadow","opacity","overflow","overflow-x","overflow-y","color","font-family","font-size","font-weight","font-style","line-height","letter-spacing","text-align","text-decoration","text-transform","white-space","word-break","overflow-wrap","list-style-type","list-style-position","vertical-align","-webkit-line-clamp","-webkit-box-orient"];function ft(r,t){let a=[r,...r.querySelectorAll("*")],e=[t,...t.querySelectorAll("*")];for(let n=0;n<a.length&&n<e.length;n++){let o=a[n],i=e[n];if(i.nodeType!==1)continue;let l=getComputedStyle(o),h="";for(let c of Re){let d=l.getPropertyValue(c);d&&(h+=`${c}:${d};`)}i.style.cssText=h;let s=getComputedStyle(o,"::before");if(s&&s.content&&s.content!=="none"&&s.content!=="normal"){let c=s.content.replace(/^["']|["']$/g,"");if(c){let d=document.createElement("span");d.textContent=c;let u="";for(let g of Re){let f=s.getPropertyValue(g);f&&(u+=`${g}:${f};`)}d.style.cssText=u,i.prepend(d)}}}}function de(r){return new Promise((t,a)=>{let e=new Image;e.onload=()=>e.decode?e.decode().then(()=>t(e),()=>t(e)):t(e),e.onerror=()=>a(new Error("image load failed")),e.src=r})}async function pt(r){if(!r)return null;if(r.startsWith("data:"))return de(r);let t=r;try{let n=new URL(r,location.href);n.origin!==location.origin&&(n.protocol==="http:"||n.protocol==="https:")&&(t=`/api/embeds/image?url=${encodeURIComponent(n.href)}`)}catch{return null}let a=await fetch(t);if(!a.ok)return null;let e=URL.createObjectURL(await a.blob());try{return await de(e)}finally{URL.revokeObjectURL(e)}}function ut(r,t,a,e,n,o){let i=Math.min(o,e/2,n/2);if(r.beginPath(),i<=0){r.rect(t,a,e,n);return}r.moveTo(t+i,a),r.arcTo(t+e,a,t+e,a+n,i),r.arcTo(t+e,a+n,t,a+n,i),r.arcTo(t,a+n,t,a,i),r.arcTo(t,a,t+e,a,i),r.closePath()}function mt(r,t,a,e,n,o,i,l){let h=t.naturalWidth||t.width,s=t.naturalHeight||t.height;if(!(!h||!s||!n||!o)){if(r.save(),ut(r,a,e,n,o,l),r.clip(),i==="cover"){let c=Math.max(n/h,o/s),d=h*c,u=s*c;r.drawImage(t,a+(n-d)/2,e+(o-u)/2,d,u)}else if(i==="contain"){let c=Math.min(n/h,o/s),d=h*c,u=s*c;r.drawImage(t,a+(n-d)/2,e+(o-u)/2,d,u)}else r.drawImage(t,a,e,n,o);r.restore()}}async function gt(r,t,a,e){let o=[...r.querySelectorAll("img")].map(async i=>{let l=i.getBoundingClientRect();if(l.width<=0||l.height<=0)return null;let h=getComputedStyle(i);if(h.display==="none"||h.visibility==="hidden")return null;let s=i.currentSrc||i.getAttribute("src")||i.src;try{let c=await pt(s);return c?{bitmap:c,x:(l.left-t.left)/a,y:(l.top-t.top)/e,w:l.width/a,h:l.height/e,fit:h.objectFit||"fill",radius:parseFloat(h.borderTopLeftRadius)||0}:null}catch{return null}});return(await Promise.all(o)).filter(Boolean)}function yt(r=new Date,t=0,a=1){let e=o=>String(o).padStart(2,"0"),n=[r.getFullYear(),e(r.getMonth()+1),e(r.getDate()),"-",e(r.getHours()),e(r.getMinutes()),e(r.getSeconds())].join("");return a>1?`hylo-share-${n}-${e(t+1)}.png`:`hylo-share-${n}.png`}async function xt(r,t=3){let a=r.getBoundingClientRect(),e=Math.max(1,Math.round(r.offsetWidth||a.width)),n=Math.max(1,Math.round(r.offsetHeight||a.height)),o=a.width>0?a.width/e:1,i=a.height>0?a.height/n:1,l=gt(r,a,o,i),h=r.cloneNode(!0);ft(r,h);for(let y of h.querySelectorAll(".hy-share-overflow"))y.remove();for(let y of h.querySelectorAll("img"))y.removeAttribute("src"),y.style.visibility="hidden";h.style.transform="none",h.style.width=`${e}px`,h.style.height=`${n}px`,h.style.maxWidth="none",h.style.margin="0",h.style.border="none",h.style.borderRadius="0",h.style.boxShadow="none",h.setAttribute("xmlns","http://www.w3.org/1999/xhtml");let s=new XMLSerializer().serializeToString(h),c=`<svg xmlns="http://www.w3.org/2000/svg" width="${e}" height="${n}" viewBox="0 0 ${e} ${n}"><foreignObject width="100%" height="100%">${s}</foreignObject></svg>`,[d,u]=await Promise.all([de(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(c)}`),l]),g=document.createElement("canvas");g.width=e*t,g.height=n*t;let f=g.getContext("2d");f.scale(t,t),f.drawImage(d,0,0,e,n);for(let y of u)mt(f,y.bitmap,y.x,y.y,y.w,y.h,y.fit,y.radius);return new Promise((y,C)=>{g.toBlob(b=>b?y(b):C(new Error("png encode failed")),"image/png")})}function fe(){return typeof window<"u"&&!!(window.hyloDesktop&&typeof window.hyloDesktop.saveToDownloads=="function")}async function Me(r){if(!fe())throw new Error("desktop save unavailable");let t=Array.isArray(r)?r:[r],a=new Date,e=[];for(let n=0;n<t.length;n++){let o=await xt(t[n]),i=yt(a,n,t.length),l=Array.from(new Uint8Array(await o.arrayBuffer()));await window.hyloDesktop.saveToDownloads(i,l),e.push(i)}return e}var Ie="data:image/png;base64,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";var vt="hy-share-doc-style",$e="hylo.share.prefs.v1",wt=`
.hy-share-view{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-share-controls{
  display:inline-flex;align-items:center;gap:2px;
}
.hy-share-stage{
  flex:1;min-height:0;min-width:0;
  position:relative;
  overflow:auto;
  padding:10px 16px 18px;
  box-sizing:border-box;
  display:flex;
  justify-content:flex-start;
  align-items:flex-start;
}
.hy-share-track{
  display:flex;
  justify-content:center;
  align-items:flex-start;
  gap:14px;
}
.hy-share-view[data-dock="bottom"] .hy-share-track{
  flex-direction:row;
  flex-wrap:nowrap;
  align-items:flex-start;
  margin:auto;
  padding:2px 2px 6px;
}
.hy-share-view[data-dock="right"] .hy-share-track{
  flex-direction:column;
  align-items:center;
  width:100%;
  margin:0 auto;
  gap:16px;
  padding-bottom:12px;
}
.hy-share-slot{
  position:relative;
  flex:none;
  overflow:hidden;
  contain:layout style;
  border-radius:var(--r-lg,12px);
  box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12));
}
.hy-share-canvas{
  --share-frame-bg:#ffffff;
  --share-frame-pad:0px;
  --share-bg:#ffffff;
  --share-surface-soft:#f2f2f4;
  --share-fg:#17181b;
  --share-body:#3e3f46;
  --share-muted:#696b75;
  --share-line:rgba(23,24,27,0.11);
  --share-accent:var(--accent,#5e6ad2);
  --share-mark-bg:rgba(250,204,21,0.34);
  --share-border:1px solid rgba(23,24,27,0.09);
  --share-radius:0px;
  --share-shadow:none;
  --share-pad:22px;
  --share-font-body:var(--font-ui,"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif);
  --share-font-heading:var(--share-font-body);
  --share-font-meta:var(--share-font-body);
  --share-size:${15}px;
  --share-leading:1.62;
  --bg:var(--share-bg);
  --fg:var(--share-fg);
  --muted:var(--share-muted);
  --surface-soft:var(--share-surface-soft);
  --prose-body:var(--share-body);
  --line-hair:var(--share-line);
  --btn-bg:color-mix(in srgb,var(--share-fg) 6%,transparent);
  --btn-bg-hov:color-mix(in srgb,var(--share-fg) 10%,transparent);
  position:relative;
  width:396px;
  overflow:hidden;
  background:var(--share-frame-bg);
  color:var(--share-body);
  font:400 var(--share-size)/var(--share-leading) var(--share-font-body);
  box-sizing:border-box;
  transform-origin:top left;
  -webkit-font-smoothing:antialiased;
}
.hy-share-canvas[data-ratio="3:4"]{aspect-ratio:3/4}
.hy-share-canvas[data-ratio="1:1"]{aspect-ratio:1/1}
.hy-share-canvas[data-ratio="16:9"]{width:560px;aspect-ratio:16/9}
.hy-share-canvas[data-ratio="auto"]{aspect-ratio:auto;min-height:140px}
.hy-share-frame{
  width:100%;height:100%;box-sizing:border-box;
  padding:var(--share-frame-pad);
  background:var(--share-frame-bg);
  display:flex;flex-direction:column;
}
.hy-share-surface{
  flex:1;min-height:0;
  display:flex;flex-direction:column;
  box-sizing:border-box;
  background:var(--share-bg);
  border-radius:var(--share-radius);
  box-shadow:var(--share-shadow);
  overflow:hidden;
}
.hy-share-body{
  flex:1;min-height:0;
  box-sizing:border-box;
  padding:var(--share-pad) var(--share-pad) 0;
  display:flex;flex-direction:column;
  gap:10px;
  color:var(--share-body);
  word-break:break-word;
  overflow:hidden;
}
.hy-share-body>*{flex-shrink:0}
.hy-share-canvas[data-layout="cover"] .hy-share-body{
  justify-content:center;
  gap:12px;
}
.hy-share-canvas[data-layout="cover"] .hy-share-h1{
  font-size:24px;
  line-height:1.3;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body{
  justify-content:center;
  gap:${A.gap}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body::before{
  content:"\u201C";
  display:block;
  font-family:Georgia,"Songti SC",serif;
  font-size:${A.markerSize}px;
  line-height:${A.markerLeading};
  color:var(--share-accent);
  opacity:0.45;
  margin-bottom:${A.markerMarginBottom}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-quote{
  border-left:none;
  padding:0;
  color:var(--share-fg);
  font-size:${A.fontSize}px;
  line-height:${A.leading};
}
.hy-share-foot{
  flex:none;
  margin-top:auto;
  padding:8px var(--share-pad) 14px;
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:8px;
  font-family:var(--share-font-meta);
  font-size:11px;
  line-height:1.2;
  color:var(--share-muted);
}
.hy-share-page{
  margin-left:auto;
  font-size:10.5px;
  font-variant-numeric:tabular-nums;
  opacity:.72;
  white-space:nowrap;
}
.hy-share-brand{
  display:inline-flex;
  align-items:center;
  gap:4px;
}
.hy-share-brand-logo{
  width:16px;
  height:16px;
  margin-left:-1.5px;
  display:block;
  flex:none;
  object-fit:contain;
}
.hy-share-brand-name{
  font-size:10px;
  font-weight:400;
  letter-spacing:.16em;
  line-height:1;
  white-space:nowrap;
  opacity:.65;
}
.hy-share-body p{margin:0}
.hy-share-body strong{color:var(--share-fg);font-weight:600}
.hy-share-body em{font-style:italic}
.hy-share-body del{text-decoration:line-through;opacity:.68}
.hy-share-body mark{background:var(--share-mark-bg);color:inherit;padding:0.05em 0;border-radius:var(--r-xs,4px)}
.hy-share-body code{
  font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);
  font-size:0.86em;
  background:var(--share-surface-soft);
  padding:0.08em 0.35em;
  border-radius:var(--r-xs,4px);
}
.hy-share-h1,.hy-share-h2,.hy-share-h3,.hy-share-h4{
  margin:0;
  font-family:var(--share-font-heading);
  color:var(--share-fg);
  font-weight:600;
  letter-spacing:-0.015em;
}
.hy-share-h1{font-size:19px;line-height:1.35}
.hy-share-h2{font-size:16.5px;line-height:1.4}
.hy-share-h3{font-size:15.5px;line-height:1.45}
.hy-share-h4{font-size:14px;line-height:1.45;color:var(--share-muted)}
.hy-share-quote{
  margin:0;
  padding:2px 0 2px 12px;
  border-left:2.5px solid var(--share-accent);
  color:var(--share-muted);
}
.hy-share-code{
  margin:0;
  padding:10px 12px;
  border-radius:var(--r-md,8px);
  background:var(--share-surface-soft);
  border:var(--share-border);
  overflow:hidden;
  font-family:var(--font-mono,ui-monospace,SFMono-Regular,Menlo,monospace);
  font-size:12px;
  line-height:1.5;
  color:var(--share-fg);
  white-space:pre-wrap;
  word-break:break-word;
}
.hy-share-code code{background:transparent;padding:0;font-size:inherit}
.hy-share-body ul,.hy-share-body ol{margin:0;display:flex;flex-direction:column;gap:4px;list-style-position:outside}
.hy-share-body ul{list-style-type:disc;padding-left:1.35em}
.hy-share-body ol{list-style-type:decimal;padding-left:1.5em}
.hy-share-body ul.hy-share-tasks{list-style-type:none;padding-left:0}
.hy-share-body li{margin:0}
.hy-share-body li::marker{color:var(--share-muted)}
.hy-share-task-box{display:inline-block;margin-right:6px;color:var(--share-muted)}
.hy-share-task-done{opacity:.72;text-decoration:line-through}
.hy-share-embed{width:100%;min-width:0}
.hy-share-embed .hy-embed{border-radius:var(--r-md,10px)}
.hy-share-embed a.hy-embed,.hy-share-embed a.hy-embed:hover{color:var(--share-fg);text-decoration:none}
.hy-share-media{margin:0;display:flex;flex-direction:column;gap:6px;min-height:0}
.hy-share-media-frame{width:100%;display:block;overflow:hidden}
.hy-share-img{
  display:block;width:100%;height:100%;
  object-fit:cover;
  background:var(--share-surface-soft);
  border-radius:var(--r-xs,4px);
  border:var(--bd-w,1px) solid var(--share-line);
  box-sizing:border-box;
}
.hy-share-caption{
  font-family:var(--share-font-meta);
  font-size:11px;line-height:1.35;
  color:var(--share-muted);
}
.hy-share-media--hero{
  margin:calc(-1 * var(--share-pad)) calc(-1 * var(--share-pad)) 2px;
}
.hy-share-media--hero .hy-share-media-frame{height:208px}
.hy-share-canvas[data-ratio="1:1"] .hy-share-media--hero .hy-share-media-frame{height:172px}
.hy-share-canvas[data-ratio="16:9"] .hy-share-media--hero .hy-share-media-frame{height:142px}
.hy-share-media--hero .hy-share-img{
  border-radius:0;
  border:none;
  border-bottom:var(--bd-w,1px) solid var(--share-line);
}
.hy-share-media--hero .hy-share-caption{padding:0 var(--share-pad)}
.hy-share-media--gallery{flex:1 1 auto;min-height:180px}
.hy-share-media--gallery .hy-share-media-frame{flex:1;min-height:0;height:100%}
.hy-share-media--inline .hy-share-media-frame{height:182px}
.hy-share-media--grid .hy-share-media-frame{
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:5px;
}
.hy-share-media--grid[data-count="2"] .hy-share-media-frame{height:168px}
.hy-share-media--grid[data-count="3"] .hy-share-media-frame{grid-template-rows:116px 92px}
.hy-share-media--grid[data-count="3"] .hy-share-img:first-child{grid-column:1 / -1}
.hy-share-media--grid[data-count="4"] .hy-share-media-frame{grid-template-rows:98px 98px}
.hy-share-media--gallery.hy-share-media--grid .hy-share-media-frame{height:100%;grid-template-rows:1fr}
.hy-share-media--gallery.hy-share-media--grid[data-count="3"] .hy-share-media-frame{grid-template-rows:1.25fr 1fr}
.hy-share-media--gallery.hy-share-media--grid[data-count="4"] .hy-share-media-frame{grid-template-rows:1fr 1fr}
.hy-share-empty{color:var(--share-muted);font-size:13px;font-style:italic}
.hy-share-overflow{
  position:absolute;left:0;right:0;bottom:0;
  padding:6px var(--space-sm,12px);
  background:linear-gradient(transparent,color-mix(in srgb,var(--s-err,#dc2626) 88%,transparent) 45%);
  color:#fff;
  font:var(--fw-medium,500) var(--text-2xs,.6875rem)/1.2 var(--font-ui,system-ui,sans-serif);
  text-align:center;
  pointer-events:none;
}
.hy-share-overflow[hidden]{display:none}
`;function St(){try{let r=JSON.parse(localStorage.getItem($e)||"null");if(r&&typeof r=="object")return{theme:W(r.theme).id,ratio:he(r.ratio)}}catch{}return{theme:"light",ratio:"3:4"}}function Et(r){try{localStorage.setItem($e,JSON.stringify({theme:r.theme,ratio:r.ratio}))}catch{}}function kt(){let r=document.createElement("span");r.className="hy-share-brand";let t=document.createElement("img");t.src=Ie,t.alt="",t.setAttribute("aria-hidden","true"),t.className="hy-share-brand-logo";let a=document.createElement("span");return a.className="hy-share-brand-name",a.textContent="HYLO",r.append(t,a),r}function _t(r,t){let a=String(r||"").trim();if(!a)return"";if(t)return`/api/images/serve?name=${encodeURIComponent(a)}`;if(/^[a-z][a-z0-9+.-]*:/i.test(a)||a.startsWith("//")||a.startsWith("/api/"))return a;let n=a.replace(/[?#].*$/,"").split("/").filter(i=>i&&i!=="."&&i!==".."),o=n.pop();return o?n.length?`/api/images/at?dir=${encodeURIComponent("/"+n.join("/"))}&name=${encodeURIComponent(o)}`:`/api/images/serve?name=${encodeURIComponent(o)}`:a}function Ct(r,t,a){let n=r.blocks[t].items.length,o=r.blocks.filter((c,d)=>d!==t),i=o.some(c=>c.type==="embed"),l=o.some(c=>c.type==="list"),h=o.reduce((c,d)=>c+(d.text?d.text.length:0),0),s=a!=="auto"&&!i&&!l&&o.length<=1&&h<=60;return n>1?s?"gallery-grid":"grid":s?"gallery":t===0&&o.length>0&&r.layout!=="cover"?"hero":"inline"}function Lt(r,t,a,e,n){let i=r.blocks[t].items.slice(0,4),l=Ct(r,t,a),h=document.createElement("figure");h.className="hy-share-media",l==="hero"?h.classList.add("hy-share-media--hero"):l==="gallery"?h.classList.add("hy-share-media--gallery"):l==="grid"?h.classList.add("hy-share-media--grid"):l==="gallery-grid"?h.classList.add("hy-share-media--gallery","hy-share-media--grid"):h.classList.add("hy-share-media--inline"),h.dataset.count=String(i.length);let s=document.createElement("div");s.className="hy-share-media-frame";for(let c of i){let d=document.createElement("img");d.className="hy-share-img",d.src=e(c.src,c.wiki),d.alt=c.alt||"",d.addEventListener("load",n,{once:!0}),s.appendChild(d)}if(h.appendChild(s),i.length===1&&i[0].alt){let c=document.createElement("figcaption");c.className="hy-share-caption",c.textContent=i[0].alt,h.appendChild(c)}return h}function Q(r,t){String(t||"").split(`
`).forEach((e,n)=>{n>0&&r.appendChild(document.createElement("br")),Ue(r,U(e))})}function Ue(r,t){for(let a of t)if(a.type==="text")r.appendChild(document.createTextNode(a.text));else if(a.type==="code"){let e=document.createElement("code");e.textContent=a.text,r.appendChild(e)}else{let e=document.createElement(a.type);Ue(e,a.children||[]),r.appendChild(e)}}function Pt({host:r,getPrefs:t,onSelect:a,onDownload:e}){let n=0,o=xe(r),i=o.makePicker({getValue:()=>t().theme,getItems:()=>ce().map(s=>({value:s.id,label:s.label})),onSelect:s=>a("theme",s)}),l=o.makePicker({getValue:()=>t().ratio,getItems:()=>ie.map(s=>({value:s,label:s})),onSelect:s=>a("ratio",s)}),h=document.createElement("div");if(h.className="hy-share-controls",h.append(i.holder,l.holder),e&&fe()){let s=ge("arrow-down","Save image",async c=>{if(c.stopPropagation(),o.closeMenu(),!s.disabled){s.disabled=!0;try{await e(),clearTimeout(n),s.replaceChildren(J("check")),n=setTimeout(()=>{s.replaceChildren(J("arrow-down"))},1500)}finally{s.disabled=!1}}});h.append(s)}return r&&r.replaceChildren(h),{sync(s){let c=W(s.theme);i.setLabel(c?c.label:s.theme),l.setLabel(s.ratio)},destroy(){clearTimeout(n),o.destroy(),h.remove()}}}function Ft(r,t,a={}){ye(),X(vt,wt),Ae();let e=document.createElement("div");e.className="hy-share-view";let n=a.dock==="right"?"right":"bottom";e.dataset.dock=n;let o=document.createElement("div");o.className="hy-share-stage";let i=document.createElement("div");i.className="hy-share-track",o.appendChild(i),e.append(o),r.replaceChildren(e);let l=String(t||""),h=St(),s=[],c=[],d=[],u=0,g=(m,w)=>w&&a.resolveImageSrc?a.resolveImageSrc(m):!w&&a.resolveMarkdownImageSrc?a.resolveMarkdownImageSrc(m):_t(m,w),f=(m,w)=>m==="3:4"?Math.round(w*4/3):m==="1:1"?w:m==="16:9"?Math.round(w*9/16):0,y=()=>{let m=h.ratio,w=m==="auto",x=m==="16:9",T=c.length>1,p=x?560:396,E=Math.max(180,(o.clientWidth||p)-32),k=Math.max(160,(o.clientHeight||300)-32),_=f(m,p),L;if(n==="right")L=Math.min(p,E);else if(L=T?x?Math.min(360,E*.78):Math.min(260,E*.68):Math.min(x?440:300,E),_>0){let Z=Math.floor(k/_*p);L=Math.min(L,Math.max(160,Z))}let P=Math.min(1,L/p),M=P<1?`scale(${P})`:"",S=`${Math.round(p*P)}px`;for(let v of c){let Z=_||v.canvas.offsetHeight||528,K=`${Math.round(Z*P)}px`;v.lastTf!==M&&(v.canvas.style.transform=M,v.lastTf=M),v.lastW!==S&&(v.slot.style.width=S,v.lastW=S),v.lastH!==K&&(v.slot.style.height=K,v.lastH=K);let ue=w||!(v.body.scrollHeight>v.body.clientHeight+2||v.surface.scrollHeight>v.surface.clientHeight+2);v.overflowBadge.hidden!==ue&&(v.overflowBadge.hidden=ue)}},C=()=>{u=0,y()},b=()=>{u||(u=requestAnimationFrame(C))},B=new ResizeObserver(b),H=new MutationObserver(b),D=new ResizeObserver(b);D.observe(o);let N=Pt({host:a.actionsEl||null,getPrefs:()=>h,onSelect:(m,w)=>{h={...h,[m]:w},Et(h),V(l)},onDownload:()=>Me(c.map(m=>m.canvas))}),pe=()=>{B.disconnect(),H.disconnect();for(let m of s)m.destroy();s=[];for(let m of d)m();d=[],c=[]},He=(m,w,x,T)=>{if(x.type==="embed"){let p=document.createElement("div");p.className="hy-share-embed",m.appendChild(p),s.push(me(p,x.urls.join(`
`),{}))}else if(x.type==="media")m.appendChild(Lt(w,T,h.ratio,g,b));else if(x.type==="heading"){let p=document.createElement(`h${x.level}`);p.className=`hy-share-h${x.level}`,Q(p,x.text),m.appendChild(p)}else if(x.type==="blockquote"){let p=document.createElement("blockquote");p.className="hy-share-quote",Q(p,x.text),m.appendChild(p)}else if(x.type==="code"){let p=document.createElement("pre");p.className="hy-share-code";let E=document.createElement("code");E.textContent=x.text,p.appendChild(E),m.appendChild(p)}else if(x.type==="paragraph"){let p=document.createElement("p");Q(p,x.text),m.appendChild(p)}else if(x.type==="list"){let p=document.createElement(x.ordered?"ol":"ul");x.ordered&&x.start>1&&(p.start=x.start),!x.ordered&&x.items.some(k=>k.checked!==null)&&(p.className="hy-share-tasks");for(let k of x.items){let _=document.createElement("li");if(k.checked!==null){let L=document.createElement("span");L.className="hy-share-task-box",L.textContent=k.checked?"\u2611":"\u2610",_.appendChild(L);let P=document.createElement("span");k.checked&&(P.className="hy-share-task-done"),Q(P,k.text),_.appendChild(P)}else Q(_,k.text);p.appendChild(_)}m.appendChild(p)}},De=(m,w,x,T)=>{let p=document.createElement("div");p.className="hy-share-canvas",p.dataset.theme=T.id,p.dataset.ratio=h.ratio,p.dataset.layout=m.layout,p.dataset.scheme=T.scheme;let E=document.createElement("div");E.className="hy-share-frame";let k=document.createElement("div");k.className="hy-share-surface";let _=document.createElement("main");_.className="hy-share-body";let L=document.createElement("footer");L.className="hy-share-foot";let P=document.createElement("div");if(P.className="hy-share-overflow",P.textContent="\u5185\u5BB9\u8D85\u51FA\u753B\u5E03\uFF0C\u53EF\u7528 --- \u624B\u52A8\u5206\u9875",P.hidden=!0,L.appendChild(kt()),x>1){let S=document.createElement("span");S.className="hy-share-page",S.textContent=`${w+1} / ${x}`,L.appendChild(S)}if(!m.blocks.length){let S=document.createElement("div");S.className="hy-share-empty",S.textContent="\u5199\u4E0B\u8981\u5206\u4EAB\u7684\u5185\u5BB9\u2026",_.appendChild(S)}m.blocks.forEach((S,v)=>{He(_,m,S,v)});let M=document.createElement("div");if(M.className="hy-share-slot",k.append(_,L),E.appendChild(k),p.append(E,P),M.appendChild(p),h.ratio==="auto"&&B.observe(p),B.observe(k),H.observe(_,{childList:!0,subtree:!0}),typeof T.decorate=="function"){let S=T.decorate(p,h);typeof S=="function"&&d.push(S)}return c.push({slot:M,canvas:p,surface:k,body:_,overflowBadge:P,lastTf:null,lastW:"",lastH:""}),M},V=m=>{l=String(m||""),pe();let w=Te(l,{ratio:h.ratio}),x=W(h.theme),T=w.slides.length;e.dataset.ratio=h.ratio,e.dataset.multi=T>1?"true":"false",i.replaceChildren(),w.slides.forEach((p,E)=>{i.appendChild(De(p,E,T,x))}),N.sync(h),y(),b()};return V(l),{update(m){V(m)},setDock(m){n=m==="right"?"right":"bottom",e.dataset.dock=n,b()},destroy(){u&&cancelAnimationFrame(u),D.disconnect(),N.destroy(),pe()}}}export{Ft as mount};

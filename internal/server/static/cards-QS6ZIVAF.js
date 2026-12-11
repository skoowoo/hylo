import{a as ye,b as xe}from"./chunk-WBKG3KJC.js";import{a as Pe}from"./chunk-7U5KIKVB.js";import{b as ge}from"./chunk-IAXBPZFX.js";import{c as me}from"./chunk-VTTYYOVD.js";import{d as V,g as F}from"./chunk-MXLFDHZ5.js";import{d as je}from"./chunk-FSRPMVAS.js";var K=je(Pe(),1);var I={fontSize:17,leading:1.6,markerSize:48,markerLeading:.8,markerMarginBottom:-4,gap:14};var ie=["3:4","1:1","16:9","auto"],be=/^\s*---+\s*$/,Oe=/^---[ \t]*$/,qe=/^(?:---|\.\.\.)[ \t]*$/,Y=/^https?:\/\/\S+$/i,ve=/^(#{1,4})\s+(.+?)\s*#*\s*$/,Z=/^\s*[-*+]\s+(.*)$/,P=/^\s*(\d+)[.)]\s+(.*)$/,Be=/^\[([ xX])\]\s+(.*)$/,G=/^\s*>\s?(.*)$/,We=/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/,Fe=/^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/,we=/^\s*(`{3,}|~{3,})\s*([^\s`~]*).*$/,Ye={"3:4":{budget:454,cplBody:23,cplList:21.4,cplQuote:21.6,cplCode:35,h1Cpl:18,h2Cpl:20.8,h3Cpl:22,h4Cpl:24,heroH:188},"1:1":{budget:322,cplBody:23,cplList:21.4,cplQuote:21.6,cplCode:35,h1Cpl:18,h2Cpl:20.8,h3Cpl:22,h4Cpl:24,heroH:152},"16:9":{budget:240,cplBody:33.8,cplList:31.8,cplQuote:32.2,cplCode:52,h1Cpl:27,h2Cpl:30.8,h3Cpl:32.8,h4Cpl:35.5,heroH:122}},Se=10,_e=128,re=8,Ze=21,H=24.3,Ge=25.7,Ke=23.1,Xe=22.5,Qe=20.3,ae=18,ne=22,Te=4;function le(r){let t=String(r||"").trim().toLowerCase();return ie.includes(t)?t:"3:4"}function Je(r){let t=String(r||"").replace(/\r\n?/g,`
`),a=t.split(`
`);if(a.length<2||!Oe.test(a[0]))return t;for(let e=1;e<a.length;e++)if(qe.test(a[e]))return a.slice(e+1).join(`
`).replace(/^\n+/,"");return t}function ee(r){let t=r.trim(),a=We.exec(t);if(a)return{src:a[2],alt:a[1].trim(),wiki:!1};let e=Fe.exec(t);return e?{src:e[1].trim(),alt:(e[2]||"").trim(),wiki:!0}:null}function N(r){return String(r||"").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,"$1").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(t,a,e)=>e||a)}function Ve(r){let t=String(r||"").replace(/\r\n?/g,`
`).split(`
`),a=[],e=0;for(;e<t.length;){let n=t[e];if(!n.trim()){e++;continue}let o=we.exec(n);if(o){let s=o[1],c=(o[2]||"").toLowerCase(),d=new RegExp(`^\\s*${s[0]}{${s.length},}\\s*$`),u=[];for(e++;e<t.length&&!d.test(t[e]);)u.push(t[e]),e++;if(e<t.length&&e++,c==="embed"){let g=u.map(f=>f.trim()).filter(f=>Y.test(f));g.length&&a.push({type:"embed",urls:g})}else if(!(c==="mindmap"||c==="choices"||c==="proposal"||c==="receipt"||c==="sources")){let g=u.join(`
`).replace(/\n+$/,"");g.trim()&&a.push({type:"code",lang:c,text:g})}continue}if(be.test(n)){a.push({type:"break"}),e++;continue}if(Y.test(n.trim())){let s=[];for(;e<t.length&&Y.test(t[e].trim());)s.push(t[e].trim()),e++;a.push({type:"embed",urls:s});continue}if(ee(n)){let s=[];for(;e<t.length;){let c=ee(t[e]);if(!c)break;s.push(c),e++}a.push({type:"media",items:s});continue}let i=ve.exec(n);if(i){a.push({type:"heading",level:i[1].length,text:N(i[2])}),e++;continue}if(G.test(n)){let s=[];for(;e<t.length&&G.test(t[e]);)s.push(G.exec(t[e])[1]),e++;let c=N(s.join(`
`).trim());c&&a.push({type:"blockquote",text:c});continue}if(Z.test(n)){let s=[];for(;e<t.length&&Z.test(t[e]);){let c=Z.exec(t[e])[1],d=Be.exec(c);d?s.push({text:N(d[2]),checked:d[1].toLowerCase()==="x"}):s.push({text:N(c),checked:null}),e++}a.push({type:"list",ordered:!1,items:s});continue}if(P.test(n)){let s=[],c=Number(P.exec(n)[1])||1;for(;e<t.length&&P.test(t[e]);)s.push({text:N(P.exec(t[e])[2]),checked:null}),e++;a.push({type:"list",ordered:!0,start:c,items:s});continue}let h=[n];for(e++;e<t.length&&t[e].trim()&&!we.test(t[e])&&!be.test(t[e])&&!Y.test(t[e].trim())&&!ee(t[e])&&!ve.test(t[e])&&!G.test(t[e])&&!Z.test(t[e])&&!P.test(t[e]);)h.push(t[e]),e++;let l=N(h.join(`
`));l.trim()&&a.push({type:"paragraph",text:l})}return a}function O(r){return r>=11904&&r<=40959||r>=44032&&r<=55215||r>=63744&&r<=64255||r>=65072&&r<=65135||r>=65280&&r<=65376||r>=126976}var et=new Set([" ","i","l","I","j","!","|",":",";",",",".","'",'"']),tt=new Set(["t","f","r","1","(",")","[","]","-","/"]),rt=new Set(["W","M","m","w","@","%","&","\u2014","\u2013"]);function oe(r){let t=r.codePointAt(0);return O(t)?1:et.has(r)?.32:tt.has(r)?.44:rt.has(r)||t>=65&&t<=90?.76:.61}function Le(r){return String(r||"").replace(/\*\*|__|==|`|~~/g,"").replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g,"$1").replace(/(?<![A-Za-z0-9])_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/g,"$1")}function at(r){let t=0;for(let a of Le(r))t+=oe(a);return t}function nt(r){let t=[],a=[...Le(r)],e=0;for(;e<a.length;){let n=a[e];if(O(n.codePointAt(0))){t.push({text:n,w:1,space:!1,cjk:!0}),e++;continue}if(/\s/.test(n)){let h="",l=0;for(;e<a.length&&/\s/.test(a[e]);)h+=a[e],l+=oe(" "),e++;t.push({text:h,w:l,space:!0,cjk:!1});continue}let o="",i=0;for(;e<a.length&&!/\s/.test(a[e])&&!O(a[e].codePointAt(0));)o+=a[e],i+=oe(a[e]),e++;t.push({text:o,w:i,space:!1,cjk:!1})}return t}function D(r,t){let a=0;for(let e of String(r||"").split(`
`)){let n=nt(e);if(!n.length){a+=1;continue}let o=1,i=0;for(let h of n)if(!(h.space&&i===0)){if(i>0&&i+h.w>t){if(h.space){i=0;continue}o+=1,i=0}if(h.w>t){let l=Math.floor(h.w/t),s=h.w-l*t;o+=l,i=s}else i+=h.w}a+=o}return a}function Ee(r,t,{atTop:a=!1,hasMore:e=!1}={}){if(r.type==="embed")return r.urls.length*_e+Math.max(0,r.urls.length-1)*re;if(r.type==="media"){let n=Math.min(r.items.length,4),i=n===1&&!!r.items[0].alt?Ze:0;return n===1?(a&&e?t.heroH:182)+i:n===2?168:n===3?213:201}if(r.type==="heading"){let n=r.level===1?t.h1Cpl:r.level===2?t.h2Cpl:r.level===3?t.h3Cpl:t.h4Cpl,o=r.level===1?Ge:r.level===2?Ke:r.level===3?Xe:Qe;return D(r.text,n)*o}if(r.type==="blockquote")return D(r.text,t.cplQuote)*(t.quoteLineHeight||H)+(t.quotePadding??6);if(r.type==="code")return D(r.text,t.cplCode)*ae+ne;if(r.type==="list"){let n=0;for(let o=0;o<r.items.length;o++)o>0&&(n+=Te),n+=D(r.items[o].text,t.cplList)*H;return n}return D(r.text,t.cplBody)*H}function te(r){let t="";for(let a of r){if(!a)continue;if(!t){t=a;continue}let e=[...t].at(-1),n=[...a][0],o=e&&n&&!O(e.codePointAt(0))&&!O(n.codePointAt(0))&&!/\s/.test(e)&&!/\s/.test(n);t+=(o?" ":"")+a}return t}var ot=new Set(["\u3002","\uFF01","\uFF1F","\uFF1B"]),st=new Set([".","!","?",";"]),ke=new Set(["\u201D",'"',"\u2019","'","\uFF09",")","]","\u300D","\u300F"]);function it(r){let t=[];for(let a of String(r||"").split(`
`)){let e=a.trim();if(!e)continue;let n=0;for(let i=0;i<e.length;i++){let h=e[i],l=ot.has(h),s=st.has(h)&&(i+1===e.length||/\s/.test(e[i+1])||ke.has(e[i+1]))&&!(h==="."&&/\d/.test(e[i-1]||"")&&/\d/.test(e[i+1]||""));if(!l&&!s)continue;let c=i+1;for(;c<e.length&&ke.has(e[c]);)c++;let d=e.slice(n,c).trim();d&&t.push(d),n=c,i=c-1}let o=e.slice(n).trim();o&&t.push(o)}return t.length?t:[String(r||"").trim()]}function lt(r,t,a){let e=String(r||"").trim(),n=e.match(/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]|[^\s\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]+|\s+/g)||[e],o="",i=0;for(let h=0;h<n.length;h++){let l=o+n[h];if(D(l.trim(),a)<=t)o=l,i=h+1;else break}return i>0&&i<n.length?[o.trim(),n.slice(i).join("").trim()]:[e,""]}function Ce(r,t,a,e=H){let n=Math.max(1,Math.floor(t/e)),o=it(r),i=[],h=0;for(;h<o.length;){let l=te([...i,o[h]]);if(D(l,a)<=n)i.push(o[h]),h++;else break}return i.length>0&&h<o.length?[te(i),te(o.slice(h))]:i.length===0?lt(r,n,a):[r,""]}function ht(r,t){let a=[],e=[],n=0,o=()=>{e.length&&(a.push(e),e=[],n=0)},i=()=>e.length?Se:0,h=r.slice();for(let l=0;l<h.length;l++){let s=h[l],c=l+1<h.length,d=Ee(s,t,{atTop:e.length===0,hasMore:c}),u=i();if(s.type==="heading"&&e.length>0&&c){let g=h[l+1],f=Math.min(Ee(g,t),H*1.5);if(n+u+d+Se+f>t.budget){o(),l--;continue}}if(n+u+d<=t.budget){e.push(s),n+=u+d;continue}if(s.type==="embed"&&s.urls.length>1){let g=t.budget-n-u,f=Math.floor((g+re)/(_e+re));if(f>0&&f<s.urls.length){e.push({type:"embed",urls:s.urls.slice(0,f)}),o(),h.splice(l+1,0,{type:"embed",urls:s.urls.slice(f)});continue}}if(s.type==="code"){let g=t.budget-n-u,f=s.text.split(`
`);if(f.length>1&&g>=ne+ae*2){let y=0,_=ne;for(let b=0;b<f.length;b++){let R=D(f[b],t.cplCode)*ae;if(_+R<=g)_+=R,y++;else break}if(y>0&&y<f.length){e.push({type:"code",lang:s.lang,text:f.slice(0,y).join(`
`)}),o(),h.splice(l+1,0,{type:"code",lang:s.lang,text:f.slice(y).join(`
`)});continue}}}if(s.type==="list"&&s.items.length>1){let g=t.budget-n-u,f=0,y=0;for(let _=0;_<s.items.length;_++){let b=D(s.items[_].text,t.cplList)*H+(_>0?Te:0);if(y+b<=g)y+=b,f++;else break}if(f>0&&f<s.items.length){e.push({type:"list",ordered:s.ordered,start:s.start,items:s.items.slice(0,f)}),o(),h.splice(l+1,0,{type:"list",ordered:s.ordered,start:s.ordered?(s.start||1)+f:void 0,items:s.items.slice(f)});continue}}if(s.type==="paragraph"||s.type==="blockquote"){let g=s.type==="blockquote",f=g?t.cplQuote:t.cplBody,y=g&&t.quoteLineHeight||H,_=g?t.quotePadding??6:0,b=t.budget-n-u-_;if(b>=y*2){let[U,j]=Ce(s.text,b,f,y);if(U&&j){e.push({type:s.type,text:U}),o(),h.splice(l+1,0,{type:s.type,text:j});continue}}if(e.length>0){o(),l--;continue}let[R,z]=Ce(s.text,t.budget-_,f,y);if(R&&z){e.push({type:s.type,text:R}),o(),h.splice(l+1,0,{type:s.type,text:z});continue}}if(e.length>0){o(),l--;continue}e.push(s),n+=d}return o(),a}function ct(r){return r.length?r.length===1&&r[0].type==="blockquote"?"quote":r.length<=2&&r[0].type==="heading"&&r[0].level===1&&r.every(a=>a.type==="heading"||a.type==="paragraph")&&r.reduce((a,e)=>a+at(e.text),0)<=60?"cover":"auto":"auto"}function Me(r,{ratio:t="3:4"}={}){let a=le(t),e=Je(r),n=Ve(e),o=[],i=[];for(let c of n)c.type==="break"?(i.length&&o.push(i),i=[]):i.push(c);i.length&&o.push(i);let h=Ye[a],l=[];o.forEach((c,d)=>{let u=ct(c),g=I,f=h&&u==="quote"?{...h,budget:h.budget-(g.markerSize*g.markerLeading+g.markerMarginBottom+g.gap),cplQuote:h.cplBody*15/g.fontSize,quoteLineHeight:g.fontSize*g.leading,quotePadding:0}:h;if(!h)l.push({blocks:c,section:d,layout:u});else for(let y of ht(c,f))l.push({blocks:y,section:d,layout:u})});let s=l.length?l:[{blocks:[],section:0,layout:"auto"}];return{ratio:a,slides:s}}function $(r){let t=[],a=String(r||""),e=o=>{o&&(t.at(-1)?.type==="text"?t.at(-1).text+=o:t.push({type:"text",text:o}))},n=0;for(let o=0;o<a.length;o++){if(a[o]==="\\"){/[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]/.test(a[o+1]||"")&&(e(a.slice(n,o)+a[o+1]),n=o+2),o++;continue}if(a[o]==="`"){let d=K.default.codeEnd(a,o),u=0;for(;a[o+u]==="`";)u++;if(d-o>u*2&&a.slice(d-u,d)==="`".repeat(u)){e(a.slice(n,o));let f=a.slice(o+u,d-u);f.length>=2&&f.startsWith(" ")&&f.endsWith(" ")&&f.trim()&&(f=f.slice(1,-1)),t.push({type:"code",text:f})}else e(a.slice(n,d));n=d,o=d-1;continue}let i=a.slice(o),h=/^(?:\*\*([^*]+)\*\*|__([^_]+)__)/.exec(i),l=!h&&/^~~([^~]+)~~/.exec(i),s=!h&&!l&&K.default.delimiter(a,o)?.open&&K.default.match(i),c=null;if(!h&&!l&&!s){if(a[o]==="*"&&a[o+1]!=="*")c=/^\*([^\s*](?:[^*]*[^\s*])?)\*/.exec(i);else if(a[o]==="_"&&a[o+1]!=="_"&&!/[A-Za-z0-9]/.test(a[o-1]||"")){let d=/^_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/.exec(i);d&&(c=d)}}!h&&!l&&!s&&!c||(e(a.slice(n,o)),h?(t.push({type:"strong",children:$(h[1]??h[2])}),o+=h[0].length-1):l?(t.push({type:"del",children:$(l[1])}),o+=l[0].length-1):s?(t.push({type:"mark",children:$(s.text)}),o+=s.raw.length-1):(t.push({type:"em",children:$(c[1])}),o+=c[0].length-1),n=o+1)}return e(a.slice(n)),t}var q=new Map,dt=new Set;function he({id:r,label:t,scheme:a="light",css:e="",decorate:n=null}){let o=String(r||"").trim().toLowerCase();if(!o)throw new Error("share theme requires an id");let i={id:o,label:t||o,scheme:a,css:e,decorate:n};q.set(o,i),typeof document<"u"&&e&&Re(i);for(let h of dt)h(i);return i}function B(r){let t=String(r||"light").trim().toLowerCase();return q.get(t)||q.get("light")}function ce(){return[...q.values()]}function Re(r){r.css&&F(`hy-share-theme-${r.id}`,r.css)}function Ie(){if(!(typeof document>"u"))for(let r of q.values())Re(r)}he({id:"light",label:"Light",scheme:"light",css:`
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
}`});he({id:"dark",label:"Dark",scheme:"dark",css:`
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
}`});typeof globalThis<"u"&&(globalThis.__hyloShareThemes={register:he,get:B,list:ce});var De=["box-sizing","display","position","top","right","bottom","left","flex","flex-direction","flex-wrap","align-items","align-self","justify-content","gap","row-gap","column-gap","grid-template-columns","grid-template-rows","grid-column","grid-row","width","min-width","max-width","height","min-height","max-height","margin-top","margin-right","margin-bottom","margin-left","padding-top","padding-right","padding-bottom","padding-left","border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-top-left-radius","border-top-right-radius","border-bottom-right-radius","border-bottom-left-radius","background-color","background-image","background-size","background-position","background-repeat","box-shadow","opacity","overflow","overflow-x","overflow-y","color","font-family","font-size","font-weight","font-style","line-height","letter-spacing","text-align","text-decoration","text-transform","white-space","word-break","overflow-wrap","list-style-type","list-style-position","vertical-align","-webkit-line-clamp","-webkit-box-orient"];function ft(r,t){let a=[r,...r.querySelectorAll("*")],e=[t,...t.querySelectorAll("*")];for(let n=0;n<a.length&&n<e.length;n++){let o=a[n],i=e[n];if(i.nodeType!==1)continue;let h=getComputedStyle(o),l="";for(let c of De){let d=h.getPropertyValue(c);d&&(l+=`${c}:${d};`)}i.style.cssText=l;let s=getComputedStyle(o,"::before");if(s&&s.content&&s.content!=="none"&&s.content!=="normal"){let c=s.content.replace(/^["']|["']$/g,"");if(c){let d=document.createElement("span");d.textContent=c;let u="";for(let g of De){let f=s.getPropertyValue(g);f&&(u+=`${g}:${f};`)}d.style.cssText=u,i.prepend(d)}}}}function de(r){return new Promise((t,a)=>{let e=new Image;e.onload=()=>e.decode?e.decode().then(()=>t(e),()=>t(e)):t(e),e.onerror=()=>a(new Error("image load failed")),e.src=r})}async function pt(r){if(!r)return null;if(r.startsWith("data:"))return de(r);let t=r;try{let n=new URL(r,location.href);n.origin!==location.origin&&(n.protocol==="http:"||n.protocol==="https:")&&(t=`/api/embeds/image?url=${encodeURIComponent(n.href)}`)}catch{return null}let a=await fetch(t);if(!a.ok)return null;let e=URL.createObjectURL(await a.blob());try{return await de(e)}finally{URL.revokeObjectURL(e)}}function ut(r,t,a,e,n,o){let i=Math.min(o,e/2,n/2);if(r.beginPath(),i<=0){r.rect(t,a,e,n);return}r.moveTo(t+i,a),r.arcTo(t+e,a,t+e,a+n,i),r.arcTo(t+e,a+n,t,a+n,i),r.arcTo(t,a+n,t,a,i),r.arcTo(t,a,t+e,a,i),r.closePath()}function mt(r,t,a,e,n,o,i,h){let l=t.naturalWidth||t.width,s=t.naturalHeight||t.height;if(!(!l||!s||!n||!o)){if(r.save(),ut(r,a,e,n,o,h),r.clip(),i==="cover"){let c=Math.max(n/l,o/s),d=l*c,u=s*c;r.drawImage(t,a+(n-d)/2,e+(o-u)/2,d,u)}else if(i==="contain"){let c=Math.min(n/l,o/s),d=l*c,u=s*c;r.drawImage(t,a+(n-d)/2,e+(o-u)/2,d,u)}else r.drawImage(t,a,e,n,o);r.restore()}}async function gt(r,t,a,e){let o=[...r.querySelectorAll("img")].map(async i=>{let h=i.getBoundingClientRect();if(h.width<=0||h.height<=0)return null;let l=getComputedStyle(i);if(l.display==="none"||l.visibility==="hidden")return null;let s=i.currentSrc||i.getAttribute("src")||i.src;try{let c=await pt(s);return c?{bitmap:c,x:(h.left-t.left)/a,y:(h.top-t.top)/e,w:h.width/a,h:h.height/e,fit:l.objectFit||"fill",radius:parseFloat(l.borderTopLeftRadius)||0}:null}catch{return null}});return(await Promise.all(o)).filter(Boolean)}function yt(r=new Date,t=0,a=1){let e=o=>String(o).padStart(2,"0"),n=[r.getFullYear(),e(r.getMonth()+1),e(r.getDate()),"-",e(r.getHours()),e(r.getMinutes()),e(r.getSeconds())].join("");return a>1?`hylo-share-${n}-${e(t+1)}.png`:`hylo-share-${n}.png`}async function xt(r,t=3){let a=r.getBoundingClientRect(),e=Math.max(1,Math.round(r.offsetWidth||a.width)),n=Math.max(1,Math.round(r.offsetHeight||a.height)),o=a.width>0?a.width/e:1,i=a.height>0?a.height/n:1,h=gt(r,a,o,i),l=r.cloneNode(!0);ft(r,l);for(let y of l.querySelectorAll(".hy-share-overflow"))y.remove();for(let y of l.querySelectorAll("img"))y.removeAttribute("src"),y.style.visibility="hidden";l.style.transform="none",l.style.width=`${e}px`,l.style.height=`${n}px`,l.style.maxWidth="none",l.style.margin="0",l.style.border="none",l.style.borderRadius="0",l.style.boxShadow="none",l.setAttribute("xmlns","http://www.w3.org/1999/xhtml");let s=new XMLSerializer().serializeToString(l),c=`<svg xmlns="http://www.w3.org/2000/svg" width="${e}" height="${n}" viewBox="0 0 ${e} ${n}"><foreignObject width="100%" height="100%">${s}</foreignObject></svg>`,[d,u]=await Promise.all([de(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(c)}`),h]),g=document.createElement("canvas");g.width=e*t,g.height=n*t;let f=g.getContext("2d");f.scale(t,t),f.drawImage(d,0,0,e,n);for(let y of u)mt(f,y.bitmap,y.x,y.y,y.w,y.h,y.fit,y.radius);return new Promise((y,_)=>{g.toBlob(b=>b?y(b):_(new Error("png encode failed")),"image/png")})}function fe(){return typeof window<"u"&&!!(window.hyloDesktop&&typeof window.hyloDesktop.saveToDownloads=="function")}async function Ae(r){if(!fe())throw new Error("desktop save unavailable");let t=Array.isArray(r)?r:[r],a=new Date,e=[];for(let n=0;n<t.length;n++){let o=await xt(t[n]),i=yt(a,n,t.length),h=Array.from(new Uint8Array(await o.arrayBuffer()));await window.hyloDesktop.saveToDownloads(i,h),e.push(i)}return e}var He="data:image/png;base64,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";var vt="hy-share-doc-style",Ne="hylo.share.prefs.v1",wt=`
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
  gap:${I.gap}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body::before{
  content:"\u201C";
  display:block;
  font-family:Georgia,"Songti SC",serif;
  font-size:${I.markerSize}px;
  line-height:${I.markerLeading};
  color:var(--share-accent);
  opacity:0.45;
  margin-bottom:${I.markerMarginBottom}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-quote{
  border-left:none;
  padding:0;
  color:var(--share-fg);
  font-size:${I.fontSize}px;
  line-height:${I.leading};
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
`;function St(){try{let r=JSON.parse(localStorage.getItem(Ne)||"null");if(r&&typeof r=="object")return{theme:B(r.theme).id,ratio:le(r.ratio)}}catch{}return{theme:"light",ratio:"3:4"}}function Et(r){try{localStorage.setItem(Ne,JSON.stringify({theme:r.theme,ratio:r.ratio}))}catch{}}function kt(){let r=document.createElement("span");r.className="hy-share-brand";let t=document.createElement("img");t.src=He,t.alt="",t.setAttribute("aria-hidden","true"),t.className="hy-share-brand-logo";let a=document.createElement("span");return a.className="hy-share-brand-name",a.textContent="HYLO",r.append(t,a),r}function Ct(r,t){let a=String(r||"").trim();if(!a)return"";if(t)return`/api/images/serve?name=${encodeURIComponent(a)}`;if(/^[a-z][a-z0-9+.-]*:/i.test(a)||a.startsWith("//")||a.startsWith("/api/"))return a;let n=a.replace(/[?#].*$/,"").split("/").filter(i=>i&&i!=="."&&i!==".."),o=n.pop();return o?n.length?`/api/images/at?dir=${encodeURIComponent("/"+n.join("/"))}&name=${encodeURIComponent(o)}`:`/api/images/serve?name=${encodeURIComponent(o)}`:a}function _t(r,t,a){let n=r.blocks[t].items.length,o=r.blocks.filter((c,d)=>d!==t),i=o.some(c=>c.type==="embed"),h=o.some(c=>c.type==="list"),l=o.reduce((c,d)=>c+(d.text?d.text.length:0),0),s=a!=="auto"&&!i&&!h&&o.length<=1&&l<=60;return n>1?s?"gallery-grid":"grid":s?"gallery":t===0&&o.length>0&&r.layout!=="cover"?"hero":"inline"}function Tt(r,t,a,e,n){let i=r.blocks[t].items.slice(0,4),h=_t(r,t,a),l=document.createElement("figure");l.className="hy-share-media",h==="hero"?l.classList.add("hy-share-media--hero"):h==="gallery"?l.classList.add("hy-share-media--gallery"):h==="grid"?l.classList.add("hy-share-media--grid"):h==="gallery-grid"?l.classList.add("hy-share-media--gallery","hy-share-media--grid"):l.classList.add("hy-share-media--inline"),l.dataset.count=String(i.length);let s=document.createElement("div");s.className="hy-share-media-frame";for(let c of i){let d=document.createElement("img");d.className="hy-share-img",d.src=e(c.src,c.wiki),d.alt=c.alt||"",d.addEventListener("load",n,{once:!0}),s.appendChild(d)}if(l.appendChild(s),i.length===1&&i[0].alt){let c=document.createElement("figcaption");c.className="hy-share-caption",c.textContent=i[0].alt,l.appendChild(c)}return l}function W(r,t){String(t||"").split(`
`).forEach((e,n)=>{n>0&&r.appendChild(document.createElement("br")),$e(r,$(e))})}function $e(r,t){for(let a of t)if(a.type==="text")r.appendChild(document.createTextNode(a.text));else if(a.type==="code"){let e=document.createElement("code");e.textContent=a.text,r.appendChild(e)}else{let e=document.createElement(a.type);$e(e,a.children||[]),r.appendChild(e)}}function Lt({host:r,getPrefs:t,onSelect:a,onDownload:e}){let n=0,o=xe(r),i=o.makePicker({getValue:()=>t().theme,getItems:()=>ce().map(s=>({value:s.id,label:s.label})),onSelect:s=>a("theme",s)}),h=o.makePicker({getValue:()=>t().ratio,getItems:()=>ie.map(s=>({value:s,label:s})),onSelect:s=>a("ratio",s)}),l=document.createElement("div");if(l.className="hy-share-controls",l.append(i.holder,h.holder),e&&fe()){let s=ge("arrow-down","Save image",async c=>{if(c.stopPropagation(),o.closeMenu(),!s.disabled){s.disabled=!0;try{await e(),clearTimeout(n),s.replaceChildren(V("check")),n=setTimeout(()=>{s.replaceChildren(V("arrow-down"))},1500)}finally{s.disabled=!1}}});l.append(s)}return r&&r.replaceChildren(l),{sync(s){let c=B(s.theme);i.setLabel(c?c.label:s.theme),h.setLabel(s.ratio)},destroy(){clearTimeout(n),o.destroy(),l.remove()}}}function Yt(r,t,a={}){ye(),F(vt,wt),Ie();let e=document.createElement("div");e.className="hy-share-view";let n=a.dock==="right"?"right":"bottom";e.dataset.dock=n;let o=document.createElement("div");o.className="hy-share-stage";let i=document.createElement("div");i.className="hy-share-track",o.appendChild(i),e.append(o),r.replaceChildren(e);let h=String(t||""),l=St(),s=[],c=[],d=[],u=0,g=(m,w)=>w&&a.resolveImageSrc?a.resolveImageSrc(m):!w&&a.resolveMarkdownImageSrc?a.resolveMarkdownImageSrc(m):Ct(m,w),f=(m,w)=>m==="3:4"?Math.round(w*4/3):m==="1:1"?w:m==="16:9"?Math.round(w*9/16):0,y=()=>{let m=l.ratio,w=m==="auto",x=m==="16:9",M=c.length>1,p=x?560:396,E=Math.max(180,(o.clientWidth||p)-32),k=Math.max(160,(o.clientHeight||300)-32),C=f(m,p),T;if(n==="right")T=Math.min(p,E);else if(T=M?x?Math.min(360,E*.78):Math.min(260,E*.68):Math.min(x?440:300,E),C>0){let Q=Math.floor(k/C*p);T=Math.min(T,Math.max(160,Q))}let L=Math.min(1,T/p),A=L<1?`scale(${L})`:"",S=`${Math.round(p*L)}px`;for(let v of c){let Q=C||v.canvas.offsetHeight||528,J=`${Math.round(Q*L)}px`;v.lastTf!==A&&(v.canvas.style.transform=A,v.lastTf=A),v.lastW!==S&&(v.slot.style.width=S,v.lastW=S),v.lastH!==J&&(v.slot.style.height=J,v.lastH=J);let ue=w||!(v.body.scrollHeight>v.body.clientHeight+2||v.surface.scrollHeight>v.surface.clientHeight+2);v.overflowBadge.hidden!==ue&&(v.overflowBadge.hidden=ue)}},_=()=>{u=0,y()},b=()=>{u||(u=requestAnimationFrame(_))},R=new ResizeObserver(b),z=new MutationObserver(b),U=new ResizeObserver(b);U.observe(o);let j=Lt({host:a.actionsEl||null,getPrefs:()=>l,onSelect:(m,w)=>{l={...l,[m]:w},Et(l),X(h)},onDownload:()=>Ae(c.map(m=>m.canvas))}),pe=()=>{R.disconnect(),z.disconnect();for(let m of s)m.destroy();s=[];for(let m of d)m();d=[],c=[]},ze=(m,w,x,M)=>{if(x.type==="embed"){let p=document.createElement("div");p.className="hy-share-embed",m.appendChild(p),s.push(me(p,x.urls.join(`
`),{}))}else if(x.type==="media")m.appendChild(Tt(w,M,l.ratio,g,b));else if(x.type==="heading"){let p=document.createElement(`h${x.level}`);p.className=`hy-share-h${x.level}`,W(p,x.text),m.appendChild(p)}else if(x.type==="blockquote"){let p=document.createElement("blockquote");p.className="hy-share-quote",W(p,x.text),m.appendChild(p)}else if(x.type==="code"){let p=document.createElement("pre");p.className="hy-share-code";let E=document.createElement("code");E.textContent=x.text,p.appendChild(E),m.appendChild(p)}else if(x.type==="paragraph"){let p=document.createElement("p");W(p,x.text),m.appendChild(p)}else if(x.type==="list"){let p=document.createElement(x.ordered?"ol":"ul");x.ordered&&x.start>1&&(p.start=x.start),!x.ordered&&x.items.some(k=>k.checked!==null)&&(p.className="hy-share-tasks");for(let k of x.items){let C=document.createElement("li");if(k.checked!==null){let T=document.createElement("span");T.className="hy-share-task-box",T.textContent=k.checked?"\u2611":"\u2610",C.appendChild(T);let L=document.createElement("span");k.checked&&(L.className="hy-share-task-done"),W(L,k.text),C.appendChild(L)}else W(C,k.text);p.appendChild(C)}m.appendChild(p)}},Ue=(m,w,x,M)=>{let p=document.createElement("div");p.className="hy-share-canvas",p.dataset.theme=M.id,p.dataset.ratio=l.ratio,p.dataset.layout=m.layout,p.dataset.scheme=M.scheme;let E=document.createElement("div");E.className="hy-share-frame";let k=document.createElement("div");k.className="hy-share-surface";let C=document.createElement("main");C.className="hy-share-body";let T=document.createElement("footer");T.className="hy-share-foot";let L=document.createElement("div");if(L.className="hy-share-overflow",L.textContent="\u5185\u5BB9\u8D85\u51FA\u753B\u5E03\uFF0C\u53EF\u7528 --- \u624B\u52A8\u5206\u9875",L.hidden=!0,T.appendChild(kt()),x>1){let S=document.createElement("span");S.className="hy-share-page",S.textContent=`${w+1} / ${x}`,T.appendChild(S)}if(!m.blocks.length){let S=document.createElement("div");S.className="hy-share-empty",S.textContent="\u5199\u4E0B\u8981\u5206\u4EAB\u7684\u5185\u5BB9\u2026",C.appendChild(S)}m.blocks.forEach((S,v)=>{ze(C,m,S,v)});let A=document.createElement("div");if(A.className="hy-share-slot",k.append(C,T),E.appendChild(k),p.append(E,L),A.appendChild(p),l.ratio==="auto"&&R.observe(p),R.observe(k),z.observe(C,{childList:!0,subtree:!0}),typeof M.decorate=="function"){let S=M.decorate(p,l);typeof S=="function"&&d.push(S)}return c.push({slot:A,canvas:p,surface:k,body:C,overflowBadge:L,lastTf:null,lastW:"",lastH:""}),A},X=m=>{h=String(m||""),pe();let w=Me(h,{ratio:l.ratio}),x=B(l.theme),M=w.slides.length;e.dataset.ratio=l.ratio,e.dataset.multi=M>1?"true":"false",i.replaceChildren(),w.slides.forEach((p,E)=>{i.appendChild(Ue(p,E,M,x))}),j.sync(l),y(),b()};return X(h),{update(m){X(m)},setDock(m){n=m==="right"?"right":"bottom",e.dataset.dock=n,b()},destroy(){u&&cancelAnimationFrame(u),U.disconnect(),j.destroy(),pe()}}}export{Yt as mount};

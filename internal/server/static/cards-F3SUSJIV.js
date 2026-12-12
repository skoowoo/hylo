import{a as ye,b as xe}from"./chunk-WBKG3KJC.js";import{a as je}from"./chunk-7U5KIKVB.js";import{b as ge}from"./chunk-IAXBPZFX.js";import{c as me}from"./chunk-VTTYYOVD.js";import{d as V,g as F}from"./chunk-MXLFDHZ5.js";import{d as Be}from"./chunk-FSRPMVAS.js";var G=Be(je(),1);var M={fontSize:17,leading:1.6,markerSize:48,markerLeading:.8,markerMarginBottom:-4,gap:14};var ie=["3:4","1:1","16:9","auto"],be=/^\s*---+\s*$/,qe=/^---[ \t]*$/,De=/^(?:---|\.\.\.)[ \t]*$/,X=/^https?:\/\/\S+$/i,ve=/^(#{1,4})\s+(.+?)\s*#*\s*$/,Z=/^\s*[-*+]\s+(.*)$/,j=/^\s*(\d+)[.)]\s+(.*)$/,We=/^\[([ xX])\]\s+(.*)$/,Y=/^\s*>\s?(.*)$/,Ue=/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/,Fe=/^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/,we=/^\s*(`{3,}|~{3,})\s*([^\s`~]*).*$/,Xe={"3:4":{budget:454,cplBody:23,cplList:21.4,cplQuote:21.6,cplCode:35,h1Cpl:18,h2Cpl:20.8,h3Cpl:22,h4Cpl:24,heroH:188},"1:1":{budget:322,cplBody:23,cplList:21.4,cplQuote:21.6,cplCode:35,h1Cpl:18,h2Cpl:20.8,h3Cpl:22,h4Cpl:24,heroH:152},"16:9":{budget:240,cplBody:33.8,cplList:31.8,cplQuote:32.2,cplCode:52,h1Cpl:27,h2Cpl:30.8,h3Cpl:32.8,h4Cpl:35.5,heroH:122}},Se=10,_e=128,re=8,Ze=21,N=24.3,Ye=25.7,Ge=23.1,Ke=22.5,Qe=20.3,ae=18,ne=22,Le=4;function he(r){let t=String(r||"").trim().toLowerCase();return ie.includes(t)?t:"3:4"}function Je(r){let t=String(r||"").replace(/\r\n?/g,`
`),a=t.split(`
`);if(a.length<2||!qe.test(a[0]))return t;for(let e=1;e<a.length;e++)if(De.test(a[e]))return a.slice(e+1).join(`
`).replace(/^\n+/,"");return t}function ee(r){let t=r.trim(),a=Ue.exec(t);if(a)return{src:a[2],alt:a[1].trim(),wiki:!1};let e=Fe.exec(t);return e?{src:e[1].trim(),alt:(e[2]||"").trim(),wiki:!0}:null}function A(r){return String(r||"").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,"$1").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(t,a,e)=>e||a)}function Ve(r){let t=String(r||"").replace(/\r\n?/g,`
`).split(`
`),a=[],e=0;for(;e<t.length;){let n=t[e];if(!n.trim()){e++;continue}let o=we.exec(n);if(o){let s=o[1],c=(o[2]||"").toLowerCase(),d=new RegExp(`^\\s*${s[0]}{${s.length},}\\s*$`),u=[];for(e++;e<t.length&&!d.test(t[e]);)u.push(t[e]),e++;if(e<t.length&&e++,c==="embed"){let g=u.map(f=>f.trim()).filter(f=>X.test(f));g.length&&a.push({type:"embed",urls:g})}else if(!(c==="mindmap"||c==="choices"||c==="proposal"||c==="receipt"||c==="sources")){let g=u.join(`
`).replace(/\n+$/,"");g.trim()&&a.push({type:"code",lang:c,text:g})}continue}if(be.test(n)){a.push({type:"break"}),e++;continue}if(X.test(n.trim())){let s=[];for(;e<t.length&&X.test(t[e].trim());)s.push(t[e].trim()),e++;a.push({type:"embed",urls:s});continue}if(ee(n)){let s=[];for(;e<t.length;){let c=ee(t[e]);if(!c)break;s.push(c),e++}a.push({type:"media",items:s});continue}let i=ve.exec(n);if(i){a.push({type:"heading",level:i[1].length,text:A(i[2])}),e++;continue}if(Y.test(n)){let s=[];for(;e<t.length&&Y.test(t[e]);)s.push(Y.exec(t[e])[1]),e++;let c=A(s.join(`
`).trim());c&&a.push({type:"blockquote",text:c});continue}if(Z.test(n)){let s=[];for(;e<t.length&&Z.test(t[e]);){let c=Z.exec(t[e])[1],d=We.exec(c);d?s.push({text:A(d[2]),checked:d[1].toLowerCase()==="x"}):s.push({text:A(c),checked:null}),e++}a.push({type:"list",ordered:!1,items:s});continue}if(j.test(n)){let s=[],c=Number(j.exec(n)[1])||1;for(;e<t.length&&j.test(t[e]);)s.push({text:A(j.exec(t[e])[2]),checked:null}),e++;a.push({type:"list",ordered:!0,start:c,items:s});continue}let l=[n];for(e++;e<t.length&&t[e].trim()&&!we.test(t[e])&&!be.test(t[e])&&!X.test(t[e].trim())&&!ee(t[e])&&!ve.test(t[e])&&!Y.test(t[e])&&!Z.test(t[e])&&!j.test(t[e]);)l.push(t[e]),e++;let h=A(l.join(`
`));h.trim()&&a.push({type:"paragraph",text:h})}return a}function q(r){return r>=11904&&r<=40959||r>=44032&&r<=55215||r>=63744&&r<=64255||r>=65072&&r<=65135||r>=65280&&r<=65376||r>=126976}var et=new Set([" ","i","l","I","j","!","|",":",";",",",".","'",'"']),tt=new Set(["t","f","r","1","(",")","[","]","-","/"]),rt=new Set(["W","M","m","w","@","%","&","\u2014","\u2013"]);function oe(r){let t=r.codePointAt(0);return q(t)?1:et.has(r)?.32:tt.has(r)?.44:rt.has(r)||t>=65&&t<=90?.76:.61}function Ie(r){return String(r||"").replace(/\*\*|__|==|`|~~/g,"").replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g,"$1").replace(/(?<![A-Za-z0-9])_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/g,"$1")}function at(r){let t=0;for(let a of Ie(r))t+=oe(a);return t}function nt(r){let t=[],a=[...Ie(r)],e=0;for(;e<a.length;){let n=a[e];if(q(n.codePointAt(0))){t.push({text:n,w:1,space:!1,cjk:!0}),e++;continue}if(/\s/.test(n)){let l="",h=0;for(;e<a.length&&/\s/.test(a[e]);)l+=a[e],h+=oe(" "),e++;t.push({text:l,w:h,space:!0,cjk:!1});continue}let o="",i=0;for(;e<a.length&&!/\s/.test(a[e])&&!q(a[e].codePointAt(0));)o+=a[e],i+=oe(a[e]),e++;t.push({text:o,w:i,space:!1,cjk:!1})}return t}function R(r,t){let a=0;for(let e of String(r||"").split(`
`)){let n=nt(e);if(!n.length){a+=1;continue}let o=1,i=0;for(let l of n)if(!(l.space&&i===0)){if(i>0&&i+l.w>t){if(l.space){i=0;continue}o+=1,i=0}if(l.w>t){let h=Math.floor(l.w/t),s=l.w-h*t;o+=h,i=s}else i+=l.w}a+=o}return a}function ke(r,t,{atTop:a=!1,hasMore:e=!1}={}){if(r.type==="embed")return r.urls.length*_e+Math.max(0,r.urls.length-1)*re;if(r.type==="media"){let n=Math.min(r.items.length,4),i=n===1&&!!r.items[0].alt?Ze:0;return n===1?(a&&e?t.heroH:182)+i:n===2?168:n===3?213:201}if(r.type==="heading"){let n=r.level===1?t.h1Cpl:r.level===2?t.h2Cpl:r.level===3?t.h3Cpl:t.h4Cpl,o=r.level===1?Ye:r.level===2?Ge:r.level===3?Ke:Qe;return R(r.text,n)*o}if(r.type==="blockquote")return R(r.text,t.cplQuote)*(t.quoteLineHeight||N)+(t.quotePadding??6);if(r.type==="code")return R(r.text,t.cplCode)*ae+ne;if(r.type==="list"){let n=0;for(let o=0;o<r.items.length;o++)o>0&&(n+=Le),n+=R(r.items[o].text,t.cplList)*N;return n}return R(r.text,t.cplBody)*N}function te(r){let t="";for(let a of r){if(!a)continue;if(!t){t=a;continue}let e=[...t].at(-1),n=[...a][0],o=e&&n&&!q(e.codePointAt(0))&&!q(n.codePointAt(0))&&!/\s/.test(e)&&!/\s/.test(n);t+=(o?" ":"")+a}return t}var ot=new Set(["\u3002","\uFF01","\uFF1F","\uFF1B"]),st=new Set([".","!","?",";"]),Ee=new Set(["\u201D",'"',"\u2019","'","\uFF09",")","]","\u300D","\u300F"]);function it(r){let t=[];for(let a of String(r||"").split(`
`)){let e=a.trim();if(!e)continue;let n=0;for(let i=0;i<e.length;i++){let l=e[i],h=ot.has(l),s=st.has(l)&&(i+1===e.length||/\s/.test(e[i+1])||Ee.has(e[i+1]))&&!(l==="."&&/\d/.test(e[i-1]||"")&&/\d/.test(e[i+1]||""));if(!h&&!s)continue;let c=i+1;for(;c<e.length&&Ee.has(e[c]);)c++;let d=e.slice(n,c).trim();d&&t.push(d),n=c,i=c-1}let o=e.slice(n).trim();o&&t.push(o)}return t.length?t:[String(r||"").trim()]}function ht(r,t,a){let e=String(r||"").trim(),n=e.match(/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]|[^\s\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]+|\s+/g)||[e],o="",i=0;for(let l=0;l<n.length;l++){let h=o+n[l];if(R(h.trim(),a)<=t)o=h,i=l+1;else break}return i>0&&i<n.length?[o.trim(),n.slice(i).join("").trim()]:[e,""]}function Ce(r,t,a,e=N){let n=Math.max(1,Math.floor(t/e)),o=it(r),i=[],l=0;for(;l<o.length;){let h=te([...i,o[l]]);if(R(h,a)<=n)i.push(o[l]),l++;else break}return i.length>0&&l<o.length?[te(i),te(o.slice(l))]:i.length===0?ht(r,n,a):[r,""]}function lt(r,t){let a=[],e=[],n=0,o=()=>{e.length&&(a.push(e),e=[],n=0)},i=()=>e.length?Se:0,l=r.slice();for(let h=0;h<l.length;h++){let s=l[h],c=h+1<l.length,d=ke(s,t,{atTop:e.length===0,hasMore:c}),u=i();if(s.type==="heading"&&e.length>0&&c){let g=l[h+1],f=Math.min(ke(g,t),N*1.5);if(n+u+d+Se+f>t.budget){o(),h--;continue}}if(n+u+d<=t.budget){e.push(s),n+=u+d;continue}if(s.type==="embed"&&s.urls.length>1){let g=t.budget-n-u,f=Math.floor((g+re)/(_e+re));if(f>0&&f<s.urls.length){e.push({type:"embed",urls:s.urls.slice(0,f)}),o(),l.splice(h+1,0,{type:"embed",urls:s.urls.slice(f)});continue}}if(s.type==="code"){let g=t.budget-n-u,f=s.text.split(`
`);if(f.length>1&&g>=ne+ae*2){let y=0,_=ne;for(let b=0;b<f.length;b++){let H=R(f[b],t.cplCode)*ae;if(_+H<=g)_+=H,y++;else break}if(y>0&&y<f.length){e.push({type:"code",lang:s.lang,text:f.slice(0,y).join(`
`)}),o(),l.splice(h+1,0,{type:"code",lang:s.lang,text:f.slice(y).join(`
`)});continue}}}if(s.type==="list"&&s.items.length>1){let g=t.budget-n-u,f=0,y=0;for(let _=0;_<s.items.length;_++){let b=R(s.items[_].text,t.cplList)*N+(_>0?Le:0);if(y+b<=g)y+=b,f++;else break}if(f>0&&f<s.items.length){e.push({type:"list",ordered:s.ordered,start:s.start,items:s.items.slice(0,f)}),o(),l.splice(h+1,0,{type:"list",ordered:s.ordered,start:s.ordered?(s.start||1)+f:void 0,items:s.items.slice(f)});continue}}if(s.type==="paragraph"||s.type==="blockquote"){let g=s.type==="blockquote",f=g?t.cplQuote:t.cplBody,y=g&&t.quoteLineHeight||N,_=g?t.quotePadding??6:0,b=t.budget-n-u-_;if(b>=y*2){let[P,B]=Ce(s.text,b,f,y);if(P&&B){e.push({type:s.type,text:P}),o(),l.splice(h+1,0,{type:s.type,text:B});continue}}if(e.length>0){o(),h--;continue}let[H,O]=Ce(s.text,t.budget-_,f,y);if(H&&O){e.push({type:s.type,text:H}),o(),l.splice(h+1,0,{type:s.type,text:O});continue}}if(e.length>0){o(),h--;continue}e.push(s),n+=d}return o(),a}function ct(r){return r.length?r.length===1&&r[0].type==="blockquote"?"quote":r.length<=2&&r[0].type==="heading"&&r[0].level===1&&r.every(a=>a.type==="heading"||a.type==="paragraph")&&r.reduce((a,e)=>a+at(e.text),0)<=60?"cover":"auto":"auto"}function Te(r,{ratio:t="3:4"}={}){let a=he(t),e=Je(r),n=Ve(e),o=[],i=[];for(let c of n)c.type==="break"?(i.length&&o.push(i),i=[]):i.push(c);i.length&&o.push(i);let l=Xe[a],h=[];o.forEach((c,d)=>{let u=ct(c),g=M,f=l&&u==="quote"?{...l,budget:l.budget-(g.markerSize*g.markerLeading+g.markerMarginBottom+g.gap),cplQuote:l.cplBody*15/g.fontSize,quoteLineHeight:g.fontSize*g.leading,quotePadding:0}:l;if(!l)h.push({blocks:c,section:d,layout:u});else for(let y of lt(c,f))h.push({blocks:y,section:d,layout:u})});let s=h.length?h:[{blocks:[],section:0,layout:"auto"}];return{ratio:a,slides:s}}function z(r){let t=[],a=String(r||""),e=o=>{o&&(t.at(-1)?.type==="text"?t.at(-1).text+=o:t.push({type:"text",text:o}))},n=0;for(let o=0;o<a.length;o++){if(a[o]==="\\"){/[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]/.test(a[o+1]||"")&&(e(a.slice(n,o)+a[o+1]),n=o+2),o++;continue}if(a[o]==="`"){let d=G.default.codeEnd(a,o),u=0;for(;a[o+u]==="`";)u++;if(d-o>u*2&&a.slice(d-u,d)==="`".repeat(u)){e(a.slice(n,o));let f=a.slice(o+u,d-u);f.length>=2&&f.startsWith(" ")&&f.endsWith(" ")&&f.trim()&&(f=f.slice(1,-1)),t.push({type:"code",text:f})}else e(a.slice(n,d));n=d,o=d-1;continue}let i=a.slice(o),l=/^(?:\*\*([^*]+)\*\*|__([^_]+)__)/.exec(i),h=!l&&/^~~([^~]+)~~/.exec(i),s=!l&&!h&&G.default.delimiter(a,o)?.open&&G.default.match(i),c=null;if(!l&&!h&&!s){if(a[o]==="*"&&a[o+1]!=="*")c=/^\*([^\s*](?:[^*]*[^\s*])?)\*/.exec(i);else if(a[o]==="_"&&a[o+1]!=="_"&&!/[A-Za-z0-9]/.test(a[o-1]||"")){let d=/^_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/.exec(i);d&&(c=d)}}!l&&!h&&!s&&!c||(e(a.slice(n,o)),l?(t.push({type:"strong",children:z(l[1]??l[2])}),o+=l[0].length-1):h?(t.push({type:"del",children:z(h[1])}),o+=h[0].length-1):s?(t.push({type:"mark",children:z(s.text)}),o+=s.raw.length-1):(t.push({type:"em",children:z(c[1])}),o+=c[0].length-1),n=o+1)}return e(a.slice(n)),t}var D=new Map,dt=new Set;function le({id:r,label:t,scheme:a="light",css:e="",decorate:n=null}){let o=String(r||"").trim().toLowerCase();if(!o)throw new Error("share theme requires an id");let i={id:o,label:t||o,scheme:a,css:e,decorate:n};D.set(o,i),typeof document<"u"&&e&&He(i);for(let l of dt)l(i);return i}function W(r){let t=String(r||"light").trim().toLowerCase();return D.get(t)||D.get("light")}function ce(){return[...D.values()]}function He(r){r.css&&F(`hy-share-theme-${r.id}`,r.css)}function Me(){if(!(typeof document>"u"))for(let r of D.values())He(r)}le({id:"light",label:"Light",scheme:"light",css:`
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
}`});typeof globalThis<"u"&&(globalThis.__hyloShareThemes={register:le,get:W,list:ce});var Re=["box-sizing","display","position","top","right","bottom","left","flex","flex-direction","flex-wrap","align-items","align-self","justify-content","gap","row-gap","column-gap","grid-template-columns","grid-template-rows","grid-column","grid-row","width","min-width","max-width","height","min-height","max-height","margin-top","margin-right","margin-bottom","margin-left","padding-top","padding-right","padding-bottom","padding-left","border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-top-left-radius","border-top-right-radius","border-bottom-right-radius","border-bottom-left-radius","background-color","background-image","background-size","background-position","background-repeat","box-shadow","opacity","overflow","overflow-x","overflow-y","color","font-family","font-size","font-weight","font-style","line-height","letter-spacing","text-align","text-decoration","text-transform","white-space","word-break","overflow-wrap","list-style-type","list-style-position","vertical-align","-webkit-line-clamp","-webkit-box-orient"];function ft(r,t){let a=[r,...r.querySelectorAll("*")],e=[t,...t.querySelectorAll("*")];for(let n=0;n<a.length&&n<e.length;n++){let o=a[n],i=e[n];if(i.nodeType!==1)continue;let l=getComputedStyle(o),h="";for(let c of Re){let d=l.getPropertyValue(c);d&&(h+=`${c}:${d};`)}i.style.cssText=h;let s=getComputedStyle(o,"::before");if(s&&s.content&&s.content!=="none"&&s.content!=="normal"){let c=s.content.replace(/^["']|["']$/g,"");if(c){let d=document.createElement("span");d.textContent=c;let u="";for(let g of Re){let f=s.getPropertyValue(g);f&&(u+=`${g}:${f};`)}d.style.cssText=u,i.prepend(d)}}}}function de(r){return new Promise((t,a)=>{let e=new Image;e.onload=()=>e.decode?e.decode().then(()=>t(e),()=>t(e)):t(e),e.onerror=()=>a(new Error("image load failed")),e.src=r})}async function pt(r){if(!r)return null;if(r.startsWith("data:"))return de(r);let t=r;try{let n=new URL(r,location.href);n.origin!==location.origin&&(n.protocol==="http:"||n.protocol==="https:")&&(t=`/api/embeds/image?url=${encodeURIComponent(n.href)}`)}catch{return null}let a=await fetch(t);if(!a.ok)return null;let e=URL.createObjectURL(await a.blob());try{return await de(e)}finally{URL.revokeObjectURL(e)}}function ut(r,t,a,e,n,o){let i=Math.min(o,e/2,n/2);if(r.beginPath(),i<=0){r.rect(t,a,e,n);return}r.moveTo(t+i,a),r.arcTo(t+e,a,t+e,a+n,i),r.arcTo(t+e,a+n,t,a+n,i),r.arcTo(t,a+n,t,a,i),r.arcTo(t,a,t+e,a,i),r.closePath()}function mt(r,t,a,e,n,o,i,l){let h=t.naturalWidth||t.width,s=t.naturalHeight||t.height;if(!(!h||!s||!n||!o)){if(r.save(),ut(r,a,e,n,o,l),r.clip(),i==="cover"){let c=Math.max(n/h,o/s),d=h*c,u=s*c;r.drawImage(t,a+(n-d)/2,e+(o-u)/2,d,u)}else if(i==="contain"){let c=Math.min(n/h,o/s),d=h*c,u=s*c;r.drawImage(t,a+(n-d)/2,e+(o-u)/2,d,u)}else r.drawImage(t,a,e,n,o);r.restore()}}async function gt(r,t,a,e){let o=[...r.querySelectorAll("img")].map(async i=>{let l=i.getBoundingClientRect();if(l.width<=0||l.height<=0)return null;let h=getComputedStyle(i);if(h.display==="none"||h.visibility==="hidden")return null;let s=i.currentSrc||i.getAttribute("src")||i.src;try{let c=await pt(s);return c?{bitmap:c,x:(l.left-t.left)/a,y:(l.top-t.top)/e,w:l.width/a,h:l.height/e,fit:h.objectFit||"fill",radius:parseFloat(h.borderTopLeftRadius)||0}:null}catch{return null}});return(await Promise.all(o)).filter(Boolean)}function yt(r=new Date,t=0,a=1){let e=o=>String(o).padStart(2,"0"),n=[r.getFullYear(),e(r.getMonth()+1),e(r.getDate()),"-",e(r.getHours()),e(r.getMinutes()),e(r.getSeconds())].join("");return a>1?`hylo-share-${n}-${e(t+1)}.png`:`hylo-share-${n}.png`}async function xt(r,t=3){let a=r.getBoundingClientRect(),e=Math.max(1,Math.round(r.offsetWidth||a.width)),n=Math.max(1,Math.round(r.offsetHeight||a.height)),o=a.width>0?a.width/e:1,i=a.height>0?a.height/n:1,l=gt(r,a,o,i),h=r.cloneNode(!0);ft(r,h);for(let y of h.querySelectorAll(".hy-share-overflow"))y.remove();for(let y of h.querySelectorAll("img"))y.removeAttribute("src"),y.style.visibility="hidden";h.style.transform="none",h.style.width=`${e}px`,h.style.height=`${n}px`,h.style.maxWidth="none",h.style.margin="0",h.style.border="none",h.style.borderRadius="0",h.style.boxShadow="none",h.setAttribute("xmlns","http://www.w3.org/1999/xhtml");let s=new XMLSerializer().serializeToString(h),c=`<svg xmlns="http://www.w3.org/2000/svg" width="${e}" height="${n}" viewBox="0 0 ${e} ${n}"><foreignObject width="100%" height="100%">${s}</foreignObject></svg>`,[d,u]=await Promise.all([de(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(c)}`),l]),g=document.createElement("canvas");g.width=e*t,g.height=n*t;let f=g.getContext("2d");f.scale(t,t),f.drawImage(d,0,0,e,n);for(let y of u)mt(f,y.bitmap,y.x,y.y,y.w,y.h,y.fit,y.radius);return new Promise((y,_)=>{g.toBlob(b=>b?y(b):_(new Error("png encode failed")),"image/png")})}function fe(){return typeof window<"u"&&!!(window.hyloDesktop&&typeof window.hyloDesktop.saveToDownloads=="function")}async function $e(r){if(!fe())throw new Error("desktop save unavailable");let t=Array.isArray(r)?r:[r],a=new Date,e=[];for(let n=0;n<t.length;n++){let o=await xt(t[n]),i=yt(a,n,t.length),l=Array.from(new Uint8Array(await o.arrayBuffer()));await window.hyloDesktop.saveToDownloads(i,l),e.push(i)}return e}var Ne="data:image/png;base64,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";var vt="hy-share-doc-style",Ae="hylo.share.prefs.v1",wt=`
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
  gap:${M.gap}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body::before{
  content:"\u201C";
  display:block;
  font-family:Georgia,"Songti SC",serif;
  font-size:${M.markerSize}px;
  line-height:${M.markerLeading};
  color:var(--share-accent);
  opacity:0.45;
  margin-bottom:${M.markerMarginBottom}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-quote{
  border-left:none;
  padding:0;
  color:var(--share-fg);
  font-size:${M.fontSize}px;
  line-height:${M.leading};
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
`;function St(){try{let r=JSON.parse(localStorage.getItem(Ae)||"null");if(r&&typeof r=="object")return{theme:W(r.theme).id,ratio:he(r.ratio)}}catch{}return{theme:"light",ratio:"3:4"}}function kt(r){try{localStorage.setItem(Ae,JSON.stringify({theme:r.theme,ratio:r.ratio}))}catch{}}function Et(){let r=document.createElement("span");r.className="hy-share-brand";let t=document.createElement("img");t.src=Ne,t.alt="",t.setAttribute("aria-hidden","true"),t.className="hy-share-brand-logo";let a=document.createElement("span");return a.className="hy-share-brand-name",a.textContent="HYLO",r.append(t,a),r}function Ct(r,t){let a=String(r||"").trim();if(!a)return"";if(t)return`/api/images/serve?name=${encodeURIComponent(a)}`;if(/^[a-z][a-z0-9+.-]*:/i.test(a)||a.startsWith("//")||a.startsWith("/api/"))return a;let n=a.replace(/[?#].*$/,"").split("/").filter(i=>i&&i!=="."&&i!==".."),o=n.pop();return o?n.length?`/api/images/at?dir=${encodeURIComponent("/"+n.join("/"))}&name=${encodeURIComponent(o)}`:`/api/images/serve?name=${encodeURIComponent(o)}`:a}function _t(r,t,a){let n=r.blocks[t].items.length,o=r.blocks.filter((c,d)=>d!==t),i=o.some(c=>c.type==="embed"),l=o.some(c=>c.type==="list"),h=o.reduce((c,d)=>c+(d.text?d.text.length:0),0),s=a!=="auto"&&!i&&!l&&o.length<=1&&h<=60;return n>1?s?"gallery-grid":"grid":s?"gallery":t===0&&o.length>0&&r.layout!=="cover"?"hero":"inline"}function Lt(r,t,a,e,n){let i=r.blocks[t].items.slice(0,4),l=_t(r,t,a),h=document.createElement("figure");h.className="hy-share-media",l==="hero"?h.classList.add("hy-share-media--hero"):l==="gallery"?h.classList.add("hy-share-media--gallery"):l==="grid"?h.classList.add("hy-share-media--grid"):l==="gallery-grid"?h.classList.add("hy-share-media--gallery","hy-share-media--grid"):h.classList.add("hy-share-media--inline"),h.dataset.count=String(i.length);let s=document.createElement("div");s.className="hy-share-media-frame";for(let c of i){let d=document.createElement("img");d.className="hy-share-img",d.src=e(c.src,c.wiki),d.alt=c.alt||"",d.addEventListener("load",n,{once:!0}),s.appendChild(d)}if(h.appendChild(s),i.length===1&&i[0].alt){let c=document.createElement("figcaption");c.className="hy-share-caption",c.textContent=i[0].alt,h.appendChild(c)}return h}function U(r,t){String(t||"").split(`
`).forEach((e,n)=>{n>0&&r.appendChild(document.createElement("br")),ze(r,z(e))})}function ze(r,t){for(let a of t)if(a.type==="text")r.appendChild(document.createTextNode(a.text));else if(a.type==="code"){let e=document.createElement("code");e.textContent=a.text,r.appendChild(e)}else{let e=document.createElement(a.type);ze(e,a.children||[]),r.appendChild(e)}}function It({host:r,getPrefs:t,onSelect:a,onDownload:e}){let n=0,o=xe(r),i=o.makePicker({getValue:()=>t().theme,getItems:()=>ce().map(s=>({value:s.id,label:s.label})),onSelect:s=>a("theme",s)}),l=o.makePicker({getValue:()=>t().ratio,getItems:()=>ie.map(s=>({value:s,label:s})),onSelect:s=>a("ratio",s)}),h=document.createElement("div");if(h.className="hy-share-controls",h.append(i.holder,l.holder),e&&fe()){let s=ge("arrow-down","Save image",async c=>{if(c.stopPropagation(),o.closeMenu(),!s.disabled){s.disabled=!0;try{await e(),clearTimeout(n),s.replaceChildren(V("check")),n=setTimeout(()=>{s.replaceChildren(V("arrow-down"))},1500)}finally{s.disabled=!1}}});h.append(s)}return r&&r.replaceChildren(h),{sync(s){let c=W(s.theme);i.setLabel(c?c.label:s.theme),l.setLabel(s.ratio)},destroy(){clearTimeout(n),o.destroy(),h.remove()}}}function Xt(r,t,a={}){ye(),F(vt,wt),Me();let e=document.createElement("div");e.className="hy-share-view";let n=a.dock==="right"?"right":"bottom";e.dataset.dock=n;let o=document.createElement("div");o.className="hy-share-stage";let i=document.createElement("div");i.className="hy-share-track",o.appendChild(i),e.append(o),r.replaceChildren(e);let l=String(t||""),h=St(),s=[],c=[],d=[],u=0,g=(m,w)=>w&&a.resolveImageSrc?a.resolveImageSrc(m):!w&&a.resolveMarkdownImageSrc?a.resolveMarkdownImageSrc(m):Ct(m,w),f=(m,w)=>m==="3:4"?Math.round(w*4/3):m==="1:1"?w:m==="16:9"?Math.round(w*9/16):0,y=()=>{let m=h.ratio,w=m==="auto",x=m==="16:9",T=c.length>1,p=x?560:396,k=Math.max(180,(o.clientWidth||p)-32),E=Math.max(160,(o.clientHeight||300)-32),C=f(m,p),L;if(n==="right")L=Math.min(p,k);else if(L=T?x?Math.min(360,k*.78):Math.min(260,k*.68):Math.min(x?440:300,k),C>0){let Q=Math.floor(E/C*p);L=Math.min(L,Math.max(160,Q))}let I=Math.min(1,L/p),$=I<1?`scale(${I})`:"",S=`${Math.round(p*I)}px`;for(let v of c){let Q=C||v.canvas.offsetHeight||528,J=`${Math.round(Q*I)}px`;v.lastTf!==$&&(v.canvas.style.transform=$,v.lastTf=$),v.lastW!==S&&(v.slot.style.width=S,v.lastW=S),v.lastH!==J&&(v.slot.style.height=J,v.lastH=J);let ue=w||!(v.body.scrollHeight>v.body.clientHeight+2||v.surface.scrollHeight>v.surface.clientHeight+2);v.overflowBadge.hidden!==ue&&(v.overflowBadge.hidden=ue)}},_=()=>{u=0,y()},b=()=>{u||(u=requestAnimationFrame(_))},H=new ResizeObserver(b),O=new MutationObserver(b),P=new ResizeObserver(b);P.observe(o);let B=It({host:a.actionsEl||null,getPrefs:()=>h,onSelect:(m,w)=>{h={...h,[m]:w},kt(h),K(l)},onDownload:()=>$e(c.map(m=>m.canvas))}),pe=()=>{H.disconnect(),O.disconnect();for(let m of s)m.destroy();s=[];for(let m of d)m();d=[],c=[]},Oe=(m,w,x,T)=>{if(x.type==="embed"){let p=document.createElement("div");p.className="hy-share-embed",m.appendChild(p),s.push(me(p,x.urls.join(`
`),{}))}else if(x.type==="media")m.appendChild(Lt(w,T,h.ratio,g,b));else if(x.type==="heading"){let p=document.createElement(`h${x.level}`);p.className=`hy-share-h${x.level}`,U(p,x.text),m.appendChild(p)}else if(x.type==="blockquote"){let p=document.createElement("blockquote");p.className="hy-share-quote",U(p,x.text),m.appendChild(p)}else if(x.type==="code"){let p=document.createElement("pre");p.className="hy-share-code";let k=document.createElement("code");k.textContent=x.text,p.appendChild(k),m.appendChild(p)}else if(x.type==="paragraph"){let p=document.createElement("p");U(p,x.text),m.appendChild(p)}else if(x.type==="list"){let p=document.createElement(x.ordered?"ol":"ul");x.ordered&&x.start>1&&(p.start=x.start),!x.ordered&&x.items.some(E=>E.checked!==null)&&(p.className="hy-share-tasks");for(let E of x.items){let C=document.createElement("li");if(E.checked!==null){let L=document.createElement("span");L.className="hy-share-task-box",L.textContent=E.checked?"\u2611":"\u2610",C.appendChild(L);let I=document.createElement("span");E.checked&&(I.className="hy-share-task-done"),U(I,E.text),C.appendChild(I)}else U(C,E.text);p.appendChild(C)}m.appendChild(p)}},Pe=(m,w,x,T)=>{let p=document.createElement("div");p.className="hy-share-canvas",p.dataset.theme=T.id,p.dataset.ratio=h.ratio,p.dataset.layout=m.layout,p.dataset.scheme=T.scheme;let k=document.createElement("div");k.className="hy-share-frame";let E=document.createElement("div");E.className="hy-share-surface";let C=document.createElement("main");C.className="hy-share-body";let L=document.createElement("footer");L.className="hy-share-foot";let I=document.createElement("div");if(I.className="hy-share-overflow",I.textContent="\u5185\u5BB9\u8D85\u51FA\u753B\u5E03\uFF0C\u53EF\u7528 --- \u624B\u52A8\u5206\u9875",I.hidden=!0,L.appendChild(Et()),x>1){let S=document.createElement("span");S.className="hy-share-page",S.textContent=`${w+1} / ${x}`,L.appendChild(S)}if(!m.blocks.length){let S=document.createElement("div");S.className="hy-share-empty",S.textContent="\u5199\u4E0B\u8981\u5206\u4EAB\u7684\u5185\u5BB9\u2026",C.appendChild(S)}m.blocks.forEach((S,v)=>{Oe(C,m,S,v)});let $=document.createElement("div");if($.className="hy-share-slot",E.append(C,L),k.appendChild(E),p.append(k,I),$.appendChild(p),h.ratio==="auto"&&H.observe(p),H.observe(E),O.observe(C,{childList:!0,subtree:!0}),typeof T.decorate=="function"){let S=T.decorate(p,h);typeof S=="function"&&d.push(S)}return c.push({slot:$,canvas:p,surface:E,body:C,overflowBadge:I,lastTf:null,lastW:"",lastH:""}),$},K=m=>{l=String(m||""),pe();let w=Te(l,{ratio:h.ratio}),x=W(h.theme),T=w.slides.length;e.dataset.ratio=h.ratio,e.dataset.multi=T>1?"true":"false",i.replaceChildren(),w.slides.forEach((p,k)=>{i.appendChild(Pe(p,k,T,x))}),B.sync(h),y(),b()};return K(l),{update(m){K(m)},setDock(m){n=m==="right"?"right":"bottom",e.dataset.dock=n,b()},destroy(){u&&cancelAnimationFrame(u),P.disconnect(),B.destroy(),pe()}}}export{Xt as mount};

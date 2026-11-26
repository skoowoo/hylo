import{a as je}from"./chunk-LOARXR25.js";import{b as ge}from"./chunk-7NPZ24XK.js";import{b as me}from"./chunk-X6YNDDD6.js";import{d as ee,g as Y}from"./chunk-62T4I72J.js";import{b as ze}from"./chunk-EK7ODJWE.js";var X=ze(je(),1);var N={fontSize:17,leading:1.6,markerSize:48,markerLeading:.8,markerMarginBottom:-4,gap:14};var le=["3:4","1:1","16:9","auto"],ye=/^\s*---+\s*$/,Ue=/^---[ \t]*$/,Pe=/^(?:---|\.\.\.)[ \t]*$/,K=/^https?:\/\/\S+$/i,xe=/^(#{1,4})\s+(.+?)\s*#*\s*$/,Z=/^\s*[-*+]\s+(.*)$/,O=/^\s*(\d+)[.)]\s+(.*)$/,Oe=/^\[([ xX])\]\s+(.*)$/,G=/^\s*>\s?(.*)$/,qe=/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/,Be=/^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/,be=/^\s*(`{3,}|~{3,})\s*([^\s`~]*).*$/,We={"3:4":{budget:454,cplBody:23,cplList:21.4,cplQuote:21.6,cplCode:35,h1Cpl:18,h2Cpl:20.8,h3Cpl:22,h4Cpl:24,heroH:188},"1:1":{budget:322,cplBody:23,cplList:21.4,cplQuote:21.6,cplCode:35,h1Cpl:18,h2Cpl:20.8,h3Cpl:22,h4Cpl:24,heroH:152},"16:9":{budget:240,cplBody:33.8,cplList:31.8,cplQuote:32.2,cplCode:52,h1Cpl:27,h2Cpl:30.8,h3Cpl:32.8,h4Cpl:35.5,heroH:122}},ve=10,ke=128,ae=8,Fe=21,z=24.3,Ye=25.7,Ke=23.1,Ze=22.5,Ge=20.3,ne=18,oe=22,Ce=4;function ce(r){let t=String(r||"").trim().toLowerCase();return le.includes(t)?t:"3:4"}function Xe(r){let t=String(r||"").replace(/\r\n?/g,`
`),a=t.split(`
`);if(a.length<2||!Ue.test(a[0]))return t;for(let e=1;e<a.length;e++)if(Pe.test(a[e]))return a.slice(e+1).join(`
`).replace(/^\n+/,"");return t}function te(r){let t=r.trim(),a=qe.exec(t);if(a)return{src:a[2],alt:a[1].trim(),wiki:!1};let e=Be.exec(t);return e?{src:e[1].trim(),alt:(e[2]||"").trim(),wiki:!0}:null}function U(r){return String(r||"").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,"$1").replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(t,a,e)=>e||a)}function Qe(r){let t=String(r||"").replace(/\r\n?/g,`
`).split(`
`),a=[],e=0;for(;e<t.length;){let n=t[e];if(!n.trim()){e++;continue}let o=be.exec(n);if(o){let l=o[1],h=(o[2]||"").toLowerCase(),f=new RegExp(`^\\s*${l[0]}{${l.length},}\\s*$`),u=[];for(e++;e<t.length&&!f.test(t[e]);)u.push(t[e]),e++;if(e<t.length&&e++,h==="embed"){let d=u.map(p=>p.trim()).filter(p=>K.test(p));d.length&&a.push({type:"embed",urls:d})}else if(!(h==="mindmap"||h==="choices"||h==="proposal"||h==="receipt"||h==="sources")){let d=u.join(`
`).replace(/\n+$/,"");d.trim()&&a.push({type:"code",lang:h,text:d})}continue}if(ye.test(n)){a.push({type:"break"}),e++;continue}if(K.test(n.trim())){let l=[];for(;e<t.length&&K.test(t[e].trim());)l.push(t[e].trim()),e++;a.push({type:"embed",urls:l});continue}if(te(n)){let l=[];for(;e<t.length;){let h=te(t[e]);if(!h)break;l.push(h),e++}a.push({type:"media",items:l});continue}let s=xe.exec(n);if(s){a.push({type:"heading",level:s[1].length,text:U(s[2])}),e++;continue}if(G.test(n)){let l=[];for(;e<t.length&&G.test(t[e]);)l.push(G.exec(t[e])[1]),e++;let h=U(l.join(`
`).trim());h&&a.push({type:"blockquote",text:h});continue}if(Z.test(n)){let l=[];for(;e<t.length&&Z.test(t[e]);){let h=Z.exec(t[e])[1],f=Oe.exec(h);f?l.push({text:U(f[2]),checked:f[1].toLowerCase()==="x"}):l.push({text:U(h),checked:null}),e++}a.push({type:"list",ordered:!1,items:l});continue}if(O.test(n)){let l=[],h=Number(O.exec(n)[1])||1;for(;e<t.length&&O.test(t[e]);)l.push({text:U(O.exec(t[e])[2]),checked:null}),e++;a.push({type:"list",ordered:!0,start:h,items:l});continue}let c=[n];for(e++;e<t.length&&t[e].trim()&&!be.test(t[e])&&!ye.test(t[e])&&!K.test(t[e].trim())&&!te(t[e])&&!xe.test(t[e])&&!G.test(t[e])&&!Z.test(t[e])&&!O.test(t[e]);)c.push(t[e]),e++;let i=U(c.join(`
`));i.trim()&&a.push({type:"paragraph",text:i})}return a}function q(r){return r>=11904&&r<=40959||r>=44032&&r<=55215||r>=63744&&r<=64255||r>=65072&&r<=65135||r>=65280&&r<=65376||r>=126976}var Je=new Set([" ","i","l","I","j","!","|",":",";",",",".","'",'"']),Ve=new Set(["t","f","r","1","(",")","[","]","-","/"]),et=new Set(["W","M","m","w","@","%","&","\u2014","\u2013"]);function se(r){let t=r.codePointAt(0);return q(t)?1:Je.has(r)?.32:Ve.has(r)?.44:et.has(r)||t>=65&&t<=90?.76:.61}function _e(r){return String(r||"").replace(/\*\*|__|==|`|~~/g,"").replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g,"$1").replace(/(?<![A-Za-z0-9])_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/g,"$1")}function tt(r){let t=0;for(let a of _e(r))t+=se(a);return t}function rt(r){let t=[],a=[..._e(r)],e=0;for(;e<a.length;){let n=a[e];if(q(n.codePointAt(0))){t.push({text:n,w:1,space:!1,cjk:!0}),e++;continue}if(/\s/.test(n)){let c="",i=0;for(;e<a.length&&/\s/.test(a[e]);)c+=a[e],i+=se(" "),e++;t.push({text:c,w:i,space:!0,cjk:!1});continue}let o="",s=0;for(;e<a.length&&!/\s/.test(a[e])&&!q(a[e].codePointAt(0));)o+=a[e],s+=se(a[e]),e++;t.push({text:o,w:s,space:!1,cjk:!1})}return t}function H(r,t){let a=0;for(let e of String(r||"").split(`
`)){let n=rt(e);if(!n.length){a+=1;continue}let o=1,s=0;for(let c of n)if(!(c.space&&s===0)){if(s>0&&s+c.w>t){if(c.space){s=0;continue}o+=1,s=0}if(c.w>t){let i=Math.floor(c.w/t),l=c.w-i*t;o+=i,s=l}else s+=c.w}a+=o}return a}function we(r,t,{atTop:a=!1,hasMore:e=!1}={}){if(r.type==="embed")return r.urls.length*ke+Math.max(0,r.urls.length-1)*ae;if(r.type==="media"){let n=Math.min(r.items.length,4),s=n===1&&!!r.items[0].alt?Fe:0;return n===1?(a&&e?t.heroH:182)+s:n===2?168:n===3?213:201}if(r.type==="heading"){let n=r.level===1?t.h1Cpl:r.level===2?t.h2Cpl:r.level===3?t.h3Cpl:t.h4Cpl,o=r.level===1?Ye:r.level===2?Ke:r.level===3?Ze:Ge;return H(r.text,n)*o}if(r.type==="blockquote")return H(r.text,t.cplQuote)*(t.quoteLineHeight||z)+(t.quotePadding??6);if(r.type==="code")return H(r.text,t.cplCode)*ne+oe;if(r.type==="list"){let n=0;for(let o=0;o<r.items.length;o++)o>0&&(n+=Ce),n+=H(r.items[o].text,t.cplList)*z;return n}return H(r.text,t.cplBody)*z}function re(r){let t="";for(let a of r){if(!a)continue;if(!t){t=a;continue}let e=[...t].at(-1),n=[...a][0],o=e&&n&&!q(e.codePointAt(0))&&!q(n.codePointAt(0))&&!/\s/.test(e)&&!/\s/.test(n);t+=(o?" ":"")+a}return t}var at=new Set(["\u3002","\uFF01","\uFF1F","\uFF1B"]),nt=new Set([".","!","?",";"]),Ee=new Set(["\u201D",'"',"\u2019","'","\uFF09",")","]","\u300D","\u300F"]);function ot(r){let t=[];for(let a of String(r||"").split(`
`)){let e=a.trim();if(!e)continue;let n=0;for(let s=0;s<e.length;s++){let c=e[s],i=at.has(c),l=nt.has(c)&&(s+1===e.length||/\s/.test(e[s+1])||Ee.has(e[s+1]))&&!(c==="."&&/\d/.test(e[s-1]||"")&&/\d/.test(e[s+1]||""));if(!i&&!l)continue;let h=s+1;for(;h<e.length&&Ee.has(e[h]);)h++;let f=e.slice(n,h).trim();f&&t.push(f),n=h,s=h-1}let o=e.slice(n).trim();o&&t.push(o)}return t.length?t:[String(r||"").trim()]}function st(r,t,a){let e=String(r||"").trim(),n=e.match(/[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]|[^\s\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]+|\s+/g)||[e],o="",s=0;for(let c=0;c<n.length;c++){let i=o+n[c];if(H(i.trim(),a)<=t)o=i,s=c+1;else break}return s>0&&s<n.length?[o.trim(),n.slice(s).join("").trim()]:[e,""]}function Se(r,t,a,e=z){let n=Math.max(1,Math.floor(t/e)),o=ot(r),s=[],c=0;for(;c<o.length;){let i=re([...s,o[c]]);if(H(i,a)<=n)s.push(o[c]),c++;else break}return s.length>0&&c<o.length?[re(s),re(o.slice(c))]:s.length===0?st(r,n,a):[r,""]}function it(r,t){let a=[],e=[],n=0,o=()=>{e.length&&(a.push(e),e=[],n=0)},s=()=>e.length?ve:0,c=r.slice();for(let i=0;i<c.length;i++){let l=c[i],h=i+1<c.length,f=we(l,t,{atTop:e.length===0,hasMore:h}),u=s();if(l.type==="heading"&&e.length>0&&h){let d=c[i+1],p=Math.min(we(d,t),z*1.5);if(n+u+f+ve+p>t.budget){o(),i--;continue}}if(n+u+f<=t.budget){e.push(l),n+=u+f;continue}if(l.type==="embed"&&l.urls.length>1){let d=t.budget-n-u,p=Math.floor((d+ae)/(ke+ae));if(p>0&&p<l.urls.length){e.push({type:"embed",urls:l.urls.slice(0,p)}),o(),c.splice(i+1,0,{type:"embed",urls:l.urls.slice(p)});continue}}if(l.type==="code"){let d=t.budget-n-u,p=l.text.split(`
`);if(p.length>1&&d>=oe+ne*2){let y=0,v=oe;for(let b=0;b<p.length;b++){let I=H(p[b],t.cplCode)*ne;if(v+I<=d)v+=I,y++;else break}if(y>0&&y<p.length){e.push({type:"code",lang:l.lang,text:p.slice(0,y).join(`
`)}),o(),c.splice(i+1,0,{type:"code",lang:l.lang,text:p.slice(y).join(`
`)});continue}}}if(l.type==="list"&&l.items.length>1){let d=t.budget-n-u,p=0,y=0;for(let v=0;v<l.items.length;v++){let b=H(l.items[v].text,t.cplList)*z+(v>0?Ce:0);if(y+b<=d)y+=b,p++;else break}if(p>0&&p<l.items.length){e.push({type:"list",ordered:l.ordered,start:l.start,items:l.items.slice(0,p)}),o(),c.splice(i+1,0,{type:"list",ordered:l.ordered,start:l.ordered?(l.start||1)+p:void 0,items:l.items.slice(p)});continue}}if(l.type==="paragraph"||l.type==="blockquote"){let d=l.type==="blockquote",p=d?t.cplQuote:t.cplBody,y=d&&t.quoteLineHeight||z,v=d?t.quotePadding??6:0,b=t.budget-n-u-v;if(b>=y*2){let[D,M]=Se(l.text,b,p,y);if(D&&M){e.push({type:l.type,text:D}),o(),c.splice(i+1,0,{type:l.type,text:M});continue}}if(e.length>0){o(),i--;continue}let[I,R]=Se(l.text,t.budget-v,p,y);if(I&&R){e.push({type:l.type,text:I}),o(),c.splice(i+1,0,{type:l.type,text:R});continue}}if(e.length>0){o(),i--;continue}e.push(l),n+=f}return o(),a}function lt(r){return r.length?r.length===1&&r[0].type==="blockquote"?"quote":r.length<=2&&r[0].type==="heading"&&r[0].level===1&&r.every(a=>a.type==="heading"||a.type==="paragraph")&&r.reduce((a,e)=>a+tt(e.text),0)<=60?"cover":"auto":"auto"}function Le(r,{ratio:t="3:4"}={}){let a=ce(t),e=Xe(r),n=Qe(e),o=[],s=[];for(let h of n)h.type==="break"?(s.length&&o.push(s),s=[]):s.push(h);s.length&&o.push(s);let c=We[a],i=[];o.forEach((h,f)=>{let u=lt(h),d=N,p=c&&u==="quote"?{...c,budget:c.budget-(d.markerSize*d.markerLeading+d.markerMarginBottom+d.gap),cplQuote:c.cplBody*15/d.fontSize,quoteLineHeight:d.fontSize*d.leading,quotePadding:0}:c;if(!c)i.push({blocks:h,section:f,layout:u});else for(let y of it(h,p))i.push({blocks:y,section:f,layout:u})});let l=i.length?i:[{blocks:[],section:0,layout:"auto"}];return{ratio:a,slides:l}}function P(r){let t=[],a=String(r||""),e=o=>{o&&(t.at(-1)?.type==="text"?t.at(-1).text+=o:t.push({type:"text",text:o}))},n=0;for(let o=0;o<a.length;o++){if(a[o]==="\\"){/[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]/.test(a[o+1]||"")&&(e(a.slice(n,o)+a[o+1]),n=o+2),o++;continue}if(a[o]==="`"){let f=X.default.codeEnd(a,o),u=0;for(;a[o+u]==="`";)u++;if(f-o>u*2&&a.slice(f-u,f)==="`".repeat(u)){e(a.slice(n,o));let p=a.slice(o+u,f-u);p.length>=2&&p.startsWith(" ")&&p.endsWith(" ")&&p.trim()&&(p=p.slice(1,-1)),t.push({type:"code",text:p})}else e(a.slice(n,f));n=f,o=f-1;continue}let s=a.slice(o),c=/^(?:\*\*([^*]+)\*\*|__([^_]+)__)/.exec(s),i=!c&&/^~~([^~]+)~~/.exec(s),l=!c&&!i&&X.default.delimiter(a,o)?.open&&X.default.match(s),h=null;if(!c&&!i&&!l){if(a[o]==="*"&&a[o+1]!=="*")h=/^\*([^\s*](?:[^*]*[^\s*])?)\*/.exec(s);else if(a[o]==="_"&&a[o+1]!=="_"&&!/[A-Za-z0-9]/.test(a[o-1]||"")){let f=/^_([^\s_](?:[^_]*[^\s_])?)_(?![A-Za-z0-9])/.exec(s);f&&(h=f)}}!c&&!i&&!l&&!h||(e(a.slice(n,o)),c?(t.push({type:"strong",children:P(c[1]??c[2])}),o+=c[0].length-1):i?(t.push({type:"del",children:P(i[1])}),o+=i[0].length-1):l?(t.push({type:"mark",children:P(l.text)}),o+=l.raw.length-1):(t.push({type:"em",children:P(h[1])}),o+=h[0].length-1),n=o+1)}return e(a.slice(n)),t}var B=new Map,ct=new Set;function he({id:r,label:t,scheme:a="light",css:e="",decorate:n=null}){let o=String(r||"").trim().toLowerCase();if(!o)throw new Error("share theme requires an id");let s={id:o,label:t||o,scheme:a,css:e,decorate:n};B.set(o,s),typeof document<"u"&&e&&Te(s);for(let c of ct)c(s);return s}function W(r){let t=String(r||"light").trim().toLowerCase();return B.get(t)||B.get("light")}function de(){return[...B.values()]}function Te(r){r.css&&Y(`hy-share-theme-${r.id}`,r.css)}function Me(){if(!(typeof document>"u"))for(let r of B.values())Te(r)}he({id:"light",label:"Light",scheme:"light",css:`
.hy-share-canvas[data-theme="light"]{
  --share-frame-bg:#ffffff;
  --share-frame-pad:0px;
  --share-bg:#ffffff;
  --share-surface-soft:oklch(0.9617 0.003 var(--accent-h,275.2));
  --share-fg:oklch(0.2092 0.0061 var(--accent-h,275.2));
  --share-body:oklch(0.3694 0.008 var(--accent-h,275.2));
  --share-muted:oklch(0.5295 0.008 var(--accent-h,275.2));
  --share-line:oklch(0.2092 0.0061 var(--accent-h,275.2) / 0.11);
  --share-accent:var(--accent,#5e6ad2);
  --share-mark-bg:var(--highlight-bg-light,rgba(250,204,21,0.34));
  --share-border:1px solid oklch(0.2092 0.0061 var(--accent-h,275.2) / 0.09);
  --share-radius:0px;
  --share-shadow:none;
}`});he({id:"dark",label:"Dark",scheme:"dark",css:`
.hy-share-canvas[data-theme="dark"]{
  --share-frame-bg:oklch(0.2146 0.004 var(--accent-h,275.2));
  --share-frame-pad:0px;
  --share-bg:oklch(0.2146 0.004 var(--accent-h,275.2));
  --share-surface-soft:oklch(0.265 0.004 var(--accent-h,275.2));
  --share-fg:oklch(0.965 0.004 var(--accent-h,275.2));
  --share-body:oklch(0.888 0.004 var(--accent-h,275.2));
  --share-muted:oklch(0.68 0.004 var(--accent-h,275.2));
  --share-line:oklch(0.965 0.004 var(--accent-h,275.2) / 0.12);
  --share-accent:#7b86e8;
  --share-mark-bg:var(--highlight-bg-dark,rgba(250,204,21,0.24));
  --share-border:1px solid oklch(0.965 0.004 var(--accent-h,275.2) / 0.10);
  --share-radius:0px;
  --share-shadow:none;
}`});typeof globalThis<"u"&&(globalThis.__hyloShareThemes={register:he,get:W,list:de});var Re=["box-sizing","display","position","top","right","bottom","left","flex","flex-direction","flex-wrap","align-items","align-self","justify-content","gap","row-gap","column-gap","grid-template-columns","grid-template-rows","grid-column","grid-row","width","min-width","max-width","height","min-height","max-height","margin-top","margin-right","margin-bottom","margin-left","padding-top","padding-right","padding-bottom","padding-left","border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-top-left-radius","border-top-right-radius","border-bottom-right-radius","border-bottom-left-radius","background-color","background-image","background-size","background-position","background-repeat","box-shadow","opacity","overflow","overflow-x","overflow-y","color","font-family","font-size","font-weight","font-style","line-height","letter-spacing","text-align","text-decoration","text-transform","white-space","word-break","overflow-wrap","list-style-type","list-style-position","vertical-align","-webkit-line-clamp","-webkit-box-orient"];function ht(r,t){let a=[r,...r.querySelectorAll("*")],e=[t,...t.querySelectorAll("*")];for(let n=0;n<a.length&&n<e.length;n++){let o=a[n],s=e[n];if(s.nodeType!==1)continue;let c=getComputedStyle(o),i="";for(let h of Re){let f=c.getPropertyValue(h);f&&(i+=`${h}:${f};`)}s.style.cssText=i;let l=getComputedStyle(o,"::before");if(l&&l.content&&l.content!=="none"&&l.content!=="normal"){let h=l.content.replace(/^["']|["']$/g,"");if(h){let f=document.createElement("span");f.textContent=h;let u="";for(let d of Re){let p=l.getPropertyValue(d);p&&(u+=`${d}:${p};`)}f.style.cssText=u,s.prepend(f)}}}}function fe(r){return new Promise((t,a)=>{let e=new Image;e.onload=()=>e.decode?e.decode().then(()=>t(e),()=>t(e)):t(e),e.onerror=()=>a(new Error("image load failed")),e.src=r})}async function dt(r){if(!r)return null;if(r.startsWith("data:"))return fe(r);let t=r;try{let n=new URL(r,location.href);n.origin!==location.origin&&(n.protocol==="http:"||n.protocol==="https:")&&(t=`/api/embeds/image?url=${encodeURIComponent(n.href)}`)}catch{return null}let a=await fetch(t);if(!a.ok)return null;let e=URL.createObjectURL(await a.blob());try{return await fe(e)}finally{URL.revokeObjectURL(e)}}function ft(r,t,a,e,n,o){let s=Math.min(o,e/2,n/2);if(r.beginPath(),s<=0){r.rect(t,a,e,n);return}r.moveTo(t+s,a),r.arcTo(t+e,a,t+e,a+n,s),r.arcTo(t+e,a+n,t,a+n,s),r.arcTo(t,a+n,t,a,s),r.arcTo(t,a,t+e,a,s),r.closePath()}function pt(r,t,a,e,n,o,s,c){let i=t.naturalWidth||t.width,l=t.naturalHeight||t.height;if(!(!i||!l||!n||!o)){if(r.save(),ft(r,a,e,n,o,c),r.clip(),s==="cover"){let h=Math.max(n/i,o/l),f=i*h,u=l*h;r.drawImage(t,a+(n-f)/2,e+(o-u)/2,f,u)}else if(s==="contain"){let h=Math.min(n/i,o/l),f=i*h,u=l*h;r.drawImage(t,a+(n-f)/2,e+(o-u)/2,f,u)}else r.drawImage(t,a,e,n,o);r.restore()}}async function ut(r,t,a,e){let o=[...r.querySelectorAll("img")].map(async s=>{let c=s.getBoundingClientRect();if(c.width<=0||c.height<=0)return null;let i=getComputedStyle(s);if(i.display==="none"||i.visibility==="hidden")return null;let l=s.currentSrc||s.getAttribute("src")||s.src;try{let h=await dt(l);return h?{bitmap:h,x:(c.left-t.left)/a,y:(c.top-t.top)/e,w:c.width/a,h:c.height/e,fit:i.objectFit||"fill",radius:parseFloat(i.borderTopLeftRadius)||0}:null}catch{return null}});return(await Promise.all(o)).filter(Boolean)}function mt(r=new Date,t=0,a=1){let e=o=>String(o).padStart(2,"0"),n=[r.getFullYear(),e(r.getMonth()+1),e(r.getDate()),"-",e(r.getHours()),e(r.getMinutes()),e(r.getSeconds())].join("");return a>1?`hylo-share-${n}-${e(t+1)}.png`:`hylo-share-${n}.png`}async function gt(r,t=3){let a=r.getBoundingClientRect(),e=Math.max(1,Math.round(r.offsetWidth||a.width)),n=Math.max(1,Math.round(r.offsetHeight||a.height)),o=a.width>0?a.width/e:1,s=a.height>0?a.height/n:1,c=ut(r,a,o,s),i=r.cloneNode(!0);ht(r,i);for(let y of i.querySelectorAll(".hy-share-overflow"))y.remove();for(let y of i.querySelectorAll("img"))y.removeAttribute("src"),y.style.visibility="hidden";i.style.transform="none",i.style.width=`${e}px`,i.style.height=`${n}px`,i.style.maxWidth="none",i.style.margin="0",i.style.border="none",i.style.borderRadius="0",i.style.boxShadow="none",i.setAttribute("xmlns","http://www.w3.org/1999/xhtml");let l=new XMLSerializer().serializeToString(i),h=`<svg xmlns="http://www.w3.org/2000/svg" width="${e}" height="${n}" viewBox="0 0 ${e} ${n}"><foreignObject width="100%" height="100%">${l}</foreignObject></svg>`,[f,u]=await Promise.all([fe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(h)}`),c]),d=document.createElement("canvas");d.width=e*t,d.height=n*t;let p=d.getContext("2d");p.scale(t,t),p.drawImage(f,0,0,e,n);for(let y of u)pt(p,y.bitmap,y.x,y.y,y.w,y.h,y.fit,y.radius);return new Promise((y,v)=>{d.toBlob(b=>b?y(b):v(new Error("png encode failed")),"image/png")})}function pe(){return typeof window<"u"&&!!(window.hyloDesktop&&typeof window.hyloDesktop.saveToDownloads=="function")}async function De(r){if(!pe())throw new Error("desktop save unavailable");let t=Array.isArray(r)?r:[r],a=new Date,e=[];for(let n=0;n<t.length;n++){let o=await gt(t[n]),s=mt(a,n,t.length),c=Array.from(new Uint8Array(await o.arrayBuffer()));await window.hyloDesktop.saveToDownloads(s,c),e.push(s)}return e}var Ie="data:image/png;base64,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";var xt="hy-share-doc-style",Ae="hylo.share.prefs.v1",bt=`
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
  --share-mark-bg:var(--highlight-bg-light,rgba(250,204,21,0.34));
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
  padding:var(--share-pad) var(--share-pad) 14px;
  background:var(--share-bg);
  border-radius:var(--share-radius);
  box-shadow:var(--share-shadow);
  overflow:hidden;
}
.hy-share-body{
  flex:1;min-height:0;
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
  gap:${N.gap}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body::before{
  content:"\u201C";
  display:block;
  font-family:Georgia,"Songti SC",serif;
  font-size:${N.markerSize}px;
  line-height:${N.markerLeading};
  color:var(--share-accent);
  opacity:0.45;
  margin-bottom:${N.markerMarginBottom}px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-quote{
  border-left:none;
  padding:0;
  color:var(--share-fg);
  font-size:${N.fontSize}px;
  line-height:${N.leading};
}
.hy-share-foot{
  flex:none;
  margin-top:auto;
  padding-top:8px;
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
  border-radius:var(--r-md,8px);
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
.hy-share-media--gallery .hy-share-img{border-radius:var(--r-lg,10px)}
.hy-share-media--inline .hy-share-media-frame{height:182px}
.hy-share-media--inline .hy-share-img{border-radius:var(--r-lg,10px)}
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
.hy-share-picker{position:relative;display:flex}
.hy-share-chip{
  all:unset;box-sizing:border-box;cursor:pointer;
  height:24px;padding:0 7px;
  display:inline-flex;align-items:center;
  border-radius:var(--r-sm,6px);
  font:var(--fw-medium,500) var(--text-2xs,.6875rem)/1 var(--font-ui,system-ui,sans-serif);
  color:var(--muted,#696b75);
  transition:background-color var(--motion-fast,100ms),color var(--motion-fast,100ms);
}
.hy-share-chip:hover,.hy-share-chip[aria-expanded="true"]{color:var(--fg,#17181b);background:var(--btn-bg-hov,rgba(23,24,27,.1))}
.hy-share-chip:focus-visible{outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);outline-offset:1px}
.hy-share-menu{
  position:absolute;top:29px;right:0;z-index:20;
  min-width:96px;padding:var(--space-xxs,4px);
  border-radius:var(--r-md,8px);
  background:var(--bg,#fff);
  border:var(--bd-w,1px) solid var(--float-bd,rgba(23,24,27,.14));
  box-shadow:var(--float-shadow,0 5px 14px rgba(15,15,25,.12));
  display:flex;flex-direction:column;gap:2px;
}
.hy-share-menu[hidden]{display:none}
.hy-share-opt{
  all:unset;box-sizing:border-box;cursor:pointer;
  padding:5px var(--space-xs,8px);border-radius:var(--r-sm,6px);
  font:var(--fw-regular,400) var(--text-xs,.75rem)/1.2 var(--font-ui,system-ui,sans-serif);
  color:var(--fg,#17181b);
  display:flex;align-items:center;justify-content:space-between;gap:var(--space-xs,8px);
}
.hy-share-opt:hover{background:var(--btn-bg-hov,rgba(23,24,27,.08))}
.hy-share-opt:focus-visible{outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);outline-offset:1px}
.hy-share-opt[aria-selected="true"]{font-weight:var(--fw-semibold,600);background:var(--btn-bg,rgba(23,24,27,.06))}
`;function vt(){try{let r=JSON.parse(localStorage.getItem(Ae)||"null");if(r&&typeof r=="object")return{theme:W(r.theme).id,ratio:ce(r.ratio)}}catch{}return{theme:"light",ratio:"3:4"}}function wt(r){try{localStorage.setItem(Ae,JSON.stringify({theme:r.theme,ratio:r.ratio}))}catch{}}function Et(){let r=document.createElement("span");r.className="hy-share-brand";let t=document.createElement("img");t.src=Ie,t.alt="",t.setAttribute("aria-hidden","true"),t.className="hy-share-brand-logo";let a=document.createElement("span");return a.className="hy-share-brand-name",a.textContent="HYLO",r.append(t,a),r}function St(r,t){let a=String(r||"").trim();if(!a)return"";if(t)return`/api/images/serve?name=${encodeURIComponent(a)}`;if(/^[a-z][a-z0-9+.-]*:/i.test(a)||a.startsWith("//")||a.startsWith("/api/"))return a;let n=a.replace(/[?#].*$/,"").split("/").filter(s=>s&&s!=="."&&s!==".."),o=n.pop();return o?n.length?`/api/images/at?dir=${encodeURIComponent("/"+n.join("/"))}&name=${encodeURIComponent(o)}`:`/api/images/serve?name=${encodeURIComponent(o)}`:a}function kt(r,t,a){let n=r.blocks[t].items.length,o=r.blocks.filter((h,f)=>f!==t),s=o.some(h=>h.type==="embed"),c=o.some(h=>h.type==="list"),i=o.reduce((h,f)=>h+(f.text?f.text.length:0),0),l=a!=="auto"&&!s&&!c&&o.length<=1&&i<=60;return n>1?l?"gallery-grid":"grid":l?"gallery":t===0&&o.length>0&&r.layout!=="cover"?"hero":"inline"}function Ct(r,t,a,e,n){let s=r.blocks[t].items.slice(0,4),c=kt(r,t,a),i=document.createElement("figure");i.className="hy-share-media",c==="hero"?i.classList.add("hy-share-media--hero"):c==="gallery"?i.classList.add("hy-share-media--gallery"):c==="grid"?i.classList.add("hy-share-media--grid"):c==="gallery-grid"?i.classList.add("hy-share-media--gallery","hy-share-media--grid"):i.classList.add("hy-share-media--inline"),i.dataset.count=String(s.length);let l=document.createElement("div");l.className="hy-share-media-frame";for(let h of s){let f=document.createElement("img");f.className="hy-share-img",f.src=e(h.src,h.wiki),f.alt=h.alt||"",f.addEventListener("load",n,{once:!0}),l.appendChild(f)}if(i.appendChild(l),s.length===1&&s[0].alt){let h=document.createElement("figcaption");h.className="hy-share-caption",h.textContent=s[0].alt,i.appendChild(h)}return i}function F(r,t){String(t||"").split(`
`).forEach((e,n)=>{n>0&&r.appendChild(document.createElement("br")),Ne(r,P(e))})}function Ne(r,t){for(let a of t)if(a.type==="text")r.appendChild(document.createTextNode(a.text));else if(a.type==="code"){let e=document.createElement("code");e.textContent=a.text,r.appendChild(e)}else{let e=document.createElement(a.type);Ne(e,a.children||[]),r.appendChild(e)}}function _t({host:r,getPrefs:t,onSelect:a,onDownload:e}){let n=null,o=0,s=()=>{n&&(n.menu.hidden=!0,n.btn.setAttribute("aria-expanded","false"),n=null)},c=(d,p)=>{let y=document.createElement("div");y.className="hy-share-picker";let v=document.createElement("button");v.type="button",v.className="hy-share-chip",v.setAttribute("aria-expanded","false");let b=document.createElement("div");b.className="hy-share-menu",b.hidden=!0;let I=()=>{let R=t()[d];b.replaceChildren();for(let D of p()){let M=document.createElement("button");M.type="button",M.className="hy-share-opt",M.setAttribute("aria-selected",String(D.value===R)),M.textContent=D.label,M.addEventListener("mousedown",j=>j.preventDefault()),M.addEventListener("click",j=>{j.stopPropagation(),s(),D.value!==R&&a(d,D.value)}),b.appendChild(M)}};return v.addEventListener("mousedown",R=>R.preventDefault()),v.addEventListener("click",R=>{R.stopPropagation();let D=n&&n.menu===b;s(),D||(I(),b.hidden=!1,v.setAttribute("aria-expanded","true"),n={btn:v,menu:b})}),y.append(v,b),{holder:y,btn:v}},i=c("theme",()=>de().map(d=>({value:d.id,label:d.label}))),l=c("ratio",()=>le.map(d=>({value:d,label:d}))),h=document.createElement("div");if(h.className="hy-share-controls",h.append(i.holder,l.holder),e&&pe()){let d=ge("arrow-down","Save image",async p=>{if(p.stopPropagation(),s(),!d.disabled){d.disabled=!0;try{await e(),clearTimeout(o),d.replaceChildren(ee("check")),o=setTimeout(()=>{d.replaceChildren(ee("arrow-down"))},1500)}finally{d.disabled=!1}}});h.append(d)}r&&r.replaceChildren(h);let f=d=>{n&&(!r||!r.contains(d.target))&&s()},u=d=>{if(n&&d.key==="Escape"){d.stopPropagation();let p=n.btn;s(),p.focus()}};return document.addEventListener("click",f),document.addEventListener("keydown",u,!0),{sync(d){let p=W(d.theme);i.btn.textContent=p?p.label:d.theme,l.btn.textContent=d.ratio},destroy(){clearTimeout(o),document.removeEventListener("click",f),document.removeEventListener("keydown",u,!0),h.remove()}}}function Bt(r,t,a={}){Y(xt,bt),Me();let e=document.createElement("div");e.className="hy-share-view";let n=a.dock==="right"?"right":"bottom";e.dataset.dock=n;let o=document.createElement("div");o.className="hy-share-stage";let s=document.createElement("div");s.className="hy-share-track",o.appendChild(s),e.append(o),r.replaceChildren(e);let c=String(t||""),i=vt(),l=[],h=[],f=[],u=0,d=(g,E)=>E&&a.resolveImageSrc?a.resolveImageSrc(g):!E&&a.resolveMarkdownImageSrc?a.resolveMarkdownImageSrc(g):St(g,E),p=(g,E)=>g==="3:4"?Math.round(E*4/3):g==="1:1"?E:g==="16:9"?Math.round(E*9/16):0,y=()=>{let g=i.ratio,E=g==="auto",x=g==="16:9",A=h.length>1,m=x?560:396,k=Math.max(180,(o.clientWidth||m)-32),C=Math.max(160,(o.clientHeight||300)-32),_=p(g,m),L;if(n==="right")L=Math.min(m,k);else if(L=A?x?Math.min(360,k*.78):Math.min(260,k*.68):Math.min(x?440:300,k),_>0){let J=Math.floor(C/_*m);L=Math.min(L,Math.max(160,J))}let T=Math.min(1,L/m),$=T<1?`scale(${T})`:"",S=`${Math.round(m*T)}px`;for(let w of h){let J=_||w.canvas.offsetHeight||528,V=`${Math.round(J*T)}px`;w.lastTf!==$&&(w.canvas.style.transform=$,w.lastTf=$),w.lastW!==S&&(w.slot.style.width=S,w.lastW=S),w.lastH!==V&&(w.slot.style.height=V,w.lastH=V);let ue=E||!(w.body.scrollHeight>w.body.clientHeight+2||w.surface.scrollHeight>w.surface.clientHeight+2);w.overflowBadge.hidden!==ue&&(w.overflowBadge.hidden=ue)}},v=()=>{u=0,y()},b=()=>{u||(u=requestAnimationFrame(v))},I=new ResizeObserver(b),R=new MutationObserver(b),D=new ResizeObserver(b);D.observe(o);let M=_t({host:a.actionsEl||null,getPrefs:()=>i,onSelect:(g,E)=>{i={...i,[g]:E},wt(i),Q(c)},onDownload:()=>De(h.map(g=>g.canvas))}),j=()=>{I.disconnect(),R.disconnect();for(let g of l)g.destroy();l=[];for(let g of f)g();f=[],h=[]},He=(g,E,x,A)=>{if(x.type==="embed"){let m=document.createElement("div");m.className="hy-share-embed",g.appendChild(m),l.push(me(m,x.urls.join(`
`),{}))}else if(x.type==="media")g.appendChild(Ct(E,A,i.ratio,d,b));else if(x.type==="heading"){let m=document.createElement(`h${x.level}`);m.className=`hy-share-h${x.level}`,F(m,x.text),g.appendChild(m)}else if(x.type==="blockquote"){let m=document.createElement("blockquote");m.className="hy-share-quote",F(m,x.text),g.appendChild(m)}else if(x.type==="code"){let m=document.createElement("pre");m.className="hy-share-code";let k=document.createElement("code");k.textContent=x.text,m.appendChild(k),g.appendChild(m)}else if(x.type==="paragraph"){let m=document.createElement("p");F(m,x.text),g.appendChild(m)}else if(x.type==="list"){let m=document.createElement(x.ordered?"ol":"ul");x.ordered&&x.start>1&&(m.start=x.start),!x.ordered&&x.items.some(C=>C.checked!==null)&&(m.className="hy-share-tasks");for(let C of x.items){let _=document.createElement("li");if(C.checked!==null){let L=document.createElement("span");L.className="hy-share-task-box",L.textContent=C.checked?"\u2611":"\u2610",_.appendChild(L);let T=document.createElement("span");C.checked&&(T.className="hy-share-task-done"),F(T,C.text),_.appendChild(T)}else F(_,C.text);m.appendChild(_)}g.appendChild(m)}},$e=(g,E,x,A)=>{let m=document.createElement("div");m.className="hy-share-canvas",m.dataset.theme=A.id,m.dataset.ratio=i.ratio,m.dataset.layout=g.layout,m.dataset.scheme=A.scheme;let k=document.createElement("div");k.className="hy-share-frame";let C=document.createElement("div");C.className="hy-share-surface";let _=document.createElement("main");_.className="hy-share-body";let L=document.createElement("footer");L.className="hy-share-foot";let T=document.createElement("div");if(T.className="hy-share-overflow",T.textContent="\u5185\u5BB9\u8D85\u51FA\u753B\u5E03\uFF0C\u53EF\u7528 --- \u624B\u52A8\u5206\u9875",T.hidden=!0,L.appendChild(Et()),x>1){let S=document.createElement("span");S.className="hy-share-page",S.textContent=`${E+1} / ${x}`,L.appendChild(S)}if(!g.blocks.length){let S=document.createElement("div");S.className="hy-share-empty",S.textContent="\u5199\u4E0B\u8981\u5206\u4EAB\u7684\u5185\u5BB9\u2026",_.appendChild(S)}g.blocks.forEach((S,w)=>{He(_,g,S,w)});let $=document.createElement("div");if($.className="hy-share-slot",C.append(_,L),k.appendChild(C),m.append(k,T),$.appendChild(m),i.ratio==="auto"&&I.observe(m),I.observe(C),R.observe(_,{childList:!0,subtree:!0}),typeof A.decorate=="function"){let S=A.decorate(m,i);typeof S=="function"&&f.push(S)}return h.push({slot:$,canvas:m,surface:C,body:_,overflowBadge:T,lastTf:null,lastW:"",lastH:""}),$},Q=g=>{c=String(g||""),j();let E=Le(c,{ratio:i.ratio}),x=W(i.theme),A=E.slides.length;e.dataset.ratio=i.ratio,e.dataset.multi=A>1?"true":"false",s.replaceChildren(),E.slides.forEach((m,k)=>{s.appendChild($e(m,k,A,x))}),M.sync(i),y(),b()};return Q(c),{update(g){Q(g)},setDock(g){n=g==="right"?"right":"bottom",e.dataset.dock=n,b()},destroy(){u&&cancelAnimationFrame(u),D.disconnect(),M.destroy(),j()}}}export{Bt as mount};

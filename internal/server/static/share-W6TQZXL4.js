import{b as ne}from"./chunk-VZVVOVRT.js";import{b as oe}from"./chunk-IFLCAFI4.js";import{c as W,i as Z}from"./chunk-22O7Z456.js";import"./chunk-EK7ODJWE.js";var J=["3:4","1:1","16:9","auto"],xe=["auto","cover","quote"],ie=/^\s*([a-z][a-z-]*)\s*:\s*(.*?)\s*$/,he=/^\s*---\s*$/,F=/^https?:\/\/\S+$/i,se=/^(#{1,4})\s+(.+?)\s*#*\s*$/,q=/^\s*[-*+]\s+(.*)$/,H=/^\s*(\d+)[.)]\s+(.*)$/,we=/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/,ke=/^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/;function G(a){let e=a.trim(),r=we.exec(e);if(r)return{src:r[2],alt:r[1].trim(),wiki:!1};let t=ke.exec(e);return t?{src:t[1].trim(),alt:(t[2]||"").trim(),wiki:!0}:null}var Se=new Set(["ratio","theme","layout","kicker","footer","url","embed"]);function Ee(a){let e=(a||"").trim().toLowerCase();return J.includes(e)?e:"3:4"}function Ce(a){let e=(a||"").trim().toLowerCase();return xe.includes(e)?e:"auto"}function Le(a){let e=(a||"").trim().toLowerCase();return/^[a-z0-9][a-z0-9_-]*$/.test(e)?e:"light"}function le(a){let e=String(a||"").replace(/\r\n?/g,`
`),r=e.split(`
`),t=r.findIndex(o=>he.test(o));if(t>0){let o=r.slice(0,t),n={},s=!0,i=0;for(let h of o){if(!h.trim())continue;let d=ie.exec(h);if(!d){s=!1;break}let l=d[1].toLowerCase();Se.has(l)&&i++,n[l]=d[2]}if(s&&i>0)return{hasHeader:!0,headerLines:o,meta:n,body:r.slice(t+1).join(`
`)}}return{hasHeader:!1,headerLines:[],meta:{},body:e}}function Te(a){let e=String(a||"").replace(/\r\n?/g,`
`).split(`
`),r=[],t=[];for(let n of e)he.test(n)?(r.push(t.join(`
`)),t=[]):t.push(n);r.push(t.join(`
`));let o=r.filter(n=>n.trim().length>0);return o.length?o:[""]}function de(a){let{meta:e,body:r}=le(a),t=(e.embed||e.url||"").trim(),o=t&&F.test(t)?r.trim()?`${t}

${r}`:t:r,s=Te(o).map(i=>({body:i,blocks:De(i)}));return{meta:{ratio:Ee(e.ratio),theme:Le(e.theme),layout:Ce(e.layout),kicker:(e.kicker||"").trim(),footer:(e.footer||"").trim(),raw:e},body:o,slides:s,blocks:s[0].blocks}}function ce(a,e){let{hasHeader:r,headerLines:t,body:o}=le(a),n=[],s=new Set;for(let h of t){let d=ie.exec(h);if(!d)continue;let l=d[1].toLowerCase();l in e?(s.add(l),e[l]&&n.push(`${l}: ${e[l]}`)):n.push(h.trim())}for(let[h,d]of Object.entries(e))!s.has(h)&&d&&n.push(`${h}: ${d}`);if(!n.length)return r?o:String(a||"");let i=o.replace(/^\n+/,"");return`${n.join(`
`)}
---
${i}`}function De(a){let e=String(a||"").replace(/\r\n?/g,`
`).split(`
`),r=[],t=0;for(;t<e.length;){let o=e[t];if(!o.trim()){t++;continue}if(F.test(o.trim())){let i=[];for(;t<e.length&&F.test(e[t].trim());)i.push(e[t].trim()),t++;r.push({type:"embed",urls:i});continue}if(G(o)){let i=[];for(;t<e.length;){let h=G(e[t]);if(!h)break;i.push(h),t++}r.push({type:"media",items:i});continue}let n=se.exec(o);if(n){r.push({type:"heading",level:n[1].length,text:n[2]}),t++;continue}if(q.test(o)){let i=[];for(;t<e.length&&q.test(e[t]);)i.push(q.exec(e[t])[1]),t++;r.push({type:"list",ordered:!1,items:i});continue}if(H.test(o)){let i=[],h=Number(H.exec(o)[1])||1;for(;t<e.length&&H.test(e[t]);)i.push(H.exec(e[t])[1]),t++;r.push({type:"list",ordered:!0,start:h,items:i});continue}let s=[o];for(t++;t<e.length&&e[t].trim()&&!F.test(e[t].trim())&&!G(e[t])&&!se.test(e[t])&&!q.test(e[t])&&!H.test(e[t]);)s.push(e[t]),t++;r.push({type:"paragraph",text:s.join(`
`)})}return r}var Me="\\*\\*([^*]+)\\*\\*|__([^_]+)__|==([^=]+)==";function K(a){let e=[],r=String(a||""),t=new RegExp(Me,"g"),o=0,n;for(;n=t.exec(r);)n.index>o&&e.push({type:"text",text:r.slice(o,n.index)}),n[1]!==void 0||n[2]!==void 0?e.push({type:"strong",children:K(n[1]??n[2])}):n[3]!==void 0&&e.push({type:"mark",children:K(n[3])}),o=n.index+n[0].length;return o<r.length&&e.push({type:"text",text:r.slice(o)}),e}var P=new Map,Ue=new Set;function V({id:a,label:e,scheme:r="light",css:t="",decorate:o=null}){let n=String(a||"").trim().toLowerCase();if(!n)throw new Error("share theme requires an id");let s={id:n,label:e||n,scheme:r,css:t,decorate:o};P.set(n,s),typeof document<"u"&&t&&me(s);for(let i of Ue)i(s);return s}function Y(a){let e=String(a||"light").trim().toLowerCase();return P.get(e)||P.get("light")}function Q(){return[...P.values()]}function me(a){a.css&&W(`hy-share-theme-${a.id}`,a.css)}function fe(){if(!(typeof document>"u"))for(let a of P.values())me(a)}V({id:"light",label:"Light",scheme:"light",css:`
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
  --share-mark-bg:rgba(250,204,21,0.32);
  --share-border:1px solid oklch(0.2092 0.0061 var(--accent-h,275.2) / 0.09);
  --share-radius:0px;
  --share-shadow:none;
}`});V({id:"dark",label:"Dark",scheme:"dark",css:`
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
  --share-mark-bg:rgba(250,204,21,0.22);
  --share-border:1px solid oklch(0.965 0.004 var(--accent-h,275.2) / 0.10);
  --share-radius:0px;
  --share-shadow:none;
}`});typeof globalThis<"u"&&(globalThis.__hyloShareThemes={register:V,get:Y,list:Q});var pe=["box-sizing","display","position","top","right","bottom","left","flex","flex-direction","flex-wrap","align-items","align-self","justify-content","gap","row-gap","column-gap","grid-template-columns","grid-template-rows","grid-column","grid-row","width","min-width","max-width","height","min-height","max-height","margin-top","margin-right","margin-bottom","margin-left","padding-top","padding-right","padding-bottom","padding-left","border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-top-left-radius","border-top-right-radius","border-bottom-right-radius","border-bottom-left-radius","background-color","background-image","background-size","background-position","background-repeat","box-shadow","opacity","overflow","overflow-x","overflow-y","color","font-family","font-size","font-weight","font-style","line-height","letter-spacing","text-align","text-decoration","text-transform","white-space","word-break","overflow-wrap","list-style-type","list-style-position","vertical-align","-webkit-line-clamp","-webkit-box-orient"];function $e(a,e){let r=[a,...a.querySelectorAll("*")],t=[e,...e.querySelectorAll("*")];for(let o=0;o<r.length&&o<t.length;o++){let n=r[o],s=t[o];if(s.nodeType!==1)continue;let i=getComputedStyle(n),h="";for(let l of pe){let m=i.getPropertyValue(l);m&&(h+=`${l}:${m};`)}s.style.cssText=h;let d=getComputedStyle(n,"::before");if(d&&d.content&&d.content!=="none"&&d.content!=="normal"){let l=d.content.replace(/^["']|["']$/g,"");if(l){let m=document.createElement("span");m.textContent=l;let v="";for(let w of pe){let c=d.getPropertyValue(w);c&&(v+=`${w}:${c};`)}m.style.cssText=v,s.prepend(m)}}}}function ee(a){return new Promise((e,r)=>{let t=new Image;t.onload=()=>t.decode?t.decode().then(()=>e(t),()=>e(t)):e(t),t.onerror=()=>r(new Error("image load failed")),t.src=a})}async function je(a){if(!a)return null;if(a.startsWith("data:"))return ee(a);let e=a;try{let o=new URL(a,location.href);o.origin!==location.origin&&(o.protocol==="http:"||o.protocol==="https:")&&(e=`/api/embeds/image?url=${encodeURIComponent(o.href)}`)}catch{return null}let r=await fetch(e);if(!r.ok)return null;let t=URL.createObjectURL(await r.blob());try{return await ee(t)}finally{URL.revokeObjectURL(t)}}function ze(a,e,r,t,o,n){let s=Math.min(n,t/2,o/2);if(a.beginPath(),s<=0){a.rect(e,r,t,o);return}a.moveTo(e+s,r),a.arcTo(e+t,r,e+t,r+o,s),a.arcTo(e+t,r+o,e,r+o,s),a.arcTo(e,r+o,e,r,s),a.arcTo(e,r,e+t,r,s),a.closePath()}function Re(a,e,r,t,o,n,s,i){let h=e.naturalWidth||e.width,d=e.naturalHeight||e.height;if(!(!h||!d||!o||!n)){if(a.save(),ze(a,r,t,o,n,i),a.clip(),s==="cover"){let l=Math.max(o/h,n/d),m=h*l,v=d*l;a.drawImage(e,r+(o-m)/2,t+(n-v)/2,m,v)}else if(s==="contain"){let l=Math.min(o/h,n/d),m=h*l,v=d*l;a.drawImage(e,r+(o-m)/2,t+(n-v)/2,m,v)}else a.drawImage(e,r,t,o,n);a.restore()}}async function Ie(a,e,r,t){let n=[...a.querySelectorAll("img")].map(async s=>{let i=s.getBoundingClientRect();if(i.width<=0||i.height<=0)return null;let h=getComputedStyle(s);if(h.display==="none"||h.visibility==="hidden")return null;let d=s.currentSrc||s.getAttribute("src")||s.src;try{let l=await je(d);return l?{bitmap:l,x:(i.left-e.left)/r,y:(i.top-e.top)/t,w:i.width/r,h:i.height/t,fit:h.objectFit||"fill",radius:parseFloat(h.borderTopLeftRadius)||0}:null}catch{return null}});return(await Promise.all(n)).filter(Boolean)}function Ne(a=new Date,e=0,r=1){let t=n=>String(n).padStart(2,"0"),o=[a.getFullYear(),t(a.getMonth()+1),t(a.getDate()),"-",t(a.getHours()),t(a.getMinutes()),t(a.getSeconds())].join("");return r>1?`hylo-share-${o}-${t(e+1)}.png`:`hylo-share-${o}.png`}async function Ae(a,e=3){let r=a.getBoundingClientRect(),t=Math.max(1,Math.round(a.offsetWidth||r.width)),o=Math.max(1,Math.round(a.offsetHeight||r.height)),n=r.width>0?r.width/t:1,s=r.height>0?r.height/o:1,i=Ie(a,r,n,s),h=a.cloneNode(!0);$e(a,h);for(let p of h.querySelectorAll(".hy-share-overflow"))p.remove();for(let p of h.querySelectorAll("img"))p.removeAttribute("src"),p.style.visibility="hidden";h.style.transform="none",h.style.width=`${t}px`,h.style.height=`${o}px`,h.style.maxWidth="none",h.style.margin="0",h.style.border="none",h.style.borderRadius="0",h.style.boxShadow="none",h.setAttribute("xmlns","http://www.w3.org/1999/xhtml");let d=new XMLSerializer().serializeToString(h),l=`<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${o}" viewBox="0 0 ${t} ${o}"><foreignObject width="100%" height="100%">${d}</foreignObject></svg>`,[m,v]=await Promise.all([ee(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(l)}`),i]),w=document.createElement("canvas");w.width=t*e,w.height=o*e;let c=w.getContext("2d");c.scale(e,e),c.drawImage(m,0,0,t,o);for(let p of v)Re(c,p.bitmap,p.x,p.y,p.w,p.h,p.fit,p.radius);return new Promise((p,R)=>{w.toBlob(y=>y?p(y):R(new Error("png encode failed")),"image/png")})}function te(){return typeof window<"u"&&!!(window.hyloDesktop&&typeof window.hyloDesktop.saveToDownloads=="function")}async function ue(a){if(!te())throw new Error("desktop save unavailable");let e=Array.isArray(a)?a:[a],r=new Date,t=[];for(let o=0;o<e.length;o++){let n=await Ae(e[o]),s=Ne(r,o,e.length),i=Array.from(new Uint8Array(await n.arrayBuffer()));await window.hyloDesktop.saveToDownloads(s,i),t.push(s)}return t}var ge="data:image/png;base64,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";var He="hy-share-style",Pe=`
.hy-card-slot>.hy-card-share{background:transparent;overflow:visible}
.hy-card-slot>.hy-card-share>.hy-card-body{height:auto}
.hy-share-stage{display:flex;justify-content:center;align-items:center;padding:8px 0;position:relative}
.hy-share-stage[data-mode="preview"]{height:100%;padding:16px;box-sizing:border-box;overflow:auto;align-items:flex-start}
.hy-share-stage[data-mode="full"]{height:100%;padding:28px;box-sizing:border-box;overflow:auto}
.hy-share-wrap{position:relative;width:100%;max-width:260px}
.hy-share-wrap[data-ratio="16:9"]{max-width:380px}
.hy-share-wrap[data-multi="true"]{max-width:100%}
.hy-share-stage[data-mode="full"] .hy-share-wrap{max-width:396px}
.hy-share-stage[data-mode="full"] .hy-share-wrap[data-ratio="16:9"]{max-width:560px}
.hy-share-stage[data-mode="full"] .hy-share-wrap[data-multi="true"]{max-width:100%}
.hy-share-track{display:flex;justify-content:center}
.hy-share-wrap[data-multi="true"] .hy-share-track{
  justify-content:flex-start;
  gap:12px;
  overflow-x:auto;
  overflow-y:hidden;
  overscroll-behavior-x:contain;
  padding:2px 2px 10px;
  -webkit-overflow-scrolling:touch;
  scrollbar-width:thin;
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
  --share-mark-bg:rgba(250,204,21,0.32);
  --share-border:1px solid rgba(23,24,27,0.09);
  --share-radius:0px;
  --share-shadow:none;
  --share-pad:22px;
  --share-font-body:var(--font-ui,"Inter","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif);
  --share-font-heading:var(--share-font-body);
  --share-font-meta:var(--share-font-body);
  --share-size:15px;
  --share-leading:1.62;
  /* Re-bind embedded component tokens so .hy-embed inherits the card's own theme. */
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
.hy-share-stage[data-mode="full"] .hy-share-slot{box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12)),var(--float-shadow-lg,0 14px 34px rgba(15,15,25,.16))}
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
.hy-share-head{
  flex:none;
  margin-bottom:10px;
  font-family:var(--share-font-meta);
  font-size:11.5px;
  font-weight:500;
  line-height:1.35;
  color:var(--share-muted);
}
.hy-share-body{
  flex:1;min-height:0;
  display:flex;flex-direction:column;
  gap:10px;
  color:var(--share-body);
  word-break:break-word;
}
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
  gap:14px;
}
.hy-share-canvas[data-layout="quote"] .hy-share-body::before{
  content:"\u201C";
  display:block;
  font-family:Georgia,"Songti SC",serif;
  font-size:48px;
  line-height:0.8;
  color:var(--share-accent);
  opacity:0.45;
  margin-bottom:-4px;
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
.hy-share-foot[hidden]{display:none}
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
/* Body typography */
.hy-share-body p{margin:0}
.hy-share-body strong{color:var(--share-fg);font-weight:600}
.hy-share-body mark{background:var(--share-mark-bg);color:inherit;padding:0.05em 0.25em;border-radius:3px}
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
.hy-share-body ul,.hy-share-body ol{margin:0;padding-left:1.25em;display:flex;flex-direction:column;gap:4px}
.hy-share-body li{margin:0}
.hy-share-embed{width:100%;min-width:0}
.hy-share-embed .hy-embed{border-radius:var(--r-md,10px)}
.hy-share-embed a.hy-embed,.hy-share-embed a.hy-embed:hover{color:var(--share-fg);text-decoration:none}
/* Editorial image layouts: hero bleed, gallery fill, inline figure, and bento collage grid */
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
/* 1. Top hero full-bleed banner */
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
/* 2. Gallery / print card when image is the main visual focus */
.hy-share-media--gallery{flex:1;min-height:180px}
.hy-share-media--gallery .hy-share-media-frame{flex:1;min-height:0;height:100%}
.hy-share-media--gallery .hy-share-img{border-radius:var(--r-lg,10px)}
/* 3. Inline editorial figure inside text-rich cards */
.hy-share-media--inline .hy-share-media-frame{aspect-ratio:16/10;max-height:182px}
.hy-share-media--inline .hy-share-img{border-radius:var(--r-lg,10px)}
/* 4. Bento collage grid for 2\u20134 consecutive images */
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
/* Preview-only overflow hint (hidden during image export) */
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
/* Unified toolbar anchored to the card's own top-right corner */
.hy-card-share .hy-card-bar{
  align-items:center;
  gap:2px;
  padding:3px;
  border-radius:var(--r-md,8px);
  background:var(--bg,#fff);
  border:var(--bd-w,1px) solid var(--float-bd,rgba(23,24,27,.14));
  box-shadow:var(--float-shadow,0 5px 14px rgba(15,15,25,.12));
}
.hy-card-share .hy-card-bar.is-open{opacity:1}
.hy-card-share .hy-card-bar .hy-btn:not(:hover){background:transparent}
.hy-share-sep{width:1px;height:14px;margin:0 2px;background:var(--line-hair,rgba(23,24,27,.12));flex:none}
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
  position:absolute;top:29px;right:0;z-index:10;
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
`;function Oe(){let a=document.createElement("span");a.className="hy-share-brand";let e=document.createElement("img");e.src=ge,e.alt="",e.setAttribute("aria-hidden","true"),e.className="hy-share-brand-logo";let r=document.createElement("span");return r.className="hy-share-brand-name",r.textContent="HYLO",a.append(e,r),a}function Be(a,e){let r=String(a||"").trim();if(!r)return"";if(e)return`/api/images/serve?name=${encodeURIComponent(r)}`;if(/^[a-z][a-z0-9+.-]*:/i.test(r)||r.startsWith("//")||r.startsWith("/api/"))return r;let o=r.replace(/[?#].*$/,"").split("/").filter(s=>s&&s!=="."&&s!==".."),n=o.pop();return n?o.length?`/api/images/at?dir=${encodeURIComponent("/"+o.join("/"))}&name=${encodeURIComponent(n)}`:`/api/images/serve?name=${encodeURIComponent(n)}`:r}function We(a,e,r){let o=a.blocks[e].items.length,n=a.blocks.filter((l,m)=>m!==e),s=n.some(l=>l.type==="embed"),i=n.some(l=>l.type==="list"),h=n.reduce((l,m)=>l+(m.text?m.text.length:0),0),d=r.ratio!=="auto"&&!s&&!i&&n.length<=1&&h<=60;return o>1?d?"gallery-grid":"grid":d?"gallery":e===0&&!r.kicker&&n.length>0&&r.layout!=="cover"?"hero":"inline"}function qe(a,e,r,t){let n=a.blocks[e].items.slice(0,4),s=We(a,e,r),i=document.createElement("figure");i.className="hy-share-media",s==="hero"?i.classList.add("hy-share-media--hero"):s==="gallery"?i.classList.add("hy-share-media--gallery"):s==="grid"?i.classList.add("hy-share-media--grid"):s==="gallery-grid"?i.classList.add("hy-share-media--gallery","hy-share-media--grid"):i.classList.add("hy-share-media--inline"),i.dataset.count=String(n.length);let h=document.createElement("div");h.className="hy-share-media-frame";for(let d of n){let l=document.createElement("img");l.className="hy-share-img",l.src=Be(d.src,d.wiki),l.alt=d.alt||"",l.addEventListener("load",t,{once:!0}),h.appendChild(l)}if(i.appendChild(h),n.length===1&&n[0].alt){let d=document.createElement("figcaption");d.className="hy-share-caption",d.textContent=n[0].alt,i.appendChild(d)}return i}function ae(a,e){String(e||"").split(`
`).forEach((t,o)=>{o>0&&a.appendChild(document.createElement("br")),ye(a,K(t))})}function ye(a,e){for(let r of e)if(r.type==="text")a.appendChild(document.createTextNode(r.text));else{let t=document.createElement(r.type);ye(t,r.children||[]),a.appendChild(t)}}function Fe({bar:a,getMeta:e,onSelect:r,onDownload:t}){let o=null,n=0,s=()=>{o&&(o.menu.hidden=!0,o.btn.setAttribute("aria-expanded","false"),o=null,a&&a.classList.remove("is-open"))},i=(c,p)=>{let R=document.createElement("div");R.className="hy-share-picker";let y=document.createElement("button");y.type="button",y.className="hy-share-chip",y.setAttribute("aria-expanded","false");let C=document.createElement("div");C.className="hy-share-menu",C.hidden=!0;let O=()=>{let $=e()[c];C.replaceChildren();for(let j of p()){let D=document.createElement("button");D.type="button",D.className="hy-share-opt",D.setAttribute("aria-selected",String(j.value===$)),D.textContent=j.label,D.addEventListener("mousedown",_=>_.preventDefault()),D.addEventListener("click",_=>{_.stopPropagation(),s(),j.value!==$&&r(c,j.value)}),C.appendChild(D)}};return y.addEventListener("mousedown",$=>$.preventDefault()),y.addEventListener("click",$=>{$.stopPropagation();let j=o&&o.menu===C;s(),j||(O(),C.hidden=!1,y.setAttribute("aria-expanded","true"),o={btn:y,menu:C},a&&a.classList.add("is-open"))}),R.append(y,C),{holder:R,btn:y}},h=i("theme",()=>Q().map(c=>({value:c.id,label:c.label}))),d=i("ratio",()=>J.map(c=>({value:c,label:c}))),l=document.createElement("span");l.className="hy-share-sep";let m=[h.holder,d.holder,l];if(t&&te()){let c=ne("arrow-down","Save image",async p=>{if(p.stopPropagation(),s(),!c.disabled){c.disabled=!0;try{await t(),clearTimeout(n),c.replaceChildren(Z("check")),n=setTimeout(()=>{c.replaceChildren(Z("arrow-down"))},1500)}finally{c.disabled=!1}}});m.push(c)}a&&a.prepend(...m);let v=c=>{o&&(!a||!a.contains(c.target))&&s()},w=c=>{if(o&&c.key==="Escape"){c.stopPropagation();let p=o.btn;s(),p.focus()}};return document.addEventListener("click",v),document.addEventListener("keydown",w,!0),{sync(c){let p=Y(c.theme);h.btn.textContent=p?p.label:c.theme,d.btn.textContent=c.ratio},destroy(){clearTimeout(n),document.removeEventListener("click",v),document.removeEventListener("keydown",w,!0),m.forEach(c=>c.remove())}}}function nt(a,e,r={}){W(He,Pe),fe();let t=r.mode||"card",o=document.createElement("div");o.className="hy-share-stage",o.dataset.mode=t;let n=document.createElement("div");n.className="hy-share-wrap";let s=document.createElement("div");s.className="hy-share-track",n.appendChild(s),r.bar&&t!=="full"&&n.appendChild(r.bar),o.appendChild(n),a.replaceChildren(o);let i=e,h=null,d={},l=[],m=[],v=[],w=0,c=(u,k)=>u==="3:4"?Math.round(k*4/3):u==="1:1"?k:u==="16:9"?Math.round(k*9/16):0,p=()=>{let u=h?h.ratio:"3:4",k=u==="auto",L=u==="16:9",b=m.length>1,T=L?560:396,M=o.clientWidth||T,x;t==="full"?x=Math.min(T,Math.max(200,M-56)):b?x=L?Math.min(340,M*.82):Math.min(236,M*.72):x=Math.min(L?380:260,M);let U=Math.min(1,x/T),I=c(u,T),z=U<1?`scale(${U})`:"",E=`${Math.round(T*U)}px`;for(let g of m){let N=I||g.canvas.offsetHeight||528,B=`${Math.round(N*U)}px`;g.lastTf!==z&&(g.canvas.style.transform=z,g.lastTf=z),g.lastW!==E&&(g.slot.style.width=E,g.lastW=E),g.lastH!==B&&(g.slot.style.height=B,g.lastH=B);let A=k||!(g.surface.scrollHeight>g.surface.clientHeight+2);g.overflowBadge.hidden!==A&&(g.overflowBadge.hidden=A)}},R=()=>{w=0,p()},y=()=>{w||(w=requestAnimationFrame(R))},C=new ResizeObserver(y),O=new MutationObserver(y),$=new ResizeObserver(y);$.observe(o);let j=Fe({bar:r.bar,getMeta:()=>h||{theme:"light",ratio:"3:4"},onSelect:(u,k)=>{if(r.onChange){let L=ce(i,{[u]:k});r.onChange(L)}else d[u]=k,X(i,!1)},onDownload:()=>ue(m.map(u=>u.canvas))}),D=()=>{C.disconnect(),O.disconnect();for(let u of l)u.destroy();l=[];for(let u of v)u();v=[],m=[]},_=(u,k,L,b,T,M)=>{let x=document.createElement("div");x.className="hy-share-canvas",x.dataset.theme=T.id,x.dataset.ratio=b.ratio,x.dataset.layout=b.layout,x.dataset.scheme=T.scheme;let U=document.createElement("div");U.className="hy-share-frame";let I=document.createElement("div");I.className="hy-share-surface";let z=document.createElement("header");z.className="hy-share-head";let E=document.createElement("main");E.className="hy-share-body";let g=document.createElement("footer");g.className="hy-share-foot";let N=document.createElement("div");if(N.className="hy-share-overflow",N.textContent="\u5185\u5BB9\u8D85\u51FA\u753B\u5E03\uFF0C\u53EF\u7528 --- \u62C6\u5206\u4E3A\u591A\u5F20\u5361\u7247",N.hidden=!0,b.kicker?(z.textContent=b.kicker,z.hidden=!1):z.hidden=!0,!(b.footer.toLowerCase()==="none"))if(b.footer){let f=document.createElement("span");f.textContent=b.footer,g.appendChild(f)}else g.appendChild(Oe());if(L>1){let f=document.createElement("span");f.className="hy-share-page",f.textContent=`${k+1} / ${L}`,g.appendChild(f)}if(g.hidden=g.childNodes.length===0,!u.blocks.length){let f=document.createElement("div");f.className="hy-share-empty",f.textContent="\u5199\u4E0B\u8981\u5206\u4EAB\u7684\u5185\u5BB9\u2026",E.appendChild(f)}u.blocks.forEach((f,be)=>{if(f.type==="embed"){let S=document.createElement("div");S.className="hy-share-embed",E.appendChild(S),l.push(oe(S,f.urls.join(`
`),{partial:M}))}else if(f.type==="media")E.appendChild(qe(u,be,b,y));else if(f.type==="heading"){let S=document.createElement(`h${f.level}`);S.className=`hy-share-h${f.level}`,ae(S,f.text),E.appendChild(S)}else if(f.type==="paragraph"){let S=document.createElement("p");ae(S,f.text),E.appendChild(S)}else if(f.type==="list"){let S=document.createElement(f.ordered?"ol":"ul");f.ordered&&f.start>1&&(S.start=f.start);for(let ve of f.items){let re=document.createElement("li");ae(re,ve),S.appendChild(re)}E.appendChild(S)}});let A=document.createElement("div");if(A.className="hy-share-slot",I.append(z,E,g),U.appendChild(I),x.append(U,N),A.appendChild(x),b.ratio==="auto"&&C.observe(x),C.observe(I),O.observe(E,{childList:!0,subtree:!0}),typeof T.decorate=="function"){let f=T.decorate(x,b);typeof f=="function"&&v.push(f)}return m.push({slot:A,canvas:x,surface:I,overflowBadge:N,lastTf:null,lastW:"",lastH:""}),A},X=(u,k)=>{i=u,D();let L=de(u),b={...L.meta,...d};h=b;let T=Y(b.theme),M=L.slides.length;n.dataset.ratio=b.ratio,n.dataset.multi=M>1?"true":"false",s.replaceChildren(),L.slides.forEach((x,U)=>{s.appendChild(_(x,U,M,b,T,k))}),j.sync(b),p(),y()};return X(e,!!r.partial),{update(u,k){d={},X(u,!!(k&&k.partial))},destroy(){w&&cancelAnimationFrame(w),$.disconnect(),j.destroy(),D()}}}export{nt as mount};

import{a as ne,b as se}from"./chunk-WBKG3KJC.js";import{b as oe}from"./chunk-IAXBPZFX.js";import{a as re,b as ae}from"./chunk-VTTYYOVD.js";import{d as B,g as te}from"./chunk-MXLFDHZ5.js";import"./chunk-FSRPMVAS.js";function O(r){if(!r)return"";try{let a=typeof window<"u"&&window.location?window.location.href:"http://localhost/",e=new URL(r,a).href;return e.startsWith("http://")||e.startsWith("https://")?e:""}catch{return""}}var ue=16*1024*1024;function le(r){let a=String(r||"").split(`
`),e=[],n="",i=0;for(let c of a){let d=c.replace(/^[ \t]+/,"");if(n)d.startsWith(n.repeat(i))&&d.slice(i).replace(new RegExp(`^${n}+`),"").trim()===""&&(n="",i=0);else{let m=d.match(/^(`{3,}|~{3,})/);if(m){n=m[1][0],i=m[1].length;continue}e.push(c)}}return e.join(`
`)}function me(r){return String(r||"").replace(/(`+)[\s\S]*?\1/g,"")}function he(r,{resolveImageSrc:a,resolveMarkdownImageSrc:e}={}){let n={},i=me(le(r)),c=/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g,d;for(;d=c.exec(i);){let t=d[1];if(!t||n[t])continue;let l=e?e(t):t,s=O(l);s&&(n[t]=s)}let m=/!\[\[([^\]]+)\]\]/g;for(;d=m.exec(i);){let t=d[1].split("|")[0].trim();if(!t)continue;let l=`wiki:${t}`;if(n[l])continue;let s=a?a(t):"",g=O(s);g&&(n[l]=g)}return n}var q=new Set;function j(r=[]){for(let a of r)a&&q.add(a)}function W(r=[]){for(let a of r)q.delete(a)}function ge(r){try{let a=new URL(r);return typeof window<"u"&&window.location&&a.origin===window.location.origin?!0:a.hostname==="localhost"||a.hostname==="127.0.0.1"}catch{return!1}}function ye(r){return new Promise(a=>{let e=new FileReader;e.onload=()=>a(typeof e.result=="string"?e.result:""),e.onerror=()=>a(""),e.readAsDataURL(r)})}async function we(r){if(typeof fetch!="function"||typeof FileReader>"u")return"";try{let a=await fetch(r,{credentials:"include"});if(!a.ok)return"";let e=await a.blob();return!e||!e.size||e.size>ue?"":await ye(e)}catch{return""}}function be(r){let a=[],e=new Set,n=/^[ \t]*(`{3,}|~{3,})embed(?:[ \t]+[^\n]*)?\r?\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm,i;for(;i=n.exec(String(r||""));)for(let c of re(i[2]))e.has(c)||(e.add(c),a.push(c));return a}async function ce(r,a={}){let e=he(r,a),n=be(r),i={};n.length&&await Promise.all(n.map(async l=>{try{let s=await ae(l);if(!s||s.status!=="ok")return;i[l]={title:s.title||"",description:s.description||"",siteName:s.site_name||"",finalUrl:s.final_url||s.url||l};let g=O(s.image_url);g&&(e[`embed:${l}`]=g)}catch{}}));let c=Object.entries(e),d={},m={},t=[];return c.length?(await Promise.all(c.map(async([l,s])=>{if(ge(s)){if(q.has(s)){d[l]=`cached:${s}`;return}let g=await we(s);if(g){d[l]=g,m[l]=s,t.push(s);return}}d[l]=s})),{assets:d,assetKeys:m,embeds:i,newlyUploaded:t}):{assets:d,assetKeys:m,embeds:i,newlyUploaded:t}}function de(r){let a=String(r||"").replace(/^\uFEFF/,""),e=a.match(/^---\r?\n([\s\S]*?)\r?\n---/);if(e){let c=e[1].match(/^\s*title\s*:\s*(.+)$/m);if(c){let d=ie(c[1].trim().replace(/^["']|["']$/g,""));if(d)return`${d}.pdf`}}let i=le(e?a.slice(e[0].length):a).match(/^\s*#\s+(.+)$/m);if(i){let c=ie(i[1].trim());if(c)return`${c}.pdf`}return"document.pdf"}function ie(r){return String(r||"").replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").trim().slice(0,80)}var ve="hy-share-pdf-style",pe="hylo.share.pdf.prefs.v1",G=[{value:"clean",label:"Clean"},{value:"book",label:"Book"},{value:"technical",label:"Technical"}],K=[{value:"a4",label:"A4"},{value:"letter",label:"Letter"}],Y=[{value:"normal",label:"Normal"},{value:"narrow",label:"Narrow"},{value:"wide",label:"Wide"}],xe=`
.hy-pdf-view{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-pdf-stage{
  flex:1;min-height:0;min-width:0;
  overflow:auto;
  padding:14px 16px 24px;
  box-sizing:border-box;
  display:flex;
  justify-content:flex-start;
  align-items:flex-start;
}
.hy-pdf-track{
  display:flex;
  align-items:center;
  gap:16px;
}
.hy-pdf-view[data-dock="right"] .hy-pdf-track{
  flex-direction:column;
  width:100%;
  margin:0 auto;
  padding-bottom:12px;
}
.hy-pdf-view[data-dock="bottom"] .hy-pdf-track{
  flex-direction:row;
  flex-wrap:nowrap;
  align-items:flex-start;
  margin:auto;
  padding:2px 2px 6px;
}
.hy-pdf-page{
  position:relative;
  flex:none;
  background:#ffffff;
  border-radius:var(--r-md,8px);
  box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12)),0 4px 14px rgba(15,15,25,0.06);
  overflow:hidden;
}
.hy-pdf-view[data-dock="right"] .hy-pdf-page{
  width:min(100%,620px);
}
.hy-pdf-view[data-dock="bottom"] .hy-pdf-page{
  height:min(360px,calc(100% - 12px));
  width:auto;
}
.hy-pdf-page img{
  display:block;
  width:100%;
  height:auto;
}
.hy-pdf-view[data-dock="bottom"] .hy-pdf-page img{
  height:100%;
  width:auto;
}
.hy-pdf-error{
  flex:none;
  padding:6px 12px;
  color:var(--danger,#c93b3b);
  font:400 12px/1.4 var(--font-ui,system-ui,sans-serif);
  border-bottom:1px solid var(--line-edge,rgba(23,24,27,0.12));
}
.hy-pdf-state{
  margin:auto;
  max-width:320px;
  text-align:center;
  color:var(--muted,#696b75);
  font:400 13px/1.6 var(--font-ui,system-ui,sans-serif);
}
.hy-pdf-state.is-error{
  color:var(--danger,#c93b3b);
}
`;function Se(){let r={template:"clean",pageSize:"a4",margin:"normal",headerFooter:!0,cover:!0,toc:!1};try{let a=localStorage.getItem(pe);if(!a)return r;let e=JSON.parse(a);return{template:G.some(n=>n.value===e.template)?e.template:r.template,pageSize:K.some(n=>n.value===e.pageSize)?e.pageSize:r.pageSize,margin:Y.some(n=>n.value===e.margin)?e.margin:r.margin,headerFooter:typeof e.headerFooter=="boolean"?e.headerFooter:r.headerFooter,cover:typeof e.cover=="boolean"?e.cover:r.cover,toc:typeof e.toc=="boolean"?e.toc:r.toc}}catch{return r}}function R(r){try{localStorage.setItem(pe,JSON.stringify(r))}catch{}}function V(){return typeof window<"u"&&window.hyloDesktop&&window.hyloDesktop.pdf?window.hyloDesktop.pdf:null}function Le(r,a,e={}){ne(),te(ve,xe);let n=document.createElement("div");n.className="hy-pdf-view",n.dataset.dock=e.dock==="right"?"right":"bottom";let i=document.createElement("div");i.className="hy-pdf-error",i.hidden=!0;let c=document.createElement("div");c.className="hy-pdf-stage";let d=document.createElement("div");d.className="hy-pdf-track",c.appendChild(d),n.append(i,c),r.replaceChildren(n);let m=String(a||""),t=Se(),l=!0,s=0,g=0,E=!1,y=!1,z=0,C=[],N=()=>{for(let o of C)URL.revokeObjectURL(o);C=[]},J=()=>{i.hidden=!0,i.textContent=""},fe=o=>{i.textContent=o,i.hidden=!1},P=document.createElement("div");P.className="hy-share-controls";let S=se(P),H=S.makePicker({title:"Typography preset",getValue:()=>t.template,getItems:()=>G,onSelect:o=>{t.template!==o&&(t.template=o,R(t),F(),v(!0))}}),X=S.makePicker({title:"Page size",getValue:()=>t.pageSize,getItems:()=>K,onSelect:o=>{t.pageSize!==o&&(t.pageSize=o,R(t),F(),v(!0))}}),Z=S.makePicker({title:"Page margin",getValue:()=>t.margin,getItems:()=>Y,onSelect:o=>{t.margin!==o&&(t.margin=o,R(t),F(),v(!0))}}),Q=S.makePicker({title:"Layout options",getValue:()=>"",getItems:()=>[{value:"headerFooter",label:`${t.headerFooter?"\u2713 ":"  "}Page numbers`},{value:"cover",label:`${t.cover?"\u2713 ":"  "}Title header`},{value:"toc",label:`${t.toc?"\u2713 ":"  "}Table of contents`}],onSelect:o=>{o in t&&(t[o]=!t[o],R(t),v(!0))}});Q.setLabel("Layout");let A=oe("arrow-down","Export PDF",async o=>{o.stopPropagation();let h=V();if(!(!h||E||!y)){E=!0,J(),w();try{let u=de(m),{req:p,newlyUploaded:x}=await $();if(!l)return;let f=await h.export(p,u);if(f&&Array.isArray(f.cacheMisses)&&f.cacheMisses.length){if(W(f.cacheMisses),{req:p,newlyUploaded:x}=await $(),!l)return;f=await h.export(p,u)}if(x.length){let U=new Set(Array.isArray(f&&f.cacheMisses)?f.cacheMisses:[]);j(x.filter(T=>!U.has(T)))}let k=typeof f=="string"?f:f&&f.path;if(!l||!k)return;clearTimeout(z),A.replaceChildren(B("check")),z=setTimeout(()=>{l&&A.replaceChildren(B("arrow-down"))},1500)}catch(u){if(l){let p=`Export failed: ${u&&u.message?u.message:String(u)}`;y?fe(p):b(p,!0)}}finally{E=!1,l&&w()}}});P.append(H.holder,X.holder,Z.holder,Q.holder,A),e.actionsEl&&e.actionsEl.replaceChildren(P);let F=()=>{let o=G.find(p=>p.value===t.template),h=K.find(p=>p.value===t.pageSize),u=Y.find(p=>p.value===t.margin);H.setLabel(o?o.label:t.template),X.setLabel(h?h.label:t.pageSize),Z.setLabel(u?u.label:t.margin)},w=()=>{A.disabled=E||!y||!V()},b=(o,h=!1)=>{N();let u=document.createElement("div");u.className=h?"hy-pdf-state is-error":"hy-pdf-state",u.textContent=o,d.replaceChildren(u)},$=async()=>{let{assets:o,assetKeys:h,embeds:u,newlyUploaded:p}=await ce(m,{resolveImageSrc:e.resolveImageSrc,resolveMarkdownImageSrc:e.resolveMarkdownImageSrc});return{newlyUploaded:p,req:{markdown:m,title:null,options:{template:t.template,pageSize:t.pageSize,margin:t.margin,headerFooter:t.headerFooter,cover:t.cover,toc:t.toc},assets:o,assetKeys:h,embeds:u}}},I=async(o=!1)=>{J();let h=V();if(!h){y=!1,w(),b("PDF export is available in the Hylo desktop app.");return}if(!m.trim()){y=!1,w(),b("Write something to preview PDF pages\u2026");return}let u=++s;c.setAttribute("aria-busy","true"),y||b("Typesetting PDF\u2026");try{let{req:p,newlyUploaded:x}=await $();if(!l||u!==s)return;let f=await h.preview(p);if(!l||u!==s||f&&f.superseded)return;let k=Array.isArray(f&&f.cacheMisses)?f.cacheMisses:[];if(x.length){let _=new Set(k);j(x.filter(M=>!_.has(M)))}if(!o&&k.length){W(k),I(!0);return}c.setAttribute("aria-busy","false");let U=Array.isArray(f&&f.pages)?f.pages:[];if(!U.length){y=!1,w(),b("No pages rendered.");return}N();let T=document.createDocumentFragment();U.forEach((_,M)=>{let D=document.createElement("div");D.className="hy-pdf-page";let ee=URL.createObjectURL(new Blob([_],{type:"image/svg+xml"}));C.push(ee);let L=document.createElement("img");L.src=ee,L.alt=`Page ${M+1}`,L.draggable=!1,D.appendChild(L),T.appendChild(D)}),d.replaceChildren(T),y=!0,w()}catch(p){if(!l||u!==s)return;c.setAttribute("aria-busy","false"),y=!1,w(),b(`Typesetting failed: ${p&&p.message?p.message:String(p)}`,!0)}},v=(o=!1)=>{if(clearTimeout(g),o){I();return}g=setTimeout(I,260)};return F(),w(),v(!0),{update(o){m=String(o||""),v(!1)},setDock(o){n.dataset.dock=o==="right"?"right":"bottom"},destroy(){l=!1,++s,clearTimeout(g),clearTimeout(z),N(),S.destroy(),n.remove()}}}export{Le as mount};

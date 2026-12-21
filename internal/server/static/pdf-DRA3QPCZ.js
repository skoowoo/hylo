import{a as q,b as $,d as Q,e as X}from"./chunk-C3JLNO7P.js";import{a as G,b as H,c as W}from"./chunk-47SSXSTE.js";import"./chunk-VTTYYOVD.js";import{g as z}from"./chunk-MXLFDHZ5.js";import"./chunk-FSRPMVAS.js";var re="hy-share-pdf-style",ee="hylo.share.pdf.prefs.v1",_=[{value:"clean",label:"Clean"},{value:"book",label:"Book"},{value:"technical",label:"Technical"}],ae=`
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
`;function oe(){let i={template:"clean",headerFooter:!0,cover:!0,toc:!1};try{let h=localStorage.getItem(ee);if(!h)return i;let s=JSON.parse(h);return{template:_.some(d=>d.value===s.template)?s.template:i.template,headerFooter:typeof s.headerFooter=="boolean"?s.headerFooter:i.headerFooter,cover:typeof s.cover=="boolean"?s.cover:i.cover,toc:typeof s.toc=="boolean"?s.toc:i.toc}}catch{return i}}function Z(i){try{localStorage.setItem(ee,JSON.stringify(i))}catch{}}function O(){return typeof window<"u"&&window.hyloDesktop&&window.hyloDesktop.pdf?window.hyloDesktop.pdf:null}function le(i,h,s={}){G(),z(re,ae);let d=document.createElement("div");d.className="hy-pdf-view",d.dataset.dock=s.dock==="right"?"right":"bottom";let f=document.createElement("div");f.className="hy-pdf-error",f.hidden=!0;let m=document.createElement("div");m.className="hy-pdf-stage";let b=document.createElement("div");b.className="hy-pdf-track",m.appendChild(b),d.append(f,m),i.replaceChildren(d);let y=String(h||""),r=oe(),l=!0,v=0,A=0,x=!1,c=!1,C=0,M=[],L=()=>{for(let e of M)URL.revokeObjectURL(e);M=[]},j=()=>{f.hidden=!0,f.textContent=""},te=e=>{f.textContent=e,f.hidden=!1},k=document.createElement("div");k.className="hy-share-controls";let N=W(k),J=N.makePicker({title:"Typography preset",getValue:()=>r.template,getItems:()=>_,onSelect:e=>{r.template!==e&&(r.template=e,Z(r),V(),E(!0))}}),K=N.makePicker({title:"Layout options",getValue:()=>"",getItems:()=>[{value:"headerFooter",label:`${r.headerFooter?"\u2713 ":"  "}Page numbers`},{value:"cover",label:`${r.cover?"\u2713 ":"  "}Title header`},{value:"toc",label:`${r.toc?"\u2713 ":"  "}Table of contents`}],onSelect:e=>{e in r&&(r[e]=!r[e],Z(r),E(!0))}});K.setLabel("Layout");let S=H("arrow-down","Export","Export PDF",async e=>{e.stopPropagation();let n=O();if(!(!n||x||!c)){x=!0,j(),p();try{let a=X(y),{req:o,newlyUploaded:g}=await U();if(!l)return;let t=await n.export(o,a);if(t&&Array.isArray(t.cacheMisses)&&t.cacheMisses.length){if($(t.cacheMisses),{req:o,newlyUploaded:g}=await U(),!l)return;t=await n.export(o,a)}if(g.length){let P=new Set(Array.isArray(t&&t.cacheMisses)?t.cacheMisses:[]);q(g.filter(T=>!P.has(T)))}let w=typeof t=="string"?t:t&&t.path;if(!l||!w)return;clearTimeout(C),S.setContent("check","Saved"),C=setTimeout(()=>{l&&S.setContent("arrow-down","Export")},1500)}catch(a){if(l){let o=`Export failed: ${a&&a.message?a.message:String(a)}`;c?te(o):u(o,!0)}}finally{x=!1,l&&p()}}});k.append(J.holder,K.holder,S),s.actionsEl&&s.actionsEl.replaceChildren(k);let V=()=>{let e=_.find(n=>n.value===r.template);J.setLabel(e?e.label:r.template)},p=()=>{S.disabled=x||!c||!O()},u=(e,n=!1)=>{L();let a=document.createElement("div");a.className=n?"hy-pdf-state is-error":"hy-pdf-state",a.textContent=e,b.replaceChildren(a)},U=async()=>{let{assets:e,assetKeys:n,embeds:a,newlyUploaded:o}=await Q(y,{resolveImageSrc:s.resolveImageSrc,resolveMarkdownImageSrc:s.resolveMarkdownImageSrc});return{newlyUploaded:o,req:{markdown:y,title:null,options:{template:r.template,headerFooter:r.headerFooter,cover:r.cover,toc:r.toc},assets:e,assetKeys:n,embeds:a}}},D=async(e=!1)=>{j();let n=O();if(!n){c=!1,p(),u("PDF export is available in the Hylo desktop app.");return}if(!y.trim()){c=!1,p(),u("Write something to preview PDF pages\u2026");return}let a=++v;m.setAttribute("aria-busy","true"),c||u("Typesetting PDF\u2026");try{let{req:o,newlyUploaded:g}=await U();if(!l||a!==v)return;let t=await n.preview(o);if(!l||a!==v||t&&t.superseded)return;let w=Array.isArray(t&&t.cacheMisses)?t.cacheMisses:[];if(g.length){let I=new Set(w);q(g.filter(R=>!I.has(R)))}if(!e&&w.length){$(w),D(!0);return}m.setAttribute("aria-busy","false");let P=Array.isArray(t&&t.pages)?t.pages:[];if(!P.length){c=!1,p(),u("No pages rendered.");return}L();let T=document.createDocumentFragment();P.forEach((I,R)=>{let B=document.createElement("div");B.className="hy-pdf-page";let Y=URL.createObjectURL(new Blob([I],{type:"image/svg+xml"}));M.push(Y);let F=document.createElement("img");F.src=Y,F.alt=`Page ${R+1}`,F.draggable=!1,B.appendChild(F),T.appendChild(B)}),b.replaceChildren(T),c=!0,p()}catch(o){if(!l||a!==v)return;m.setAttribute("aria-busy","false"),c=!1,p(),u(`Typesetting failed: ${o&&o.message?o.message:String(o)}`,!0)}},E=(e=!1)=>{if(clearTimeout(A),e){D();return}A=setTimeout(D,260)};return V(),p(),E(!0),{update(e){y=String(e||""),E(!1)},setDock(e){d.dataset.dock=e==="right"?"right":"bottom"},destroy(){l=!1,++v,clearTimeout(A),clearTimeout(C),L(),N.destroy(),d.remove()}}}export{le as mount};

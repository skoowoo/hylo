import{a as Z}from"./chunk-CBHREQDV.js";import{a as j,b as _,d as W,f as X}from"./chunk-C3JLNO7P.js";import{a as z,b as G,c as Q}from"./chunk-47SSXSTE.js";import"./chunk-VTTYYOVD.js";import{g as Y}from"./chunk-MXLFDHZ5.js";import"./chunk-FSRPMVAS.js";var se="hy-share-cards-style",te="hylo.share.prefs.v1",H=[{value:"light",label:"Light"},{value:"dark",label:"Dark"}],ae=[{value:"3:4",label:"3:4"},{value:"1:1",label:"1:1"},{value:"16:9",label:"16:9"},{value:"auto",label:"auto"}],oe=`
.hy-cards-view{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-cards-stage{
  flex:1;min-height:0;min-width:0;
  overflow:auto;
  padding:12px 16px 20px;
  box-sizing:border-box;
  display:flex;
  justify-content:flex-start;
  align-items:flex-start;
}
.hy-cards-track{
  display:flex;
  align-items:center;
  gap:14px;
}
.hy-cards-view[data-dock="right"] .hy-cards-track{
  flex-direction:column;
  width:100%;
  margin:0 auto;
  gap:16px;
  padding-bottom:12px;
}
.hy-cards-view[data-dock="bottom"] .hy-cards-track{
  flex-direction:row;
  flex-wrap:nowrap;
  align-items:flex-start;
  margin:auto;
  padding:2px 2px 6px;
}
.hy-cards-page{
  position:relative;
  flex:none;
  border-radius:var(--r-lg,12px);
  box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,0.12)),0 4px 14px rgba(15,15,25,0.06);
  overflow:hidden;
}
.hy-cards-view[data-dock="right"] .hy-cards-page{
  width:min(100%,396px);
}
.hy-cards-view[data-dock="right"][data-ratio="16:9"] .hy-cards-page{
  width:min(100%,520px);
}
.hy-cards-view[data-dock="bottom"] .hy-cards-page{
  height:min(340px,calc(100% - 12px));
  width:auto;
}
.hy-cards-view[data-dock="bottom"][data-ratio="auto"] .hy-cards-page{
  height:auto;
  width:min(300px,100%);
}
.hy-cards-page img{
  display:block;
  width:100%;
  height:auto;
}
.hy-cards-view[data-dock="bottom"] .hy-cards-page img{
  height:100%;
  width:auto;
}
.hy-cards-view[data-dock="bottom"][data-ratio="auto"] .hy-cards-page img{
  width:100%;
  height:auto;
}
.hy-cards-state{
  margin:auto;
  max-width:320px;
  text-align:center;
  color:var(--muted,#696b75);
  font:400 13px/1.6 var(--font-ui,system-ui,sans-serif);
}
.hy-cards-state.is-error{
  color:var(--danger,#c93b3b);
}
.hy-cards-error{
  flex:none;
  padding:6px 12px;
  color:var(--danger,#c93b3b);
  font:400 12px/1.4 var(--font-ui,system-ui,sans-serif);
  border-bottom:1px solid var(--line-edge,rgba(23,24,27,0.12));
}
`;function ie(){let d={theme:"light",ratio:"3:4"};try{let i=JSON.parse(localStorage.getItem(te)||"null");if(i&&typeof i=="object")return{theme:H.some(c=>c.value===i.theme)?i.theme:d.theme,ratio:ae.some(c=>c.value===i.ratio)?i.ratio:d.ratio}}catch{}return d}function ee(d){try{localStorage.setItem(te,JSON.stringify({theme:d.theme,ratio:d.ratio}))}catch{}}function F(){return typeof window<"u"&&window.hyloDesktop&&window.hyloDesktop.cards?window.hyloDesktop.cards:null}function he(d,i,c={}){z(),Y(se,oe);let l=document.createElement("div");l.className="hy-cards-view",l.dataset.dock=c.dock==="right"?"right":"bottom";let m=document.createElement("div");m.className="hy-cards-error",m.hidden=!0;let p=document.createElement("div");p.className="hy-cards-stage";let v=document.createElement("div");v.className="hy-cards-track",p.appendChild(v),l.append(m,p),d.replaceChildren(l);let T=String(i||""),s=ie();l.dataset.ratio=s.ratio;let n=!0,f=0,U=0,x=!1,h=!1,N=0,P=[],R=()=>{for(let e of P)URL.revokeObjectURL(e);P=[]},$=()=>{m.hidden=!0,m.textContent=""},re=e=>{m.textContent=e,m.hidden=!1},b=document.createElement("div");b.className="hy-share-controls";let k=Q(b),J=k.makePicker({title:"Card theme",getValue:()=>s.theme,getItems:()=>H,onSelect:e=>{s.theme!==e&&(s.theme=e,ee(s),I(),E(!0))}}),K=k.makePicker({title:"Card ratio",getValue:()=>s.ratio,getItems:()=>ae,onSelect:e=>{s.ratio!==e&&(s.ratio=e,l.dataset.ratio=e,ee(s),I(),E(!0))}}),S=G("arrow-down","Export","Save image",async e=>{e.stopPropagation(),k.closeMenu();let o=F();if(!(!o||x||!h)){x=!0,$(),u();try{let a=X(),{req:r,newlyUploaded:g}=await L();if(!n)return;let t=await o.export(r,a);if(t&&Array.isArray(t.cacheMisses)&&t.cacheMisses.length){if(_(t.cacheMisses),{req:r,newlyUploaded:g}=await L(),!n)return;t=await o.export(r,a)}if(g.length){let A=new Set(Array.isArray(t&&t.cacheMisses)?t.cacheMisses:[]);j(g.filter(C=>!A.has(C)))}let w=Array.isArray(t&&t.paths)?t.paths:[];if(!n||!w.length)return;clearTimeout(N),S.setContent("check","Saved"),N=setTimeout(()=>{n&&S.setContent("arrow-down","Export")},1500)}catch(a){if(n){let r=`Save failed: ${a&&a.message?a.message:String(a)}`;h?re(r):y(r,!0)}}finally{x=!1,n&&u()}}});b.append(J.holder,K.holder,S),c.actionsEl&&c.actionsEl.replaceChildren(b);let I=()=>{let e=H.find(o=>o.value===s.theme);J.setLabel(e?e.label:s.theme),K.setLabel(s.ratio)},u=()=>{S.disabled=x||!h||!F()},y=(e,o=!1)=>{R();let a=document.createElement("div");a.className=o?"hy-cards-state is-error":"hy-cards-state",a.textContent=e,v.replaceChildren(a)},L=async()=>{let{assets:e,assetKeys:o,embeds:a,newlyUploaded:r}=await W(T,{resolveImageSrc:c.resolveImageSrc,resolveMarkdownImageSrc:c.resolveMarkdownImageSrc,includeBareUrls:!0});return{newlyUploaded:r,req:{markdown:T,options:{theme:s.theme,ratio:s.ratio,accent:Z()||null},assets:e,assetKeys:o,embeds:a}}},B=async(e=!1)=>{$();let o=F();if(!o){h=!1,u(),y("Share cards are available in the Hylo desktop app.");return}let a=++f;p.setAttribute("aria-busy","true"),h||y("Rendering cards\u2026");try{let{req:r,newlyUploaded:g}=await L();if(!n||a!==f)return;let t=await o.preview(r);if(!n||a!==f||t&&t.superseded)return;let w=Array.isArray(t&&t.cacheMisses)?t.cacheMisses:[];if(g.length){let D=new Set(w);j(g.filter(q=>!D.has(q)))}if(!e&&w.length){_(w),B(!0);return}p.setAttribute("aria-busy","false");let A=Array.isArray(t&&t.pages)?t.pages:[];if(!A.length){h=!1,u(),y("No cards rendered.");return}R();let C=document.createDocumentFragment();A.forEach((D,q)=>{let O=document.createElement("div");O.className="hy-cards-page";let V=URL.createObjectURL(new Blob([D],{type:"image/svg+xml"}));P.push(V);let M=document.createElement("img");M.src=V,M.alt=`Card ${q+1}`,M.draggable=!1,O.appendChild(M),C.appendChild(O)}),v.replaceChildren(C),h=!0,u()}catch(r){if(!n||a!==f)return;p.setAttribute("aria-busy","false"),h=!1,u(),y(`Rendering failed: ${r&&r.message?r.message:String(r)}`,!0)}},E=(e=!1)=>{if(clearTimeout(U),e){B();return}U=setTimeout(B,220)};return I(),u(),E(!0),{update(e){T=String(e||""),E(!1)},setDock(e){l.dataset.dock=e==="right"?"right":"bottom"},destroy(){n=!1,++f,clearTimeout(U),clearTimeout(N),R(),k.destroy(),l.remove()}}}export{he as mount};

import{d as g,g as E}from"./chunk-MXLFDHZ5.js";var L="hy-share-toolbar-style",A=`
.hy-share-shell{
  height:100%;width:100%;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-share-shell-body{
  flex:1;min-height:0;min-width:0;
  display:flex;flex-direction:column;
  position:relative;overflow:hidden;
}
.hy-share-toolbar{
  display:flex;align-items:center;gap:2px;
  width:100%;min-width:0;
}
.hy-share-format-actions{
  flex:1;min-width:0;
  display:flex;align-items:center;gap:2px;
}
.hy-share-controls{
  flex:1;min-width:0;
  display:flex;align-items:center;gap:2px;
}
.hy-share-sep{
  width:1px;height:14px;
  margin:0 4px;
  background:var(--line-hair,rgba(23,24,27,.12));
  flex:none;
}
.hy-share-sep:has(+ .hy-share-format-actions > .hy-share-action-btn:only-child){
  display:none;
}
.hy-share-action-btn{
  all:unset;box-sizing:border-box;cursor:pointer;
  margin-left:auto;flex-shrink:0;
  height:24px;padding:0 9px 0 7px;
  display:inline-flex;align-items:center;gap:5px;
  border-radius:var(--r-sm,6px);
  background:var(--btn-bg,rgba(23,24,27,.06));
  color:var(--fg,#17181b);
  font:var(--fw-medium,500) var(--text-2xs,.6875rem)/1 var(--font-ui,system-ui,sans-serif);
  transition:background-color var(--motion-fast,100ms),color var(--motion-fast,100ms);
}
.hy-share-action-btn:hover:not(:disabled){
  background:var(--btn-bg-hov,rgba(23,24,27,.11));
}
.hy-share-action-btn:disabled{
  cursor:default;
  color:color-mix(in srgb,var(--muted,#696b75) 45%,transparent);
  background:color-mix(in srgb,var(--btn-bg,rgba(23,24,27,.06)) 55%,transparent);
}
.hy-share-action-btn svg{width:12px;height:12px;flex-shrink:0}
.hy-share-action-btn:focus-visible{
  outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);
  outline-offset:1px;
}
.hy-share-picker{position:relative;display:flex}
.hy-share-chip{
  all:unset;box-sizing:border-box;cursor:pointer;
  height:24px;padding:0 6px 0 8px;
  display:inline-flex;align-items:center;gap:4px;
  border-radius:var(--r-sm,6px);
  font:var(--fw-medium,500) var(--text-2xs,.6875rem)/1 var(--font-ui,system-ui,sans-serif);
  color:var(--muted,#696b75);
  transition:background-color var(--motion-fast,100ms),color var(--motion-fast,100ms);
}
.hy-share-chip-caret{
  display:inline-flex;align-items:center;
  font-size:11px;
  color:var(--muted,#696b75);
  opacity:.85;
  transition:transform var(--motion-base,160ms) var(--ease-standard,ease);
}
.hy-share-chip[aria-expanded="true"] .hy-share-chip-caret{
  transform:rotate(180deg);
}
.hy-share-chip:hover,.hy-share-chip[aria-expanded="true"]{
  color:var(--fg,#17181b);
  background:var(--btn-bg-hov,rgba(23,24,27,.1));
}
.hy-share-chip--format{
  color:var(--fg,#17181b);
  background:var(--btn-bg,rgba(23,24,27,.06));
}
.hy-share-chip:focus-visible{
  outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);
  outline-offset:1px;
}
.hy-share-menu{
  position:absolute;top:29px;left:0;z-index:20;
  min-width:108px;padding:var(--space-xxs,4px);
  border-radius:var(--r-md,8px);
  background:var(--bg,#fff);
  border:var(--bd-w,1px) solid var(--float-bd,rgba(23,24,27,.14));
  box-shadow:var(--float-shadow,0 5px 14px rgba(15,15,25,.12));
  display:flex;flex-direction:column;gap:2px;
}
.hy-share-menu[data-align="end"]{left:auto;right:0}
.hy-share-menu[hidden]{display:none}
.hy-share-opt{
  all:unset;box-sizing:border-box;cursor:pointer;
  padding:5px var(--space-xs,8px);border-radius:var(--r-sm,6px);
  font:var(--fw-regular,400) var(--text-xs,.75rem)/1.2 var(--font-ui,system-ui,sans-serif);
  color:var(--fg,#17181b);
  display:flex;align-items:center;justify-content:space-between;gap:var(--space-sm,12px);
  white-space:nowrap;
}
.hy-share-opt:hover{background:var(--btn-bg-hov,rgba(23,24,27,.08))}
.hy-share-opt:focus-visible{
  outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);
  outline-offset:1px;
}
.hy-share-opt[aria-selected="true"]{
  font-weight:var(--fw-semibold,600);
  background:var(--btn-bg,rgba(23,24,27,.06));
}
.hy-share-opt-check{
  display:inline-flex;align-items:center;
  font-size:12px;
  color:var(--accent-text,var(--accent,#5e6ad2));
}
`;function z(){E(L,A)}function D(l,e,o,f){let t=document.createElement("button");t.type="button",t.className="hy-share-action-btn",o&&(t.title=o,t.setAttribute("aria-label",o));let p=(i,h)=>{let b=document.createElement("span");b.textContent=h,t.replaceChildren(g(i),b)};return p(l,e),t.setContent=p,t.addEventListener("mousedown",i=>i.preventDefault()),t.addEventListener("click",f),t}function P(l){let e=null,o=()=>{e&&(e.menu.hidden=!0,e.btn.setAttribute("aria-expanded","false"),e=null)},f=({getValue:i,getItems:h,onSelect:b,chipClass:y="",title:w=""})=>{let x=document.createElement("div");x.className="hy-share-picker";let a=document.createElement("button");a.type="button",a.className=y?`hy-share-chip ${y}`:"hy-share-chip",w&&(a.title=w),a.setAttribute("aria-haspopup","listbox"),a.setAttribute("aria-expanded","false");let v=document.createElement("span");v.className="hy-share-chip-label";let m=document.createElement("span");m.className="hy-share-chip-caret",m.setAttribute("aria-hidden","true"),m.appendChild(g("chevron-down")),a.append(v,m);let n=document.createElement("div");n.className="hy-share-menu",n.setAttribute("role","listbox"),n.hidden=!0;let C=()=>{let s=i();n.replaceChildren();for(let d of h()){let u=d.value===s,r=document.createElement("button");r.type="button",r.className="hy-share-opt",r.setAttribute("role","option"),r.setAttribute("aria-selected",String(u));let k=document.createElement("span");if(k.textContent=d.label,r.appendChild(k),u){let c=document.createElement("span");c.className="hy-share-opt-check",c.setAttribute("aria-hidden","true"),c.appendChild(g("check")),r.appendChild(c)}r.addEventListener("mousedown",c=>c.preventDefault()),r.addEventListener("click",c=>{c.stopPropagation(),o(),d.value!==s&&b(d.value)}),n.appendChild(r)}};return a.addEventListener("mousedown",s=>s.preventDefault()),a.addEventListener("click",s=>{s.stopPropagation();let d=e&&e.menu===n;if(o(),!d){C(),delete n.dataset.align,n.hidden=!1;let u=l.closest&&l.closest(".side-pane-panel, .sec"),r=u?u.getBoundingClientRect().right:window.innerWidth;n.getBoundingClientRect().right>r-6&&(n.dataset.align="end"),a.setAttribute("aria-expanded","true"),e={btn:a,menu:n}}}),x.append(a,n),{holder:x,btn:a,setLabel(s){v.textContent=s}}},t=i=>{e&&(!l||!l.contains(i.target))&&o()},p=i=>{if(e&&i.key==="Escape"){i.stopPropagation();let h=e.btn;o(),h.focus()}};return document.addEventListener("click",t),document.addEventListener("keydown",p,!0),{makePicker:f,closeMenu:o,destroy(){o(),document.removeEventListener("click",t),document.removeEventListener("keydown",p,!0)}}}export{z as a,D as b,P as c};

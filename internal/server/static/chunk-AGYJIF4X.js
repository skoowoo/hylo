import{d as u,g as k}from"./chunk-62T4I72J.js";var A="hy-share-toolbar-style",C=`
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
.hy-share-controls{
  display:inline-flex;align-items:center;gap:2px;
}
.hy-share-sep{
  width:1px;height:14px;
  margin:0 3px;
  background:var(--line-hair,rgba(23,24,27,.12));
  flex:none;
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
  position:absolute;top:29px;right:0;z-index:20;
  min-width:108px;padding:var(--space-xxs,4px);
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
`;function z(){k(A,C)}function D(m){let t=null,i=()=>{t&&(t.menu.hidden=!0,t.btn.setAttribute("aria-expanded","false"),t=null)},w=({getValue:s,getItems:d,onSelect:E,chipClass:x="",title:v=""})=>{let p=document.createElement("div");p.className="hy-share-picker";let e=document.createElement("button");e.type="button",e.className=x?`hy-share-chip ${x}`:"hy-share-chip",v&&(e.title=v),e.setAttribute("aria-haspopup","listbox"),e.setAttribute("aria-expanded","false");let h=document.createElement("span");h.className="hy-share-chip-label";let l=document.createElement("span");l.className="hy-share-chip-caret",l.setAttribute("aria-hidden","true"),l.appendChild(u("chevron-down")),e.append(h,l);let a=document.createElement("div");a.className="hy-share-menu",a.setAttribute("role","listbox"),a.hidden=!0;let L=()=>{let n=s();a.replaceChildren();for(let c of d()){let g=c.value===n,r=document.createElement("button");r.type="button",r.className="hy-share-opt",r.setAttribute("role","option"),r.setAttribute("aria-selected",String(g));let y=document.createElement("span");if(y.textContent=c.label,r.appendChild(y),g){let o=document.createElement("span");o.className="hy-share-opt-check",o.setAttribute("aria-hidden","true"),o.appendChild(u("check")),r.appendChild(o)}r.addEventListener("mousedown",o=>o.preventDefault()),r.addEventListener("click",o=>{o.stopPropagation(),i(),c.value!==n&&E(c.value)}),a.appendChild(r)}};return e.addEventListener("mousedown",n=>n.preventDefault()),e.addEventListener("click",n=>{n.stopPropagation();let c=t&&t.menu===a;i(),c||(L(),a.hidden=!1,e.setAttribute("aria-expanded","true"),t={btn:e,menu:a})}),p.append(e,a),{holder:p,btn:e,setLabel(n){h.textContent=n}}},b=s=>{t&&(!m||!m.contains(s.target))&&i()},f=s=>{if(t&&s.key==="Escape"){s.stopPropagation();let d=t.btn;i(),d.focus()}};return document.addEventListener("click",b),document.addEventListener("keydown",f,!0),{makePicker:w,closeMenu:i,destroy(){i(),document.removeEventListener("click",b),document.removeEventListener("keydown",f,!0)}}}export{z as a,D as b};

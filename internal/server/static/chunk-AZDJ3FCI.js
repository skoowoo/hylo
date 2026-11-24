import{c as N,i as z}from"./chunk-22O7Z456.js";var $="hy-card-style",F=`
.hy-card{position:relative;margin:.6em 0;border-radius:var(--r-lg,12px);background:var(--surface-soft,#f2f2f4);overflow:hidden}
.hy-card .markmap{--markmap-text-color:var(--prose-body,#3e3f46);--markmap-code-bg:var(--btn-bg,rgba(23,24,27,.06));--markmap-code-color:var(--prose-body,#3e3f46);--markmap-a-color:var(--accent-text,#2563eb);--markmap-a-hover-color:var(--accent-hov,#2563eb);--markmap-circle-open-bg:var(--surface-soft,#f2f2f4);--markmap-font:400 var(--text-base,.875rem)/1.4 var(--font-ui,system-ui,sans-serif)}
.hy-card .markmap-link{stroke:var(--muted-soft,#9c9ea7)}
.hy-card .mm-toggle{cursor:pointer;opacity:0;transition:opacity var(--motion-fast,100ms)}
.hy-card .markmap-node:hover>.mm-toggle,.hy-card .markmap-fold>.mm-toggle{opacity:1}
.hy-card .mm-toggle rect{fill:var(--markmap-circle-open-bg);stroke:var(--muted-soft,#9c9ea7);transition:stroke var(--motion-fast,100ms)}
.hy-card .mm-toggle:hover rect{stroke:var(--accent,#5e6ad2)}
.hy-card .mm-toggle path{stroke:var(--muted,#696b75);stroke-width:1.5;stroke-linecap:round}
.hy-card .mm-toggle:hover path{stroke:var(--accent,#5e6ad2)}
.hy-card .mm-toggle text{font:var(--fw-semibold,600) 10px var(--font-ui,system-ui,sans-serif);font-variant-numeric:tabular-nums;text-anchor:middle;dominant-baseline:central;fill:var(--muted,#696b75)}
.hy-card .markmap-fold>.mm-toggle rect{fill:var(--btn-bg-hov,rgba(23,24,27,.1));stroke:none}
.hy-card .markmap-fold>.mm-toggle:hover text{fill:var(--accent-text,#5e6ad2)}
.hy-card .markmap-fold>.mm-toggle path{display:none}
.hy-card .markmap-foreign>div>div{padding:1px 4px;border-radius:var(--r-sm,6px)}
.hy-card .markmap-foreign>div>div:empty{display:none}
.hy-card .mm-text{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;overflow-wrap:anywhere}
.hy-card .markmap-node[data-depth="1"] .markmap-foreign>div>div{padding:6px 14px;background:var(--surface-2,#e5e6ea);color:var(--fg,#17181b);font-weight:var(--fw-semibold,600);font-size:var(--text-md,.9375rem)}
.hy-card .markmap-node[data-depth="2"] .markmap-foreign>div>div{padding:3px 10px;background:var(--btn-bg-hov,rgba(23,24,27,.1));color:var(--fg,#17181b);font-weight:var(--fw-medium,500)}
.hy-card .markmap-node:not([data-depth="1"],[data-depth="2"],[data-depth="3"]) .markmap-foreign>div>div{color:var(--muted,#696b75);font-size:var(--text-sm,.8125rem)}
.hy-card .markmap-foreign code{font:.85em var(--font-mono,ui-monospace,monospace);padding:.1em .35em;border-radius:var(--r-xs,4px)}
.hy-card-body{width:100%}
.hy-card-body>svg{width:100%;height:100%;display:block}
.hy-card-bar{position:absolute;top:8px;right:8px;display:flex;gap:4px;opacity:0;transition:opacity var(--motion-base,160ms);will-change:opacity;z-index:1}
.hy-card:hover .hy-card-bar,.hy-card:focus-within .hy-card-bar{opacity:1}
.hy-btn{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;justify-content:center;width:24px;height:24px;color:var(--muted,#696b75);border-radius:var(--r-sm,6px);transition:background-color var(--motion-fast,100ms),color var(--motion-fast,100ms)}
.hy-btn .line-icon{width:14px;height:14px}
.hy-btn:hover{color:var(--fg,#17181b);background:var(--btn-bg-hov,rgba(23,24,27,.1))}
.hy-btn:focus-visible{outline:2px solid rgba(var(--accent-rgb,94,106,210),.5);outline-offset:1px}
.hy-card-bar .hy-btn:not(:hover){background:var(--btn-bg,rgba(23,24,27,.06))}
.hy-card-inline{background:none;overflow:visible;contain:inline-size}
.hy-card-inline .markmap{--markmap-circle-open-bg:var(--bg,#fff)}
.hy-card-inline .hy-card-bar .hy-btn{background:var(--bg,#fff);box-shadow:0 0 0 1px var(--line-edge,rgba(23,24,27,.16))}
.hy-card-error{padding:12px;font-size:var(--text-xs,.75rem);color:var(--s-err,#dc2626)}
.hy-card-full{position:fixed;inset:0;z-index:800;background:var(--lightbox-overlay-bg,rgba(0,0,0,.4));backdrop-filter:var(--glass-scrim-filter,blur(3px));-webkit-backdrop-filter:var(--glass-scrim-filter,blur(3px));-webkit-app-region:no-drag;transition:opacity var(--motion-base,160ms) ease}
.hy-card-full.hy-card-full-hidden{opacity:0}
.hy-card-full>.hy-card{--full-w:min(1400px,100vw - 4rem);position:absolute;top:2rem;left:round(down,(100vw - var(--full-w))/2,1px);width:var(--full-w);height:calc(100vh - 4rem);margin:0;border-radius:var(--r-xl,16px);background:var(--surface-soft,#f2f2f4);box-shadow:var(--float-shadow-lg,0 14px 34px rgba(15,15,25,.1))}
.hy-card-full .hy-card-body{height:100%!important}
.hy-card-full .hy-card-bar{opacity:1;top:12px;right:12px}
.hy-pip{position:absolute;z-index:20;display:flex;flex-direction:column;min-width:240px;min-height:160px;background:var(--surface-soft,#f2f2f4);border:1px solid var(--float-bd,rgba(23,24,27,.16));border-radius:var(--r-lg,12px);box-shadow:var(--float-shadow,0 5px 14px rgba(15,15,25,.1));overflow:hidden}
.hy-pip-head{flex:none;display:flex;align-items:center;justify-content:space-between;gap:var(--space-xs,8px);height:32px;padding:0 4px 0 var(--space-sm,12px);font:var(--fw-medium,500) var(--text-xs,.75rem)/1 var(--font-ui,system-ui,sans-serif);color:var(--muted,#696b75);cursor:grab;user-select:none;touch-action:none}
.hy-pip-head:active{cursor:grabbing}
.hy-pip-sep{flex:none;height:1px;background:var(--line-hair,rgba(23,24,27,.09))}
.hy-pip-grip{position:absolute;right:0;bottom:0;width:16px;height:16px;z-index:2;cursor:nwse-resize;touch-action:none;color:var(--muted-soft,#9c9ea7);background:linear-gradient(135deg,transparent 55%,currentColor 55%,currentColor 62%,transparent 62%,transparent 75%,currentColor 75%,currentColor 82%,transparent 82%);opacity:.7}
.hy-pip-grip:hover{opacity:1}
.hy-pip-body{flex:1;min-height:0;position:relative;overflow:hidden}
.hy-pip .hy-card-slot{height:100%;min-height:0!important}
.hy-pip .hy-card{height:100%;margin:0;border-radius:0!important;background:transparent}
.hy-pip .hy-card-body{height:100%!important}
.hy-pip-folded{height:auto!important;min-height:0}
.hy-pip-folded .hy-pip-body,.hy-pip-folded .hy-pip-sep,.hy-pip-folded .hy-pip-grip{display:none}
`;function L(){N($,F)}function b(s,a,m){let e=document.createElement("button");return e.type="button",e.className="hy-btn",e.append(z(s)),e.title=a,e.setAttribute("aria-label",a),e.addEventListener("mousedown",i=>i.preventDefault()),e.addEventListener("click",m),e}var S=1.25;function A(s){let a=m=>()=>{let e=s();e&&e.zoom&&e.zoom(m)};return[b("plus","Zoom in",a(S)),b("minus","Zoom out",a(1/S))]}var O=160;function D({lang:s,source:a,renderer:m,zoomable:e=!0,onChange:i,onClose:g,returnFocus:v}){let u=document.activeElement,o=document.createElement("div");o.className="hy-card-full hy-card-full-hidden";let c=document.createElement("div");c.className=`hy-card hy-card-${s}`,c.setAttribute("role","dialog"),c.setAttribute("aria-modal","true"),c.setAttribute("aria-label",s);let h=document.createElement("div");h.className="hy-card-body";let r=document.createElement("div");r.className="hy-card-bar";let t=null,l=!1,n=()=>{l||(l=!0,document.removeEventListener("keydown",y,!0),o.classList.add("hy-card-full-hidden"),setTimeout(()=>{t&&t.destroy(),o.remove()},O),u&&u.isConnected&&!(v&&v(u))&&u.focus({preventScroll:!0}),g())},k=e?b("fit","Fit to view",()=>t&&t.fit&&t.fit()):null,x=b("close","Close (Esc)",n);e&&r.append(...A(()=>t),k),r.append(x),c.append(h,r),o.appendChild(c);function y(d){if(d.key==="Escape")d.stopPropagation(),d.preventDefault(),n();else if(d.key==="Tab"){let p=[...r.querySelectorAll("button:not(:disabled)")];if(!p.length)return;d.preventDefault();let E=p.indexOf(document.activeElement);p[(E+(d.shiftKey?-1:1)+p.length)%p.length].focus()}}return document.addEventListener("keydown",y,!0),o.addEventListener("click",d=>{d.target===o&&n()}),document.body.appendChild(o),x.focus({preventScroll:!0}),requestAnimationFrame(()=>{l||(o.classList.remove("hy-card-full-hidden"),t=m.mount(h,a,{mode:"full",bar:r,onChange:i?d=>{i(d),t&&t.update(d)}:void 0}))}),n}function T(s,a,m=!1){let e=document.createElement("div");e.className=`hy-card hy-card-${s}`;let i=e.appendChild(document.createElement("div"));return i.className="hy-card-body",m?i.style.minHeight=a+"px":i.style.height=a+"px",{root:e,body:i}}function Z({into:s,lang:a,source:m,renderer:e,minHeight:i,zoomable:g=!0,autosize:v=!1,onEdit:u,onChange:o,returnFocus:c,mode:h="card",partial:r=!1}){L();let{root:t,body:l}=T(a,i,v),n=null,k=m,x=!1,y=null,d=f=>{if(x)return;l.replaceChildren();let w=document.createElement("div");w.className="hy-card-error",w.textContent=`${a}: ${f&&f.message?f.message:f}`,l.appendChild(w)},p=document.createElement("div");p.className="hy-card-bar",g&&p.append(...A(()=>n),b("fit","Fit to view",()=>n&&n.fit&&n.fit())),p.append(b("expand","Fullscreen",()=>{y||(y=D({lang:a,source:k,renderer:e,zoomable:g,onChange:o,returnFocus:c,onClose:()=>{y=null}}))})),u&&p.append(b("code","Edit source",()=>u())),t.appendChild(p),s.replaceChildren(t);let E=()=>{try{v&&(l.style.minHeight=""),n=e.mount(l,k,{mode:h,partial:r,onError:d,onChange:o,bar:p})}catch(f){d(f)}},C=new ResizeObserver(()=>{n||x||!l.clientWidth||(C.disconnect(),E())});return l.isConnected&&l.clientWidth?E():C.observe(l),{update(f,w){k=f,n&&n.update(f,w)},destroy(){x=!0,C.disconnect(),y&&y(),n&&n.destroy()}}}function _({into:s,lang:a,source:m,renderer:e,onEdit:i,onChange:g,mode:v="card",partial:u=!1}){L();let o=document.createElement("div");o.className=`hy-card hy-card-inline hy-card-${a}`;let c=document.createElement("div");if(c.className="hy-card-body",o.appendChild(c),i){let r=document.createElement("div");r.className="hy-card-bar",r.append(b("code","Edit source",()=>i())),o.appendChild(r)}s.replaceChildren(o);let h=null;try{h=e.mount(c,m,{mode:v,partial:u,onChange:g})}catch(r){let t=document.createElement("div");t.className="hy-card-error",t.textContent=`${a}: ${r&&r.message?r.message:r}`,c.replaceChildren(t)}return{update(r,t){h&&h.update(r,t)},destroy(){h&&h.destroy()}}}export{L as a,b,T as c,Z as d,_ as e};

import{a as ke}from"./chunk-LOARXR25.js";import{b as se}from"./chunk-5KW5C3HZ.js";import{b as ne}from"./chunk-2UGWQAL7.js";import{c as W,i as Z}from"./chunk-2YVMGLKS.js";import{b as we}from"./chunk-EK7ODJWE.js";var F=we(ke(),1),J=["3:4","1:1","16:9","auto"],Se=["auto","cover","quote"],he=/^\s*([a-z][a-z-]*)\s*:\s*(.*?)\s*$/,le=/^\s*---\s*$/,K=/^https?:\/\/\S+$/i,ie=/^(#{1,4})\s+(.+?)\s*#*\s*$/,q=/^\s*[-*+]\s+(.*)$/,H=/^\s*(\d+)[.)]\s+(.*)$/,Ee=/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/,Ce=/^!\[\[([^\]|]+)(?:\|([^\]]*))?\]\]\s*$/;function G(r){let e=r.trim(),a=Ee.exec(e);if(a)return{src:a[2],alt:a[1].trim(),wiki:!1};let t=Ce.exec(e);return t?{src:t[1].trim(),alt:(t[2]||"").trim(),wiki:!0}:null}var Te=new Set(["ratio","theme","layout","kicker","footer","url","embed"]);function Le(r){let e=(r||"").trim().toLowerCase();return J.includes(e)?e:"3:4"}function De(r){let e=(r||"").trim().toLowerCase();return Se.includes(e)?e:"auto"}function Me(r){let e=(r||"").trim().toLowerCase();return/^[a-z0-9][a-z0-9_-]*$/.test(e)?e:"light"}function de(r){let e=String(r||"").replace(/\r\n?/g,`
`),a=e.split(`
`),t=a.findIndex(o=>le.test(o));if(t>0){let o=a.slice(0,t),n={},s=!0,i=0;for(let h of o){if(!h.trim())continue;let d=he.exec(h);if(!d){s=!1;break}let l=d[1].toLowerCase();Te.has(l)&&i++,n[l]=d[2]}if(s&&i>0)return{hasHeader:!0,headerLines:o,meta:n,body:a.slice(t+1).join(`
`)}}return{hasHeader:!1,headerLines:[],meta:{},body:e}}function Ue(r){let e=String(r||"").replace(/\r\n?/g,`
`).split(`
`),a=[],t=[];for(let n of e)le.test(n)?(a.push(t.join(`
`)),t=[]):t.push(n);a.push(t.join(`
`));let o=a.filter(n=>n.trim().length>0);return o.length?o:[""]}function ce(r){let{meta:e,body:a}=de(r),t=(e.embed||e.url||"").trim(),o=t&&K.test(t)?a.trim()?`${t}

${a}`:t:a,s=Ue(o).map(i=>({body:i,blocks:$e(i)}));return{meta:{ratio:Le(e.ratio),theme:Me(e.theme),layout:De(e.layout),kicker:(e.kicker||"").trim(),footer:(e.footer||"").trim(),raw:e},body:o,slides:s,blocks:s[0].blocks}}function me(r,e){let{hasHeader:a,headerLines:t,body:o}=de(r),n=[],s=new Set;for(let h of t){let d=he.exec(h);if(!d)continue;let l=d[1].toLowerCase();l in e?(s.add(l),e[l]&&n.push(`${l}: ${e[l]}`)):n.push(h.trim())}for(let[h,d]of Object.entries(e))!s.has(h)&&d&&n.push(`${h}: ${d}`);if(!n.length)return a?o:String(r||"");let i=o.replace(/^\n+/,"");return`${n.join(`
`)}
---
${i}`}function $e(r){let e=String(r||"").replace(/\r\n?/g,`
`).split(`
`),a=[],t=0;for(;t<e.length;){let o=e[t];if(!o.trim()){t++;continue}if(K.test(o.trim())){let i=[];for(;t<e.length&&K.test(e[t].trim());)i.push(e[t].trim()),t++;a.push({type:"embed",urls:i});continue}if(G(o)){let i=[];for(;t<e.length;){let h=G(e[t]);if(!h)break;i.push(h),t++}a.push({type:"media",items:i});continue}let n=ie.exec(o);if(n){a.push({type:"heading",level:n[1].length,text:n[2]}),t++;continue}if(q.test(o)){let i=[];for(;t<e.length&&q.test(e[t]);)i.push(q.exec(e[t])[1]),t++;a.push({type:"list",ordered:!1,items:i});continue}if(H.test(o)){let i=[],h=Number(H.exec(o)[1])||1;for(;t<e.length&&H.test(e[t]);)i.push(H.exec(e[t])[1]),t++;a.push({type:"list",ordered:!0,start:h,items:i});continue}let s=[o];for(t++;t<e.length&&e[t].trim()&&!K.test(e[t].trim())&&!G(e[t])&&!ie.test(e[t])&&!q.test(e[t])&&!H.test(e[t]);)s.push(e[t]),t++;a.push({type:"paragraph",text:s.join(`
`)})}return a}function V(r){let e=[],a=String(r||""),t=n=>{n&&(e.at(-1)?.type==="text"?e.at(-1).text+=n:e.push({type:"text",text:n}))},o=0;for(let n=0;n<a.length;n++){if(a[n]==="\\"){/[!"#$%&'()*+,\-./:;<=>?@[\]\\^_`{|}~]/.test(a[n+1]||"")&&(t(a.slice(o,n)+a[n+1]),o=n+2),n++;continue}if(a[n]==="`"){let h=F.default.codeEnd(a,n);t(a.slice(o,h)),o=h,n=h-1;continue}let s=/^(?:\*\*([^*]+)\*\*|__([^_]+)__)/.exec(a.slice(n)),i=!s&&F.default.delimiter(a,n)?.open&&F.default.match(a.slice(n));!s&&!i||(t(a.slice(o,n)),e.push({type:s?"strong":"mark",children:V(s?s[1]??s[2]:i.text)}),n+=(s?s[0]:i.raw).length-1,o=n+1)}return t(a.slice(o)),e}var P=new Map,je=new Set;function Q({id:r,label:e,scheme:a="light",css:t="",decorate:o=null}){let n=String(r||"").trim().toLowerCase();if(!n)throw new Error("share theme requires an id");let s={id:n,label:e||n,scheme:a,css:t,decorate:o};P.set(n,s),typeof document<"u"&&t&&fe(s);for(let i of je)i(s);return s}function Y(r){let e=String(r||"light").trim().toLowerCase();return P.get(e)||P.get("light")}function ee(){return[...P.values()]}function fe(r){r.css&&W(`hy-share-theme-${r.id}`,r.css)}function pe(){if(!(typeof document>"u"))for(let r of P.values())fe(r)}Q({id:"light",label:"Light",scheme:"light",css:`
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
}`});Q({id:"dark",label:"Dark",scheme:"dark",css:`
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
}`});typeof globalThis<"u"&&(globalThis.__hyloShareThemes={register:Q,get:Y,list:ee});var ue=["box-sizing","display","position","top","right","bottom","left","flex","flex-direction","flex-wrap","align-items","align-self","justify-content","gap","row-gap","column-gap","grid-template-columns","grid-template-rows","grid-column","grid-row","width","min-width","max-width","height","min-height","max-height","margin-top","margin-right","margin-bottom","margin-left","padding-top","padding-right","padding-bottom","padding-left","border-top-width","border-right-width","border-bottom-width","border-left-width","border-top-style","border-right-style","border-bottom-style","border-left-style","border-top-color","border-right-color","border-bottom-color","border-left-color","border-top-left-radius","border-top-right-radius","border-bottom-right-radius","border-bottom-left-radius","background-color","background-image","background-size","background-position","background-repeat","box-shadow","opacity","overflow","overflow-x","overflow-y","color","font-family","font-size","font-weight","font-style","line-height","letter-spacing","text-align","text-decoration","text-transform","white-space","word-break","overflow-wrap","list-style-type","list-style-position","vertical-align","-webkit-line-clamp","-webkit-box-orient"];function ze(r,e){let a=[r,...r.querySelectorAll("*")],t=[e,...e.querySelectorAll("*")];for(let o=0;o<a.length&&o<t.length;o++){let n=a[o],s=t[o];if(s.nodeType!==1)continue;let i=getComputedStyle(n),h="";for(let l of ue){let m=i.getPropertyValue(l);m&&(h+=`${l}:${m};`)}s.style.cssText=h;let d=getComputedStyle(n,"::before");if(d&&d.content&&d.content!=="none"&&d.content!=="normal"){let l=d.content.replace(/^["']|["']$/g,"");if(l){let m=document.createElement("span");m.textContent=l;let v="";for(let w of ue){let c=d.getPropertyValue(w);c&&(v+=`${w}:${c};`)}m.style.cssText=v,s.prepend(m)}}}}function te(r){return new Promise((e,a)=>{let t=new Image;t.onload=()=>t.decode?t.decode().then(()=>e(t),()=>e(t)):e(t),t.onerror=()=>a(new Error("image load failed")),t.src=r})}async function Re(r){if(!r)return null;if(r.startsWith("data:"))return te(r);let e=r;try{let o=new URL(r,location.href);o.origin!==location.origin&&(o.protocol==="http:"||o.protocol==="https:")&&(e=`/api/embeds/image?url=${encodeURIComponent(o.href)}`)}catch{return null}let a=await fetch(e);if(!a.ok)return null;let t=URL.createObjectURL(await a.blob());try{return await te(t)}finally{URL.revokeObjectURL(t)}}function Ie(r,e,a,t,o,n){let s=Math.min(n,t/2,o/2);if(r.beginPath(),s<=0){r.rect(e,a,t,o);return}r.moveTo(e+s,a),r.arcTo(e+t,a,e+t,a+o,s),r.arcTo(e+t,a+o,e,a+o,s),r.arcTo(e,a+o,e,a,s),r.arcTo(e,a,e+t,a,s),r.closePath()}function Ne(r,e,a,t,o,n,s,i){let h=e.naturalWidth||e.width,d=e.naturalHeight||e.height;if(!(!h||!d||!o||!n)){if(r.save(),Ie(r,a,t,o,n,i),r.clip(),s==="cover"){let l=Math.max(o/h,n/d),m=h*l,v=d*l;r.drawImage(e,a+(o-m)/2,t+(n-v)/2,m,v)}else if(s==="contain"){let l=Math.min(o/h,n/d),m=h*l,v=d*l;r.drawImage(e,a+(o-m)/2,t+(n-v)/2,m,v)}else r.drawImage(e,a,t,o,n);r.restore()}}async function Ae(r,e,a,t){let n=[...r.querySelectorAll("img")].map(async s=>{let i=s.getBoundingClientRect();if(i.width<=0||i.height<=0)return null;let h=getComputedStyle(s);if(h.display==="none"||h.visibility==="hidden")return null;let d=s.currentSrc||s.getAttribute("src")||s.src;try{let l=await Re(d);return l?{bitmap:l,x:(i.left-e.left)/a,y:(i.top-e.top)/t,w:i.width/a,h:i.height/t,fit:h.objectFit||"fill",radius:parseFloat(h.borderTopLeftRadius)||0}:null}catch{return null}});return(await Promise.all(n)).filter(Boolean)}function _e(r=new Date,e=0,a=1){let t=n=>String(n).padStart(2,"0"),o=[r.getFullYear(),t(r.getMonth()+1),t(r.getDate()),"-",t(r.getHours()),t(r.getMinutes()),t(r.getSeconds())].join("");return a>1?`hylo-share-${o}-${t(e+1)}.png`:`hylo-share-${o}.png`}async function He(r,e=3){let a=r.getBoundingClientRect(),t=Math.max(1,Math.round(r.offsetWidth||a.width)),o=Math.max(1,Math.round(r.offsetHeight||a.height)),n=a.width>0?a.width/t:1,s=a.height>0?a.height/o:1,i=Ae(r,a,n,s),h=r.cloneNode(!0);ze(r,h);for(let p of h.querySelectorAll(".hy-share-overflow"))p.remove();for(let p of h.querySelectorAll("img"))p.removeAttribute("src"),p.style.visibility="hidden";h.style.transform="none",h.style.width=`${t}px`,h.style.height=`${o}px`,h.style.maxWidth="none",h.style.margin="0",h.style.border="none",h.style.borderRadius="0",h.style.boxShadow="none",h.setAttribute("xmlns","http://www.w3.org/1999/xhtml");let d=new XMLSerializer().serializeToString(h),l=`<svg xmlns="http://www.w3.org/2000/svg" width="${t}" height="${o}" viewBox="0 0 ${t} ${o}"><foreignObject width="100%" height="100%">${d}</foreignObject></svg>`,[m,v]=await Promise.all([te(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(l)}`),i]),w=document.createElement("canvas");w.width=t*e,w.height=o*e;let c=w.getContext("2d");c.scale(e,e),c.drawImage(m,0,0,t,o);for(let p of v)Ne(c,p.bitmap,p.x,p.y,p.w,p.h,p.fit,p.radius);return new Promise((p,R)=>{w.toBlob(y=>y?p(y):R(new Error("png encode failed")),"image/png")})}function ae(){return typeof window<"u"&&!!(window.hyloDesktop&&typeof window.hyloDesktop.saveToDownloads=="function")}async function ge(r){if(!ae())throw new Error("desktop save unavailable");let e=Array.isArray(r)?r:[r],a=new Date,t=[];for(let o=0;o<e.length;o++){let n=await He(e[o]),s=_e(a,o,e.length),i=Array.from(new Uint8Array(await n.arrayBuffer()));await window.hyloDesktop.saveToDownloads(s,i),t.push(s)}return t}var ye="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAAABmJLR0QA/wD/AP+gvaeTAAAVgklEQVR4nO3deXBdV30H8O/v3HvfosWSJS9ZvCaOrdV2CLGzQCBxtpINBkgmC9CyhUJgyDDNAMPSGabtQBIomWkDbTo0IXFTMjA0TVqYxqEENyYJUBrb8oKxZUmYxJZtSZalt9376x/Sk2XHe6x77nvn+5l5k4mSzPk5eud7zz3nnnMBIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiOnPEdgG2LV++vDGfj1pUwxYRtKhiMSBzRKRGBLWq2gigBkDKdq10SgoARkRkQBUHVXUE0D4RbFXF5jDUTbW1qS2//e1vB2wXapNzAbBkyZJ6309frlq6GjCrVLEUgLFdF9khIt2q4fPG+M8B4U83bty4z3ZNcXIiADo7O6eXSnI7EN0JyEpAvfI/U1WoRgjDCFEUIQzD8Z8d/qHKIyJv+HieB2MMPM9AxEBkcheQUER/qYonfF+eXL9+/X5rxcekmgPAtLV13hRF0QcB3CAi6fI/CMMQpVJp4kPu8n1/4uN5E9cFqGoewLOeh0c3btz4DIDIWpFTqBoDwHR0LLslisKvqmJZ+YelUgmFQgGlUolXdDoqEYHv+0ilUvB9f9LPsQnAA11dGx4DUFVXjGoKAL+treOjqnIfoAsBIIoiFAoFFItFRFFVBjhNEWMMgiBAKpWCMWNTRCKyHcA3urrW/xOqJAiqIgDa2pauBPRhVb0QGOv4+XwehULBdmlUBYIgQCaThjHlWwTZAOBTmzatf8FmXWdCRQdAS0tLs4j/NVW9G4BRjTA6mkOxWLRdGlWhIAiQzWYgYgBAATyZz4/cu2PHjtctl3baKjYAWlra3yuCf1TFdFWduOLz/p6mkoggnU4jlUqNryxgn6p8bPPmDT+yXdvpqMQA8Fta2r8O4F4AUiqVMDo6ynt8ipUxBtlstjxZqKp42Pdx78aNGyvqvrOiAmDRoo7zgwA/UNW3AMDo6Cjv88mqVCqFbDZb/ttfR5G5devW9dtt1nQqKiYA2tqWrlQNn1HFDNUIIyOjXMOnRPA8D7W1NeMPFmG/Mbh548aNa23XdTIqIgBaWjquBfSHAOpKpRJGRkZ4r0+JIiKoqakp3xKMAHLb5s0bnrFd14l4J/5X7Gpr67hVVX8AoKZYLGJkZMR2SURHVSwWxx8z9gIA75s5c/bO/v7dr9qu63gSHQCtrR0fUNXHAQT5fB6jo6O2SyI6rlKpVH6i0ANwy6xZs7fv2ZPcEEhsALS3t18XRVgNIMjlcsjn87ZLIjop5bkp3/cFwE0zZ87+TX//7t/ZreroEjkH0Nq69BLV8DkAtfl8HrlcznZJRKcsk8kgnU5DFaO+j2uTODGYuAAYW+rTl1TRXCgUOOynilZTU4MgCCCC/jA0K5O2RJiwgzAuCoIAq1XRXH7Ah6iSjYyMjO9AxQxjwqfa29sTdbJUogKgpSX3LVVdMbbOz9l+qg5jy9YRAHlLGIb3265nssRMAi5e3PpuETwAQA4ePMhHe6mKKMIwRCoVAJAVM2Y0b+jv799kuyogIXMA559//qxUKr1ZFdP5eC9Vq/JjwyLYVywWWrZt27bHdk2JGAHMmnXOw6pYOXbfzxl/qk5hGMLzfIiYrIjM3Lu3/99s12R9BNDa2npFFMl/q6oMDw9z6E9VzRiDuro6iEikKu/YutXu0qDtSUBfVf4OgOTzeXZ+qnrlY+oAGGP0OwD8E/wnU8pqALS2dnxMFR2qEe/7yRn5fB6qEVTR3tLS/mGbtdgMAA/QzwHA6GiOu/vIGao6ea7r87A4CrAWAC0t7XdFkZ4fRRHP8CPnlE+qVtWFixe33m6rDlsBIIDeB4DP+ZOzyhvcRMwXYakvWml0yZK2m1XRpsqrP7lr7BDbCIC2tLS032CjBisBoKofAoB8nhN/5LZyH1DVD9poP/YAWLBgeaMI/gQAr/7kvEN9QG/q7OycHnf7sQdANlu8E5BMqVTiuj85L4qi8QNEJF0shrfG3X7sARBFuAMA1/2JxpX7girujLvtWB8FXrBgeWM6ne8H4A0NDXHtnwhjJwpPmzYNIlIqFHIztm/fPhhX27GOAFKp/JUAvDAM2fmJxqmObRdWVT8IMu+Ms+2Yn0CSq1QVxWIJ7P9EhxSLJRjjQUSvBBDbLsGY5wD0SgB8ow/RESb1iSvjbDe2AFiwYHkjgDZAGQBERwjDEACgio5FixZNi6vd2AIgkwlbAUgUcexPdCRVLS+LG2PMkrjajW0OIAwLLSJmIulcEAQBmppmoLm5Gel0GkGQglg/giXZVIFisYBcLod9+/Zi7969KJXceGAsDEMYYwB4rQBeiaPN2ALAGLNEFU48/OP7PubNm49zz507/gulU5HNZjFtWgNmzZoNVcVrr+3Cjh07UCxW97Mj5b5hjFTjCCBaYkz1jwDq6urQ0bEU6XTGdilVQURw9tnnoqlpBjZuXI8DB4ZslzRlyn0jDKPYAiC2y5Mx5hwAVb3+39jYiAsvvIidfwqk02ksX34hGhoabZcyZcp9Q0TOjavNGMenUg9UbwBkMlm0t3fCmEQctFyVjPHQ3t6JTCZru5QpMalv1MfVZpw3qHVA9QbA4sVL4PuB7TKqXhAEuOCCxbbLmBKTRgB1cbUZWwCIaNUGwPTpTZg+vcl2Gc5oampGY2PsO2en3KG+odUXAABqgeoMgLPPPsd2Cc6pxv/nk/pGbAEQ2yqAqo6/FbW6AsAYw6u/BU1NzTBGqnBZWaGKdFytcZH6TUqn0/B9q+92cJLv+1xtOQMYAG9SKhVbWNMRUqmU7RIqXuyXrmqbAvA8Xv1t8Ty/6r5PceMIgMhhDAAihzEAiBzGACByGGew3qTGxuloampCOp2G5zFP4xCGEfL5PBoaGrF3b7/tcioaA+A0NDQ04NJLL0d7ezuampptl+Osiy66CHv37kVX1wasW/ciBgdjO027asR2Ps3ixS0KAAMDlftL8n0fq1Zdg8suu5wP/yRMqVTEiy++iDVr/quiz5xsbGwAAGzdujmWvslv8Umqr5+Gu+66C3PmzLNdCh2F7we44op3YOHChXjiicer+uCQM4k3rSehtrYWd9/9CXb+CjB37jx8/OOfQE1Nre1SKkKMAaAV+fE8gzvuuIsbfipIU1MT7rjjzvFJWfvfodP7xIMjgBO47LLLsWDBQttl0ClauPA8rFx5qe0yEo8BcBzZbAZXXBHri1roDLrqqquRzVbn8WFnCgPgOJYuvRA1NTW2y6DTlM1m0dm51HYZicYAOI7W1nbbJdCbxN/h8cV4ItDhf006EcHChbz3r3TnnXceAKmYo+jiLpMjgGOoqanhwz5VwPcDzgMcBwPgGOrqYjuanaZYfX1sL9utOAyAY/B9vuCjWvB3eWwMACKHMQCIHMYAIHIYp7mPoqmpCddffy0uvLADmUwamUwaxsS2c5rOgChS5HJ5jI7mcN111+DHP34a+/bts11W4sT2rb7ggiWJPw9g2bKl+PSnP4mLL34rjOHgqJqEYYhXXvkVHnro77F+/Xrb5RxT+TyA3/1uSyx9M8YAWJzYAGhubsaXvvQFXH31Ktul0BRTVTz33Bp87Wt/jf3799su5w0OBcDWWPqm85e5xYsvwOrVj7HzO0JEcM01V+Opp55EW1ur7XKsczoAli1biscffxTnnFN9b5ql45s9exa+971H0NnZabsUq5wNgFmzZuLBB+/nY6IOq6mpwUMPfROzZ8+yXYo1TgaAMQbf/va3nP7F05gZM2bgwQfvh4ibqzyxBYBqcj433PAudHRwmyiNWbZsKa6//jrr38vJn7g4NwIIAh/33PPntsughPnMZz6FIAhslxE75wLgkksu4aQfvcGcOXOwYsXFtsuInXMBcNVV77RcASXVlVe+w3YJsXMuAN7+9rfZLoES6oor3m67hNg5FQBBEGDWrJm2y6CEOuus2c6dAuVUADQ3N/EZfzomYwyam916AYxTvWH69Om2S6CEa2pyKwAsjHfsnc7q6sMedPLGviOVcYLwmeDUCICIDscAIHIYA4DIYQwAIocxAIgcxgAgcphTLwetkPdDkkVxb8c9Wvtx4giAyGEMACKHMQCIHMYAIHIYA4DIYQwAIofFuBtQj/irDVwHpBNRuPQd5QiAyGEMACKHMQCIHMYAIHIYA4DIYQwAIodxNyDRJNwNSETOYAAQOYwBQOQwBgCRwxgARA5jABA5jLsBiQ7D3YBE5AgGAJHDGABEDmMAEDmMAUDkMAYAkcMYAEQOc2o7MNHJ4HZgInICA4DIYQwAIocxAIgcxs1ARIfhZiAicgQDgMhhDAAihzEAiBzGACByGAOAyGEMACKHMQCIHObUbkDuRKQT4ctBicgZDAAihzEAiBzGACByGHcDEh2GuwGJyBEMACKHORUAygcB6ARc+444FQBDQwdsl0AJNzg4ZLuEWDkVALt373Yu4enkqSr27Nlju4xYORUAhUIBAwMDtsughNq3bz8KhYLtMmLlVAAAwLp1L9kugRJq3bp1tkuInXMBsGbN87ZLoIRas+ZntkuInXMB8POfv4ChIbcmeujEBgcH8cILv7BdRuxiC4DyNkvbnwMHhvHd7z4S1x+bKsTDD/8DhocPWv9+xr0d2bkRAAB8//tP4I9//KPtMigh+vr6sHr1v9guwwonAyCfz+OTn/wMcrmc7VLIsny+gHvv/Qvk827N/pfFFgAiKBzaaGH/09XVhS9/+at8LsBhqoovfOGLePXVV2H7+zj5I4L8FP/RJ8Q4B6AHAUBE4mryhJ5++hl89rOf40jAQfl8Affd93k8++x/2i5lQrlvqOpwXG3GOQk4DCQrAADgJz/5KW6//QPYsWOn7VIoJtu378Btt92Op59+xnYph5nUN6ovAABNZAAAQFdXF2688WZ85St/id273XoU1CX79+/HAw98Ezff/B5s2rTZdjlvYGMEEFtvnDdvwUsismJ4eBilUimuZk9ZEARYufJirFq1CitWvBWzZ89GfX297bLoNBw4cACvv/46Xn75FTz33Bq8/PKvUCwWbZd1TL7vo66uDoD+cufO7ktjaTOORgBABLsAwJhkLzwUi0WsXfsi1q59ceJnmUwGM2bMSOTohd5IVdHf319xczuH+ob8Ia42YwwAs0VVEx8AR5PL5dDX12e7DKpy5b5hjNkSW5txNRSG0RYg+SMAIlvKfaPcV2JpM7aGjL8ZADzPi6tJoopS7huqpU1xtRlbAHhe1AVAOQIgeiMRKQdAlE6nq28EsH379kFV7RIR+H6Mp5ETVYBJI+MN27Zti227aqyXY1X5GQAGANERyn1CVWM9sCLWnqgaPa9q7vE8n2/qJZqk3CfKF8m4xDoC8H35GYDQ932uqRONO3RbLKUgkJ/H2XasU/IDAwO5hoaGawHMi6IQYRjG2TxRIqVSAYIggKqu3blzx3fibDv2KXkRrAbGHrklIiCVSgEAROSJuNu2EACyGtBcEAR8KIicZ4wZH/5rHgifir39uBvs7u4eUJX/AMaGPkQum9QH/r2np2d/3O1bugTLowCQSqXtNE+UEIf6gHnMRvu2puJl3rz5GwBpGxkZce5tLEQAkE6nkc1mAejmnp6d7QCiuGuwdROugHwDGNtqS+SidHri6v9XsND5AXsjAADw5s1bsAXA+RwFkGtSqRRqamqgqtt7e3cuBmBlTdzmNHwI4H5gbBTAB4PIFSIyMfJVxd/AUucH7I4AAMCbO3fB/4qgM5cbRS4X22nIRNZksxmk0xmo4v96e7svgsUAsL0QHxqjdwOIMpkszwqgqmeMQTqdAYBIxNwDi50fsB8A2Llz5zpj5HGAE4JU/WpqagAAqni0p2f7WsvlxLsX4Fgymcz/GON/xBgvq6oolbhHgKpPJpMur/vvDcPCLQcOHBixXZP1EQAAvPbaa3sAfBiAZrNZnhdAVcf3fWQyWQBQVf34rl27+m3XBCRkBAAAQ0MDWxobG5oBrPR9f3xZkIcGUOUTEdTV1Y6vdOm3+/p6/tZ2TWW2VwGOFMyZM2+tiKwoFos4ePCg7XqI3rTa2trydt9f9/X1XAYgMQ+9JOIWYJKiMbgdQH8QBBMTJkSVqqamZnzru+zxffM+JKjzA8kLAPT09Gz3PLlRVYdTqRSyWa4MUGXKZjNIpVLj7/oL39Xd3d1tu6YjJS4AAKC7u/slEe+9IpJPpzNcHqSKk8mMPewjIgXPk9t6e3t/Zbumo0nMJOCRhoYGfl9fP61bRN7t+76IINEvFSUqy2YnLlqRKv60t3fnj2zXdCyJDQAAGBoafLW+vmGTiNzs+75vjEn0212JstnsxJVfVf+sr68n9mO+TkWiAwAADhwY7GpoaHpZVd/t+17a8zyOBChxRAS1tbXle/6DxuD9vb09P7Rd14kkbRnwmObOnXsx4D0L6MwoijAyMsIgoETwPA+1tbUwxkBEdnue3LRjx46Xbdd1MiomAADg7LMXzve86F9FsBIA8vkcRkcr6x3wVF0OneoDAPgNEN3a29v7e5s1nYrE3wJMNjw8MDg0NPjP06c3ear6Nt/3xfM8hGEI5auGKEblq/74qT4aRXi4r2/n+4eGhhLxiO/JqqgRwGRz5sx/jwgeAdAEjI0Gcrk8g4Cm1NhhHunyll4A2AvIR3t7u39ss67TVVEjgMmGhgY3T5tW/4iIXw/oRb7vy/gEDN84RFMilUpNPNYLQFXxZLGYu2nXrj/82nZtp6tiRwCTnXXW3Is9D98RkbcAQBRFyOfzKBQKHBHQm5ZKpZBOpycdWKPrRfCp3t7eX1gt7AyoigAY582ZM+cjgLkPwPnAWBAUCgUUCgVEkZVDV6lCGWOQSqWQSqUm3mClqttE9Ot9fX3fg+WTfM6UagqAMjN//vxbwjD6KiDLyj8sFosTH44K6GhEBEEQIJVKHXkmRVcU6YO7dvU+BqCq1p6rMQDK5Jxz5t1oDD4E4AYAE7M2pVIJYRiiWCxyBcFhIgLP8xAEATzPO7LT5wA8E0V4bNeunmdQpYdTVHMATFiwYEFjFEW3qeqdqnIpgMN+02EYTgRBGIaIogiqetiHKo+IHPYxxsDzvImOf5RDaEsiuk5EHjfG/KC7u3vARt1xciIAJmtvb68bHDz4NtXwahFZBWApErorkqaeKrpF9HkR7zmR6Cc2XtBpk3MBcKRFixZNGx7OtXieaTEGLaq6BMC5AOpUpVYEDSJSq6op27XSyRvfjHNQFYMiehDAMCB9ItgaRdgchrqpri69Zdu2bUO2ayUiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIiIqJq8f8pGvd5tuzdJgAAAABJRU5ErkJggg==";var Oe="hy-share-style",Be=`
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
  --share-mark-bg:var(--highlight-bg-light,rgba(250,204,21,0.34));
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
.hy-share-body mark{background:var(--share-mark-bg);color:inherit;padding:0.05em 0;border-radius:var(--r-xs,4px)}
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
`;function We(){let r=document.createElement("span");r.className="hy-share-brand";let e=document.createElement("img");e.src=ye,e.alt="",e.setAttribute("aria-hidden","true"),e.className="hy-share-brand-logo";let a=document.createElement("span");return a.className="hy-share-brand-name",a.textContent="HYLO",r.append(e,a),r}function qe(r,e){let a=String(r||"").trim();if(!a)return"";if(e)return`/api/images/serve?name=${encodeURIComponent(a)}`;if(/^[a-z][a-z0-9+.-]*:/i.test(a)||a.startsWith("//")||a.startsWith("/api/"))return a;let o=a.replace(/[?#].*$/,"").split("/").filter(s=>s&&s!=="."&&s!==".."),n=o.pop();return n?o.length?`/api/images/at?dir=${encodeURIComponent("/"+o.join("/"))}&name=${encodeURIComponent(n)}`:`/api/images/serve?name=${encodeURIComponent(n)}`:a}function Fe(r,e,a){let o=r.blocks[e].items.length,n=r.blocks.filter((l,m)=>m!==e),s=n.some(l=>l.type==="embed"),i=n.some(l=>l.type==="list"),h=n.reduce((l,m)=>l+(m.text?m.text.length:0),0),d=a.ratio!=="auto"&&!s&&!i&&n.length<=1&&h<=60;return o>1?d?"gallery-grid":"grid":d?"gallery":e===0&&!a.kicker&&n.length>0&&a.layout!=="cover"?"hero":"inline"}function Ke(r,e,a,t){let n=r.blocks[e].items.slice(0,4),s=Fe(r,e,a),i=document.createElement("figure");i.className="hy-share-media",s==="hero"?i.classList.add("hy-share-media--hero"):s==="gallery"?i.classList.add("hy-share-media--gallery"):s==="grid"?i.classList.add("hy-share-media--grid"):s==="gallery-grid"?i.classList.add("hy-share-media--gallery","hy-share-media--grid"):i.classList.add("hy-share-media--inline"),i.dataset.count=String(n.length);let h=document.createElement("div");h.className="hy-share-media-frame";for(let d of n){let l=document.createElement("img");l.className="hy-share-img",l.src=qe(d.src,d.wiki),l.alt=d.alt||"",l.addEventListener("load",t,{once:!0}),h.appendChild(l)}if(i.appendChild(h),n.length===1&&n[0].alt){let d=document.createElement("figcaption");d.className="hy-share-caption",d.textContent=n[0].alt,i.appendChild(d)}return i}function re(r,e){String(e||"").split(`
`).forEach((t,o)=>{o>0&&r.appendChild(document.createElement("br")),be(r,V(t))})}function be(r,e){for(let a of e)if(a.type==="text")r.appendChild(document.createTextNode(a.text));else{let t=document.createElement(a.type);be(t,a.children||[]),r.appendChild(t)}}function Ye({bar:r,getMeta:e,onSelect:a,onDownload:t}){let o=null,n=0,s=()=>{o&&(o.menu.hidden=!0,o.btn.setAttribute("aria-expanded","false"),o=null,r&&r.classList.remove("is-open"))},i=(c,p)=>{let R=document.createElement("div");R.className="hy-share-picker";let y=document.createElement("button");y.type="button",y.className="hy-share-chip",y.setAttribute("aria-expanded","false");let C=document.createElement("div");C.className="hy-share-menu",C.hidden=!0;let O=()=>{let $=e()[c];C.replaceChildren();for(let j of p()){let D=document.createElement("button");D.type="button",D.className="hy-share-opt",D.setAttribute("aria-selected",String(j.value===$)),D.textContent=j.label,D.addEventListener("mousedown",_=>_.preventDefault()),D.addEventListener("click",_=>{_.stopPropagation(),s(),j.value!==$&&a(c,j.value)}),C.appendChild(D)}};return y.addEventListener("mousedown",$=>$.preventDefault()),y.addEventListener("click",$=>{$.stopPropagation();let j=o&&o.menu===C;s(),j||(O(),C.hidden=!1,y.setAttribute("aria-expanded","true"),o={btn:y,menu:C},r&&r.classList.add("is-open"))}),R.append(y,C),{holder:R,btn:y}},h=i("theme",()=>ee().map(c=>({value:c.id,label:c.label}))),d=i("ratio",()=>J.map(c=>({value:c,label:c}))),l=document.createElement("span");l.className="hy-share-sep";let m=[h.holder,d.holder,l];if(t&&ae()){let c=se("arrow-down","Save image",async p=>{if(p.stopPropagation(),s(),!c.disabled){c.disabled=!0;try{await t(),clearTimeout(n),c.replaceChildren(Z("check")),n=setTimeout(()=>{c.replaceChildren(Z("arrow-down"))},1500)}finally{c.disabled=!1}}});m.push(c)}r&&r.prepend(...m);let v=c=>{o&&(!r||!r.contains(c.target))&&s()},w=c=>{if(o&&c.key==="Escape"){c.stopPropagation();let p=o.btn;s(),p.focus()}};return document.addEventListener("click",v),document.addEventListener("keydown",w,!0),{sync(c){let p=Y(c.theme);h.btn.textContent=p?p.label:c.theme,d.btn.textContent=c.ratio},destroy(){clearTimeout(n),document.removeEventListener("click",v),document.removeEventListener("keydown",w,!0),m.forEach(c=>c.remove())}}}function it(r,e,a={}){W(Oe,Be),pe();let t=a.mode||"card",o=document.createElement("div");o.className="hy-share-stage",o.dataset.mode=t;let n=document.createElement("div");n.className="hy-share-wrap";let s=document.createElement("div");s.className="hy-share-track",n.appendChild(s),a.bar&&t!=="full"&&n.appendChild(a.bar),o.appendChild(n),r.replaceChildren(o);let i=e,h=null,d={},l=[],m=[],v=[],w=0,c=(u,k)=>u==="3:4"?Math.round(k*4/3):u==="1:1"?k:u==="16:9"?Math.round(k*9/16):0,p=()=>{let u=h?h.ratio:"3:4",k=u==="auto",T=u==="16:9",b=m.length>1,L=T?560:396,M=o.clientWidth||L,x;t==="full"?x=Math.min(L,Math.max(200,M-56)):b?x=T?Math.min(340,M*.82):Math.min(236,M*.72):x=Math.min(T?380:260,M);let U=Math.min(1,x/L),I=c(u,L),z=U<1?`scale(${U})`:"",E=`${Math.round(L*U)}px`;for(let g of m){let N=I||g.canvas.offsetHeight||528,B=`${Math.round(N*U)}px`;g.lastTf!==z&&(g.canvas.style.transform=z,g.lastTf=z),g.lastW!==E&&(g.slot.style.width=E,g.lastW=E),g.lastH!==B&&(g.slot.style.height=B,g.lastH=B);let A=k||!(g.surface.scrollHeight>g.surface.clientHeight+2);g.overflowBadge.hidden!==A&&(g.overflowBadge.hidden=A)}},R=()=>{w=0,p()},y=()=>{w||(w=requestAnimationFrame(R))},C=new ResizeObserver(y),O=new MutationObserver(y),$=new ResizeObserver(y);$.observe(o);let j=Ye({bar:a.bar,getMeta:()=>h||{theme:"light",ratio:"3:4"},onSelect:(u,k)=>{if(a.onChange){let T=me(i,{[u]:k});a.onChange(T)}else d[u]=k,X(i,!1)},onDownload:()=>ge(m.map(u=>u.canvas))}),D=()=>{C.disconnect(),O.disconnect();for(let u of l)u.destroy();l=[];for(let u of v)u();v=[],m=[]},_=(u,k,T,b,L,M)=>{let x=document.createElement("div");x.className="hy-share-canvas",x.dataset.theme=L.id,x.dataset.ratio=b.ratio,x.dataset.layout=b.layout,x.dataset.scheme=L.scheme;let U=document.createElement("div");U.className="hy-share-frame";let I=document.createElement("div");I.className="hy-share-surface";let z=document.createElement("header");z.className="hy-share-head";let E=document.createElement("main");E.className="hy-share-body";let g=document.createElement("footer");g.className="hy-share-foot";let N=document.createElement("div");if(N.className="hy-share-overflow",N.textContent="\u5185\u5BB9\u8D85\u51FA\u753B\u5E03\uFF0C\u53EF\u7528 --- \u62C6\u5206\u4E3A\u591A\u5F20\u5361\u7247",N.hidden=!0,b.kicker?(z.textContent=b.kicker,z.hidden=!1):z.hidden=!0,!(b.footer.toLowerCase()==="none"))if(b.footer){let f=document.createElement("span");f.textContent=b.footer,g.appendChild(f)}else g.appendChild(We());if(T>1){let f=document.createElement("span");f.className="hy-share-page",f.textContent=`${k+1} / ${T}`,g.appendChild(f)}if(g.hidden=g.childNodes.length===0,!u.blocks.length){let f=document.createElement("div");f.className="hy-share-empty",f.textContent="\u5199\u4E0B\u8981\u5206\u4EAB\u7684\u5185\u5BB9\u2026",E.appendChild(f)}u.blocks.forEach((f,ve)=>{if(f.type==="embed"){let S=document.createElement("div");S.className="hy-share-embed",E.appendChild(S),l.push(ne(S,f.urls.join(`
`),{partial:M}))}else if(f.type==="media")E.appendChild(Ke(u,ve,b,y));else if(f.type==="heading"){let S=document.createElement(`h${f.level}`);S.className=`hy-share-h${f.level}`,re(S,f.text),E.appendChild(S)}else if(f.type==="paragraph"){let S=document.createElement("p");re(S,f.text),E.appendChild(S)}else if(f.type==="list"){let S=document.createElement(f.ordered?"ol":"ul");f.ordered&&f.start>1&&(S.start=f.start);for(let xe of f.items){let oe=document.createElement("li");re(oe,xe),S.appendChild(oe)}E.appendChild(S)}});let A=document.createElement("div");if(A.className="hy-share-slot",I.append(z,E,g),U.appendChild(I),x.append(U,N),A.appendChild(x),b.ratio==="auto"&&C.observe(x),C.observe(I),O.observe(E,{childList:!0,subtree:!0}),typeof L.decorate=="function"){let f=L.decorate(x,b);typeof f=="function"&&v.push(f)}return m.push({slot:A,canvas:x,surface:I,overflowBadge:N,lastTf:null,lastW:"",lastH:""}),A},X=(u,k)=>{i=u,D();let T=ce(u),b={...T.meta,...d};h=b;let L=Y(b.theme),M=T.slides.length;n.dataset.ratio=b.ratio,n.dataset.multi=M>1?"true":"false",s.replaceChildren(),T.slides.forEach((x,U)=>{s.appendChild(_(x,U,M,b,L,k))}),j.sync(b),p(),y()};return X(e,!!a.partial),{update(u,k){d={},X(u,!!(k&&k.partial))},destroy(){w&&cancelAnimationFrame(w),$.disconnect(),j.destroy(),D()}}}export{it as mount};

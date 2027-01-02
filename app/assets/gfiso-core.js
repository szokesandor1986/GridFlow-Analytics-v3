/* Shared axonometric drawing kit for the conceptual plant views (gfiso-*.js): projection, solids, cylinders, mounting. No data, no telemetry. */
(function(root){
  "use strict";
  const tr=(hu,en)=>root.GFI18n?.language==="en"?en:hu;
  // Axonometric projection: x runs right-down, y left-down, z up.
  const P=(x,y,z=0)=>[330+.96*x-.82*y,150+.43*x+.43*y-z];
  const xy=p=>p.map(v=>v.toFixed(1)).join(",");
  const poly=(ps,fill,stroke="#52656f",sw=.8,extra="")=>'<polygon points="'+ps.map(xy).join(" ")+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" stroke-linejoin="round"'+extra+'/>';
  const line=(ps,col,w=1.5,dash="")=>'<polyline points="'+ps.map(xy).join(" ")+'" stroke="'+col+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" fill="none"'+(dash?' stroke-dasharray="'+dash+'"':"")+'/>';
  const path3=(pts,col,w,dash)=>line(pts.map(p=>P(...p)),col,w,dash);
  // Box: visible faces are +y (front-left), +x (front-right) and the top. c = [top, +y face, +x face].
  const prism=(x,y,z,w,d,h,c=["#c4d1d6","#70838c","#8fa1a9"])=>{
    const a=P(x,y,z),b=P(x+w,y,z),k=P(x+w,y+d,z),e=P(x,y+d,z),
          A=P(x,y,z+h),B=P(x+w,y,z+h),C=P(x+w,y+d,z+h),E=P(x,y+d,z+h);
    return poly([e,k,C,E],c[1])+poly([b,k,C,B],c[2])+poly([A,B,C,E],c[0]);
  };
  // Convex hull of two end rings = silhouette of a (tapered) cylinder lying along any axis.
  function hull(pts){
    pts=pts.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
    const lo=[],up=[];
    for(const p of pts){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p);}
    for(let i=pts.length-1;i>=0;i--){const p=pts[i];while(up.length>1&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p);}
    up.pop();lo.pop();return lo.concat(up);
  }
  const N=28;
  const pt=(axis,t,c1,c2,r,a)=>{const u=c1+r*Math.cos(a),v=c2+r*Math.sin(a);return axis==="x"?P(t,u,v):axis==="y"?P(u,t,v):P(u,v,t);};
  const ring=(axis,t,c1,c2,r)=>Array.from({length:N},(_,i)=>pt(axis,t,c1,c2,r,2*Math.PI*i/N));
  // Viewing direction components inside each ring plane (see P): the visible half of a ring faces the viewer.
  const view={x:[1,.797],y:[.854,.797],z:[.854,1]};
  function arc(axis,t,c1,c2,r){
    const phi=Math.atan2(view[axis][1],view[axis][0]),out=[];
    for(let i=0;i<=12;i++)out.push(pt(axis,t,c1,c2,r,phi-Math.PI/2+Math.PI*i/12));
    return out;
  }
  const CAP={"gfiso-m":"#e1e8eb","gfiso-h":"#efcfb0","gfiso-g":"#d9e4e8","gfiso-b":"#d2e5ec","gfiso-w":"#eff3f4","gfiso-c":"#e4e2da"};
  // Cylinder lying along axis x, y or z (axis z = upright); r0/r1 allow a taper.
  const cyl=(axis,t0,t1,c1,c2,r0,r1,fill)=>{
    const a=ring(axis,t0,c1,c2,r0),b=ring(axis,t1,c1,c2,r1);
    return poly(hull(a.concat(b)),fill)+poly(b,CAP[fill.slice(5,-1)]||"#e1e8eb");
  };
  const bands=(axis,ts,c1,c2,r,col="#4a5d67",w=.9)=>ts.map(t=>line(arc(axis,t,c1,c2,r),col,w)).join("");
  const G={m:"gfiso-m",h:"gfiso-h",g:"gfiso-g",b:"gfiso-b",w:"gfiso-w",c:"gfiso-c"};
  const U=id=>"url(#"+id+")";
  const defs='<defs>'+[
    [G.m,"#d6e0e5","#a3b5be","#5f7681"],[G.h,"#e6bb92","#bb7a4d","#774730"],
    [G.g,"#c6d6dd","#82a0ad","#4b6471"],[G.b,"#b0d0dc","#6ea4b8","#3e6c80"],[G.w,"#e8eef0","#b6c3c9","#788a93"],
    [G.c,"#e2e0d8","#b9b8ae","#7b7d76"]
  ].map(([id,a,b,c])=>'<linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset=".5" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>').join("")+'</defs>';
  function mark(id,x,y,z){
    const p=P(x,y,z);
    return '<g pointer-events="none"><circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="10" fill="#263d4c" stroke="#f4f8fa" stroke-width="1.5"/><text x="'+p[0].toFixed(1)+'" y="'+(p[1]+3.7).toFixed(1)+'" text-anchor="middle" fill="#fff" font-size="11" font-weight="700" font-family="sans-serif">'+id+'</text></g>';
  }
  // Clickable part group. A part may be drawn in several pieces (painter's order); only the first piece is a tab stop.
  function grouper(parts){
    const seen=new Set();
    return {
      reset(){seen.clear();},
      group(id,s){
        const p=parts.find(p=>p[0]===id);
        if(!p)throw new Error("unknown part "+id);
        if(seen.has(id))return '<g data-iso-part="'+id+'" aria-hidden="true">'+s+'</g>';
        seen.add(id);
        return '<g data-iso-part="'+id+'" role="button" tabindex="0" aria-label="'+tr(p[1],p[2])+'">'+s+'</g>';
      }
    };
  }
  function boxOf(pts,pad=8){
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const x=Math.min(...xs)-pad,y=Math.min(...ys)-pad;
    return [x,y,Math.max(...xs)+pad-x,Math.max(...ys)+pad-y].map(v=>Math.round(v)).join(" ");
  }
  // Video (gfdrawfilm.js): the drawing as the visitor sees it (variant, mode, slider), then one close-up per part with its name.
  function reel(wrap,o){
    const lead=s=>{const m=/^.*?[.!?](?=\s|$)/.exec(s);return m?m[0]:s;};
    return {
      draw:true,
      story(){
        const name=tr(o.title[0],o.title[1]).replace(/\s*[–,]\s*(térbeli|részletes|spatial|detailed|equipment)[^–,]*$/i,"");
        return {id:"3d-"+o.cls.replace("gfiso-",""),title:name,kind:tr("3D rajz","3D drawing"),says:tr("3D-ben, részről részre","In 3D, part by part"),hook:name+tr(" 3D-ben, részről részre"," in 3D, part by part"),sub:tr("A "+o.parts.length+" fő rész közelről","The "+o.parts.length+" main parts up close"),
          post:o.parts.map((p,i)=>(i+1)+". "+tr(p[1],p[2])).join("\n"),source:tr("Forrás: az EuroPhase saját rajza. ","Source: EuroPhase’s own drawing. ")+lead(tr(o.note[0],o.note[1]))};
      },
      stage(host,w,h){
        const box=wrap.cloneNode(false),sv=wrap.querySelector("svg").cloneNode(true),full=o.viewBox().split(" ").map(Number);
        Object.assign(box.style,{margin:0,padding:0,border:0});box.classList.add("gfiso-playing","ccgt-playing");host.append(box);box.append(sv);
        sv.style.cssText="position:absolute;left:0;top:0;min-width:0;max-height:none;width:"+w+"px;height:"+h+"px";sv.setAttribute("viewBox",full.join(" "));
        sv.querySelectorAll("[data-iso-part]").forEach(e=>{e.style.filter="none";if(e.style.opacity==="0.82")e.style.opacity="";e.removeAttribute("aria-pressed");});
        const near=id=>{
          let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;
          sv.querySelectorAll('[data-iso-part="'+id+'"]').forEach(g=>{const b=g.getBBox();if(b.width>0){x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height);}});
          const W=Math.max((x1-x0)*1.5,full[2]*.34),H=Math.max((y1-y0)*1.5,full[3]*.3);
          return isFinite(W)&&W<.85*full[2]&&H<.95*full[3]?[(x0+x1)/2-W/2,(y0+y1)/2-H/2,W,H]:full;
        };
        return {svg:sv,whole:full,shots:o.parts.map(p=>({title:tr(p[1],p[2]),text:lead(tr(p[3],p[4])),cam:near(p[0])})),show(){},
          tag:(i,e)=>e.getAttribute("pointer-events")==="none"&&e.textContent===o.parts[i][0],
          lit:(i,e)=>e.getAttribute("data-iso-part")===o.parts[i][0],halo:[{color:"rgba(255,209,102,1)",x:0,y:0,blur:1.4},{color:"rgba(255,209,102,.9)",x:0,y:0,blur:5}]};
      }
    };
  }
  // The "Save video" button, appended to the given toolbar; needs o: title, note, cls, parts, viewBox.
  function clip(bar,wrap,o){
    if(!root.GF?.clip||!o.note)return;
    const btn=document.createElement("button");btn.className="ex-chip";btn.dataset.isoClip="";root.GF.clip(btn,["gfdrawfilm.js"],()=>reel(wrap,o));bar.append(btn);
  }
  // Builds the framed widget: title, scrollable svg, one chip per part, live detail text and a note.
  function mountScene(host,o){
    if(!host||host.querySelector("."+o.cls))return;
    const wrap=document.createElement("div");wrap.className=o.cls;
    wrap.style.cssText="margin:12px 0;padding:12px;border:1px solid var(--grid);border-radius:10px";
    const title=document.createElement("h4");title.textContent=tr(o.title[0],o.title[1]);wrap.append(title);
    const box=document.createElement("div");box.style.cssText="overflow-x:auto;max-width:100%";wrap.append(box);
    if(o.autoZoom===false){
      box.className="iso-flow-scroll";box.tabIndex=0;
      box.setAttribute("aria-label",tr("Oldalirányban görgethető folyamatábra","Horizontally scrollable flow diagram"));
      const hint=document.createElement("p");hint.className="iso-flow-hint";
      hint.textContent=tr("A teljes ábrához görgess oldalra vagy válassz berendezést a listából.","Scroll sideways for the full diagram or choose equipment from the list.");
      wrap.append(hint);
    }
    const sv=document.createElementNS("http://www.w3.org/2000/svg","svg");
    const fit=!!o.fitMobile;
    const narrow=!fit&&!!root.matchMedia&&root.matchMedia("(max-width:600px)").matches&&!!o.narrowBox;
    // On phones the empty margins are cropped so the equipment stays large enough to tap; the diagram scrolls sideways.
    sv.setAttribute("viewBox",narrow?o.narrowBox:o.viewBox());sv.setAttribute("role","group");sv.setAttribute("aria-label",title.textContent);
    sv.style.cssText="width:100%;min-width:"+(fit?0:narrow?o.narrowMin||600:o.minWidth||620)+"px;height:auto;"+(o.autoZoom===false?"":"max-height:560px");
    if(fit)sv.style.display="block";
    sv.innerHTML=o.scene();box.append(sv);
    if(fit){
      const hint=document.createElement("p");hint.className="gfiso-fit-hint";
      hint.textContent=tr("A részletek nagyításához válassz berendezést.","Choose a component to zoom in.");wrap.append(hint);
    }
    const controls=document.createElement("div");controls.style.cssText="display:flex;flex-wrap:wrap;gap:6px";wrap.append(controls);
    const detail=document.createElement("p");detail.setAttribute("aria-live","polite");detail.style.cssText="min-height:3em;margin:10px 0";wrap.append(detail);
    const note=document.createElement("small");note.textContent=tr(o.note[0],o.note[1]);wrap.append(note);
    // Close-up: selecting a compact part flies the viewBox to it; a part that spans the whole scene keeps the full view.
    const full=(narrow?o.narrowBox:o.viewBox()).split(" ").map(Number);
    const reduce=!!root.matchMedia&&root.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cur=full.slice(),anim=0;
    const setVB=v=>{cur=v;sv.setAttribute("viewBox",v.map(n=>n.toFixed(1)).join(" "));};
    function flyTo(t){
      root.cancelAnimationFrame&&root.cancelAnimationFrame(anim);
      if(reduce||(fit&&(root.GFMotion?.isOff()||root.matchMedia?.("(prefers-reduced-motion: reduce)").matches))||!root.requestAnimationFrame){setVB(t);return;}
      const f=cur.slice(),t0=root.performance.now(),D=380;
      const step=now=>{const k=Math.min(1,(now-t0)/D),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;setVB(f.map((v,i)=>v+(t[i]-v)*e));if(k<1)anim=root.requestAnimationFrame(step);};
      anim=root.requestAnimationFrame(step);
    }
    function closeUp(id){
      let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;
      sv.querySelectorAll('[data-iso-part="'+id+'"]').forEach(g=>{const b=g.getBBox();if(b.width>0){x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.width);y1=Math.max(y1,b.y+b.height);}});
      const w=x1-x0,h=y1-y0;
      if(!isFinite(w)||w>.62*full[2]||h>.62*full[3])return null;
      const asp=full[2]/full[3];
      let W=Math.max(w*1.7,full[2]*.36),H=W/asp;
      if(H<h*1.7){H=h*1.7;W=H*asp;}
      if(W>.8*full[2])return null;
      return [(x0+x1)/2-W/2,(y0+y1)/2-H/2,W,H];
    }
    const reset=document.createElement("button");reset.type="button";reset.className="ex-chip";reset.hidden=true;reset.textContent=tr("Teljes nézet","Full view");
    function select(id,quiet){
      const p=o.parts.find(p=>p[0]===id);if(!p)return;
      detail.textContent=tr(p[1],p[2])+" – "+tr(p[3],p[4]);
      controls.querySelectorAll("button[data-id]").forEach(e=>e.setAttribute("aria-pressed",String(e.dataset.id===id)));
      sv.querySelectorAll("[data-iso-part]").forEach(e=>{const on=e.dataset.isoPart===id;e.setAttribute("aria-pressed",String(on));e.style.filter=on?"drop-shadow(0 0 2px #ffd166) drop-shadow(0 0 5px rgba(255,209,102,.75))":"";});
      if(typeof o.onSelect==="function")o.onSelect(id);
      if(o.autoZoom===false){
        // Keep the full process diagram intact; on small screens bring the selected equipment into view.
        if((!quiet||o.panOnInitial)&&box.scrollWidth>box.clientWidth){
          const part=sv.querySelector('[data-iso-part="'+id+'"][role="button"]');
          if(part){
            const r=part.getBoundingClientRect(),b=box.getBoundingClientRect();
            box.scrollLeft+=(r.left+r.right-b.left-b.right)/2;
          }
        }
        return;
      }
      if(quiet)return;
      const t=closeUp(id);
      flyTo(t||full);reset.hidden=!t;
      if(narrow)box.scrollLeft=t?Math.max(0,(sv.scrollWidth-box.clientWidth)/2):0;
    }
    reset.onclick=()=>{flyTo(full);reset.hidden=true;if(narrow)box.scrollLeft=0;};
    o.parts.forEach(p=>{const btn=document.createElement("button");btn.type="button";btn.className="ex-chip";btn.dataset.id=p[0];btn.textContent=p[0]+" · "+tr(p[1],p[2]);btn.onclick=()=>select(p[0]);controls.append(btn);});
    sv.querySelectorAll("[data-iso-part]").forEach(e=>{e.style.cursor="pointer";e.addEventListener("click",()=>select(e.dataset.isoPart));e.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();select(e.dataset.isoPart);}});});
    controls.append(reset);
    // the animation toolbar (gfiso-motion.js, gfiso-ccgt-detailed.js) moves this button next to its own
    clip(controls,wrap,o);
    host.append(wrap);select(o.defaultId||o.parts[0][0],true);
  }
  const CONC=["#d9dfde","#a3b0b3","#bdc8ca"],FLOOR=["#cfd6d4","#909d9c","#aab5b4"],STEEL=["#a7b8c0","#5f737d","#7d909a"];
  // Cut-open room: floor plus the two far walls (inner faces seen by the viewer); the near +y and +x sides stay open.
  function shell(b,o={}){
    const c=o.walls||CONC,z=b.z||0,t=o.t||5,w=b.x1-b.x0,d=b.y1-b.y0;
    return prism(b.x0-t,b.y0-t,z-2,w+t,d+t,2,o.floor||FLOOR)+prism(b.x0-t,b.y0-t,z,w+t,t,b.h,c)+(o.left===false?"":prism(b.x0-t,b.y0,z,t,d,b.h,c));
  }
  // Steel frame on the open sides: corner and intermediate columns plus top rails (open:true also frames the far-left edge).
  function frame(b,o={}){
    const c=o.steel||STEEL,z=b.z||0,t=o.t||4,w=b.x1-b.x0,d=b.y1-b.y0,n=o.n||3;
    let s="";
    for(let y=b.y0;y<=b.y1-t+.01;y+=(d-t)/n)s+=prism(b.x1-t,y,z,t,t,b.h,c);
    for(let x=b.x0+(w-t)/n;x<=b.x1-t-.5;x+=(w-t)/n)s+=prism(x,b.y1-t,z,t,t,b.h,c);
    s+=prism(b.x0,b.y1-t,z,t,t,b.h,c)+prism(b.x0,b.y1-t,z+b.h-3,w,t,3,c)+prism(b.x1-t,b.y0,z+b.h-3,t,d-t,3,c);
    if(o.open)s+=prism(b.x0,b.y0,z,t,t,b.h,c)+prism(b.x0,b.y0,z+b.h-3,t,d-t,3,c);
    return s;
  }
  root.GFIsoCore={shell,frame,CONC,FLOOR,STEEL,tr,P,xy,poly,line,path3,prism,hull,ring,arc,cyl,bands,G,U,defs,mark,grouper,boxOf,mountScene,clip,CAP};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCore;
})(typeof window!=="undefined"?window:globalThis);

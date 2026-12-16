/* Shared optional technical illustration motion. No telemetry or equipment control. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,poly,line,cyl,G,U}=K;
  const round=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
  const circle=r=>Array.from({length:36},(_,i)=>round(r,i*2*Math.PI/36));
  const xy=p=>p.map(v=>v.toFixed(1)).join(",");
  const projection={x:"-.82 .43 0 -1",y:".96 .43 0 -1",z:".96 .43 -.82 .43"};
  // Use the physical rotor plane, not a spin on the screen. Symmetric blade groups have a centre at (0,0).
  function rotor(axis,center,kind,content){
    return '<g transform="matrix('+projection[axis]+' '+center.join(" ")+')"><g class="gfiso-rotor" data-iso-rotor="'+kind+'">'+content+'</g></g>';
  }
  function disc(axis,center,r,kind="shaft",n=18,hub=.32){
    let s=poly(circle(r),"#688894","#405864",.65);
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      s+=poly([round(r*hub,a-.1),round(r*.94,a+.12),round(r*.96,a+.25),round(r*hub,a+.14)],i%2?"#b9d1da":"#91acba","#4d6873",.32);
    }
    s+=poly(circle(r*hub),"#dfe8e9","#617782",.75);
    return rotor(axis,center,kind,s);
  }
  function fan(center,r){
    let s=poly(circle(r),"#c9d6d9","#4e6470",.6);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      s+=poly([round(r*.2,a),round(r*.85,a+.22),round(r*.91,a+.45),round(r*.31,a+.36)],"#728e99","#405864",.48);
    }
    return rotor("z",center,"fan",s+poly(circle(r*.2),"#e0e9eb","#617782",.5));
  }
  // Motifs are energy/medium transport, not electron velocity, actual flow speed or switching state.
  function flow(pts,kind,width=1.6,project=P){
    const palette={sun:"#d4a332",water:"#e1fbff",primaryHot:"#fff1bb",primaryCold:"#b6f1ff",steam:"#fff2d6",dc:"#ffe2a0",ac:"#f9f9e3",energy:"#ffe1a0"};
    return '<polyline class="gfiso-current" data-iso-route="'+kind+'" points="'+pts.map(p=>xy(project(...p))).join(" ")+'" fill="none" stroke="'+(palette[kind]||"#fff9df")+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="4 12" pointer-events="none" aria-hidden="true"/>';
  }
  function pipe(pts,col,width,dash,kind,enabled,reverse=false){
    return K.path3(pts,col,width,dash)+(enabled?flow(reverse?pts.slice().reverse():pts,kind,Math.max(1,width*.65)):"");
  }
  // Cutaway of a generic axial turbine. Repeated discs show the principle, not the real blade/stage count.
  function cutRotorX(x0,x1,y,z,r,stages){
    const arc=(x)=>Array.from({length:25},(_,i)=>{const a=Math.atan2(.797,1)+Math.PI/2+i*Math.PI/24;return P(x,y+(r+1.5)*Math.cos(a),z+(r+1.5)*Math.sin(a));});
    const a=arc(x0),b=arc(x1);
    let s="";
    for(let i=0;i<a.length-1;i++)s+=poly([a[i],a[i+1],b[i+1],b[i]],i<12?"#bac9cc":"#8ca1a9","none",0);
    s+=line(a,"#5e7580",.8)+line(b,"#5e7580",.8)+line([a[0],b[0]],"#52676e",1)+line([a.at(-1),b.at(-1)],"#52676e",1);
    s+=cyl("x",x0,x1,y,z,Math.max(2,r*.18),Math.max(2,r*.18),U(G.m));
    for(const x of stages)s+=cyl("x",x-.9,x,y,z,r*.9,r,U(G.b))+disc("x",P(x+.1,y,z),r);
    return s;
  }
  function attach(wrap,options={}){
    if(!wrap)return;
    const sv=wrap.querySelector("svg");if(!sv)return;
    wrap.classList.add("gfiso-animated");
    const toolbar=document.createElement("div");toolbar.className="ccgt-animation-toolbar";
    const toggle=document.createElement("button");toggle.type="button";toggle.className="ex-chip";toggle.dataset.isoAnimation="toggle";
    const status=document.createElement("span");status.className="ccgt-animation-status";
    toolbar.append(toggle,status);wrap.insertBefore(toolbar,wrap.children[1]);
    const explanations={
      nuclear:["Meleg és hideg primer ág, szekunder gőz, hűtővíz és illusztratív lapátsorok.","Hot and cold primary legs, secondary steam, cooling water and illustrative blade rows."],
      hydro:["A víz útja a turbinán át az alvíz felé; a zsilipállások nincsenek szimulálva.","Water passes through the turbine to the tailwater; sluice positions are not simulated."],
      wind:["A rotor forgása és a villamos energia útja; nem mért szélsebesség vagy fordulatszám.","Rotor rotation and electrical energy path; not measured wind speed or RPM."],
      solar:["Besugárzás, DC- és AC-energiaút; a modulok dőlésszöge rögzített.","Irradiance and DC/AC energy paths; the module tilt is fixed."],
      sub:["Szemléltető energiaút a készülékek között; nem kapcsolási állapot.","Example energy path between devices; not a switching state."],
      battery:["Választható példa töltésre vagy kisütésre; nem mért teljesítmény vagy töltöttség.","Selectable charging or discharging example; not measured power or state of charge."]
    };
    if(explanations[options.tech]){
      const info=document.createElement("p");info.className="gfiso-motion-info";info.textContent=tr(...explanations[options.tech]);toolbar.after(info);
    }
    // Battery mode is a labelled example, not a readback. The same paths run in reverse.
    let direction=options.direction==="charge"?"charge":"discharge";
    if(options.battery){
      const modes=document.createElement("div");modes.className="engineering-modes";modes.setAttribute("role","group");modes.setAttribute("aria-label",tr("Szemléltetett energiairány","Illustrated energy direction"));
      for(const [id,hu,en] of [["charge","Töltés","Charging"],["discharge","Kisütés","Discharging"]]){
        const b=document.createElement("button");b.type="button";b.dataset.isoDirection=id;b.textContent=tr(hu,en);
        b.onclick=()=>{direction=id;options.onDirectionChange?.(id);sync();};
        modes.append(b);
      }
      toolbar.append(modes);
    }
    const reduced=root.matchMedia?.("(prefers-reduced-motion: reduce)");
    let requested=!!options.animate,visible=false;
    const blocked=()=>!!reduced?.matches||!!root.GFMotion?.isOff();
    function sync(){
      if(blocked()&&requested){requested=false;options.onAnimationChange?.(false);}
      const playing=requested&&visible&&!blocked()&&!document.hidden;
      wrap.classList.toggle("gfiso-playing",playing);
      toggle.disabled=blocked();toggle.setAttribute("aria-pressed",String(requested));
      toggle.textContent=requested?tr("Animáció szüneteltetése","Pause animation"):tr("Animáció indítása","Play animation");
      status.textContent=blocked()?tr("A mozgás ki van kapcsolva","Motion is disabled"):tr("Szemléltető animáció · nem üzemi mérés","Illustrative animation · not live operational data");
      if(options.battery){
        wrap.dataset.isoDirection=direction;
        toolbar.querySelectorAll("[data-iso-direction]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.isoDirection===direction)));
      }
    }
    toggle.onclick=()=>{if(blocked())return;requested=!requested;options.onAnimationChange?.(requested);sync();};
    const observer=root.IntersectionObserver?new root.IntersectionObserver(entries=>{
      visible=entries.some(e=>e.isIntersecting);sync();
    }):null;
    if(observer)observer.observe(sv);else visible=true;
    reduced?.addEventListener?.("change",sync);document.addEventListener("visibilitychange",sync);
    sync();
    return ()=>{observer?.disconnect();reduced?.removeEventListener?.("change",sync);document.removeEventListener("visibilitychange",sync);wrap.classList.remove("gfiso-playing");};
  }
  root.GFIsoMotion={round,circle,rotor,disc,fan,flow,pipe,cutRotorX,attach};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoMotion;
})(typeof window!=="undefined"?window:globalThis);

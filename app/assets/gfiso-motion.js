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
  function rotor(axis,center,kind,content,reverse=false){
    return '<g transform="matrix('+projection[axis]+' '+center.join(" ")+')"><g class="gfiso-rotor'+(reverse?" gfiso-rev":"")+'" data-iso-rotor="'+kind+'">'+content+'</g></g>';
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
  // Static directional chevrons remain legible when motion is disabled. Choose a long segment,
  // avoiding equipment endpoints. Both directions exist for the battery demonstration.
  function arrows(points,kind){
    let best=null,dist=0;
    for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d>dist){best=[a,b];dist=d;}}
    if(!best||dist<15)return "";
    const [a,b]=best, x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,dx=(b[0]-a[0])/dist,dy=(b[1]-a[1])/dist;
    const c=kind==="water"||kind==="primaryCold"||kind==="air"?"#376c83":kind==="sun"?"#987129":"#8c6438";
    const draw=(d,cls)=>'<polyline class="gfiso-chevron '+cls+'" data-iso-arrow="'+kind+'" points="'+[[x-d*3*dx+2.6*dy,y-d*3*dy-2.6*dx],[x+d*2*dx,y+d*2*dy],[x-d*3*dx-2.6*dy,y-d*3*dy+2.6*dx]].map(xy).join(" ")+'" fill="none" stroke="'+c+'" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" pointer-events="none" aria-hidden="true"/>';
    return '<polyline class="gfiso-flow-track" data-iso-arrow="'+kind+'" points="'+points.map(xy).join(" ") +'" fill="none" stroke="'+c+'" pointer-events="none" aria-hidden="true"/>'+draw(1,"gfiso-forward")+draw(-1,"gfiso-reverse");
  }
  // Motifs are energy/medium transport, not electron velocity, actual flow speed or switching state.
  function flow(pts,kind,width=1.6,project=P){
    const palette={sun:"#d4a332",air:"#7ca7b8",water:"#e1fbff",primaryHot:"#fff1bb",primaryCold:"#b6f1ff",steam:"#fff2d6",dc:"#ffe2a0",ac:"#f9f9e3",energy:"#ffe1a0"};
    const points=pts.map(p=>project(...p));
    return arrows(points,kind)+'<polyline class="gfiso-current" data-iso-route="'+kind+'" points="'+points.map(xy).join(" ")+'" fill="none" stroke="'+(palette[kind]||"#fff9df")+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="4 12" pointer-events="none" aria-hidden="true"/>';
  }
  const clamp=v=>Number.isFinite(Number(v))?Math.max(0,Math.min(100,Number(v))):50;
  // Parameter geometry belongs to the optional view only. No inputs describe a real asset.
  function demoShapes(kind,value){
    const u=clamp(value)/100;
    if(kind==="reservoir")return K.prism(-80,-90,-26,230,90,40+18*u,["#a9d0e2","#5f93ae","#7aa9c1"]);
    if(kind==="wind"){
      let s="";
      if(!u)return s;
      for(const x of [-36,0,36]){
        const pts=[[x,83,166],[x,49,166],[x,32,166]];
        s+=K.path3(pts,"#6991a0",.7+1.6*u,"4 4")+flow(pts,"air",1.4);
      }
      return s;
    }
    if(kind==="sun"){
      // A relative daylight position, not a geographical solar ephemeris.
      const offset=44*(2*u-1),h=12+27*Math.sin(Math.PI*u);
      let s="";
      for(const y of [-170,-125,-80,-35])for(const x of [44,140]){
        const pts=[[x+offset,y-7,18.5+h],[x,y+8.5,18.5]];
        s+=K.path3(pts,"#ad8b42",.85,"3 3")+flow(pts,"sun",1.7);
      }
      return s;
    }
    if(kind==="tracker")return root.GFIsoSolar?.trackTables(u)||"";                  // a napkövető táblák a napszakkal együtt billennek
    if(kind==="suntrack"){
      const a=(2*u-1)*root.GFIsoSolar.LEAN;
      let s="";
      for(const x of [14,98,182])for(const y of [-135,-59]){
        const pts=[[x+30*Math.sin(a),y,19+30*Math.cos(a)],[x,y,19]];
        s+=K.path3(pts,"#ad8b42",.85,"3 3")+flow(pts,"sun",1.7);
      }
      return s;
    }
    if(kind==="storage"){
      let s="";
      for(let i=0;i<8;i++){
        const x=3+i*6.3,y=-38.9;
        const face=(z0,z1)=>[P(x+.8,y,z0),P(x+4.4,y,z0),P(x+4.4,y,z1),P(x+.8,y,z1)];
        s+=poly(face(4,21),"#344e5b","#263d4c",.35);
        if(u>0)s+=poly(face(4,4+17*u),"#82ad9e","#426c62",.35);
      }
      return s;
    }
    return "";
  }
  const demo=(kind,value=50)=>'<g data-iso-demo="'+kind+'" pointer-events="none" aria-hidden="true">'+demoShapes(kind,value)+'</g>';
  function parameter(wrap,tech,options={}){
    const names={
      ccgt:["Relatív gáz- és gőzáramlás","Relative gas and steam flow"],
      nuclear:["Relatív szekunder gőzáramlás","Relative secondary steam flow"],
      hydro:["Relatív felvízszint","Relative headwater level"],
      wind:["Relatív szélsebesség","Relative wind speed"],
      solar:["Napszak – szemléltető pozíció","Time of day – illustrative position"],
      battery:["Szemléltető töltöttség","Illustrative state of charge"]
    };
    if(!wrap||!names[tech])return;
    const label=document.createElement("label");label.className="gfiso-parameter";
    const name=document.createElement("span");name.textContent=tr(...names[tech]);
    const input=document.createElement("input");input.type="range";input.min="0";input.max="100";input.step="5";input.value=String(clamp(options.value??50));input.dataset.isoParameter=tech;
    const output=document.createElement("output");output.className="gfiso-param-value";
    label.append(name,input,output);const toolbar=wrap.querySelector(".ccgt-animation-toolbar");toolbar?.after(label);
    const update=()=>{
      const v=clamp(input.value),u=v/100;
      output.textContent=tech==="solar"?tr(v<30?"Reggel":v>70?"Este":"Napközben",v<30?"Morning":v>70?"Evening":"Daytime"):v+"%";
      input.setAttribute("aria-valuetext",output.textContent);
      wrap.style.setProperty("--iso-flow-period",(2.8-1.6*u).toFixed(2)+"s");
      wrap.style.setProperty("--iso-wind-period",(24-18*u).toFixed(2)+"s");
      wrap.style.setProperty("--iso-flow-weight",(.35+1.55*u).toFixed(2)+"px");
      wrap.style.setProperty("--iso-demo-opacity",(.35+.65*u).toFixed(2));
      wrap.dataset.isoDemoZero=String(v===0);wrap.dataset.isoDemoTech=tech;
      wrap.querySelectorAll("[data-iso-demo]").forEach(g=>{g.innerHTML=demoShapes(g.dataset.isoDemo,v);});
      options.onChange?.(v);
    };
    input.addEventListener("input",update);update();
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
    const clip=wrap.querySelector("[data-iso-clip]");
    toolbar.append(toggle,...(clip?[clip]:[]),status);wrap.insertBefore(toolbar,wrap.children[1]);
    const explanations={
      nuclear:["Meleg és hideg primer ág, szekunder gőz, hűtővíz és illusztratív lapátsorok.","Hot and cold primary legs, secondary steam, cooling water and illustrative blade rows."],
      reactors:["A hűtővíz, a gőz és a villamos energia útja a reaktortól a hálózatig. Nem mért áramlás.","The path of the coolant, of the steam and of the electrical energy from the reactor to the grid. Not a measured flow."],
      hydro:["A víz útja a turbinán át az alvíz felé; a zsilipállások nincsenek szimulálva.","Water passes through the turbine to the tailwater; sluice positions are not simulated."],
      ocgt:["A levegő útja a szűrőháztól a kompresszoron, az égőtéren és a turbinán át a kéményig, a tüzelőé az égőtérig, a villamos energiáé a hálózatig. Nem mért áramlás.","The path of the air from the filter house through the compressor, the combustor and the turbine to the stack, of the fuel to the combustor, and of the electrical energy to the grid. Not a measured flow."],
      tidal:["A beömlő víz a kapuknál, a visszafolyó víz a bulbagépen át a tenger felé, a villamos energia a hálózatig. A kettő a valóságban felváltva történik. Nem mért áramlás.","The water pouring in at the gates, the water running back to the sea through the bulb unit, and electrical energy to the grid. In reality the two take turns. Not a measured flow."],
      geo:["A forró víz útja a termelőkúttól a hőcserélőn és az üvegházon át a visszasajtoló kútig, a bután köre a turbinán és a hűtőn át, a villamos energia a hálózatig. Nem mért áramlás.","The path of the hot water from the production well through the heat exchanger and the greenhouse to the reinjection well, the loop of the butane through the turbine and the cooler, and electrical energy to the grid. Not a measured flow."],
      wte:["A füstgáz útja a tűztértől a mosótornyon és a zsákos szűrőn át a kéményig, a gőzé a turbináig, a távhő vizéé a házakig és vissza, a villamos energiáé a hálózatig. Nem mért áramlás.","The path of the flue gas from the furnace through the spray tower and the bag filter to the stack, of the steam to the turbine, of the district heating water to the homes and back, and of the electrical energy to the grid. Not a measured flow."],
      bio:["Az apríték útja a halomtól a kazánig, a levegő a homokágyba, a füstgáz a porszűrőn át a kéményig, a gőz a turbináig, a forró víz a házakig, a biogáz a gázmotorig. Nem mért áramlás.","The path of the chips from the pile to the boiler, air into the sand bed, flue gas through the dust filter to the stack, steam to the turbine, hot water to the homes and biogas to the gas engine. Not a measured flow."],
      coal:["A szén vagy lignit útja a malmokon át a kazánba, a gőzé a turbinán át, a füstgázé a tisztítóberendezéseken át a kéményig, a villamos energiáé a hálózatig. Nem mért áramlás.","The path of the coal or lignite through the mills to the boiler, of the steam through the turbine, of the flue gas through the cleaning equipment to the stack, and of the electrical energy to the grid. Not a measured flow."],
      chp:["A gőz vagy a gáz útja a gépen át, a hőé a hőcserélőtől a hőtárolón át a házakig, a villamos energiáé a hálózatig. Nem mért áramlás.","The path of the steam or gas through the machine, of the heat from the heat exchanger through the store to the houses, and of the electrical energy to the grid. Not a measured flow."],
      csp:["A hő útja a tükröktől a sótartályokon át a gőzturbináig, onnan a villamos energiáé a hálózatig. Nem mért áramlás.","The path of the heat from the mirrors through the salt tanks to the steam turbine, then of the electrical energy to the grid. Not a measured flow."],
      hvdc:["A villamos energia útja a két hálózat között; a két kábelen az áram ellentétes irányú. Nem mért áramlás.","The path of the electrical energy between the two grids; the current runs in opposite directions in the two cables. Not a measured flow."],
      offshore:["A rotor forgása és a villamos energia útja a partig; nem mért szélsebesség vagy teljesítmény.","Rotor rotation and the electrical energy path to the shore; not measured wind speed or power."],
      wind:["A rotor forgása és a villamos energia útja; nem mért szélsebesség vagy fordulatszám.","Rotor rotation and electrical energy path; not measured wind speed or RPM."],
      solar:["Besugárzás, DC- és AC-energiaút; a modulok dőlésszöge rögzített.","Irradiance and DC/AC energy paths; the module tilt is fixed."],
      "solar:track":["Besugárzás, DC- és AC-energiaút; a „Napszak” csúszkával a táblák is elfordulnak.","Irradiance and DC/AC energy paths; the panels turn with the time-of-day slider."],
      sub:["Szemléltető energiaút a készülékek között; nem kapcsolási állapot.","Example energy path between devices; not a switching state."],
      hydrores:["A víz útja a tóból a nyomócsövön és a turbinán át az alvízig, a villamos energiáé a generátortól a hálózatig. Nem mért áramlás.","The path of the water from the lake through the penstock and the turbine to the tailwater, and of the electrical energy from the generator to the grid. Not a measured flow."],
      phs:["A víz és az energia iránya a választott üzemmód szerint; nem mért teljesítmény vagy vízállás.","Direction of water and energy for the selected mode; not measured power or water level."],
      caes:["A levegő és az energia iránya a választott üzemmód szerint; nem mért teljesítmény vagy nyomás.","Direction of air and energy for the selected mode; not measured power or pressure."],
      laes:["Töltés és kisütés egyszerre: a levegő útja a cseppfolyósítón, a tartályon és a turbinán át, a meleg és a hideg körforgása a két tároló között. Nem mért áramlás.","Charging and discharging at the same time: the path of the air through the liquefier, the tank and the turbine, and the circulation of heat and cold between the two stores. Not a measured flow."],
      fly:["A korong és a villamos gépek forgása, az energia útja az átalakítón át a hálózatig és vissza. A forgás lassítva látszik. Nem mért áramlás.","The rotation of the disc and the electrical machines, the path of the energy through the converter to the grid and back. The rotation is shown in slow motion. Not measured flow."],
      heat:["Töltés és fűtés egyszerre: a levegő körforgása a fűtőszál és a kő, illetve a kő és a hőcserélő között, a távhő vizének útja a házakig és vissza. Nem mért áramlás.","Charging and heating at the same time: the air circulating between the heating coil and the rock, and between the rock and the heat exchanger, and the path of the district heating water to the houses and back. Not measured flow."],
      flow:["Kisütés: a szivattyúk a két külön folyadékot a cellakötegekhez viszik, onnan a villamos energia az átalakítón át a hálózatra jut. Nem mért áramlás.","Discharging: the pumps take the two separate liquids to the cell stacks, and from there the electricity reaches the grid through the converter. Not measured flow."],
      smr:["Tervezett üzem: a víz szivattyú nélkül kering a tartályban, a gőz a turbinába megy, a villamos energia a hálózatra. Nem mért áramlás.","Planned operation: the water circulates in the vessel without pumps, the steam goes to the turbine and the electricity to the grid. Not measured flow."],
      ccs:["Tervezett üzem: a füst az elnyelőtoronyba megy, a szén-dioxidot a sűrítő a tengerfenék alatti kőzetbe nyomja. Nem mért áramlás.","Planned operation: the flue gas goes to the absorber, and the compressor presses the carbon dioxide into the rock under the seabed. Not measured flow."],
      dual:["Szemléltetett üzem: a napelemek egyenárama az inverterbe, onnan a villamos energia a hálózatra megy. Nem mért áramlás.","Illustrated operation: the direct current of the panels goes to the inverter, and from there the electricity goes to the grid. Not measured flow."],
      inv:["Szemléltetett üzem: a napelem és az akkumulátor egyenáramából az inverterek a hálózat hullámát állítják elő, amely a házakhoz és a távvezetékre megy. Nem mért áramlás.","Illustrated operation: the inverters turn the direct current of the panels and the battery into the wave of the grid, which goes to the houses and the power line. Not measured flow."],
      h2:["A víz útja az elektrolizálóba, az oxigéné a kéménybe, a hidrogéné a sűrítőn át a kavernába és onnan a turbináig, végül a villamos energiáé a hálózatig. Nem mért áramlás.","The path of water into the electrolyser, of oxygen to its vent, of hydrogen through the compressor into the cavern and on to the turbine, and of the electricity to the grid. Not a measured flow."],
      syn:["A szinkrongép és a lendkerék forgása, és a teljesítmény útja a gyűjtősín, a transzformátorok és a két készülék között. Nem mért áramlás.","The rotation of the synchronous machine and the flywheel, and the path of power between the busbar, the transformers and the two devices. Not a measured flow."],
      agr:["A gáz útja a zónán, a kazánokon és a keringtetőkön át, a gőz és a hűtővíz útja, valamint a turbina forgása. Nem mért áramlás.","The path of the gas through the core, the boilers and the circulators, the path of steam and cooling water, and the rotation of the turbine. Not a measured flow."],
      pst:["A teljesítmény útja a vezetéken és a soros egységen át, a hozzáadott szelet útja a kábeleken, és a hűtőventilátorok. Nem mért áramlás.","The path of power through the line and the series unit, the path of the added slice through the cables, and the cooling fans. Not a measured flow."],
      battery:["Választható példa töltésre vagy kisütésre; nem mért teljesítmény vagy töltöttség.","Selectable charging or discharging example; not measured power or state of charge."]
    };
    if(explanations[options.tech]){
      const info=document.createElement("p");info.className="gfiso-motion-info";info.textContent=tr(...(explanations[options.tech+":"+options.set]||explanations[options.tech]));toolbar.after(info);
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
  root.GFIsoMotion={round,circle,rotor,disc,fan,flow,pipe,cutRotorX,attach,arrows,clamp,demo,demoShapes,parameter};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoMotion;
})(typeof window!=="undefined"?window:globalThis);

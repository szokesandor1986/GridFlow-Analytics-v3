/* Conceptual axonometric combined-cycle plant (single-shaft): editable SVG, no live telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,line,path3,prism,ring,cyl,bands,G,U,defs,mark,poly,boxOf,mountScene}=K;
  const YC=70,ZC=34;                 // shaft line
  const GAS="#c9a23a",STEAM="#c4694a",WATER="#4f86a0",HV="#ba7540";
  // The original equipment descriptions and identifiers remain authoritative.
  const Base=root.GFIsoCCGT||(typeof require!=="undefined"?require("./gfiso-ccgt.js"):null);
  const parts=Base.parts;
  const GR=K.grouper(parts),group=(id,s)=>GR.group(id,s);
  const GROUND={x0:-95,x1:525,y0:-312,y1:208};
  function viewBox(){
    return boxOf([P(GROUND.x0,GROUND.y0),P(GROUND.x1,GROUND.y0),P(GROUND.x1,GROUND.y1),P(GROUND.x0,GROUND.y1),P(187,-285,175)]);
  }
  // Visual design draft only. Repeated blade rows illustrate construction, not a real stage count.
  const metal=["#d9e3e5","#879aa0","#aabcc0"], foot=["#a2b3b8","#687b82","#83979e"];
  const bladePoint=(x,r,a)=>P(x,YC+r*Math.cos(a),ZC+r*Math.sin(a));
  const rim=(x,r,a0,a1,n=36)=>Array.from({length:n+1},(_,i)=>bladePoint(x,r,a0+(a1-a0)*i/n));
  const round=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
  const circle=r=>Array.from({length:36},(_,i)=>round(r,i*2*Math.PI/36));
  const projectedRotor=(center,matrix,kind,content)=>'<g transform="matrix('+matrix+' '+center.join(" ")+')"><g class="ccgt-'+kind+'-rotor" data-ccgt-rotor="'+kind+'">'+content+'</g></g>';
  const disc=(x,r,hub,hot=false)=>{
    let v=poly(circle(r),hot?"#9c8979":"#7d9ca9","#415963",.65);
    const n=20;
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      v+=poly([round(hub,a-.07),round(r-.65,a+.095),round(r-.65,a+.19),round(hub,a+.14)],
        i%2?(hot?"#e5c4a4":"#b9d1da"):(hot?"#bd9676":"#94b5c3"),"#49636d",.35);
    }
    v+=poly(circle(hub),"#dfe8e9","#617782",.75)+poly(circle(hub*.52),"#91a7ad","#556a73",.5);
    return projectedRotor(P(x,YC,ZC),"-0.82 0.43 0 -1","shaft",v);
  };
  // The cut-away half remains behind the rotor; front and top are visually removed.
  function openRotor(x0,x1,r0,r1,ts,hot=false){
    const phi=Math.atan2(.797,1);
    let v="";
    const a0=phi+Math.PI/2,a1=a0+Math.PI;
    const c0=rim(x0,r0+2.6,a0,a1),c1=rim(x1,r1+2.6,a0,a1);
    for(let i=0;i<c0.length-1;i++){
      const t=i/(c0.length-1),co=t<.35?"#bac9cc":t<.7?"#a5b7bc":"#82989f";
      v+=poly([c0[i],c0[i+1],c1[i+1],c1[i]],co,"none",0);
    }
    v+=line(c0,"#5e7580",.9)+line(c1,"#5e7580",.9);
    v+=line([c0[0],c1[0]],"#52676e",1.3)+line([c0.at(-1),c1.at(-1)],"#52676e",1.3);
    v+=cyl("x",x0-3,x1+3,YC,ZC,5,5,U(G.m));
    for(const t of ts){
      const k=(t-x0)/(x1-x0),r=r0+(r1-r0)*k;
      v+=cyl("x",t-1.6,t,YC,ZC,r*.92,r,U(G.b))+disc(t+.15,r,Math.max(4.5,r*.31),hot);
    }
    v+=cyl("x",x1,x1+4,YC,ZC,5.1,5.1,U(G.m));
    // longitudinal cut edges (not an extra process layer)
    v+=line([bladePoint(x0,r0+2.6,a0),bladePoint(x1,r1+2.6,a0)],"#dce5e6",1.95);
    return v;
  }
  function bearing(x,r=9){
    let v=prism(x-7,YC-11,4,14,22,6,foot)+prism(x-5,YC-7,10,10,14,15,metal);
    v+=cyl("x",x-3,x+3,YC,ZC,r,r,U(G.m))+poly(ring("x",x+3.1,YC,ZC,4.7),"#859ba3");
    return v;
  }
  function skid(x0,x1,w=56){
    return prism(x0,YC-w/2,0,x1-x0,w,4,foot)+
      prism(x0+3,YC-w/2+3,4,x1-x0-6,5,4,metal)+
      prism(x0+3,YC+w/2-8,4,x1-x0-6,5,4,metal);
  }
  // Moving dashes are symbolic flow indicators; direction follows the ordered points.
  function flow(pts,kind,width=1.5){
    const points=pts.map(p=>P(...p).map(v=>v.toFixed(1)).join(",")).join(" ");
    const M=root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
    return (M?.arrows(pts.map(p=>P(...p)),kind)||"")+'<polyline class="ccgt-current" data-ccgt-route="'+kind+'" points="'+points+'" fill="none" stroke="#fff9db" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="6 20" pointer-events="none"/>';
  }
  function pipe(pts,col,width=3,kind){
    return path3(pts,"#4c6570",width+1.4)+path3(pts,col,width)+path3(pts,"rgba(244,251,252,.42)",Math.max(.7,width*.23))+(kind?flow(pts,kind,Math.max(1,width*.6)):"");
  }
  function scene(){
    GR.reset();
    let s=defs+prism(GROUND.x0,GROUND.y0,-4,GROUND.x1-GROUND.x0,GROUND.y1-GROUND.y0,4,["#aab8b6","#70827f","#8d9f9b"]);
    // buried pipes first, so the machinery covers them
    s+=path3([[85,190,.3],[85,100,.3]],GAS,2.6)+pipe([[395,138,3],[410,138,.4],[410,28,.4],[410,18,13]],WATER,2.4,"condensate")+pipe([[419,16,13],[410,0,.4],[410,-120,.4],[215,-120,.4]],WATER,2.4,"feedwater");
    // HRSG, stack and drums
    let g=cyl("z",64,172,187,-272,12,10.5,U(G.w))+bands("z",[90,120,150],187,-272,12)
      +poly(ring("z",172.15,187,-272,8.5),"#50636d","#788d94",.75);
    const hr=prism(150,-290,0,75,220,64,["#c8d4d9","#6f838d","#93a5ad"]);
    // tube banks seen through a window on the long side: superheater, evaporator, economiser
    const win=(y0,y1,col)=>poly([P(225,y0,8),P(225,y1,8),P(225,y1,52),P(225,y0,52)],col,"#5b6f79",.6);
    let tubes="";
    for(const [y0,y1,col] of [[-150,-90,"#ae734c"],[-210,-150,"#a59463"],[-270,-210,"#568ba2"]]){
      tubes+=win(y0,y1,"#dbe4e6");
      for(let y=y0+4;y<y1-3;y+=4.5){
        const z0=12,z1=48;
        tubes+=path3([[225.5,y,z0],[225.5,y,z1],[225.5,y+2,z1+2],[225.5,y+4,z1],[225.5,y+4,z0]],"#5b6f79",2.5);
        tubes+=path3([[225.6,y,z0],[225.6,y,z1],[225.6,y+2,z1+2],[225.6,y+4,z1],[225.6,y+4,z0]],col,1.5);
      }
    }
    // Inspection window frame, vertical steel supports and roof stiffeners.
    for(const y of [-290,-270,-210,-150,-90,-70]){
      tubes+=prism(224.5,y,0,3,2.1,64,metal);
    }
    for(const z of [7,53])tubes+=prism(225,-273,z,2.3,188,2.5,metal);
    for(const y of [-272,-235,-198,-161,-124,-87])tubes+=path3([[150,y,64],[225,y,64]],"#81969e",1);
    const drums=cyl("y",-245,-115,170,76,7,7,U(G.m))+cyl("y",-245,-115,205,78,9,9,U(G.m))+path3([[170,-190,83],[170,-190,90]],"#58707a",2.5);
    // exhaust duct from the gas turbine to the HRSG inlet
    let duct=prism(140,-72,10,28,142,46,["#d3dde1","#7a8d96","#9bacb3"]);
    for(const y of [-62,-38,-14,10,34,58]){
      duct+=path3([[140,y,56],[168,y,56],[168,y,10]],"#697c86",1.6);
    }
    s+=group("5",g+hr+tubes+drums+duct+flow([[154,58,56.2],[154,-72,56.2],[187,-122,64.4],[187,-260,64.4]],"exhaust",2.4));
    // air intake
    g=prism(-75,40,0,42,60,5,foot)+prism(-75,40,6,38,60,56,["#cbd7dc","#6e828b","#8d9fa7"]);
    // Intake face depicts repeated louvers and frame, not invented filter ratings.
    for(let z=12;z<=54;z+=7){
      g+=prism(-74.8,100,z,35.6,2.8,2.1,["#b9c9ce","#6a7c86","#92a6ae"]);
    }
    for(let y=44;y<99;y+=13){
      g+=poly([P(-36.9,y,13),P(-36.9,y+10,13),P(-36.9,y+10,55),P(-36.9,y,55)],"#dce5e6","#536b77",.85);
      for(let q=y+1.5;q<y+10;q+=2.1)g+=path3([[-36.6,q,15],[-36.6,q,53]],"#83979f",.7);
    }
    g+=prism(-37,54,14,16,32,34,["#d5dfe3","#7a8d96","#9aabb2"])+path3([[-37,54,48],[-21,54,48],[-21,86,48]],"#5e7580",1);
    s+=group("1",g+flow([[-37,70,48.2],[-21,70,48.2]],"air",2));
    // gas turbine: compressor, combustor, turbine, exhaust casing
    g=skid(-24,165,57)+bearing(-18,10)
      +openRotor(-13,63,20,14.4,[0,10,21,32,43,54,62])
      +cyl("x",64,98,YC,ZC,18.5,19,U(G.h))+bands("x",[69,93],YC,ZC,19.5,"#76523b",1.45);
    // Generic fuel-admission modules on visible casing, not a specific combustor design.
    for(const x of [72,82,92]){
      g+=prism(x-2,YC+12,ZC+6,5,8,7,["#ddb087","#966a4d","#b78b66"]);
      g+=path3([[x,YC+16,ZC+13],[x,YC+7,ZC+20]],"#9f7959",1.15);
    }
    g+=openRotor(98,142,18,23,[101,113,126,139],true)
      +cyl("x",142,160,YC,ZC,24,24,U(G.w))+bands("x",[145,157],YC,ZC,24.5,"#607681",1.25)
      +bearing(162,9);
    s+=group("2",g);
    // gas receiving station in front of the compressor, with the fuel riser into the combustor
    g=prism(52,150,0,48,38,6,["#d2d7d2","#8b9691","#aab4ae"])+prism(58,156,6,18,18,20,["#cfdbe0","#788b93","#97a8af"])+cyl("y",158,184,86,16,5,5,U(G.h))
     +pipe([[85,158,.3],[85,100,.3],[85,96,10],[85,87,18],[85,84,24]],GAS,2.6,"fuel");
    s+=group("9",g);
    // generator and SSS clutch (terminal box on the transformer side)
    g=skid(168,263,60)+bearing(169,9)
      +cyl("x",172,250,YC,ZC,25,25,U(G.g))+bands("x",[176,246],YC,ZC,25.8,"#526b77",1.8);
    for(let q=181;q<=241;q+=7){
      g+=path3([[q,YC+16,ZC+17],[q,YC+23,ZC+7],[q,YC+24,ZC-5]],"#587581",1.4);
      g+=path3([[q+.8,YC+15.6,ZC+16.8],[q+.8,YC+22.6,ZC+6.6]],"#c8dadd",.6);
    }
    g+=prism(196,92,22,22,14,14,metal)+prism(199,94,34,16,10,3,foot)
      +cyl("x",250,262,YC,ZC,15,15,U(G.h))+bands("x",[252,260],YC,ZC,15.4,"#6a4129",1.3);
    s+=group("3",g);
    // steam turbine: HP, IP, LP casings and steam admission pipes from the HRSG
    g=skid(264,395,61)+bearing(266,8)
      +openRotor(269,290,11,12,[274,283,289])
      +bearing(293,7)+openRotor(297,327,13,16,[300,312,324])
      +bearing(329,8)+openRotor(333,391,16,24,[338,350,365,381,390])
      +prism(346,86,8,22,34,14,metal)
      +bearing(393,9)
      +cyl("z",ZC+6,ZC+13,278,YC-8,3.7,3.7,U(G.h))
      +cyl("z",ZC+7,ZC+16,311,YC-10,3.7,3.7,U(G.h))
      +pipe([[200,-150,78],[278,-150,78],[278,YC-8,78],[278,YC-8,ZC+13]],STEAM,2.7,"steam")
      +pipe([[215,-140,70],[311,-140,70],[311,YC-10,70],[311,YC-10,ZC+16]], "#c98a5c",2.5,"steam");
    s+=group("4",g);
    // condenser, cooling cell and the circulating-water pipes
    g=pipe([[366,103,19],[366,116,19],[366,122,22]],"#bd8b69",5,"exhaust-steam")
     +cyl("x",330,400,138,22,18,18,U(G.b))+bands("x",[345,360,375,390],138,22,18.4,"#3c6275")
     +pipe([[400,138,22],[440,138,22],[440,128,22]],WATER,2.6,"cooling-out")+pipe([[455,135,10],[455,146,10],[400,146,10]],WATER,2.6,"cooling-return")
     +prism(440,100,0,70,70,34,["#c7d5db","#6b7f89","#8b9da5"]);
    for(let i=0;i<14;i++)g+=line([P(510,103+i*4.8,6),P(510,103+i*4.8,30)],"#566a74",.8);
    for(let z=8;z<33;z+=5)g+=line([P(510,101,z),P(510,169,z)],"#536b73",.7);
    g+=cyl("z",34,42,475,135,25,25,U(G.m));
    let fan="";
    for(let a=0;a<6;a++){
      const th=a*Math.PI/3+.4;
      fan+=poly([round(4,th),round(20,th+.22),round(21,th+.4),round(7,th+.32)],"#7e969f","#3f525c",.7);
    }
    fan+=poly(circle(5),"#becdd1");
    g+=projectedRotor(P(475,135,42.6),"0.96 0.43 -0.82 0.43","fan",fan);
    s+=group("6",g);
    // generator step-up transformer with radiators, conservator, bushings and bus connection
    g=path3([[205,94,30],[205,150,30]],"#566a74",3.4)+path3([[212,94,30],[212,150,30]],"#566a74",3.4)+path3([[219,94,30],[219,150,30]],"#566a74",3.4)
     +prism(188,150,0,62,46,38,["#b4c6cc","#617c85","#819ba2"]);
    for(let i=0;i<9;i++)g+=prism(191+i*6.6,196,6,3.2,9,30,["#a2b6bc","#536d77","#779098"]);
    g+=cyl("x",192,246,156,50,5,5,U(G.m));
    [205,212,219].forEach(x=>{
      g+=line([P(x,150,38),P(x,150,50)],"#4b5f69",2.4);
      for(const z of [40,42.5,45,47.5,50])g+=poly(ring("z",z,x,150,2.6),"#c18a56","#7d5430",.55);
    });
    [200,215,230].forEach(x=>{
      g+=line([P(x,180,38),P(x,180,55)],"#4b5f69",2.3);
      for(const z of [40,43,46,49,52,55])g+=poly(ring("z",z,x,180,2.9),"#d1dce0","#52656f",.55);
    });
    s+=group("7",g+[205,212,219].map(x=>flow([[x,94,30],[x,150,30]],"electricity",2)).join(""));
    // feedwater and condensate pump skid
    g=prism(402,0,0,26,34,6,["#d2d7d2","#8b9691","#aab4ae"])+cyl("x",406,424,16,13,6,6,U(G.b))+cyl("x",406,424,28,13,6,6,U(G.b))
     +prism(428,10,6,10,26,12,["#c2d1d6","#6d818a","#8c9ea6"]);
    s+=group("8",g);
    [[1,-52,60,68],[2,76,70,52],[3,210,60,62],[4,328,40,52],[5,187,-150,90],[6,360,120,46],[7,215,165,56],[8,415,-6,34],[9,70,170,38]].forEach(a=>{s+=mark(String(a[0]),...a.slice(1));});
    return s;
  }
  function mount(host, options={}){
    mountScene(host,{fitMobile:true,cls:"gfiso-ccgt",title:["Kombinált ciklusú erőmű – részletes berendezésnézet","Combined-cycle plant – detailed equipment view"],parts,scene,viewBox,narrowBox:"150 -75 720 548",narrowMin:600,minWidth:620,defaultId:options.defaultId||"2",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos berendezésnézet. A lapátsorok száma, forgási és áramlási sebessége nem valós adat. Nem konkrét erőmű és nem kapcsolási utasítás.","Conceptual equipment view, not to scale. Blade-row count, rotation and flow speeds are not real data. Not a specific plant or a switching instruction."]});
    const wrap=host?.querySelector(".gfiso-ccgt");
    if(!wrap)return;
    wrap.classList.add("ccgt-detailed");
    const toolbar=document.createElement("div");toolbar.className="ccgt-animation-toolbar";
    const toggle=document.createElement("button");toggle.type="button";toggle.className="ex-chip";toggle.dataset.ccgtAnimation="toggle";
    const status=document.createElement("span");status.className="ccgt-animation-status";
    const clip=wrap.querySelector("[data-iso-clip]");
    toolbar.append(toggle,...(clip?[clip]:[]),status);wrap.insertBefore(toolbar,wrap.children[1]);
    const reduced=root.matchMedia?.("(prefers-reduced-motion: reduce)");
    let requested=!!options.animate,visible=true;
    const blocked=()=>!!reduced?.matches||!!root.GFMotion?.isOff();
    function sync(){
      if(blocked()&&requested){requested=false;options.onAnimationChange?.(false);}
      const playing=requested&&visible&&!blocked()&&!document.hidden;
      wrap.classList.toggle("ccgt-playing",playing);
      toggle.disabled=blocked();
      toggle.setAttribute("aria-pressed",String(requested));
      toggle.textContent=requested?tr("Animáció szüneteltetése","Pause animation"):tr("Animáció indítása","Play animation");
      status.textContent=blocked()?tr("A mozgás ki van kapcsolva","Motion is disabled"):tr("Szemléltető animáció · nem üzemi mérés","Illustrative animation · not live operational data");
    }
    toggle.onclick=()=>{if(blocked())return;requested=!requested;options.onAnimationChange?.(requested);sync();};
    const observer=root.IntersectionObserver?new root.IntersectionObserver(entries=>{
      visible=entries.some(e=>e.isIntersecting);sync();
    }):null;
    observer?.observe(wrap.querySelector("svg"));
    reduced?.addEventListener?.("change",sync);
    document.addEventListener("visibilitychange",sync);
    sync();
    return ()=>{document.removeEventListener("visibilitychange",sync);observer?.disconnect();reduced?.removeEventListener?.("change",sync);wrap.classList.remove("ccgt-playing");};
  }
  root.GFIsoCCGTDetailed={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCCGTDetailed;
})(typeof window!=="undefined"?window:globalThis);

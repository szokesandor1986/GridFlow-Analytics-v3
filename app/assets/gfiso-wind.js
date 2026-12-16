/* Conceptual axonometric onshore wind turbine (geared, three blades): editable SVG, no live telemetry, no turbine data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,line,path3,prism,ring,cyl,bands,G,U,defs,mark,poly,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const WHITE=["#e3eaed","#8a9ca5","#a5b4bb"];
  const parts=[
    ["1","Rotor: lapátok és agy","Rotor: blades and hub","A lapátok a szél mozgási energiáját forgatónyomatékká alakítják. Az agyban lévő lapátállító (pitch) rendszer mindegyik lapátot a hossztengelye körül elfordíthatja: ezzel szabályozza a teljesítményt, és túl nagy szélben így állítja le a gépet.","The blades convert the kinetic energy of the wind into torque. The pitch system in the hub can turn each blade about its long axis: this regulates the power and stops the machine in excessive wind."],
    ["2","Gondola: főtengely, hajtómű és generátor","Nacelle: main shaft, gearbox and generator","A lassan forgó főtengely a hajtóművön át a gyorsan forgó generátortengelyt hajtja. A rajz hajtóműves gépet mutat. A direkt hajtású gépekben nincs hajtómű, a generátor közvetlenül a főtengelyen ül. A fékkorong a rögzítő fék része.","The slowly turning main shaft drives the fast generator shaft through the gearbox. The drawing shows a geared machine. Direct-drive machines have no gearbox and the generator sits directly on the main shaft. The brake disc is part of the parking brake."],
    ["3","Torony","Tower","A torony a szél magasságával általában növekvő sebességű rétegébe emeli a rotort. Belül kábelek, létra vagy lift vezet a gondolába. A csőszelvényeket karimák kötik össze.","The tower lifts the rotor into the layers where wind speed generally increases with height. Cables and a ladder or lift run inside to the nacelle. Flanges join the tubular sections."],
    ["4","Alap","Foundation","A torony nagy vasbeton alapra (vagy cölöpalapra) van lehorgonyozva. Az alap viszi a szél, a forgó rotor és a gép tömegének terhelését a talajba.","The tower is anchored to a large reinforced-concrete foundation (or a pile foundation). The foundation carries the loads from the wind, the rotating rotor and the machine mass into the ground."],
    ["5","Átalakító és transzformátor","Converter and transformer","Az átalakító (frekvenciaváltó) a generátor villamos energiáját a hálózat frekvenciájához illeszti. A transzformátor a gyűjtőhálózat feszültségére emeli. A rajzon a torony tövénél áll, más gépeken a gondolában vagy a toronyban van. A rajz nem ad feszültség- vagy teljesítményadatot.","The converter matches the generator output to the grid frequency. The transformer raises the voltage to the collector-network level. In the drawing it stands at the tower base; on other machines it is in the nacelle or in the tower. The drawing gives no voltage or power values."],
    ["6","Szélirány-követés és érzékelők","Yaw system and sensors","A gondola a toronyfejen elfordítható (yaw). A szélmérő és a szélirányjelző adataiból a vezérlés a rotort a szél irányába állítja. Túl nagy szélben vagy hiba esetén a gép lefékezhető.","The nacelle can rotate on the tower top (yaw). From the anemometer and wind-vane signals the controller turns the rotor into the wind. In excessive wind or on a fault the machine can be braked."]
  ];
  const GR=K.grouper(parts),group=(id,s)=>GR.group(id,s);
  const GROUND={x0:-75,x1:130,y0:-85,y1:90};
  const TH=150,NB={x0:-13,x1:13,y0:-42,y1:30,z:TH+2,h:28},ZN=TH+17,YR=46;
  function blade(th){
    const le=[[9,-3.5],[22,-6.5],[55,-4.5],[96,-.8]],te=[[96,.8],[55,3.2],[22,4.8],[9,3.5]];
    const at=(r,c,dy)=>{const ct=Math.cos(th),st=Math.sin(th);return P(r*ct-c*st,YR+dy,ZN+r*st+c*ct);};
    const face=le.concat(te).map(([r,c])=>at(r,c,0));
    const back=le.concat(te).map(([r,c])=>at(r,c,-2));
    return poly(back,"#a9b7be","#52656f",.7)+poly(face,"#eef3f5","#52656f",.8)+line([at(14,0,0),at(86,0,0)],"rgba(82,101,111,.35)",.8);
  }
  function spinningBlades(){
    let g='<circle r="100" fill="#000" fill-opacity="0" stroke="none" pointer-events="none"/>';
    const le=[[9,-3.5],[22,-6.5],[55,-4.5],[96,-.8]],te=[[96,.8],[55,3.2],[22,4.8],[9,3.5]];
    [Math.PI/2,Math.PI/2+2*Math.PI/3,Math.PI/2+4*Math.PI/3].forEach(th=>{
      const at=(r,c)=>[r*Math.cos(th)-c*Math.sin(th),r*Math.sin(th)+c*Math.cos(th)];
      g+=poly(le.concat(te).map(([r,c])=>at(r,c)),"#eef3f5","#52656f",.8)+line([at(14,0),at(86,0)],"rgba(82,101,111,.35)",.8);
    });
    return M().rotor("y",P(0,YR,ZN),"wind",g);
  }
  function viewBox(){
    return boxOf([P(GROUND.x0,GROUND.y0),P(GROUND.x1,GROUND.y0),P(GROUND.x1,GROUND.y1),P(GROUND.x0,GROUND.y1),P(0,YR,ZN+100)]);
  }
  function scene(animated=false){
    GR.reset();
    let s=defs+prism(GROUND.x0,GROUND.y0,-4,GROUND.x1-GROUND.x0,GROUND.y1-GROUND.y0,4,(animated?["#aab8b6","#70827f","#8d9f9b"]:["#cfd9cf","#86958a","#a1b0a6"]));
    // buried cable to the collector network
    s+=group("5",path3([[4,8,.3],[30,26,.3],[90,60,.3],[128,60,.3]],"#5a6e78",2.2,"6 3")+(animated?M().flow([[4,8,.3],[30,26,.3],[90,60,.3],[128,60,.3]],"energy",1.5):""));
    s+=group("4",cyl("z",0,5,0,0,24,24,U(G.c))+cyl("z",5,8,0,0,13,13,U(G.m)));
    // tower with flanges and door
    let g=cyl("z",8,TH,0,0,8.2,5,U(G.w))+bands("z",[40,75,110],0,0,8,"#4a5d67",1.1)+prism(-3.5,6.4,8,7,1.4,14,["#58707a","#43555d","#4d606a"]);
    s+=group("3",g);
    // yaw bearing and drives under the nacelle
    s+=group("6",cyl("z",TH-4,TH+2,0,0,8.8,8.8,U(G.g))+cyl("z",TH-2,TH+2,7,5.5,2,2,U(G.h))+cyl("z",TH-2,TH+2,-7,5.5,2,2,U(G.h)));
    // nacelle: cut-open housing, shaft train and generator
    g=K.shell(NB,{walls:WHITE,floor:["#aab8bf","#6d7f89","#8596a0"],t:2});
    g+=cyl("y",-38,-17,0,ZN,8.4,8.4,U(G.g))+bands("y",[-33,-27,-21],0,ZN,8.8)
      +cyl("y",-16.5,-15,0,ZN,6,6,U(G.h))+cyl("y",-15,-5,0,ZN,1.7,1.7,U(G.w))
      +prism(-9,-5,NB.z,18,19,17,["#c3b17a","#8a7b4b","#a69660"])
      +cyl("y",14,YR-2,0,ZN,3.5,3.5,U(G.w))+prism(-7,9,NB.z,14,7,8,["#aebdc4","#677b85","#8799a2"]);
    s+=group("2",g);
    if(animated)s+=M().flow([[0,-25,ZN],[0,0,ZN],[0,5.4,TH],[0,8.4,10]],"energy",1.4);
    // sensors on the nacelle roof (rear): mast, three-cup anemometer and wind vane
    const mx=-8,my=-38;
    s+=group("6",path3([[mx,my,NB.z+NB.h],[mx,my,NB.z+NB.h+14]],"#4a5d67",1.4)+path3([[mx-5,my,NB.z+NB.h+14],[mx+5,my,NB.z+NB.h+14]],"#4a5d67",1.1)+poly(ring("y",my,mx-5,NB.z+NB.h+14,1.8),"#d9e2e6","#52656f",.5)+poly(ring("y",my,mx+5,NB.z+NB.h+14,1.8),"#d9e2e6","#52656f",.5)
      +path3([[mx+10,my,NB.z+NB.h+2],[mx+10,my,NB.z+NB.h+10]],"#4a5d67",1.1)+poly([P(mx+10,my,NB.z+NB.h+10),P(mx+19,my-3,NB.z+NB.h+10),P(mx+19,my-3,NB.z+NB.h+6),P(mx+10,my,NB.z+NB.h+4)],"#c18a56","#7d5430",.5));
    s+=group("2",K.frame(NB,{t:2,n:2}));
    if(animated)s+=M().demo("wind");
    // hub, spinner and blades (nearest to the viewer, drawn last)
    g=cyl("y",YR-8,YR+4,0,ZN,11,11,U(G.m))+cyl("y",YR+4,YR+20,0,ZN,11,1.8,U(G.w));
    if(animated)g+=spinningBlades();else [Math.PI/2,Math.PI/2+2*Math.PI/3,Math.PI/2+4*Math.PI/3].forEach(th=>{g+=blade(th);});
    g+=cyl("y",YR-2,YR+4,0,ZN,12,12,U(G.g));
    s+=group("1",g);
    // converter cabinet and pad-mount transformer at the tower base, cable to the tower door
    g=path3([[0,10,.4],[10,18,.4],[24,24,.4]],"#5a6e78",2)+prism(24,14,0,16,11,17,["#c9d5da","#6c808a","#8a9ca4"])+prism(24,28,0,16,14,15,["#b4c6cc","#617c85","#819ba2"]);
    for(let i=0;i<4;i++)g+=prism(41,29+i*3.2,3,5,1.8,10,["#a2b6bc","#536d77","#779098"]);
    [29,32.5,36].forEach(x=>{g+=line([P(x,35,15),P(x,35,23)],"#4b5f69",2.2)+poly(ring("z",23,x,35,1.7),"#c18a56","#7d5430",.5);});
    if(animated)g+=M().flow([[0,10,.4],[10,18,.4],[24,24,.4]],"energy",1.4);
    s+=group("5",g);
    [["1",0,YR+4,ZN+34],["2",0,-12,NB.z+NB.h+18],["3",0,0,95],["4",-20,12,6],["5",32,22,26],["6",mx+10,my,NB.z+NB.h+22]].forEach(a=>{s+=mark(a[0],...a.slice(1));});
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-wind",title:["Szélerőmű – térbeli berendezésnézet","Wind turbine – spatial equipment view"],parts,scene:()=>scene(!!options.animated),viewBox,narrowBox:null,minWidth:420,defaultId:options.defaultId||"2",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos berendezésnézet, általános hajtóműves, háromlapátos gép. Nem konkrét típus, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual equipment view, not to scale, generic geared three-blade machine. Not a specific model, not operational data and not a switching instruction."]});
  }
  root.GFIsoWind={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoWind;
})(typeof window!=="undefined"?window:globalThis);

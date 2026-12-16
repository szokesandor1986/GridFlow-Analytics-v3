/* Conceptual axonometric pressurised-water nuclear plant (VVER-440 type, six loops, two turbogenerators): editable SVG, no live telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,line,path3,prism,ring,cyl,bands,G,U,defs,mark,poly,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const STEAM="#c4694a",HOT="#c4694a",COLD="#4f86a0",WATER="#4f86a0";
  const {CONC,STEEL}=K;
  const parts=[
    ["1","Reaktor","Reactor","A reaktortartály a zónát és a primer hűtővizet tartalmazza. A hasadásból származó hő a primer hűtőközegbe kerül. A tartály fedelén vannak a szabályozó kazetták hajtásai, és a fedél az üzemanyag-átrakáshoz levehető.","The reactor vessel holds the core and the primary coolant. Heat from fission is carried away by the primary coolant. The control assembly drives sit on the vessel head, and the head is removable for refuelling."],
    ["2","Gőzfejlesztők és főkeringtető szivattyúk","Steam generators and main coolant pumps","A VVER-440 típusú blokknak hat hurka van. Mindegyikben egy fekvő hengeres gőzfejlesztő és egy főkeringtető szivattyú dolgozik. A forró primer víz a gőzfejlesztő csövein áramlik, a csöveken kívül a szekunder víz forr, és telített gőz keletkezik. A csőfal választja el a radioaktív primer kört a szekunder körtől.","A VVER-440 type unit has six loops. Each has a horizontal steam generator and a main coolant pump. Hot primary water flows inside the steam generator tubes, secondary water boils outside them, and saturated steam is produced. The tube wall separates the radioactive primary circuit from the secondary circuit."],
    ["3","Térfogatkiegyenlítő","Pressuriser","A forró ághoz csatlakozó álló tartály: felül gőzpárna, alul víz. Fűtéssel és befecskendezéssel tartja a primer kör nyomását, és felveszi a víz hőtágulását. A biztonsági szelepei a buborékoltató kondenzátorba fújnak.","A vertical vessel connected to a hot leg: steam cushion on top, water below. Heaters and spray hold the primary-circuit pressure and absorb the thermal expansion of the water. Its safety valves discharge to the bubbler condenser."],
    ["4","Hermetikus tér és buborékoltató torony","Containment and bubbler tower","A primer kört gáztömör, nyomásálló hermetikus tér veszi körül. Csőtörés esetén a kiáramló gőz a buborékoltató kondenzátor vízzel töltött tálcáin lecsapódik, így a tér nyomása korlátozott marad. A rajz a falakat elmetszve mutatja a belsejét.","The primary circuit is enclosed by a gas-tight, pressure-resistant containment. If a pipe breaks, the escaping steam condenses on the water-filled trays of the bubbler condenser, which limits the pressure in the building. The drawing cuts the walls open to show the interior."],
    ["5","Pihentető medence és reaktorcsarnoki daru","Spent-fuel pool and reactor-hall crane","A kiégett üzemanyag-kazetták a reaktor mellett, víz alatt hűlnek a pihentető medencében. A víz hűti és árnyékolja őket. Az üzemanyag-átrakást a reaktorcsarnok darujával végzik.","Spent fuel assemblies cool under water in the pool next to the reactor. The water cools and shields them. Refuelling is carried out with the reactor-hall crane."],
    ["6","Főgőzvezeték","Main steam lines","A gőzfejlesztők telített gőze a főgőzgyűjtőn át a hermetikus téren kívülre, a turbinacsarnokba jut. A vezetékeken gyorszáró szelepek vannak, amelyek vezetékszakadás esetén lezárják a gőzfejlesztőt.","Saturated steam from the steam generators passes through the main steam header out of the containment into the turbine hall. Fast-closing valves in the lines isolate a steam generator if a line breaks."],
    ["7","Turbógenerátorok","Turbine-generators","A blokknak két turbógenerátora van. A telített gőz a nagynyomású részben tágul, szeparátor-túlhevítőben megszárítják és fűtik, majd a kisnyomású részekben tágul tovább. A közös tengely a szinkrongenerátort hajtja, a forgó tömeg pedig a villamosenergia-rendszer tehetetlenségét növeli.","The unit has two turbine-generators. Saturated steam expands in the high-pressure section, is dried and reheated in a separator-reheater, and then expands further in the low-pressure sections. The common shaft drives the synchronous generator, and the rotating mass adds inertia to the electric power system."],
    ["8","Kondenzátor és hűtővíz","Condenser and cooling water","A kisnyomású részek kipufogó gőze a kondenzátorban vákuum alatt lecsapódik. Folyóvizes hűtésnél a szivattyúház a folyóból veszi a hűtővizet, és felmelegedve visszavezeti. A kondenzátum a szekunder körben visszajut a gőzfejlesztőkbe.","Exhaust steam from the low-pressure sections condenses under vacuum in the condenser. With once-through river cooling, the pump house takes the cooling water from the river and returns it warmed. The condensate returns to the steam generators through the secondary circuit."],
    ["9","Blokktranszformátorok","Unit transformers","A generátor feszültségét a hálózati feszültségre emelik. A generátor és a transzformátor között fázisonként szigetelt sín van. A rajz nem ad feszültség- vagy teljesítményadatot.","They raise the generator voltage to the grid voltage. Isolated-phase bus connects each generator to its transformer. The drawing gives no voltage or power values."],
    ["10","Dízelgenerátorok","Emergency diesel generators","Ha a külső hálózati ellátás kiesik, a dízelgenerátorok látják el villamos energiával a biztonsági rendszereket. Üzemszerűen nem termelnek: tartalék ellátást adnak.","If the external grid supply is lost, diesel generators supply the safety systems with electrical energy. They do not generate in normal operation: they are a standby supply."]
  ];
  const GR=K.grouper(parts),group=(id,s)=>GR.group(id,s);
  const GROUND={x0:-40,x1:550,y0:-300,y1:125};
  const RB={x0:0,x1:165,y0:-225,y1:-40,h:112};       // reactor building, cut open
  const TH={x0:178,x1:400,y0:-225,y1:-40,h:92};      // turbine hall, cut open
  const RC={x:80,y:-145};                              // reactor axis
  const SGY=[-185,-145,-105];
  const ZC=44,SETS=[-170,-100];                        // turbine shaft height and set axes (y)
  const iso=(x,y,z,w,d,h,c)=>prism(x,y,z,w,d,h,c);
  const shell=(b,left=true)=>K.shell(b,{left}),frame=(b,open=false)=>K.frame(b,{open});
  function sg(left,yk,animated){
    const xf=left?8:154,xn=left?54:108,a=Math.min(xf,xn),b=Math.max(xf,xn),sgn=left?1:-1;
    const dy=yk-RC.y,nz=[RC.x-sgn*14,RC.y+.35*dy,32],px=left?60:100,py=yk+15;
    let s=cyl("x",a,b,yk,20,9,9,U(G.g))+bands("x",[a+10,a+22,a+34],yk,20,9.4);
    s+=cyl("z",4,27,xn,yk,2.6,2.6,U(G.m))+cyl("z",4,27,xf,yk,2.6,2.6,U(G.m));
    s+=path3([nz,[px,yk,32],[xn,yk,32],[xn,yk,27]],HOT,3)+(animated?M().flow([nz,[px,yk,32],[xn,yk,32],[xn,yk,27]],"primaryHot",1.9):"");                          // hot leg: reactor -> steam generator
    s+=path3([[xf,yk,20],[xf,py,20],[px,py,20],[px,py,16],[RC.x-sgn*14,RC.y+.35*dy+7,16]],COLD,3)+(animated?M().flow([[xf,yk,20],[xf,py,20],[px,py,20],[px,py,16],[RC.x-sgn*14,RC.y+.35*dy+7,16]],"primaryCold",1.9):""); // cold leg: steam generator -> pump -> reactor
    s+=cyl("z",0,18,px,py,4.6,4.6,U(G.m))+cyl("z",18,30,px,py,3.6,3.6,U(G.g));
    return s;
  }
  function reactor(){
    const {x,y}=RC;
    let s=cyl("z",0,40,x,y,14,14,U(G.m))+bands("z",[8,20,32],x,y,14.3)+cyl("z",40,44,x,y,15.6,15.6,U(G.g))+cyl("z",44,52,x,y,11,11,U(G.m))+cyl("z",52,56,x,y,8,8,U(G.g));
    const dts=[[0,0]];for(let i=0;i<6;i++)dts.push([5.4*Math.cos(i*Math.PI/3),5.4*Math.sin(i*Math.PI/3)]);
    dts.sort((a,b)=>(a[0]+a[1])-(b[0]+b[1]));
    dts.forEach(([dx,dy])=>{s+=cyl("z",56,76,x+dx,y+dy,1.8,1.8,U(G.w))+cyl("z",76,82,x+dx,y+dy,2.4,2.4,U(G.g));});
    return s;
  }
  function pressuriser(){
    const x=80,y=-96;
    return cyl("z",0,46,x,y,6.5,6.5,U(G.m))+bands("z",[10,24,38],x,y,6.8)+cyl("z",46,52,x,y,4.8,4.8,U(G.m))+cyl("z",52,54,x,y,2.6,2.6,U(G.g))
      +path3([[x,y,20],[62,-105,32]],HOT,2.6)+path3([[x,y,54],[x,y,66],[102,y,66],[102,-228,66]],"#8a9aa3",2.2,"5 3");
  }
  function pool(){
    let s=iso(8,-80,0,50,32,16,CONC);
    for(let i=0;i<5;i++)for(let j=0;j<3;j++)s+=iso(12+i*9,-76+j*9,16,7,7,3,["#9fb0b8","#5d717b","#7a8d97"]);
    s+=poly([P(10,-78,18),P(56,-78,18),P(56,-50,18),P(10,-50,18)],"#7fb5c9","#4d8296",.7,' fill-opacity=".55"');
    return s;
  }
  function crane(){
    let s=iso(1,-224,98,4,184,4,STEEL)+iso(1,-153,102,164,11,6,STEEL)+iso(160,-156,96,7,17,8,STEEL);
    s+=iso(66,-155,108,28,17,9,["#c3b17a","#8a7b4b","#a69660"])+path3([[80,-147,108],[80,-147,86]],"#46565f",1.6)+iso(77,-150,82,6,6,4,["#9fb0b8","#5d717b","#7a8d97"]);
    return s;
  }
  function tower(){
    let s=iso(100,-292,0,50,62,145,CONC);
    [28,54,80,106,132].forEach((z,i)=>{s+=line([P(150,-292,z),P(150,-230,z)],i<2?"#5f95aa":"#6b7e87",1.1);});
    for(let i=0;i<5;i++)s+=poly([P(150,-286+i*11,12),P(150,-280+i*11,12),P(150,-280+i*11,22),P(150,-286+i*11,22)],"#a4b5bb","#6b7e87",.5);
    return s;
  }
  function steam(animated){
    let s="";
    SGY.forEach(y=>{s+=path3([[31,y,29],[31,y,60]],STEAM,2.4)+path3([[131,y,29],[131,y,60]],STEAM,2.4);});
    s+=path3([[31,-105,60],[31,-205,60],[190,-205,60],[202,-205,60]],STEAM,3.4)+path3([[131,-105,60],[131,-205,60]],STEAM,3.4);
    s+=path3([[202,-205,60],[202,SETS[1],60],[202,SETS[1],ZC+12]],STEAM,3)+path3([[202,SETS[0],60],[202,SETS[0],ZC+12]],STEAM,3);
    if(animated){
      SGY.forEach(y=>{s+=M().flow([[31,y,29],[31,y,60]],"steam")+M().flow([[131,y,29],[131,y,60]],"steam");});
      s+=M().flow([[31,-105,60],[31,-205,60],[190,-205,60],[202,-205,60]],"steam",2)
        +M().flow([[131,-105,60],[131,-205,60]],"steam",2);
      SETS.forEach(y=>{s+=M().flow([[202,-205,60],[202,y,60],[202,y,ZC+12]],"steam",2);});
    }
    return s;
  }
  function set(yc,animated){
    let g=cyl("x",216,296,yc,14,13,13,U(G.b))+bands("x",[236,256,276],yc,14,13.4,"#3c6275")
      +iso(211,yc-9,5,5,18,18,["#c7d5db","#6b7f89","#8b9da5"])+iso(295,yc-9,5,5,18,18,["#c7d5db","#6b7f89","#8b9da5"]);
    const cond=g;
    g=cyl("x",186,238,yc-24,34,6.5,6.5,U(G.m))+bands("x",[200,212,224],yc-24,34,6.9);   // separator-reheater
    g+=path3([[200,yc,58],[200,yc-24,58],[200,yc-24,41]],STEAM,2.4)+path3([[236,yc-24,41],[236,yc-24,64],[235,yc,64],[235,yc,ZC+17]],"#c98a5c",2.4)+path3([[236,yc-24,64],[275,yc-24,64],[275,yc,64],[275,yc,ZC+17]],"#c98a5c",2.4);
    g+=(animated?M().cutRotorX(190,212,yc,ZC,10,[193,200,209]):cyl("x",190,212,yc,ZC,10,10,U(G.m))+bands("x",[196,204],yc,ZC,10.3))+cyl("x",212,218,yc,ZC,4,4,U(G.w))
      +(animated?M().cutRotorX(218,252,yc,ZC,16,[221,231,241,250]):cyl("x",218,252,yc,ZC,16,16,U(G.m))+bands("x",[226,235,244],yc,ZC,16.3))+cyl("x",252,258,yc,ZC,4,4,U(G.w))
      +(animated?M().cutRotorX(258,292,yc,ZC,16,[261,271,281,290]):cyl("x",258,292,yc,ZC,16,16,U(G.m))+bands("x",[266,275,284],yc,ZC,16.3))+cyl("x",292,298,yc,ZC,4,4,U(G.w))
      +cyl("x",298,352,yc,ZC,18,18,U(G.g))+bands("x",[310,322,334,344],yc,ZC,18.4)+cyl("x",352,366,yc,ZC,9,9,U(G.h))+bands("x",[359],yc,ZC,9.4,"#6a4129")
      +iso(322,yc-7,ZC+17,14,14,8,["#cbd7dc","#6c808a","#8a9ca4"]);
    if(animated){
      g+=M().flow([[200,yc,58],[200,yc-24,58],[200,yc-24,41]],"steam",1.5)
        +M().flow([[236,yc-24,41],[236,yc-24,64],[235,yc,64],[235,yc,ZC+17]],"steam",1.5)
        +M().flow([[236,yc-24,64],[275,yc-24,64],[275,yc,64],[275,yc,ZC+17]],"steam",1.5);
    }
    return [cond,g];
  }
  function transformer(yc,animated){
    const x=418,y=yc-18;
    let s=path3([[340,yc,ZC+19],[340,yc,ZC+30],[426,yc,ZC+30],[426,yc,36]],"#566a74",4.2)
      +iso(x,y,0,34,36,30,["#b4c6cc","#617c85","#819ba2"]);
    for(let i=0;i<5;i++)s+=iso(x+34,y+4+i*6.4,5,7,3.2,22,["#a2b6bc","#536d77","#779098"]);
    s+=cyl("y",y+3,y+33,x+12,38,3.6,3.6,U(G.m));
    [-9,0,9].forEach(o=>{s+=line([P(x+22,yc+o,30),P(x+22,yc+o,44)],"#4b5f69",3)+poly(ring("z",44,x+22,yc+o,2.6),"#c18a56","#7d5430",.6);});
    if(animated)s+=M().flow([[340,yc,ZC+19],[340,yc,ZC+30],[426,yc,ZC+30],[426,yc,36]],"energy",2.4);
    return s;
  }
  function diesel(){
    let s=iso(20,45,0,78,40,28,["#cbd7dc","#6e828b","#8d9fa7"]);
    for(let i=0;i<7;i++)s+=line([P(24+i*10,85,6),P(24+i*10,85,20)],"#566a74",1.1);
    s+=iso(30,85,0,18,3,16,["#586d77","#43555d","#4d606a"]);
    s+=cyl("z",28,48,38,60,3.4,3.4,U(G.m))+cyl("z",28,48,60,60,3.4,3.4,U(G.m));
    s+=cyl("y",52,76,108,6,6,6,U(G.c))+cyl("y",52,76,124,6,6,6,U(G.c));
    return s;
  }
  function viewBox(){
    return boxOf([P(GROUND.x0,GROUND.y0),P(GROUND.x1,GROUND.y0),P(GROUND.x1,GROUND.y1),P(GROUND.x0,GROUND.y1),P(125,-292,150)]);
  }
  function scene(animated=false){
    GR.reset();
    let s=defs+iso(GROUND.x0,GROUND.y0,-4,GROUND.x1-GROUND.x0,GROUND.y1-GROUND.y0,4,(animated?["#aab8b6","#70827f","#8d9f9b"]:["#d0d8d1","#8a9890","#a4b1a8"]));
    // river with its bank, then buried circulating-water pipes
    s+=poly([P(486,GROUND.y0,.2),P(GROUND.x1,GROUND.y0,.2),P(GROUND.x1,GROUND.y1,.2),P(486,GROUND.y1,.2)],"#9ac3d4","#6c99ad",.8);
    for(let i=0;i<10;i++){const y=-280+i*37;s+=line([P(500,y,.4),P(512,y+7,.4),P(524,y,.4),P(536,y+7,.4)],"#cfe5ee",.9);}
    s+=group("8",path3([[216,SETS[0],.3],[216,-20,.3],[478,-20,.3]],WATER,2.6,"6 3")+path3([[302,SETS[0],.3],[302,-8,.3],[478,-8,.3]],WATER,2.6,"6 3")
      +path3([[216,SETS[1],.3],[216,-20,.3]],WATER,2.6,"6 3")+path3([[302,SETS[1],.3],[302,-8,.3]],WATER,2.6,"6 3"));
    if(animated){
      // Illustrative cold intake and warmed discharge, without implying actual flow rates.
      s+=M().flow([[478,-20,.3],[216,-20,.3],[216,SETS[0],.3]],"water",1.7)
        +M().flow([[302,SETS[0],.3],[302,-8,.3],[478,-8,.3]],"water",1.7)
        +M().flow([[216,-20,.3],[216,SETS[1],.3]],"water",1.7)
        +M().flow([[302,SETS[1],.3],[302,-8,.3]],"water",1.7);
    }
    // reactor building
    s+=group("4",tower()+shell(RB));
    SGY.forEach(y=>{s+=group("2",sg(true,y,animated));});
    s+=group("1",reactor());
    SGY.forEach(y=>{s+=group("2",sg(false,y,animated));});
    s+=group("3",pressuriser())+group("5",pool())+group("6",steam(animated))+group("5",crane())+group("4",frame(RB));
    // turbine hall
    s+=group("7",shell(TH,false));
    const sets=SETS.map(y=>set(y,animated));
    sets.forEach(([cond,mach])=>{s+=group("8",cond)+group("7",mach);});
    s+=group("7",frame(TH,true));
    s+=group("8",iso(470,-28,0,16,28,16,["#c7d5db","#6b7f89","#8b9da5"])+path3([[478,-20,10],[490,-20,10]],WATER,2.6)+path3([[478,-8,10],[490,-8,10]],WATER,2.6)+iso(473,-24,16,10,8,6,["#d9e2e6","#7d909a","#9aabb2"]));
    if(animated)s+=M().flow([[490,-20,10],[478,-20,10]],"water")+M().flow([[478,-8,10],[490,-8,10]],"water");
    SETS.forEach(y=>{s+=group("9",transformer(y,animated));});
    s+=group("10",diesel());
    [["1",RC.x,RC.y,92],["2",131,-185,34],["3",80,-96,66],["4",125,-262,152],["5",33,-63,30],["6",131,-205,66],["7",330,-170,70],["8",478,-20,36],["9",437,-170,50],["10",59,65,44]].forEach(a=>{s+=mark(a[0],...a.slice(1));});
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-pwr",title:["Nyomottvizes atomerőmű (VVER-440 típus) – térbeli berendezésnézet","Pressurised-water nuclear plant (VVER-440 type) – spatial equipment view"],parts,scene:()=>scene(!!options.animated),viewBox,narrowBox:"250 -90 740 480",narrowMin:650,minWidth:660,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos berendezésnézet, egy VVER-440 típusú blokk egyszerűsített elrendezése. Nem konkrét blokk, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual equipment view, not to scale, simplified arrangement of a VVER-440 type unit. Not a specific unit, not operational data and not a switching instruction."]});
  }
  root.GFIsoPWR={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoPWR;
})(typeof window!=="undefined"?window:globalThis);

/* Conceptual axonometric combined-cycle plant (single-shaft): editable SVG, no live telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,line,path3,prism,ring,cyl,bands,G,U,defs,mark,poly,boxOf,mountScene}=K;
  const YC=70,ZC=34;                 // shaft line
  const GAS="#c9a23a",STEAM="#c4694a",WATER="#4f86a0",HV="#ba7540";
  const parts=[
    ["1","Légbeszívó- és szűrőház","Air intake and filter house","A gázturbina a környezeti levegőt szívja be. A szűrők megfogják a port és a szennyeződést, mert a lerakódás rontja a kompresszor hatásfokát.","The gas turbine draws in ambient air. Filters remove dust and contaminants because fouling lowers compressor efficiency."],
    ["2","Gázturbina","Gas turbine","A kompresszor a levegőt a környezeti nyomás sokszorosára sűríti, az égőtérben a földgáz elég, a forró gáz a turbinában kitágulva forgatja a tengelyt. A turbina munkájának nagy részét a kompresszor hajtása viszi el.","The compressor raises air pressure many times above ambient, natural gas burns in the combustor, and the hot gas expands in the turbine and turns the shaft. A large part of the turbine work drives the compressor."],
    ["3","Generátor és tengelykapcsoló","Generator and clutch","Egytengelyes elrendezésben a gázturbina, a generátor és a gőzturbina közös tengelyen van. A generátor a forgó mechanikai teljesítményt villamos energiává alakítja. Az önműködő (SSS) tengelykapcsoló teszi lehetővé, hogy a gázturbina a gőzturbina nélkül is elinduljon.","In a single-shaft arrangement the gas turbine, generator and steam turbine share one shaft. The generator converts mechanical shaft power into electrical energy. A self-synchronising (SSS) clutch lets the gas turbine start without the steam turbine."],
    ["4","Gőzturbina (nagy-, közepes- és kisnyomású rész)","Steam turbine (HP, IP and LP sections)","A hőhasznosító kazán gőze a nagy-, majd a közepes és a kisnyomású részben tágul, és ugyanazt a tengelyt hajtja. A kisnyomású rész kipufogó gőze a kondenzátorba jut.","Steam from the HRSG expands through the high-, intermediate- and low-pressure sections and drives the same shaft. Exhaust steam from the low-pressure section goes to the condenser."],
    ["5","Hőhasznosító kazán (HRSG) és kémény","Heat recovery steam generator (HRSG) and stack","A gázturbina kipufogógáza csőkötegeken áramlik át: túlhevítő, elgőzölögtető (dobbal) és tápvíz-előmelegítő. Gyakran három nyomásszinten termel gőzt. A lehűlt füstgáz a kéményen távozik.","Exhaust gas from the gas turbine flows across tube banks: superheater, evaporator (with drum) and economiser. Steam is often produced at three pressure levels. The cooled flue gas leaves through the stack."],
    ["6","Kondenzátor és hűtőrendszer","Condenser and cooling system","A kisnyomású rész kipufogó gőze vákuum alatt lecsapódik. A hő a hűtőrendszerbe kerül, ami a telephelytől függően hűtőtorony, léghűtés vagy folyóvizes hűtés lehet.","Exhaust steam from the low-pressure section condenses under vacuum. The heat goes to the cooling system, which, depending on the site, can be a cooling tower, air cooling or once-through river cooling."],
    ["7","Blokktranszformátor","Generator step-up transformer","A generátor feszültségét a hálózat feszültségére emeli. A generátor és a transzformátor között fázisonként szigetelt sín vagy kábel van. A rajz nem ad feszültség- vagy teljesítményadatot.","Raises the generator voltage to the grid voltage. Isolated-phase bus or cable connects generator and transformer. The drawing gives no voltage or power values."],
    ["8","Kondenzátum- és tápvízszivattyúk","Condensate and feedwater pumps","A kondenzátumszivattyú a lecsapódott vizet visszaviszi a kazán felé, a tápvízszivattyú a kazán nyomására emeli. Így zárul a víz–gőz kör.","The condensate pump returns condensed water towards the boiler and the feedwater pump raises it to boiler pressure. This closes the water–steam cycle."],
    ["9","Gázfogadó állomás","Gas receiving station","A földgázvezetékből érkező gázt szűrik, mérik, és a gázturbina igényelt nyomására szabályozzák.","Natural gas from the pipeline is filtered, metered and regulated to the pressure the gas turbine requires."]
  ];
  const GR=K.grouper(parts),group=(id,s)=>GR.group(id,s);
  const GROUND={x0:-95,x1:525,y0:-312,y1:208};
  function viewBox(){
    return boxOf([P(GROUND.x0,GROUND.y0),P(GROUND.x1,GROUND.y0),P(GROUND.x1,GROUND.y1),P(GROUND.x0,GROUND.y1),P(187,-285,175)]);
  }
  function scene(){
    GR.reset();
    let s=defs+prism(GROUND.x0,GROUND.y0,-4,GROUND.x1-GROUND.x0,GROUND.y1-GROUND.y0,4,["#d0d8d1","#8a9890","#a4b1a8"]);
    // buried pipes first, so the machinery covers them
    s+=path3([[85,190,.3],[85,100,.3]],GAS,2.6)+path3([[395,140,.3],[410,140,.3],[410,-120,.3],[215,-120,.3]],WATER,2.4,"6 3");
    // HRSG, stack and drums
    let g=cyl("z",64,172,187,-272,12,10.5,U(G.w))+bands("z",[90,120,150],187,-272,12);
    const hr=prism(150,-290,0,75,220,64,["#c8d4d9","#6f838d","#93a5ad"]);
    // tube banks seen through a window on the long side: superheater, evaporator, economiser
    const win=(y0,y1,col)=>poly([P(225,y0,8),P(225,y1,8),P(225,y1,52),P(225,y0,52)],col,"#5b6f79",.6);
    let tubes=win(-150,-90,"#d69a6c")+win(-210,-150,"#cfae78")+win(-270,-210,"#7fb0c4");
    for(let y=-268;y<-90;y+=6)tubes+=line([P(225,y,9),P(225,y,51)],"rgba(60,70,76,.35)",.6);
    const drums=cyl("y",-245,-115,170,76,7,7,U(G.m))+cyl("y",-245,-115,205,78,9,9,U(G.m))+path3([[170,-190,83],[170,-190,90]],"#58707a",2.5);
    // exhaust duct from the gas turbine to the HRSG inlet
    const duct=prism(140,-72,10,28,142,46,["#d3dde1","#7a8d96","#9bacb3"]);
    s+=group("5",g+hr+tubes+drums+duct);
    // air intake
    g=prism(-75,40,6,38,60,56,["#cbd7dc","#6e828b","#8d9fa7"]);
    for(let i=0;i<8;i++)g+=line([P(-37,44+i*7,12),P(-37,44+i*7,56)],"#566a74",1.1);
    g+=prism(-37,54,14,16,32,34,["#d5dfe3","#7a8d96","#9aabb2"]);
    s+=group("1",g);
    // gas turbine: compressor, combustor, turbine, exhaust casing
    g=cyl("x",-21,68,YC,ZC,21,15,U(G.m))+bands("x",[-4,14,32,50],YC,ZC,19)
     +cyl("x",68,98,YC,ZC,19,19,U(G.h))+bands("x",[78,88],YC,ZC,19.5,"#6a4129")
     +cyl("x",98,142,YC,ZC,19,24,U(G.m))+bands("x",[110,124],YC,ZC,22)
     +cyl("x",142,162,YC,ZC,24,24,U(G.w));
    s+=group("2",g);
    // gas receiving station in front of the compressor, with the fuel riser into the combustor
    g=prism(52,150,0,48,38,6,["#d2d7d2","#8b9691","#aab4ae"])+prism(58,156,6,18,18,20,["#cfdbe0","#788b93","#97a8af"])+cyl("y",158,184,86,16,5,5,U(G.h))
     +path3([[85,158,.3],[85,100,.3],[85,96,10],[85,91,17]],GAS,2.6);
    s+=group("9",g);
    // generator and SSS clutch (terminal box on the transformer side)
    g=cyl("x",172,250,YC,ZC,26,26,U(G.g))+bands("x",[184,200,216,232],YC,ZC,26.4)
     +prism(196,92,22,22,14,14,["#cbd7dc","#6c808a","#8a9ca4"])+cyl("x",250,262,YC,ZC,15,15,U(G.h))+bands("x",[256],YC,ZC,15.4,"#6a4129");
    s+=group("3",g);
    // steam turbine: HP, IP, LP casings and steam admission pipes from the HRSG
    g=cyl("x",266,290,YC,ZC,12,12,U(G.m))+bands("x",[274,282],YC,ZC,12.4)
     +cyl("x",296,326,YC,ZC,15,15,U(G.m))+bands("x",[306,316],YC,ZC,15.4)
     +cyl("x",332,392,YC,ZC,17,25,U(G.m))+bands("x",[346,360,374],YC,ZC,23)
     +prism(346,86,8,22,34,14,["#cfdadf","#74878f","#93a5ad"])
     +path3([[200,-150,78],[278,-150,78],[278,YC-8,78],[278,YC-8,ZC+12]],STEAM,2.6)
     +path3([[215,-140,70],[311,-140,70],[311,YC-8,70],[311,YC-8,ZC+15]],"#c98a5c",2.4);
    s+=group("4",g);
    // condenser, cooling cell and the circulating-water pipes
    g=cyl("x",330,400,138,22,18,18,U(G.b))+bands("x",[345,360,375,390],138,22,18.4,"#3c6275")
     +path3([[400,138,22],[440,138,22],[440,128,22]],WATER,2.6)+path3([[400,146,10],[455,146,10],[455,135,10]],WATER,2.6)
     +prism(440,100,0,70,70,34,["#c7d5db","#6b7f89","#8b9da5"]);
    for(let i=0;i<5;i++)g+=line([P(510,106+i*12,6),P(510,106+i*12,30)],"#566a74",1);
    g+=cyl("z",34,42,475,135,25,25,U(G.m));
    for(let a=0;a<3;a++){const th=a*2.094+.4,c=P(475,135,42);g+=line([c,[c[0]+20*Math.cos(th),c[1]+8*Math.sin(th)]],"#3f525c",2.2);}
    s+=group("6",g);
    // generator step-up transformer with radiators, conservator, bushings and bus connection
    g=path3([[205,94,30],[205,150,30]],"#566a74",3.4)+path3([[212,94,30],[212,150,30]],"#566a74",3.4)+path3([[219,94,30],[219,150,30]],"#566a74",3.4)
     +prism(188,150,0,62,46,38,["#b4c6cc","#617c85","#819ba2"]);
    for(let i=0;i<9;i++)g+=prism(191+i*6.6,196,6,3.2,9,30,["#a2b6bc","#536d77","#779098"]);
    g+=cyl("x",192,246,156,50,5,5,U(G.m));
    [205,212,219].forEach(x=>{g+=line([P(x,150,38),P(x,150,50)],"#4b5f69",3)+poly(ring("z",50,x,150,2.6),"#c18a56","#7d5430",.6);});
    [200,215,230].forEach(x=>{g+=line([P(x,180,38),P(x,180,52)],"#4b5f69",3)+poly(ring("z",52,x,180,2.6),"#d1dce0","#52656f",.6);});
    s+=group("7",g);
    // feedwater and condensate pump skid
    g=prism(402,0,0,26,34,6,["#d2d7d2","#8b9691","#aab4ae"])+cyl("x",406,424,16,13,6,6,U(G.b))+cyl("x",406,424,28,13,6,6,U(G.b))
     +prism(428,10,6,10,26,12,["#c2d1d6","#6d818a","#8c9ea6"])+path3([[410,-120,.3],[410,0,.3]],WATER,2.4,"6 3");
    s+=group("8",g);
    [[1,-52,60,68],[2,76,70,52],[3,210,60,62],[4,328,40,52],[5,187,-150,90],[6,360,120,46],[7,215,165,56],[8,415,-6,34],[9,70,170,38]].forEach(a=>{s+=mark(String(a[0]),...a.slice(1));});
    return s;
  }
  function mount(host, options={}){
    mountScene(host,{cls:"gfiso-ccgt",title:["Kombinált ciklusú erőmű – térbeli berendezésnézet","Combined-cycle plant – spatial equipment view"],parts,scene,viewBox,narrowBox:"150 -75 720 548",narrowMin:600,minWidth:620,defaultId:options.defaultId||"2",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos berendezésnézet, általános egytengelyes elrendezés. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual equipment view, not to scale, generic single-shaft arrangement. Not a specific plant, not operational data and not a switching instruction."]});
  }
  root.GFIsoCCGT={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCCGT;
})(typeof window!=="undefined"?window:globalThis);

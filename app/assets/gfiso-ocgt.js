/* EuroPhase – nyílt ciklusú gázturbina térhatású rajza két géptípussal (E21a): ipari gép egy tengellyel, illetve repülőgép-hajtóműből készült gép külön munkaturbinával.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of an industrial and an aircraft-derived open-cycle gas turbine; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const INTAKE=["1","Levegőszűrő és szívócsatorna","Air filter and intake duct","A gép rengeteg levegőt szív be. A szűrőház megfogja a port, mert a lerakódás rontaná a kompresszor hatásfokát.","The machine draws in a great deal of air. The filter house catches the dust, because deposits would lower the efficiency of the compressor."];
  const FUEL=["6","Tüzelőellátás: földgáz és gázolaj","Fuel supply: natural gas and diesel oil","A földgáz vezetéken érkezik. Sok gép gázolajjal is működik, a tartály gázhiány idején is elég az induláshoz.","Natural gas arrives by pipeline. Many machines also run on diesel oil, and the tank allows a start even when gas is short."];
  const TRAFO=["7","Transzformátor és hálózat","Transformer and grid","A transzformátor nagyobb feszültségre emeli a generátor villamos energiáját, és a hálózathoz csatlakoztatja.","The transformer raises the voltage of the electricity from the generator and connects it to the grid."];
  const parts=[INTAKE,
    ["2","Gázturbina egy tengelyen","Gas turbine on a single shaft","A kompresszor összesűríti a levegőt, az égőtérben elég a tüzelő, a forró gáz pedig a turbina lapátjain kitágul. A turbina hajtja a kompresszort is.","The compressor squeezes the air, the fuel burns in the combustor, and the hot gas expands on the blades of the turbine. The turbine also drives the compressor."],
    ["3","Kipufogó és kémény","Exhaust and stack","A gáz még nagyon forró, amikor a kéményen távozik. Nyílt ciklusban a hőjét semmi sem használja fel. A hangtompító a zajt csökkenti.","The gas is still very hot when it leaves through the stack. In an open cycle nothing uses its heat. The silencer reduces the noise."],
    ["4","Generátor","Generator","Ugyanazon a tengelyen ül, mint a gázturbina. Induláskor motorként forgatja meg a gépet, utána termel.","It sits on the same shaft as the gas turbine. During the start it turns the machine as a motor, then it generates."],
    ["5","Indító frekvenciaváltó","Starting frequency converter","A hálózat villamos energiájából egyre gyorsabb forgást ad a generátornak, amíg a gázturbina magától is gyorsulni tud.","From the electricity of the grid it makes the generator turn faster and faster, until the gas turbine can speed up by itself."],FUEL,TRAFO];
  const partsAero=[INTAKE,
    ["2","Hajtómű: a gép magja","Aircraft engine: the core of the machine","Repülőgép-hajtóműből készült, könnyű rész. A kompresszort a saját, első turbinája forgatja.","A light part made from an aircraft engine. Its own first turbine drives the compressor."],
    ["3","Munkaturbina és kémény","Power turbine and stack","A hajtóműből kiáramló gáz a külön tengelyen futó munkaturbinát hajtja, azután fölfelé, a kéményen távozik. A két tengely között nincs kapcsolat.","The gas leaving the engine drives the power turbine on a separate shaft and then goes up the stack. The two shafts are not connected."],
    ["4","Generátor","Generator","A munkaturbina forgatja. Induláskor még áll, csak a kiáramló gáz lendíti meg.","The power turbine turns it. At the start it is at rest, until the gas flowing out sets it in motion."],
    ["5","Indítómotor","Starter motor","Csak a hajtómű könnyű magját kell megforgatnia, ezért kicsi, és a gép gyorsan indul.","It only has to turn the light core of the engine, so it is small and the machine starts fast."],FUEL,TRAFO,
    ["8","További egyforma gépek","More identical machines","Egy ilyen gép kicsi, ezért többet állítanak egymás mellé. Mindig annyi jár, amennyi kell.","One such machine is small, so several are placed side by side. Only as many run as are needed."]];
  const SETS={frame:parts,aero:partsAero};
  const X0=-190,X1=196,D=176,ZB=-10,CY=-84,CZ=28;
  function viewBox(){return boxOf([P(X0,-D,70),P(X1,-D,60),P(X1,0,ZB),P(X0,0,ZB),P(132,-100,126),P(-96,-150,104)],4);}
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,58)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,58)],"#5f737d",1.8)+line([P(x-13,y,49),P(x+13,y,49)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x+o,y,49),P(x+o,y,44)],"#d9e2e6",2.4)).join("");
  const DUCT=Q.C.duct;
  // szűrőház lábakon: a homlokán szűrőkazetták
  function house(x,y,z,w,d,h){let s="";for(const [a,b] of [[2,2],[w-5,2],[2,d-5],[w-5,d-5]])s+=prism(x+a,y+b,0,3,3,z,DUCT);s+=prism(x,y,z,w,d,h,["#d5e0e4","#7a8d96","#9bb0b8"]);
    for(let i=1;i<Math.round(w/8);i++)s+=line([P(x+i*8,y+d+.2,z+3),P(x+i*8,y+d+.2,z+h-3)],"#5b6f79",1.1);for(const q of [.35,.68])s+=line([P(x+2,y+d+.2,z+h*q),P(x+w-2,y+d+.2,z+h*q)],"#5b6f79",.8);return s;}
  const silencer=(x,y,w,d,z0,z1)=>[1,2,3].map(i=>line([P(x+w*i/4,y+d+.2,z0),P(x+w*i/4,y+d+.2,z1)],"#5b6f79",1.1)).join("")+line([P(x,y+d+.2,z0),P(x+w,y+d+.2,z0)],"#5b6f79",1)+line([P(x,y+d+.2,z1),P(x+w,y+d+.2,z1)],"#5b6f79",1);
  // égőtér: középső ház, körülötte égőcsövek; mozgó nézetben láng
  function burner(t0,t1,r,on){let s=cyl("x",t0,t1,CY,CZ,r,r,U(G.h));const n=5;for(let i=0;i<n;i++){const a=-.35+i*.62,u=CY+(r+1)*Math.cos(a),v=CZ+(r+1)*Math.sin(a);s+=cyl("x",t0+2,t1-2,u,v,3.6,3.6,U(G.m));}
    return s+bands("x",[t0,t1],CY,CZ,r+1.6,"#6a4129",1.4)+(on?Q.flame((t0+t1)/2,CY+r+4,CZ-1,.62):"");}
  const supply=(x,y,to)=>{const gas=[[x+66,-6,5],[to[0],-6,5],[to[0],to[1],5],[to[0],to[1],to[2]]],oil=[[x+14,y+4,5],[x+22,y+4,5],[x+22,-6,5]];return [prism(x-17,y-17,0,34,34,2.5,Q.C.skid)+cyl("z",2.5,26,x,y,14,14,U(G.c))+cyl("z",26,30,x,y,14,5,U(G.c))+bands("z",[9,17],x,y,14.3,"#8a857a",1)+path3(oil,"#5f737d",4)+path3(oil,"#8a6a3a",2.6)+path3(gas,"#5f737d",4.6)+Q.pipe({pts:gas,medium:"gas",w:3.2})+prism(x+36,-13,0,16,13,12,["#cfdbe0","#788b93","#97a8af"]),gas];};
  const power=(x,y)=>Q.transformer({x,y,z:0,w:20,d:19,h:19,fins:{n:3,off:1.5,pitch:5.6,lift:3,len:4.5,t:2.4,h:12},conservator:{from:2,to:16,at:5,up:6,r:3},bushings:{x:13,y:[4,9.5,15],h:7,w:2,r:1.5,sw:.5}});
  function scene(animated=false,o={}){
    const set=SETS[o.set]?o.set:"frame",aero=set==="aero",GR=K.grouper(SETS[set]),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"";
    let s=defs+prism(X0,-D,ZB,X1-X0,D,-ZB,["#c9d0bf","#8f9984","#9fa893"]);
    if(!aero){
      const TR=[-176,-96],PY=[-160,-146],cab=[[-134,CY+14,30],[-150,CY+14,30],[-150,CY+14,12]];
      s+=g("7",pylon(...PY)+path3(cab,"#ba7540",2)+power(...TR)+[-13,0,13].map((d,i)=>path3([[TR[0]+13,TR[1]+[4,9.5,15][i],26],[PY[0]+d,PY[1],44]],"#ba7540",1.2)).join(""))+flow([[TR[0]+13,TR[1]+9.5,26],[PY[0],PY[1],44]],"energy",1.4);
      s+=g("1",house(-128,-160,52,78,40,42));
      s+=g("3",prism(116,-106,0,40,44,118,DUCT)+silencer(116,-106,40,44,70,104)+poly([P(120,-102,118.2),P(152,-102,118.2),P(152,-66,118.2),P(120,-66,118.2)],"#33454e","#263d4c",.6));
      s+=g("2",prism(-46,CY-16,0,150,32,8,["#dcd9d0","#8f8d85","#b1aea5"]));
      s+=g("4",prism(-140,CY-18,0,66,36,10,["#dcd9d0","#8f8d85","#b1aea5"])+Q.generator({axis:"x",t0:-134,t1:-82,c1:CY,c2:CZ,r:18,bands:[-126,-114,-102,-90],collars:[{len:6,r:7}],box:{t:14,u:-8,v:16,len:18,w:16,h:7}}));
      s+=g("1",prism(-74,-122,52,20,20,18,DUCT)+prism(-72,CY-18,8,18,38,44,DUCT)+poly([P(-72,-104,70),P(-54,-104,70),P(-54,CY+20,52),P(-72,CY+20,52)],"#d3dde1","#5b6f79",.8)+line([P(-53.9,CY-16,30),P(-53.9,CY+18,30)],"#5b6f79",1));
      s+=g("2",cyl("x",-54,-6,CY,CZ,19,13,U(G.m))+bands("x",[-44,-34,-24,-14],CY,CZ,18,"#4b6471",1.1)+burner(-6,22,13,animated)+Q.turbine({t0:22,t1:66,c1:CY,c2:CZ,r0:12,r1:20,cut:true,hot:true,stages:[28,37,47,58]}));
      s+=g("3",cyl("x",66,100,CY,CZ,21,25,U(G.w))+bands("x",[74,86],CY,CZ,24,"#7a8d96",1)+prism(100,-110,3,17,52,52,DUCT));
      const [fs,gas]=supply(42,-26,[8,CY+18,CZ-8]);s+=g("6",fs);
      const sup=[[-112,-30,14],[-112,CY+20,14],[-112,CY+16,20]],net=[[-164,CY+8,6],[-164,-22,6],[-134,-22,6]];
      s+=g("5",path3(net,"#ba7540",2)+prism(-134,-38,0,44,18,22,["#cbd7dc","#5b8193","#7aa0b2"])+[-120,-105].map(x=>line([P(x,-19.8,1),P(x,-19.8,21)],"#3e6c80",1)).join("")+[-130,-116,-101].map(x=>[15,17.5].map(z=>line([P(x+2,-19.7,z),P(x+9,-19.7,z)],"#d9e8ee",.9)).join("")).join("")+path3([[-112,-38,16],[-112,CY+19,16]],"#ba7540",2));
      s+=flow([[-90,-116,72],[-62,-114,72],[-62,CY,56],[-62,CY,34]],"air",2)+flow([[-50,CY+14,CZ+8],[-8,CY+10,CZ+6]],"air",1.8)+flow([[24,CY+8,CZ+4],[64,CY+14,CZ+6]],"hot",1.8)+flow([[72,CY+20,CZ],[116,CY+22,CZ],[136,CY+23,CZ],[136,CY+23,112]],"flue",2.2)+flow(gas,"gas",1.4)+flow(cab,"energy",1.6)+(animated&&o.start?flow(net,"energy",1.4)+flow(sup,"energy",1.4):"");
      for(const a of [["1",-90,-120,96],["2",44,CY+12,56],["3",136,-62,60],["4",-108,CY,54],["5",-112,-20,30],["6",42,-26,38],["7",TR[0]+10,TR[1]+10,38]])s+=mark(...a);
      return s;
    }
    // további gépek a háttérben: zárt gépházak kéménnyel és szűrővel
    const back=y=>prism(-70,y,0,124,20,24,["#d8dedb","#828e8a","#a5b1ac"])+[-50,-30,-10,10,30].map(x=>line([P(x,y+20.2,3),P(x,y+20.2,21)],"#6d7a76",.9)).join("")+prism(-64,y+1,24,34,18,20,["#d5e0e4","#7a8d96","#9bb0b8"])+[-56,-48,-40].map(x=>line([P(x,y+19.2,27),P(x,y+19.2,41)],"#5b6f79",.9)).join("")+prism(22,y+2,24,18,16,42,DUCT)+prism(62,y+1,0,34,18,20,["#b9d0da","#54707c","#7d9aa6"]);
    s+=g("8",back(-172)+back(-142));
    const TR=[152,-96],PY=[178,-140],cab=[[124,CY+15,22],[124,CY+18,8],[142,CY+18,8],[142,CY+2,8],[152,CY+2,8]];
    s+=g("7",pylon(...PY));
    s+=g("5",prism(-134,CY-12,0,34,24,17,Q.C.skid)+cyl("x",-132,-108,CY,CZ,7,7,U(G.b))+bands("x",[-125,-118],CY,CZ,7.3,"#3c6275",1)+cyl("x",-108,-82,CY,CZ,2.2,2.2,U(G.w)));
    s+=g("2",prism(-60,CY-15,0,74,30,12,["#dcd9d0","#8f8d85","#b1aea5"]));
    s+=g("1",prism(-82,CY-14,10,24,28,46,DUCT)+house(-104,CY-22,56,68,44,30));
    s+=g("2",cyl("x",-58,-22,CY,CZ,13,8.5,U(G.m))+bands("x",[-50,-42,-34,-27],CY,CZ,12.4,"#4b6471",1)+burner(-22,-4,8.5,animated)+Q.turbine({t0:-4,t1:14,c1:CY,c2:CZ,r0:8.5,r1:11,cut:true,hot:true,stages:[0,8]}));
    s+=g("3",prism(18,CY-15,0,60,30,10,["#dcd9d0","#8f8d85","#b1aea5"])+Q.turbine({t0:20,t1:46,c1:CY,c2:CZ,r0:11,r1:16,cut:true,hot:true,stages:[25,33,41]})+prism(48,CY-22,10,28,44,42,DUCT)+prism(50,CY-20,52,24,38,58,DUCT)+silencer(50,CY-20,24,38,66,98)+poly([P(53,CY-17,110.2),P(71,CY-17,110.2),P(71,CY+15,110.2),P(53,CY+15,110.2)],"#33454e","#263d4c",.6));
    s+=g("4",prism(84,CY-16,0,50,32,9,["#dcd9d0","#8f8d85","#b1aea5"])+cyl("x",76,88,CY,CZ,2.4,2.4,U(G.w))+Q.generator({axis:"x",t0:88,t1:130,c1:CY,c2:CZ,r:15,bands:[95,105,115,123],collars:[{len:4,r:6}],box:{t:10,u:-7,v:13,len:15,w:14,h:6}}));
    s+=g("7",path3(cab,"#ba7540",1.8)+power(...TR)+[-13,0,13].map((d,i)=>path3([[TR[0]+13,TR[1]+[4,9.5,15][i],26],[PY[0]+d,PY[1],44]],"#ba7540",1.2)).join(""))+flow([[TR[0]+13,TR[1]+9.5,26],[PY[0],PY[1],44]],"energy",1.4);
    const [fs,gas]=supply(18,-26,[-13,CY+13,CZ-6]);s+=g("6",fs);
    s+=flow([[-90,CY,74],[-70,CY,74],[-70,CY,40]],"air",2)+flow([[-55,CY+10,CZ+6],[-24,CY+7,CZ+5]],"air",1.6)+flow([[-3,CY+6,CZ+3],[14,CY+8,CZ+4],[44,CY+12,CZ+5]],"hot",1.8)+flow([[50,CY+22,CZ],[62,CY+22,CZ],[62,CY+19,106]],"flue",2.2)+flow(gas,"gas",1.4)+flow(cab,"energy",1.6);
    for(const a of [["1",-74,CY,96],["2",-36,CY+10,50],["3",62,CY+18,84],["4",108,CY,54],["5",-122,CY,44],["6",18,-26,38],["7",TR[0]+10,TR[1]+10,38],["8",-10,-142,56]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const set=SETS[options.set]?options.set:"frame";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-ocgt",title:{frame:["Ipari gázturbina nyílt ciklusban","Industrial gas turbine in open cycle"],aero:["Repülőgép-hajtóműből készült gázturbina","Aircraft-derived gas turbine"]}[set],
      parts:SETS[set],scene:()=>scene(!!options.animated,options),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"2",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos rajz: a turbina felénk eső háza le van vágva, hogy a tárcsák látszódjanak. A gépek elrendezése típusonként más. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual drawing, not to scale: the near side of the turbine casing is cut away to show the discs. The layout differs from type to type. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoOCGT={mount,scene,parts,partsAero,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoOCGT;
})(typeof window!=="undefined"?window:globalThis);

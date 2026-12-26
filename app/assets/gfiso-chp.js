/* EuroPhase – kapcsolt hő- és villamosenergia-termelő erőmű térhatású rajza három géppel (E20): ellennyomású gőzturbina, gőzelvételes gőzturbina, gázmotorok.
   Mindháromnál közös a hőtároló, a távhővezeték-pár, a házak és a transzformátor. Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű,
   nincs benne üzemi adat. Magyar és angol. Conceptual view of a combined heat and power plant with three machine types; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const COMMON=[
    ["5","Generátor és transzformátor","Generator and transformer","A generátor a forgásból villamos energiát állít elő, a transzformátor nagyobb feszültségre emeli, és a hálózathoz csatlakoztatja.","The generator turns rotation into electricity; the transformer raises its voltage and connects it to the grid."],
    ["6","Hőtároló","Heat store","Nagy, szigetelt víztartály: felül a forró, alul a lehűlt víz van. Az erőmű így akkor is termelhet villamos energiát, amikor a városnak éppen kevés hő kell.","A large insulated water tank: hot water at the top, cooled water at the bottom. It lets the plant generate electricity even when the town needs little heat."],
    ["7","Távhővezeték-pár","Pair of district heating pipes","Két szigetelt cső fut egymás mellett: az egyikben a forró víz megy a házakhoz, a másikban a lehűlt víz jön vissza. A valóságban többnyire a föld alatt vannak.","Two insulated pipes run side by side: hot water goes to the houses in one, and the cooled water comes back in the other. In reality they are mostly underground."],
    ["8","Épületek","Buildings","A házak hőközpontjában egy kis hőcserélő veszi át a hőt a fűtésnek és a melegvíznek. Kazán és kémény nem kell bennük.","In the substation of each building a small heat exchanger passes the heat to the heating and the hot water. No boiler or chimney is needed there."]
  ];
  const BOILER=["1","Kazán","Boiler","A tüzelő hője vizet forral, és a gőzt túlhevíti. Földgázzal, biomasszával, hulladékkal és szénnel is működhet.","The heat of the fuel boils water and superheats the steam. It can run on natural gas, biomass, waste or coal."];
  const HEX=["3","Fűtési hőcserélő","Heating condenser","A turbinából kilépő, még forró gőz itt csapódik le, és közben felmelegíti a távhő vizét. A lecsapódott víz visszamegy a kazánba.","The steam leaving the turbine is still hot. It condenses here and heats the district heating water. The condensed water returns to the boiler."];
  const parts=[BOILER,
    ["2","Ellennyomású gőzturbina","Back-pressure steam turbine","A gőz itt végez munkát, de nem tágul ki teljesen: forrón lép ki, hogy fűteni lehessen vele. Annyi gőz mehet át rajta, amennyi hő kell a városnak.","The steam does its work here but does not expand completely: it leaves hot so that it can be used for heating. Only as much steam can pass as the town needs heat."],HEX,
    ["4","Tápszivattyú","Feed pump","A lecsapódott vizet nagy nyomással visszanyomja a kazánba. Ezzel bezárul a kör.","It pushes the condensed water back into the boiler at high pressure. This closes the loop."],...COMMON];
  const partsExt=[BOILER,
    ["2","Gőzelvételes gőzturbina","Extraction steam turbine","Két részből áll. A nagynyomású rész után a gőz egy részét a hőcserélőbe viszik, a többi a kisnyomású részben dolgozik tovább. Az arányt szelep állítja.","It has two parts. After the high-pressure part some of the steam is taken to the heat exchanger; the rest keeps working in the low-pressure part. A valve sets the split."],HEX,
    ["4","Kondenzátor és hűtés","Condenser and cooling","A kisnyomású részből kilépő gőz itt csapódik le, langyosan. Ezzel a hővel már nem lehet fűteni, a hűtőtorony a levegőnek adja át.","The steam leaving the low-pressure part condenses here, lukewarm. This heat is no longer useful for heating; the cooling tower passes it to the air."],...COMMON];
  const partsEng=[
    ["1","Gázmotorok","Gas engines","Egyforma, nagy dugattyús motorok egymás mellett. Annyi jár közülük, amennyi éppen kell, és percek alatt indulnak.","Identical large piston engines side by side. As many of them run as needed at the moment, and they start within minutes."],
    ["2","Kipufogógáz-hőcserélő és kémény","Exhaust gas heat exchanger and stack","A forró kipufogógáz itt adja át a hőjét a távhő vizének, azután tisztítva és lehűlve távozik a kéményen.","The hot exhaust gas passes its heat to the district heating water here, then leaves through the stack, cleaned and cooled."],
    ["3","Hűtővíz-hőcserélő","Cooling water heat exchanger","A motor hűtővize és olaja itt melegíti elő a távhő visszatérő vizét. Ugyanaz a hő ez, amelyet egy autóban a hűtő enged el.","The cooling water and the oil of the engine preheat the returning district heating water here. It is the same heat that the radiator of a car lets go."],
    ["4","Földgázvezeték","Gas supply","A motorokhoz a gáz csövön érkezik. Biogázzal és hidrogénnel kevert gázzal is működhetnek, ha erre készültek.","The gas reaches the engines through a pipe. They can also run on biogas or a blend with hydrogen if they are built for it."],...COMMON];
  const SETS={bp:parts,ext:partsExt,eng:partsEng};
  const X0=-240,X1=250,D=166,ZB=-12;
  function viewBox(){return boxOf([P(X0,-D,64),P(X1,-D,66),P(X1,0,ZB),P(X0,0,ZB),P(70,-118,104)],4);}
  const land=()=>prism(X0,-D,ZB,X1-X0,D,-ZB,["#c3cdbb","#8b957f","#9aa48e"])+poly([P(118,-D+8,.1),P(X1-8,-D+8,.1),P(X1-8,-8,.1),P(118,-8,.1)],"#b2bfa6","none",0);
  function house(x,y,w,d,h,roof){
    let s=prism(x,y,0,w,d,h,["#d9d2c6","#a79d8c","#bdb3a2"]);
    for(let z=5;z+7<h;z+=11){for(let u=4;u+5<w;u+=9)s+=poly([P(x+u,y+d+.1,z),P(x+u+5,y+d+.1,z),P(x+u+5,y+d+.1,z+6),P(x+u,y+d+.1,z+6)],"#ffe2ac","#7d7364",.5);for(let v=4;v+5<d;v+=9)s+=poly([P(x+w+.1,y+v,z),P(x+w+.1,y+v+5,z),P(x+w+.1,y+v+5,z+6),P(x+w+.1,y+v,z+6)],"#f1cf94","#7d7364",.5);}
    return s+prism(x-1,y-1,h,w+2,d+2,2.4,["#8f6f60","#5f483e","#75594d"])+(roof?prism(x+w*.3,y+d*.3,h+2.4,w*.3,d*.3,4,["#b9c6cc","#6c808a","#8a9ca4"]):"");
  }
  // hőtároló kivágott ablakkal: felül forró, alul lehűlt víz
  function store(x,y,r,h,fill){
    const a0=.22,a1=1.4,S=(a,z,k=1.005)=>P(x+r*k*Math.cos(a),y+r*k*Math.sin(a),z),arc=(z,rev)=>{const o=Array.from({length:11},(_,i)=>S(a0+(a1-a0)*i/10,z));return rev?o.reverse():o;},z0=6,z1=h-6,zm=z1-(z1-z0)*fill;
    return cyl("z",0,h,x,y,r,r,U(G.m))+cyl("z",h,h+6,x,y,r,r*.3,U(G.m))+poly(arc(z0).concat(arc(zm,true)),"#5f9fc4","#4d5f68",.7)+poly(arc(zm).concat(arc(z1,true)),"#d9662c","#4d5f68",.7)+line(arc(zm),"#ffe0b8",1.4)+bands("z",[2,h*.5,h-2],x,y,r+.3,"#5e7580",1);
  }
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,58)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,58)],"#5f737d",1.8)+line([P(x-13,y,49),P(x+13,y,49)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x+o,y,49),P(x+o,y,44)],"#d9e2e6",2.4)).join("");
  function engine(x,y){
    let s=prism(x,y,0,56,20,3,Q.C.skid)+prism(x+3,y+2,3,50,16,11,["#8fa9b5","#4f6470","#667d88"]);
    for(const [u,v] of [[4,-1],[13,1]])s+=prism(x+5,y+u-1,14,46,6,6,["#b9c9cf","#5f737d","#7f939c"])+[9,18,27,36,45].map(k=>cyl("z",20,23.5,x+k+1,y+u+2,2.5,2.5,U(G.h))).join("")+(v>0?line([P(x+6,y+u+2,25.5),P(x+52,y+u+2,25.5)],"#a65b38",3.4):"");
    return s+cyl("x",x+56,x+60,y+10,10,7,7,U(G.m))+Q.generator({axis:"x",t0:x+61,t1:x+82,c1:y+10,c2:11,r:8,bands:[x+65,x+70,x+75],collars:[{len:3,r:5}]});
  }
  function scene(animated=false,o={}){
    const set=SETS[o.set]?o.set:"bp",ext=set==="ext",eng=set==="eng",GR=K.grouper(SETS[set]),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4.6)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w});
    let s=defs+land();
    const HOT=-26,COLD=-14,HX=[-118,-62];                                                     // a két távhőcső y helye; a hőcserélő közepe
    const TR=[-14,-78],PY=[-8,-154];                                                                // a transzformátor a gépek előtt, az oszlop hátul áll
    s+=g("5",pylon(...PY));
    if(!eng){
      const gx=ext?-52:-98,cab=[[gx+20,-88,12],[gx+20,-66,12],[gx+20,-66,3],[TR[0],-66,3]];
      s+=g("1",prism(-236,-150,0,14,14,8,Q.C.skid)+cyl("z",8,78,-229,-143,5,4,U(G.c))+Q.boiler({x:-204,y:-146,z:0,w:40,d:36,h:60,pass:0,load:.8}));
      const stm=[[-170,-128,67],[-152,-128,67],[-152,-100,67],[-152,-100,34]];
      if(ext)s+=g("4",prism(6,-112,0,28,26,26,["#d3dbd9","#8b9895","#a9b4b1"])+[6,11,16].map(z=>line([P(8,-85.9,z),P(32,-85.9,z)],"#5f6f6d",1.2)).join("")+cyl("z",26,33,20,-99,11,11,U(G.c))+M().fan(P(20,-99,33.4),10)+prism(-100,-111,0,30,22,9,["#cbd7dc","#6c808a","#8a9ca4"])+pipe([[-70,-94,6],[6,-94,6]],"cold",3.2)+pipe([[-70,-104,6],[6,-104,6]],"water",3.2))+flow([[-70,-94,6],[6,-94,6]],"primaryCold",1.4)+flow([[6,-104,6],[-70,-104,6]],"water",1.4);
      s+=g("2",Q.turbine({t0:-158,t1:-120,c1:-100,c2:22,r0:8,r1:14,cut:true,hot:true,stages:[-153,-145,-137,-129]})+(ext?cyl("x",-120,-106,-100,22,2.2,2.2,U(G.w))+Q.turbine({t0:-106,t1:-66,c1:-100,c2:22,r0:10,r1:19,cut:true,stages:[-100,-91,-82,-73]})+pipe([[-124,-104,34],[-124,-104,48],[-102,-104,48],[-102,-104,32]],"steam",3.4)+prism(-116,-107,45,6,6,7,["#e2b36a","#8a6428","#b58538"]):"")+cyl("x",ext?-66:-120,gx+2,-100,22,2.2,2.2,U(G.w)));
      if(ext)s+=flow([[-124,-104,34],[-124,-104,48],[-102,-104,48],[-102,-104,32]],"steam",1.5);
      s+=g("5",prism(gx-2,-114,0,40,28,7,Q.C.skid)+Q.generator({axis:"x",t0:gx,t1:gx+32,c1:-100,c2:22,r:12,bands:[gx+6,gx+12,gx+18,gx+25],collars:[{len:4,r:7}],box:{t:10,u:-6,v:11,len:13,w:12,h:5}})+path3(cab,"#ba7540",1.8))+flow(cab,"energy",1.6);
      s+=g("1",pipe(stm,"steam",3.8))+flow(stm,"steam",1.7);
      const ex=[[-128,-92,14],[-128,-72,14],[-128,HX[1],22]],cond=[[-140,HX[1],8],[-172,HX[1],8]],feed=[[-184,HX[1],8],[-204,HX[1],8],[-204,-104,8],[-196,-110,14]];
      s+=g("3",pipe(ex,"heat",5)+cyl("x",-142,-94,HX[1],13,9.5,9.5,U(G.h))+bands("x",[-134,-124,-114,-104],HX[1],13,9.9))+flow(ex,"heat",1.9);
      const pump=prism(-190,HX[1]-7,0,22,14,3,Q.C.skid)+cyl("x",-188,-177,HX[1],10,5,5,U(G.g))+cyl("x",-177,-170,HX[1],10,6.5,6.5,U(G.b));
      s+=ext?g("3",pipe(cond,"water",3.2)+pump+pipe(feed,"water",3.2)):g("4",pipe(cond,"water",3.2)+pump+pipe(feed,"water",3.2));
      s+=flow(cond,"water",1.5)+flow(feed,"water",1.5);
      const up=[[-98,HX[1],14],[-84,HX[1],14],[-84,HOT,7]],dn=[[-100,COLD,7],[-108,COLD,7],[-108,HX[1]+6,7]];
      s+=g("7",pipe(up,"hot",4)+pipe(dn,"cold",4))+flow(up,"primaryHot",1.6)+flow(dn,"primaryCold",1.6);
    }else{
      const Y=[-146,-116,-86,-56],gas=[[-236,-150,8],[-236,-40,8]],man=[[-168,-136,42],[-168,-38,42]],exg=[[-168,-104,42],[-106,-104,42]];
      s+=g("4",pipe(gas,"gas",3.4)+Y.map(y=>pipe([[-236,y+10,8],[-222,y+10,8]],"gas",2.8)).join(""))+flow(gas,"gas",1.5);
      Y.forEach((y,i)=>{s+=g("1",engine(-222,y));s+=g("2",path3([[-170,y+14,26],[-168,y+14,42]],"#7a4a33",4));if(i<4)s+=g("3",pipe([[-164,y+18,7],[-132,y+18,7]],"hot",2.4));});
      s+=g("2",pipe(man,"flue",5)+pipe(exg,"flue",5)+prism(-110,-122,0,34,30,4,Q.C.skid)+[-106,-82].map(x=>prism(x,-118,4,4,22,24,Q.C.duct)).join("")+cyl("x",-112,-72,-107,40,11,11,U(G.h))+bands("x",[-104,-94,-84],-107,40,11.4)+cyl("z",0,90,-54,-128,5.5,4.6,U(G.c))+pipe([[-72,-107,40],[-54,-107,40],[-54,-122,40]],"flue",4.4));
      s+=flow(man,"flue",1.6)+flow(exg,"flue",1.7);
      s+=g("3",pipe([[-132,-140,7],[-132,-36,7]],"hot",3)+prism(-104,-66,0,26,16,3,Q.C.skid)+prism(-102,-64,3,20,12,24,["#b9c9cf","#5f737d","#7f939c"])+[0,1,2,3,4].map(i=>line([P(-99+i*3.6,-51.9,5),P(-99+i*3.6,-51.9,25)],"#4d5f68",1)).join("")+pipe([[-132,-58,7],[-104,-58,9]],"hot",3));
      const cab=[[-138,-76,11],[-122,-76,11],[-122,-76,3],[TR[0],-76,3]];s+=g("5",path3(cab,"#ba7540",1.8))+flow(cab,"energy",1.5);
      const mid=[[-84,-52,24],[-66,-52,24],[-66,-92,30],[-78,-96,32]],up=[[-88,-94,32],[-52,-94,32],[-52,HOT,32],[-52,HOT,7]],dn=[[-96,COLD,7],[-96,-50,7]];
      s+=g("7",pipe(mid,"heat",3.4)+pipe(up,"hot",4)+pipe(dn,"cold",4))+flow(mid,"heat",1.5)+flow(up,"primaryHot",1.6)+flow(dn,"primaryCold",1.6);
    }
    const wire=[[TR[0]+13,TR[1]+9.5,26],[PY[0],PY[1],44]];
    s+=g("5",Q.transformer({x:TR[0],y:TR[1],z:0,w:20,d:19,h:19,fins:{n:3,off:1.5,pitch:5.6,lift:3,len:4.5,t:2.4,h:12},conservator:{from:2,to:16,at:5,up:6,r:3},bushings:{x:13,y:[4,9.5,15],h:7,w:2,r:1.5,sw:.5}})+[-13,0,13].map((d,i)=>path3([[TR[0]+13,TR[1]+[4,9.5,15][i],26],[PY[0]+d,PY[1],44]],"#ba7540",1.3)).join(""))+flow(wire,"energy",1.4);
    // hőtároló
    s+=g("6",store(76,-104,27,78,.6)+pipe([[62,-78,68],[62,-72,68],[62,-72,7],[62,HOT,7]],"hot",3.4)+pipe([[92,-80,8],[92,COLD,8]],"cold",3.4));
    // házak és a csőpár: előbb a hátsó házak, azután a vezeték, végül az elülső ház
    const H=[[136,-154,34,30,48,true],[190,-150,40,32,30,false],[134,-96,30,30,30,false],[188,-92,36,32,60,true]];
    s+=g("8",H.map(h=>house(...h)).join(""));
    const hot=[[eng?-52:-84,HOT,7],[232,HOT,7]],cold=[[232,COLD,7],[eng?-96:-108,COLD,7]];
    s+=g("7",pipe(hot,"hot",4.4)+[149,206].map(x=>pipe([[x,HOT,7],[x,x<180?-66:-60,7]],"hot",3)).join("")+pipe(cold,"cold",4.4)+[158,216].map(x=>pipe([[x,COLD,7],[x,x<180?-66:-60,7]],"cold",3)).join("")+pipe([[232,HOT,7],[232,COLD,7]],"cold",3.4));
    s+=flow(hot,"primaryHot",1.7)+flow(cold,"primaryCold",1.7)+[149,206].map(x=>flow([[x,HOT,7],[x,x<180?-66:-60,7]],"primaryHot",1.3)).join("");
    const mk=eng?[["1",-196,-120,34],["2",-92,-107,58],["3",-92,-58,36],["4",-236,-74,16],["5",TR[0]+10,TR[1]+9,44]]:[["1",-184,-128,80],["2",ext?-112:-139,-100,ext?58:46],["3",-118,HX[1],30],ext?["4",20,-99,50]:["4",-180,HX[1],24],["5",ext?-34:-80,-100,42]];
    for(const a of mk.concat([["6",76,-104,92],["7",20,-20,16],["8",206,-76,70]]))s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const set=SETS[options.set]?options.set:"bp";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-chp",title:{bp:["Kapcsolt erőmű ellennyomású turbinával","Combined heat and power plant with a back-pressure turbine"],ext:["Kapcsolt erőmű gőzelvételes turbinával","Combined heat and power plant with an extraction turbine"],eng:["Kapcsolt erőmű gázmotorokkal","Combined heat and power plant with gas engines"]}[set],
      parts:SETS[set],scene:()=>scene(!!options.animated,options),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"3",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos rajz: a távhővezeték a valóságban több kilométer hosszú, és többnyire a föld alatt fut. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual drawing, not to scale: in reality the district heating pipes are several kilometres long and mostly underground. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoCHP={mount,scene,parts,partsExt,partsEng,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCHP;
})(typeof window!=="undefined"?window:globalThis);

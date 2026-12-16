/* Conceptual axonometric run-of-river hydropower plant (vertical Kaplan unit, longitudinal section): editable SVG, no live telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,line,path3,prism,ring,cyl,bands,G,U,defs,mark,poly,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const parts=[
    ["1","Duzzasztómű és felvíz","Dam and headwater","A duzzasztómű felduzzasztja a folyót: a felvíz és az alvíz szintkülönbsége az esés, ez adja a hasznosítható helyzeti energiát. A folyami erőműnél az esés kicsi, a vízhozam nagy. A felvízszintet az engedélyezett tartományban tartják.","The dam raises the river: the level difference between headwater and tailwater is the head, which gives the usable potential energy. A run-of-river plant has a small head and a large flow. The headwater level is held within the permitted range."],
    ["2","Gereb és bevezető zsilip","Trash rack and intake gate","A gereb (rács) a hordalékot, uszadékot és jeget tartja vissza a turbina előtt, a gerebtisztító gép tisztítja. A bevezető zsilip karbantartáskor vagy vészhelyzetben elzárja a turbina vízbevezetését, üzem közben fölemelve áll.","The trash rack holds back debris, floating matter and ice before the turbine and is cleaned by a rake machine. The intake gate closes the turbine water inlet for maintenance or in an emergency and stands raised during operation."],
    ["3","Spirálház, vezetőlapátok és Kaplan-forgórész","Spiral case, wicket gates and Kaplan runner","A spirálház egyenletesen vezeti a vizet a vezetőlapátokhoz. A vezetőlapátok nyitása szabja meg a vízhozamot, vagyis a teljesítményt. A Kaplan-forgórész lapátjai állíthatók, így a hatásfok széles terhelési tartományban jó marad. Kis és közepes esésre, nagy vízhozamra való.","The spiral case distributes the water evenly to the wicket gates. The opening of the wicket gates sets the flow and thus the power. The blades of the Kaplan runner are adjustable, so efficiency stays good over a wide load range. It suits low and medium head and large flow."],
    ["4","Szívócső és alvíz","Draft tube and tailwater","A szívócső a forgórész után lassítva vezeti a vizet az alvízbe. A kiszélesedő keresztmetszetben a mozgási energia nyomássá alakul, így a turbina nagyobb nyomáskülönbséget tud hasznosítani. Árvízkor az alvízszint megemelkedik, és csökkenti az esést.","After the runner the draft tube slows the water on its way to the tailwater. In the widening cross-section kinetic energy turns into pressure, so the turbine can use a larger pressure difference. In a flood the tailwater level rises and reduces the head."],
    ["5","Generátor és tengely","Generator and shaft","A függőleges tengely viszi át a forgatónyomatékot a forgórészről a generátorra. A kis fordulatszámú, sok pólusú, kiálló pólusú szinkrongenerátor nagy forgó tömege növeli a villamosenergia-rendszer tehetetlenségét. A támcsapágy a tengely irányú erőt veszi fel.","The vertical shaft transmits torque from the runner to the generator. The large rotating mass of the slow, many-pole, salient-pole synchronous generator adds inertia to the electric power system. The thrust bearing takes the axial load."],
    ["6","Átbocsátó mező (zsilip)","Spillway (sluice gates)","A zsilipek a turbinák kikerülésével vezetik át a vizet, főleg árvízkor, amikor több a vízhozam, mint amennyit a turbinák elnyelnek. A zsilipek mozgatásával szabályozzák a duzzasztott vízszintet.","The sluice gates pass water around the turbines, mainly in floods when the flow exceeds what the turbines can take. Moving the gates regulates the impounded water level."],
    ["7","Hallépcső","Fish pass","A duzzasztómű mellett a halak vándorlását teszi lehetővé: egymás után következő, kis szintkülönbségű medencék sora. Környezetvédelmi követelmény, a vízerőmű környezeti hatását enyhíti.","Next to the dam it lets fish migrate: a series of pools with small level differences. It is an environmental requirement that eases the impact of the hydropower plant."],
    ["8","Transzformátor és kivezetés","Transformer and line outlet","A generátor-megszakítón át a transzformátor a generátor feszültségét a csatlakozási szintre emeli, innen a vezeték viszi tovább a villamos energiát. A rajz nem ad feszültség- vagy teljesítményadatot.","Through the generator circuit-breaker the transformer raises the generator voltage to the connection level, and the line carries the electrical energy on. The drawing gives no voltage or power values."]
  ];
  const GR=K.grouper(parts),group=(id,s)=>GR.group(id,s);
  const EARTH=["#b8aa8c","#7a6f58","#978b72"],GRASS=["#c6d2ba","#7f8d72","#98a68a"],CONC=["#d9dfde","#9fabae","#b9c4c6"],WATER=["#a9d0e2","#5f93ae","#7aa9c1"],STEEL=["#a7b8c0","#5f737d","#7d909a"];
  const S=(x,z)=>P(x,0,z);
  const ZR=32,ZT=2,CREST=44,XU=150,XD=262,XC=205,ZC=4;
  const GROUND={x0:-80,x1:480,y0:-140};
  function viewBox(){
    return boxOf([P(GROUND.x0,GROUND.y0,-70),P(GROUND.x1,GROUND.y0,-70),P(GROUND.x1,0,-70),P(GROUND.x0,0,-70),P(GROUND.x0,0,40),P(GROUND.x0,GROUND.y0,40),P(220,-100,76),P(300,-112,72)],6);
  }
  const flat=(pts,fill,stroke="#52656f",sw=.7)=>poly(pts.map(([x,z])=>S(x,z)),fill,stroke,sw);
  function slope(){
    let s=poly([P(150,-90,30),P(212,-90,30),P(212,-44,30),P(150,-44,30)],"#c3cdcf","#52656f",.8)+poly([P(212,-90,30),P(XD,-90,ZT),P(XD,-44,ZT),P(212,-44,30)],"#aebbbf","#52656f",.8);
    for(let i=0;i<3;i++){const y=-84+i*15.5;s+=poly([P(212,y,30),P(XD,y,ZT),P(XD,y+9,ZT),P(212,y+9,30)],"rgba(223,240,247,.85)","none",0);}
    return s;
  }
  function gates(){
    let s="";
    [-90,-75,-60,-48].forEach(y=>{s+=prism(150,y,30,40,4,16,CONC);});
    s+=prism(150,-90,46,40,46,3,STEEL);
    for(let i=0;i<3;i++){const y=[-86,-71,-56][i];s+=prism(172,y,30,2.4,11,9,["#8da0a9","#4d606a","#6b7f89"])+line([P(173,y+5,39),P(173,y+5,46)],"#46565f",1.2);}
    return s;
  }
  const cavWater=()=>flat([[XU,6],[XU,28],[176,30],[232,26],[232,-4],[214,-8],[196,-8],[176,0]],"#9ccbdc");
  const cavDraft=()=>flat([[196,-8],[196,-20],[210,-31],[XD,-34],[XD,-12],[232,-18],[214,-8]],"#8dbed2");
  const cavAir=()=>flat([[192,8],[218,8],[218,36],[192,36]],"#7f8e97")+flat([[172,36],[240,36],[240,66],[172,66]],"#c3ced3");
  // trash rack in the intake mouth and the raised intake gate in its slot
  function rack(){
    let s=line([S(152,8),S(152,28)],"#46565f",1.6);for(let z=10;z<28;z+=4)s+=line([S(151,z),S(153.5,z)],"#46565f",.9);
    return s+flat([[163,30],[166,30],[166,46],[163,46]],"#8da0a9","#46565f",.7)+line([S(164.5,46),S(164.5,CREST+2)],"#46565f",1.2);
  }
  // stay vanes and wicket gates around the runner, Kaplan runner with hub and adjustable blades
  function runner(animated){
    let s="";
    [[190,18],[190,-1],[220,18],[220,-1]].forEach(([x,z])=>{s+=line([S(x,z),S(x+(x<XC?3:-3),z+(z>0?3:-3))],"#46565f",2.4);});
    s+=flat([[197,10],[213,10],[215,0],[195,0]],"#7f8e97","#46565f",.7);
    if(animated){
      // The runner turns about the vertical shaft. Show it obliquely in the opened turbine pit.
      let disk=poly(M().circle(18),"#789aa9","#46565f",.7);
      for(let i=0;i<4;i++){const a=i*Math.PI/2;disk+=poly([M().round(4,a-.1),M().round(15,a-.32),M().round(17,a+.15),M().round(6,a+.45)],"#d2e1e6","#46565f",.6);}
      disk+=poly(M().circle(5),"#aebfc6","#46565f",.7);
      return s+M().rotor("z",P(XC,0,ZC),"shaft",disk);
    }
    s+=flat([[198,5.5],[186,9],[186,3],[198,2.5]],"#b8c4ca","#46565f",.7)+flat([[212,5.5],[224,9],[224,3],[212,2.5]],"#b8c4ca","#46565f",.7);
    return s+poly(ring("y",0,XC,ZC,7.4),"url(#gfiso-m)","#46565f",.8);
  }
  // shaft through the turbine pit with guide bearing and servomotor ring
  const shaft=()=>flat([[203.2,9],[206.8,9],[206.8,40],[203.2,40]],"#8d9fa8","#46565f",.7)+flat([[198,24],[213,24],[213,28],[198,28]],"#c3b17a","#8a7b4b",.6)+flat([[195,12],[216,12],[216,15],[195,15]],"#93a5ad","#52656f",.6);
  function generator(){
    let s=cyl("z",36,56,XC,2,15,15,U(G.g))+bands("z",[42,48],XC,2,15.4)+cyl("z",56,60,XC,2,8,8,U(G.m))+cyl("z",60,64,XC,2,4,4,U(G.h));
    // overhead crane across the hall
    s+=line([S(172,62),S(240,62)],"#6d7f88",2)+prism(196,-3,60,18,6,4,["#c3b17a","#8a7b4b","#a69660"])+line([S(205,60),S(205,56)],"#46565f",1.1);
    return s;
  }
  function pylon(x,y){
    let s=line([P(x-5,y,6),P(x,y,58)],"#5f737d",1.8)+line([P(x+5,y,6),P(x,y,58)],"#5f737d",1.8)+line([P(x-5,y,6),P(x+5,y,6)],"#5f737d",1.2)+line([P(x-14,y,50),P(x+14,y,50)],"#5f737d",2.2);
    [-14,0,14].forEach(o=>{s+=line([P(x+o,y,50),P(x+o,y,45)],"#d9e2e6",2.4);});
    return s;
  }
  function scene(animated=false){
    GR.reset();
    let s=defs+'<defs><linearGradient id="gfiso-wv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d0e2"/><stop offset="1" stop-color="#5f93ae"/></linearGradient></defs>';
    // terrain, banks and water bodies
    s+=prism(-80,-140,-70,230,140,44,EARTH)+prism(262,-140,-70,218,140,36,EARTH);
    s+=prism(-80,-140,-26,230,50,62,GRASS)+prism(262,-140,-34,218,50,40,GRASS);
    s+=animated?M().demo("reservoir"):prism(-80,-90,-26,230,90,58,WATER);
    // dam: abutment, spillway, powerhouse with its hall
    s+=prism(150,-140,-70,112,50,106,CONC);
    s+=group("6",prism(150,-90,-70,62,46,100,CONC)+slope()+gates());
    // fish pass: stepped pools on the downstream bank, rising towards the dam
    for(let i=4;i>=0;i--){
      const x=270+(4-i)*16,zt=6+i*6+4;
      s+=group("7",prism(x,-131,6,16,15,i*6+4,CONC)+poly([P(x+2,-129,zt),P(x+14,-129,zt),P(x+14,-119,zt),P(x+2,-119,zt)],"#8fbfd3","#4d8296",.5));
    }
    s+=group("1",prism(XU,-44,-70,XD-XU,44,114,CONC));
    s+=group("5",prism(168,-44,44,76,44,26,CONC));
    s+=group("3",cavWater())+group("4",cavDraft())+group("5",cavAir())+group("2",rack())+group("3",runner(animated))+group("5",shaft()+generator());
    if(animated){
      // Water enters on the upstream side, passes the runner, then expands into the draft tube.
      s+=M().flow([[118,0,20],[150,0,20],[176,0,17],[194,0,10]],"water",2.4)
        +M().flow([[XC,0,-6],[XC,0,-19],[228,0,-24],[262,0,-24]],"water",2.4);
    }
    // downstream water and the powerhouse transformer deck
    s+=prism(262,-90,-34,218,90,36,WATER);
    let g=prism(246,-40,44,14,16,18,["#b4c6cc","#617c85","#819ba2"]);
    for(let i=0;i<3;i++)g+=prism(260,-39+i*4.6,47,4,2.2,11,["#a2b6bc","#536d77","#779098"]);
    [-37,-33,-29].forEach(y=>{g+=line([P(252,y,62),P(252,y,68)],"#4b5f69",2.2)+poly(ring("z",68,252,y,1.5),"#c18a56","#7d5430",.5);});
    g+=path3([[240,-30,48],[246,-30,48]],"#566a74",3)+pylon(300,-112)+path3([[252,-33,68],[286,-112,50]],"#ba7540",1.4)+path3([[252,-29,68],[300,-112,50]],"#ba7540",1.4)+path3([[252,-37,68],[314,-112,50]],"#ba7540",1.4);
    if(animated)g+=M().flow([[240,-30,48],[246,-30,48]],"energy",1.7)
      +M().flow([[252,-33,68],[286,-112,50]],"energy")+M().flow([[252,-29,68],[300,-112,50]],"energy")+M().flow([[252,-37,68],[314,-112,50]],"energy");
    s+=group("8",g);
    [["1",200,-120,44],["2",152,0,38],["3",XC,0,17],["4",236,0,-23],["5",XC,2,72],["6",190,-66,56],["7",300,-124,34],["8",254,-34,78]].forEach(a=>{s+=mark(...a);});
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-hydro",title:["Vízerőmű – térbeli berendezésnézet és hosszmetszet","Hydropower plant – spatial equipment view and longitudinal section"],parts,scene:()=>scene(!!options.animated),viewBox,narrowBox:"440 90 340 270",narrowMin:480,minWidth:640,defaultId:options.defaultId||"3",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos nézet, általános kis esésű, folyami erőmű függőleges Kaplan-egységgel. A folyó félszélességű metszetét mutatja. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual view, not to scale, generic low-head run-of-river plant with a vertical Kaplan unit. It shows a half-width cut through the river. Not a specific plant, not operational data and not a switching instruction."]});
  }
  root.GFIsoHydro={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoHydro;
})(typeof window!=="undefined"?window:globalThis);

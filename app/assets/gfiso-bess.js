/* Conceptual axonometric grid-scale battery storage plant (containers, PCS, transformers): editable SVG, no live telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,line,path3,prism,ring,cyl,bands,G,U,defs,mark,poly,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const DC="#c18a56",MV="#5a6e78",HV="#ba7540";
  const BOX=["#d3dde1","#7a8d96","#9bacb3"],DARK=["#8fa0a8","#5d6f78","#7a8d96"],GREY=["#c9d5da","#6c808a","#8a9ca4"],TR=["#b4c6cc","#617c85","#819ba2"],FIN=["#a2b6bc","#536d77","#779098"];
  const parts=[
    ["1","Akkumulátorkonténerek","Battery containers","A cellák modulokba, a modulok rackekbe vannak szerelve a konténerben. Az akkumulátormenedzsment-rendszer (BMS) a cellák feszültségét és hőmérsékletét figyeli, és védi az akkumulátort a túltöltéstől és a mélykisüléstől. A tároló kapacitását (MWh) és legnagyobb teljesítményét (MW) külön adatok adják meg, a rajz nem ad ilyen értéket.","The cells are assembled into modules and the modules into racks inside the container. The battery management system (BMS) monitors cell voltage and temperature and protects the battery from overcharge and deep discharge. The storage capacity (MWh) and maximum power (MW) are separate data; the drawing gives no such values."],
    ["2","Hűtés és tűzvédelem","Cooling and fire protection","A konténerek hűtése a cellákat a megengedett hőmérséklet-tartományban tartja. A tűzvédelem érzékelőkből, oltóanyag-palackokból és szellőztetésből áll. A cellák hőmegfutása különleges kockázat, ezért a tűzvédelem a tervezés fontos része.","Container cooling keeps the cells within their permitted temperature range. Fire protection consists of detectors, extinguishing-agent cylinders and ventilation. Thermal runaway of cells is a particular risk, so fire protection is an important part of the design."],
    ["3","Kétirányú inverter (PCS)","Bidirectional inverter (PCS)","Töltéskor a PCS a hálózat váltakozó feszültségét egyenfeszültséggé alakítja, kisütéskor fordítva: az akkumulátor egyenfeszültségét a hálózat váltakozó feszültségére. A PCS a teljesítmény irányát és nagyságát szabályozza. Gyors szabályozhatósága miatt rendszerszintű szolgáltatásra, például frekvenciaszabályozásra is alkalmas lehet.","When charging, the PCS converts the alternating voltage of the grid to direct voltage, and when discharging the other way round: the battery direct voltage to the alternating grid voltage. The PCS controls the direction and magnitude of power. Because it can be controlled quickly, it may also be suitable for system services such as frequency regulation."],
    ["4","Transzformátor és középfeszültségű kapcsolás","Transformer and medium-voltage switching","A transzformátor a PCS feszültségét a középfeszültségű gyűjtőhálózat feszültségére emeli. A középfeszültségű kapcsolóberendezés (RMU) védi és szakaszolja a kört.","The transformer raises the PCS voltage to the medium-voltage collector-network level. The medium-voltage switchgear (RMU) protects and isolates the circuit."],
    ["5","Energiamenedzsment és vezérlőépület","Energy management and control building","Az energiamenedzsment-rendszer (EMS) a menetrend és a mért adatok alapján állítja be, mikor tölt és mikor sütsön ki a tároló. A vezérlőépületben a kommunikációs és felügyeleti rendszer van. A rajz nem ad üzemi adatot.","The energy management system (EMS) decides, from the schedule and measured data, when the storage charges and when it discharges. The control building houses the communication and monitoring systems. The drawing gives no operational data."],
    ["6","Hálózati csatlakozás","Grid connection","A hálózati csatlakozásnál a főtranszformátor a rendszer feszültségére emel, a kapcsolóberendezés pedig védi és leválasztja a tárolót. A csatlakozás feltételeit a hálózat üzemeltetője írja elő. A rajz nem ad feszültség- vagy teljesítményadatot.","At the grid connection the main transformer raises the voltage to the system level and switchgear protects and isolates the storage. The conditions of the connection are set by the network operator. The drawing gives no voltage or power values."]
  ];
  const GR=K.grouper(parts),group=(id,s)=>GR.group(id,s);
  const GROUND={x0:-20,x1:390,y0:-140,y1:80};
  const CX=[0,66,132],CY=[-100,-50],CW=56,CD=22,CH=26;
  function chillers(x,y,animated){
    let s="";
    [10,34].forEach(o=>{s+=prism(x+o,y+6,CH,12,10,5,GREY)+cyl("z",CH+5,CH+6,x+o+6,y+11,4.2,4.2,U(G.m));});
    if(animated)[10,34].forEach(o=>{s+=M().fan(P(x+o+6,y+11,CH+6.2),3.8);});
    return s;
  }
  function closed(x,y){
    let s=prism(x,y,0,CW,CD,CH,BOX);
    for(let i=0;i<13;i++)s+=line([P(x+4+i*4,y+CD,3),P(x+4+i*4,y+CD,CH-3)],"rgba(70,90,100,.35)",.8);
    s+=prism(x+CW,y+3,2,1,7,20,DARK)+prism(x+CW,y+12,2,1,7,20,DARK);
    return s;
  }
  function cutaway(x,y,animated){
    const b={x0:x,x1:x+CW,y0:y,y1:y+CD,h:CH};
    let s=K.shell(b,{walls:["#e1e8eb","#9aaab2","#b4c1c7"],floor:["#a5b3ba","#6d7f89","#8596a0"],t:2});
    for(let i=0;i<8;i++){
      const rx=x+3+i*6.3;
      s+=prism(rx,y+2,2,5.2,9,22,["#b9c6cc","#5d717b","#7b8e98"]);
      for(let k=1;k<6;k++)s+=line([P(rx+5.2,y+2.4,2+k*3.6),P(rx+5.2,y+10.6,2+k*3.6)],"rgba(40,58,68,.55)",.7);
      if(!animated)s+=poly([P(rx+5.2,y+9.4,19),P(rx+5.2,y+10.4,19),P(rx+5.2,y+10.4,20.5),P(rx+5.2,y+9.4,20.5)],"#7ed17a","#3b7a38",.3);
    }
    if(animated)s+=M().demo("storage");
    s+=prism(x+CW-8,y+14,2,6,6,16,["#c3b17a","#8a7b4b","#a69660"])+K.frame(b,{t:2,n:3});
    return s;
  }
  function viewBox(){
    return boxOf([P(GROUND.x0,GROUND.y0),P(GROUND.x1,GROUND.y0),P(GROUND.x1,GROUND.y1),P(GROUND.x0,GROUND.y1),P(0,-100,40)]);
  }
  function scene(animated=false){
    GR.reset();
    let s=defs+prism(GROUND.x0,GROUND.y0,-4,GROUND.x1-GROUND.x0,GROUND.y1-GROUND.y0,4,(animated?["#aab8b6","#70827f","#8d9f9b"]:["#cfd9cf","#86958a","#a1b0a6"]));
    s+=poly([P(0,-76,.2),P(250,-76,.2),P(250,-70,.2),P(0,-70,.2)],"#c4c6b6","#9fa393",.4)+poly([P(296,-58,.2),P(372,-58,.2),P(372,16,.2),P(296,16,.2)],"#c9c8b8","#7e8a8f",.9);
    // buried DC, AC and MV cables
    s+=group("3",CY.map(y=>path3([[190,y+11,.4],[206,y+11,.4]],DC,2.8,"6 3")).join(""));
    s+=group("4",path3([[254,-89,.4],[274,-89,.4],[274,-39,.4],[254,-39,.4]],MV,2.4,"6 3")+path3([[274,-64,.4],[330,-64,.4],[330,-30,.4],[344,-30,.4]],MV,2.4,"6 3"));
    if(animated){
      // Default direction is an illustrative discharge; the UI reverses electrical paths for charging.
      CY.forEach(y=>{s+=M().flow([[190,y+11,.4],[206,y+11,.4]],"dc",1.8);});
      s+=M().flow([[254,-89,.4],[274,-89,.4],[274,-64,.4]],"ac",1.7)
        +M().flow([[254,-39,.4],[274,-39,.4],[274,-64,.4]],"ac",1.7)
        +M().flow([[274,-64,.4],[330,-64,.4],[330,-30,.4],[344,-30,.4]],"ac",1.7);
    }
    // containers, back row then front row
    CY.forEach(y=>{CX.forEach(x=>{
      if(y===CY[1]&&x===CX[0]){s+=group("1",cutaway(x,y,animated));}
      else{s+=group("1",closed(x,y))+group("2",chillers(x,y,animated));}
      s+=group("2",cyl("z",0,13,x+CW+4,y+3,2,2,U(G.h))+cyl("z",0,13,x+CW+4,y+8,2,2,U(G.h)));
    });});
    s+=group("2",prism(CW-2,CY[1]+4,10,2,14,10,GREY)+cyl("x",CW,CW+3,CY[1]+11,15,4,4,U(G.m)));
    // PCS cabinets, transformers and the ring main unit
    CY.forEach(y=>{
      let g=prism(206,y+4,0,22,14,21,GREY);
      for(let i=0;i<5;i++)g+=line([P(209+i*4,y+18,4),P(209+i*4,y+18,17)],"#566a74",1);
      s+=group("3",g);
      g=prism(234,y+3,0,18,16,17,TR);
      for(let i=0;i<4;i++)g+=prism(252,y+5+i*3.4,3,5,2.2,11,FIN);
      [y+7,y+11,y+15].forEach(yy=>{g+=line([P(240,yy,17),P(240,yy,24)],"#4b5f69",2.2)+poly(ring("z",24,240,yy,1.6),"#c18a56","#7d5430",.5);});
      s+=group("4",g+path3([[228,y+11,8],[234,y+11,8]],"#566a74",2.4)+(animated?M().flow([[228,y+11,8],[234,y+11,8]],"ac",1.6):""));
    });
    s+=group("4",prism(268,-72,0,9,14,13,GREY));
    // control building with antenna mast, cabinet door and cable duct
    let g=prism(72,24,0,34,20,17,["#d7dfe3","#7e909a","#9eafb7"])+prism(88,44,0,8,1,12,DARK)+prism(74,44,5,10,1,6,["#6f9ab8","#41627a","#557b97"])
      +path3([[110,34,0],[110,34,40]],"#4a5d67",1.6)+path3([[104,34,40],[116,34,40]],"#4a5d67",1.1)+path3([[110,34,28],[138,34,28],[138,-70,.4]],"#566a74",1,"3 3");
    s+=group("5",g);
    // grid connection: main transformer, portal gantry, outgoing conductor
    g="";[[296,-58],[372,-58],[372,16],[296,16]].forEach(([x,y])=>{g+=line([P(x,y,0),P(x,y,7)],"#7e8a8f",1.4);});
    g+=prism(316,-38,0,32,22,22,TR);
    for(let i=0;i<5;i++)g+=prism(348,-36+i*3.9,4,7,2.2,15,FIN);
    g+=cyl("x",318,338,-32,28,3.8,3.8,U(G.m));
    [-34,-27,-20].forEach(y=>{g+=line([P(326,y,22),P(326,y,34)],"#4b5f69",2.4)+poly(ring("z",34,326,y,1.9),"#c18a56","#7d5430",.5);});
    [[304,-44],[304,-8]].forEach(([x,y])=>{g+=line([P(x,y,0),P(x,y,38)],"#6f828c",2.4);});
    g+=line([P(304,-44,38),P(304,-8,38)],"#5d7079",2.4);
    [-38,-26,-14].forEach(y=>{g+=line([P(304,y,38),P(304,y,31)],"#d9e2e6",2.6);});
    g+=path3([[304,-26,31],[304,-26,38],[384,-26,38]],HV,1.6);
    if(animated)g+=M().flow([[304,-26,31],[304,-26,38],[384,-26,38]],"ac",1.8);
    s+=group("6",g);
    [["1",28,-39,40],["2",148,-89,36],["3",216,-86,30],["4",243,-36,32],["5",89,34,26],["6",330,-30,44]].forEach(a=>{s+=mark(a[0],...a.slice(1));});
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-bess",title:["Akkumulátoros energiatároló – térbeli berendezésnézet","Battery energy storage – spatial equipment view"],parts,scene:()=>scene(!!options.animated),viewBox,narrowBox:null,minWidth:620,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos berendezésnézet, általános konténeres, hálózati méretű akkumulátoros tároló. Nem konkrét létesítmény, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual equipment view, not to scale, generic containerised grid-scale battery storage. Not a specific facility, not operational data and not a switching instruction."]});
  }
  root.GFIsoBESS={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoBESS;
})(typeof window!=="undefined"?window:globalThis);

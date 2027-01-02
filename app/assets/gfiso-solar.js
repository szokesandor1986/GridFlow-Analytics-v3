/* Conceptual axonometric ground-mounted PV plant (fixed tilt, central inverter station): editable SVG, no live telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,line,path3,prism,ring,cyl,bands,G,U,defs,mark,poly,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const DC="#c18a56",MV="#5a6e78",HV="#ba7540";
  const parts=[
    ["1","PV-modulok","PV modules","A modulok a napsugárzás energiáját egyenfeszültségű (DC) villamos energiává alakítják. Több, sorba kötött modul alkot egy stringet. A termelés a besugárzástól és a modulok hőmérsékletétől függ.","The modules convert the energy of sunlight into direct-voltage (DC) electrical energy. Several series-connected modules form a string. The output depends on the irradiance and on the module temperature."],
    ["2","Tartószerkezet és cölöpalap","Mounting structure and piles","Acélprofilok tartják a modulokat a kívánt dőlésszögben, földbe vert vagy csavarozott cölöpökön. Követős (tracker) rendszerben a modulok a nap járását követve elfordulnak. A rajz rögzített dőlésszögű szerkezetet mutat. A sorok közti távolság az egymásra vetett árnyékot korlátozza.","Steel sections hold the modules at the chosen tilt on driven or screwed piles. In a tracker system the modules rotate to follow the sun. The drawing shows a fixed-tilt structure. The row spacing limits mutual shading."],
    ["3","DC gyűjtés és gyűjtődobozok","DC collection and combiner boxes","A stringek kábelei a gyűjtődobozokban futnak össze, ahol biztosítók és megszakítók védik őket. A DC főkábel innen viszi tovább a villamos energiát az inverterhez.","String cables meet in combiner boxes, where fuses and switches protect them. The DC main cable carries the electrical energy on to the inverter."],
    ["4","Inverter- és transzformátorállomás","Inverter and transformer station","Az inverter az egyenfeszültségű (DC) oldalt a hálózat váltakozó feszültségére (AC) alakítja, és a modulok munkapontját is követi (MPPT). A középfeszültségű transzformátor a gyűjtőhálózat feszültségére emeli. Az állomás kapcsolóberendezést is tartalmaz.","The inverter converts the direct-voltage (DC) side to the alternating voltage (AC) of the grid and also tracks the maximum power point of the modules (MPPT). The medium-voltage transformer raises the voltage to the collector-network level. The station also contains switchgear."],
    ["5","Középfeszültségű gyűjtőhálózat és alállomás","Medium-voltage collector network and substation","A földbe fektetett középfeszültségű kábelek viszik a villamos energiát az alállomásra. A főtranszformátor ott a hálózati csatlakozás feszültségére emeli. A rajz nem ad feszültség- vagy teljesítményadatot.","Buried medium-voltage cables carry the electrical energy to the substation, where the main transformer raises it to the grid-connection voltage. The drawing gives no voltage or power values."],
    ["6","Meteorológiai állomás","Weather station","A besugárzásmérő (piranométer), a modulhőmérséklet- és a szélérzékelő adataiból a felügyelet a tényleges termelést az elvárt értékkel hasonlítja össze. A mérőállomás nem része a villamos energia útjának.","From the pyranometer, module-temperature and wind sensors the monitoring system compares actual output with the expected value. The weather station is not part of the electrical energy path."]
  ];
  const TRK=["2","Napkövető tartó","Tracker structure","Hosszú csőtengely észak–déli irányban, acélcölöpökön. Egy motor az egész sort forgatja: reggel kelet felé billen, délben vízszintes, este nyugat felé néz. Alacsony napállásnál laposabbra áll, hogy a sorok ne árnyékolják egymást.","A long torque tube on steel piles, running north to south. One motor turns the whole row: it tilts to the east in the morning, lies flat at noon and faces west in the evening. With a low Sun it lies flatter so that the rows do not shade each other."];
  const partsTrack=parts.map(p=>p[0]==="2"?TRK:p);
  let GR=K.grouper(parts);const group=(id,s)=>GR.group(id,s);
  const GROUND={x0:-30,x1:420,y0:-200,y1:140};
  const ROWS=[-170,-125,-80,-35],TAB=[[0,92],[100,192]],ZHI=28,ZLO=9,DEP=17;
  const pvDefs='<defs><linearGradient id="gfiso-pv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#355b86"/><stop offset="1" stop-color="#1c3553"/></linearGradient></defs>';
  function table(y0,x0,x1){
    const a=P(x0,y0,ZHI),b=P(x1,y0,ZHI),c=P(x1,y0+DEP,ZLO),d=P(x0,y0+DEP,ZLO);
    let s=poly([a,b,c,d],"url(#gfiso-pv)","#a9bccb",.9);
    const n=12;
    for(let i=1;i<n;i++){const x=x0+(x1-x0)*i/n;s+=line([P(x,y0,ZHI),P(x,y0+DEP,ZLO)],"rgba(170,200,225,.38)",.6);}
    s+=line([P(x0,y0+DEP/2,(ZHI+ZLO)/2),P(x1,y0+DEP/2,(ZHI+ZLO)/2)],"rgba(170,200,225,.38)",.6);
    return s;
  }
  function posts(y0,x0,x1){
    let s="";
    const xs=[x0+8,(x0+x1)/2,x1-8];
    xs.forEach(x=>{s+=line([P(x,y0+DEP-1,0),P(x,y0+DEP-1,ZLO)],"#6f828c",2)+line([P(x,y0+3,0),P(x,y0+3,ZHI-4)],"#5d7079",2);});
    s+=line([P(x0,y0+DEP/2+1,(ZHI+ZLO)/2-3),P(x1,y0+DEP/2+1,(ZHI+ZLO)/2-3)],"#52656f",2.2);
    return s;
  }
  // napkövető sorok: a tengely az y irányban (észak–dél) fut, a tábla a napszakkal együtt billen; u: 0 = reggel, 0,5 = dél, 1 = este
  const TX=[14,56,98,140,182],TY=[[-170,-100],[-94,-24]],TZ=17,TW=11,LEAN=27*Math.PI/180;   // szemléltető dőlés: ennél meredekebben a néző a tábla élére látna rá
  function trackTables(u=.3){
    const a=(2*u-1)*LEAN,c=TW*Math.cos(a),h=TW*Math.sin(a);let s="";
    TX.forEach(x=>TY.forEach(([y0,y1])=>{
      const l=[x-c,TZ+1.5+h],r=[x+c,TZ+1.5-h];                                       // kelet felé (reggel) a bal él lejjebb, a jobb él följebb van
      s+=poly([P(l[0],y0,l[1]),P(r[0],y0,r[1]),P(r[0],y1,r[1]),P(l[0],y1,l[1])],"url(#gfiso-pv)","#a9bccb",.9);
      for(let i=1;i<7;i++){const y=y0+(y1-y0)*i/7;s+=line([P(l[0],y,l[1]),P(r[0],y,r[1])],"rgba(170,200,225,.38)",.6);}
      s+=line([P(x,y0,TZ+1.5),P(x,y1,TZ+1.5)],"rgba(170,200,225,.38)",.6);
    }));
    return s;
  }
  function trackPosts(){
    let s="";
    TX.forEach(x=>{[-166,-132,-97,-62,-28].forEach(y=>{s+=line([P(x,y,0),P(x,y,TZ)],"#5d7079",2.2);});s+=line([P(x,-172,TZ),P(x,-20,TZ)],"#52656f",2.6)+prism(x-3,-100,TZ-7,6,6,6,["#c9d5da","#6c808a","#8a9ca4"]);});
    return s;
  }
  function viewBox(){
    return boxOf([P(GROUND.x0,GROUND.y0),P(GROUND.x1,GROUND.y0),P(GROUND.x1,GROUND.y1),P(GROUND.x0,GROUND.y1),P(380,50,60)]);
  }
  function scene(animated=false,set="fix"){
    const track=set==="track";GR=K.grouper(track?partsTrack:parts);
    GR.reset();
    let s=defs+pvDefs+prism(GROUND.x0,GROUND.y0,-4,GROUND.x1-GROUND.x0,GROUND.y1-GROUND.y0,4,(animated?["#aab8b6","#70827f","#8d9f9b"]:["#cfd9cf","#86958a","#a1b0a6"]));
    // access road and the fenced substation yard
    s+=poly([P(240,GROUND.y1,.2),P(252,GROUND.y1,.2),P(252,-62,.2),P(240,-62,.2)],"#c4c6b6","#9fa393",.5)+poly([P(252,56,.2),P(332,56,.2),P(332,70,.2),P(252,70,.2)],"#c4c6b6","#9fa393",.5);
    s+=poly([P(335,28,.2),P(405,28,.2),P(405,100,.2),P(335,100,.2)],"#c9c8b8","#7e8a8f",.9);
    // buried DC and MV cables
    s+=group("3",path3([[214,-168,.4],[214,-80,.4],[238,-80,.4]],DC,2.8,"6 3"));
    s+=group("5",path3([[292,-80,.4],[322,-80,.4],[322,64,.4],[352,64,.4]],MV,2.6,"6 3"));
    if(animated){
      // Both sides of the DC trunk converge at the inverter.
      s+=M().flow([[214,-168,.4],[214,-80,.4],[238,-80,.4]],"dc",1.8)
        +path3([[214,-27,.4],[214,-80,.4]],DC,2.8,"6 3")+M().flow([[214,-27,.4],[214,-80,.4],[238,-80,.4]],"dc",1.8)
        +M().flow([[292,-80,.4],[322,-80,.4],[322,64,.4],[352,64,.4]],"ac",1.6);
    }
    // panel rows from back to front: piles, rails and string cables, then the module tables
    if(track){
      s+=group("2",trackPosts())+group("1",'<g data-iso-demo="tracker">'+trackTables()+"</g>");
      TX.forEach(x=>{s+=group("3",path3([[x,-20,TZ-2],[x,-14,.4],[206,-14,.4],[206,-20,6]],DC,1.4));});
      s+=group("3",prism(203,-27,0,7,7,10,["#c9d5da","#6c808a","#8a9ca4"])+path3([[210,-24,.4],[214,-27,.4]],DC,2.4));
      if(animated)s+=M().flow([[14,-14,.4],[206,-14,.4],[206,-20,6]],"dc",1.4);
    }else ROWS.forEach(y0=>{
      TAB.forEach(([x0,x1])=>{s+=group("2",posts(y0,x0,x1))+group("1",table(y0,x0,x1));});
      s+=group("3",path3([[2,y0+DEP+1.5,4],[190,y0+DEP+1.5,4],[206,y0+DEP+1.5,4],[206,y0+8,6]],DC,1.6)+prism(203,y0+5,0,7,7,10,["#c9d5da","#6c808a","#8a9ca4"])+path3([[210,y0+8,.4],[214,y0+8,.4]],DC,2.4));
      if(animated){
        s+=M().flow([[2,y0+DEP+1.5,4],[190,y0+DEP+1.5,4],[206,y0+DEP+1.5,4],[206,y0+8,6]],"dc",1.3)
          +M().flow([[210,y0+8,.4],[214,y0+8,.4]],"dc",1.4);
        // Incident light ends on the fixed-tilt tables, not at the weather sensor.

      }
    });
    if(animated)s+=M().demo(track?"suntrack":"sun");
    // inverter and transformer station: container with louvres, roof fans, transformer with fins, MV switchgear
    let g=prism(238,-88,0,44,20,19,["#cfdadf","#74878f","#93a5ad"]);
    for(let i=0;i<9;i++)g+=line([P(242+i*4.5,-68,4),P(242+i*4.5,-68,15)],"#566a74",1);
    g+=prism(245,-88,19,8,20,3,["#bccbd2","#6a7e87","#869aa3"])+cyl("z",19,22,262,-78,4.2,4.2,U(G.m))+cyl("z",19,22,272,-78,4.2,4.2,U(G.m));
    g+=prism(284,-90,0,16,22,16,["#b4c6cc","#617c85","#819ba2"]);
    for(let i=0;i<4;i++)g+=prism(300,-87+i*5,3,5,2.6,11,["#a2b6bc","#536d77","#779098"]);
    [-85,-79,-73].forEach(y=>{g+=line([P(292,y,16),P(292,y,24)],"#4b5f69",2.4)+poly(ring("z",24,292,y,1.8),"#c18a56","#7d5430",.5);});
    g+=prism(306,-96,0,9,14,13,["#c9d5da","#6c808a","#8a9ca4"]);
    if(animated)g+=M().fan(P(262,-78,22.2),3.7)+M().fan(P(272,-78,22.2),3.7)+M().flow([[282,-78,8],[284,-78,8]],"ac",1.8);
    s+=group("4",g);
    // weather station: mast, pyranometer plate, cup anemometer and logger cabinet
    g=prism(193,52,0,9,7,11,["#c9d5da","#6c808a","#8a9ca4"])+path3([[212,56,0],[212,56,36]],"#4a5d67",1.6)
      +poly([P(207,52,36),P(217,52,36),P(217,60,39),P(207,60,39)],"#4e7396","#2c4a66",.6)+path3([[212,56,36],[212,56,43]],"#4a5d67",1.1)
      +path3([[206,56,43],[218,56,43]],"#4a5d67",1.1)+poly(ring("x",206,56,43,1.8),"#d9e2e6","#52656f",.5)+poly(ring("x",218,56,43,1.8),"#d9e2e6","#52656f",.5);
    s+=group("6",g);
    // substation: fence posts, main transformer, two portal gantries and the outgoing conductor
    g="";
    [[335,28],[405,28],[405,100],[335,100]].forEach(([x,y])=>{g+=line([P(x,y,0),P(x,y,7)],"#7e8a8f",1.4);});
    g+=prism(352,44,0,32,22,22,["#b4c6cc","#617c85","#819ba2"]);
    for(let i=0;i<5;i++)g+=prism(376,46+i*3.9,4,7,2.2,15,["#a2b6bc","#536d77","#779098"]);
    g+=cyl("x",354,374,50,28,3.8,3.8,U(G.m));
    [48,55,62].forEach(y=>{g+=line([P(362,y,22),P(362,y,34)],"#4b5f69",2.4)+poly(ring("z",34,362,y,1.9),"#c18a56","#7d5430",.5);});
    [[348,40],[348,80]].forEach(([x,y])=>{g+=line([P(x,y,0),P(x,y,38)],"#6f828c",2.4);});
    g+=line([P(348,40,38),P(348,80,38)],"#5d7079",2.4);
    [46,60,74].forEach(y=>{g+=line([P(348,y,38),P(348,y,31)],"#d9e2e6",2.6);});
    g+=path3([[348,60,31],[348,60,38],[420,60,38]],HV,1.6);
    if(animated)g+=M().flow([[348,60,31],[348,60,38],[420,60,38]],"ac",1.8);
    s+=group("5",g);
    (track?[["1",56,-150,44],["2",14,-14,24],["3",206,-24,24]]:[["1",96,-165,42],["2",1,-18,9],["3",206,-30,24]]).concat([["4",260,-78,34],["5",364,56,44],["6",212,56,52]]).forEach(a=>{s+=mark(a[0],...a.slice(1));});
    return s;
  }
  function mount(host,options={}){
    const track=options.set==="track";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-solar",title:track?["Naperőmű napkövető sorokkal – térbeli berendezésnézet","Solar power plant with tracker rows – spatial equipment view"]:["Naperőmű – térbeli berendezésnézet","Solar power plant – spatial equipment view"],parts:track?partsTrack:parts,scene:()=>scene(!!options.animated,options.set),viewBox,narrowBox:null,minWidth:620,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:track?["Elvi, nem méretarányos berendezésnézet, általános talajra telepített, egytengelyes napkövető naperőmű. A billenés a napszakot szemlélteti. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual equipment view, not to scale, generic ground-mounted solar plant with single-axis trackers. The tilt illustrates the time of day. Not a specific plant, not operational data and not a switching instruction."]
        :["Elvi, nem méretarányos berendezésnézet, általános talajra telepített, rögzített dőlésszögű naperőmű. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual equipment view, not to scale, generic ground-mounted fixed-tilt solar plant. Not a specific plant, not operational data and not a switching instruction."]});
  }
  root.GFIsoSolar={mount,scene,parts,partsTrack,trackTables,LEAN,viewBox,TX,TY};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoSolar;
})(typeof window!=="undefined"?window:globalThis);

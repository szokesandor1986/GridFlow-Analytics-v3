/* EuroPhase – szén-dioxid-leválasztás és -tárolás (CCS) térhatású rajza (E28o), fejlesztés alatt: gázerőmű kéménnyel, elnyelőtorony, kihajtótorony, sűrítő, csővezeték a tenger alatt, és a felvágott talajtömb oldalán a zárókőzet meg a tárolókőzet.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét telep, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of carbon capture and storage; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Gázerőmű és kémény","Gas plant and chimney","A gázerőmű füstjében szén-dioxid van. Leválasztás nélkül mind a kéményen menne ki. Leválasztással a füst előbb az elnyelőtoronyba megy.","The flue gas of the gas plant contains carbon dioxide. Without capture all of it would leave through the chimney. With capture the flue gas first goes to the absorber."],
    ["2","Elnyelőtorony","Absorber","A füst alulról száll föl, felülről különleges folyadék csorog rá, és megköti a szén-dioxidot. Fent már tisztább füst távozik.","The flue gas rises from the bottom, a special liquid trickles onto it from above and binds the carbon dioxide. Cleaner flue gas leaves at the top."],
    ["3","Kihajtótorony","Stripper","Gőz melegíti a folyadékot, ettől elengedi a szén-dioxidot. A folyadék visszamegy az elnyelőtoronyba, és újra használható.","Steam heats the liquid, which then lets go of the carbon dioxide. The liquid returns to the absorber and can be used again."],
    ["4","Sűrítő","Compressor","Olyan sűrűre nyomja össze a szén-dioxidot, mint egy folyadék. Így elfér egy vékony csőben. Villamos motor hajtja.","It squeezes the carbon dioxide until it is as dense as a liquid, so it fits into a thin pipe. An electric motor drives it."],
    ["5","Csővezeték a tenger alatt","Pipeline under the sea","A parttól a tárolóig viszi a szén-dioxidot. Hosszabb útra hajóval is lehet szállítani.","It takes the carbon dioxide from the coast to the storage site. For longer distances it can also be shipped."],
    ["6","Zárókőzet","Cap rock","Tömör, vastag kőzetréteg a tároló fölött. Nem engedi föl a szén-dioxidot. Ilyen réteg tartotta lent a földgázt is.","A dense, thick layer of rock above the storage. It does not let the carbon dioxide rise. Such a layer kept natural gas down too."],
    ["7","Tárolókőzet","Storage rock","Likacsos homokkő, mélyen a tengerfenék alatt. A szén-dioxid a szemcsék közti résekbe megy, nem üregbe. A rajz nem méretarányos: a valóságban sokkal mélyebben van.","Porous sandstone deep under the seabed. The carbon dioxide goes into the gaps between the grains, not into a cavern. The drawing is not to scale: in reality it lies much deeper."]
  ];
  const GR0={x0:-210,x1:236,y0:-112,y1:40,z:-150},SX=112,SEA=-4,BED=-26,Z1=-78,Z2=-94,Z3=-126;
  const F=(x0,x1,z0,z1,c,st="none",sw=0)=>poly([P(x0,GR0.y1,z0),P(x1,GR0.y1,z0),P(x1,GR0.y1,z1),P(x0,GR0.y1,z1)],c,st,sw),S=(y0,y1,z0,z1,c,st="none",sw=0)=>poly([P(GR0.x1,y0,z0),P(GR0.x1,y1,z0),P(GR0.x1,y1,z1),P(GR0.x1,y0,z1)],c,st,sw);
  // zárt torony domború tetővel
  function tower(x,y,r,h,c){let s=cyl("z",0,h,x,y,r,r,U(c));for(let i=0;i<4;i++){const a=i*Math.PI/8,b=(i+1)*Math.PI/8;s+=cyl("z",h+r*.45*Math.sin(a),h+r*.45*Math.sin(b),x,y,r*Math.cos(a),Math.max(1,r*Math.cos(b)),U(c));}return s;}
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x,y-13,47),P(x,y+13,47)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x,y+o,47),P(x,y+o,42)],"#d9e2e6",2.4)).join("");
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0,60),P(GR0.x1,GR0.y0,10),P(GR0.x1,GR0.y1,GR0.z),P(GR0.x0,GR0.y1,GR0.z),P(-86,-70,150)]);}
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w});
    const top=animated?"#a9b9ac":"#cfd9cd",co="#8f63c9",tube=(pts,w=3.4)=>path3(pts,"#5f737d",w+1.8)+path3(pts,"#c9a2ff",w);
    // talaj és tenger felülnézetben, oldallapok
    let s=defs+poly([P(GR0.x0,GR0.y0,0),P(SX,GR0.y0,0),P(SX,GR0.y1,0),P(GR0.x0,GR0.y1,0)],top,"#5d6d64",.8)+poly([P(SX,GR0.y0,SEA),P(GR0.x1,GR0.y0,SEA),P(GR0.x1,GR0.y1,SEA),P(SX,GR0.y1,SEA)],"#9fd3ea","#4d8aa6",.8);
    s+=[-86,-52,-18,16].map(y=>line([P(136,y,SEA),P(156,y,SEA)],"#e3f3fa",1.2)+line([P(182,y+12,SEA),P(208,y+12,SEA)],"#e3f3fa",1.2)).join("");
    s+=poly([P(SX,GR0.y0,0),P(SX,GR0.y1,0),P(SX,GR0.y1,SEA),P(SX,GR0.y0,SEA)],"#8e7b62","none",0);
    s+=S(GR0.y0,GR0.y1,BED,SEA,"#4d9cc2")+S(GR0.y0,GR0.y1,Z1,BED,"#8e7b62")+S(GR0.y0,GR0.y1,Z3,Z2,"#c4a35a")+S(GR0.y0,GR0.y1,GR0.z,Z3,"#7a6a56");
    s+=F(GR0.x0,SX,Z1,0,"#b09a7c")+poly([P(SX,GR0.y1,0),P(SX+22,GR0.y1,BED),P(SX,GR0.y1,BED)],"#b09a7c","none",0)+poly([P(SX,GR0.y1,0),P(SX,GR0.y1,SEA),P(GR0.x1,GR0.y1,SEA),P(GR0.x1,GR0.y1,BED),P(SX+22,GR0.y1,BED)],"#6fb9d8","none",0)+F(SX,GR0.x1,Z1,BED,"#b09a7c")+F(GR0.x0,GR0.x1,GR0.z,Z3,"#94826a");
    s+=g("6",F(GR0.x0,GR0.x1,Z2,Z1,"#6d757a")+S(GR0.y0,GR0.y1,Z2,Z1,"#555d62"));
    s+=g("7",F(GR0.x0,GR0.x1,Z3,Z2,"#e6c987")+[0,1,2,3].map(r=>{let d="";for(let x=GR0.x0+6+(r%2)*5;x<GR0.x1;x+=10)d+=line([P(x,GR0.y1,Z2-5-r*7),P(x+2.4,GR0.y1,Z2-5-r*7)],"#a8853d",2);return d;}).join("")+poly([P(96,GR0.y1,Z2),P(226,GR0.y1,Z2),P(214,GR0.y1,Z2-10),P(188,GR0.y1,Z2-20),P(160,GR0.y1,Z2-22),P(130,GR0.y1,Z2-17),P(106,GR0.y1,Z2-9)],"rgba(143,99,201,.62)",co,1));
    s+=line([P(GR0.x0,GR0.y1,0),P(GR0.x0,GR0.y1,GR0.z),P(GR0.x1,GR0.y1,GR0.z),P(GR0.x1,GR0.y0,GR0.z),P(GR0.x1,GR0.y0,SEA)],"#6d5d48",.9)+line([P(GR0.x1,GR0.y1,SEA),P(GR0.x1,GR0.y1,GR0.z)],"#6d5d48",.9);
    // erőmű: csarnok, kémény, hálózat
    const ln=[[-186,-40,34],[-198,-96,42]];
    s+=g("1",pylon(-198,-96)+prism(-192,-74,0,84,64,34,["#eef2f3","#8fa1a9","#b9c6cb"])+[8,16,24].map(z=>line([P(-190,-9.8,z),P(-110,-9.8,z)],"#7a8d96",.9)).join("")+prism(-176,-60,34,20,20,12,["#dfe5e4","#8f9ea3","#b3c0c3"])+cyl("z",0,108,-86,-70,8,6.4,U(G.g))+bands("z",[88,98],-86,-70,7,"#c0564b",2.4)+path3([[-190,-52,40],[-198,-96,42]],"#ba7540",1.4));
    s+=flow([[-190,-52,40],[-198,-96,42]],"energy",1.4);
    // füst az elnyelőtoronyba
    const fg=[[-108,-34,12],[-52,-34,12]];
    s+=g("1",pipe(fg,"air",7))+flow(fg,"air",2);
    s+=g("2",tower(-32,-44,18,92,G.w)+bands("z",[22,46,70],-32,-44,18.3,"#8ea0a8",1)+cyl("z",99,116,-32,-44,4,4,U(G.g)));
    // folyadékkör a két torony között
    const rich=[[-16,-34,10],[10,-34,10],[10,-34,66],[26,-34,66]],lean=[[26,-34,20],[0,-34,20],[0,-34,80],[-15,-34,80]];
    s+=g("3",pipe(lean,"water",3.4)+pipe(rich,"hot",3.4)+prism(-6,-36,34,22,12,16,["#d7dfe2","#7f949d","#a3b4bb"]))+flow(rich,"primaryHot",1.5)+flow(lean,"water",1.5);
    const st=[[-108,-20,4],[-70,-20,4],[-70,6,4],[40,6,4],[40,-26,8]];
    s+=g("3",tower(40,-46,14,78,G.b)+bands("z",[20,40,60],40,-46,14.3,"#2f6680",1)+pipe(st,"steam",4))+flow(st,"steam",1.5);
    // sűrítő motorral
    const up=[[40,-46,84],[40,-46,96],[74,-46,96],[74,-46,44]],CZ=22,CY=-46;
    s+=g("4",prism(60,CY-18,0,48,36,7,Q.C.skid)+Q.turbine({t0:62,t1:84,c1:CY,c2:CZ,r0:15,r1:9,cut:true,stages:[66,71,76,81]})+cyl("x",84,90,CY,CZ,2.6,2.6,U(G.m))+cyl("x",90,106,CY,CZ,9,9,U(G.g))+bands("x",[95,101],CY,CZ,9.3)+tube(up,3.2))+flow(up,"air",1.5);
    // csővezeték a felvágott oldalon, kút a tárolóba
    const y=GR0.y1,cp=[[74,CY+16,12],[74,y,12],[74,y,-14],[104,y,-14],[126,y,-36],[160,y,-36],[160,y,Z2-8]];
    s+=g("5",tube(cp,3.4))+flow(cp,"air",1.6)+flow([[160,y,Z2-8],[206,y,Z2-8]],"air",1.4)+flow([[160,y,Z2-8],[116,y,Z2-8]],"air",1.4);
    for(const m of [["1",-150,-10,48],["2",-32,-44,58],["3",40,-46,52],["4",98,CY,40],["5",143,y,-36],["6",-70,y,(Z1+Z2)/2],["7",-70,y,(Z2+Z3)/2]])s+=mark(...m);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-ccs",title:["Szén-dioxid-leválasztás és -tárolás (CCS), térbeli rajz","Carbon capture and storage (CCS), spatial drawing"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Szemléltető rajz egy fejlesztés alatt álló technológiáról, nem méretarányos; a talaj elöl fölvágva látszik. Nem konkrét telep és nem üzemi mérés.","Illustrative drawing of a technology in development, not to scale; the ground is cut open at the front. Not a specific site and not operational measurement."]});
  }
  root.GFIsoCcs={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCcs;
})(typeof window!=="undefined"?window:globalThis);

/* EuroPhase – kis moduláris reaktor (SMR) térhatású rajza (E28n), tervezett típus: elöl felvágott talajtömb betonaknával, benne az acélburok és a reaktortartály, fölötte vízmedence hűtőcsövekkel, mellette turbinacsarnok és hálózat.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét telep, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a planned small modular reactor; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Reaktortartály","Reactor vessel","Magas, vastag falú acéltartály. A víz szivattyú nélkül kering benne: középen a forró, buborékos víz fölszáll, a fal mentén a hidegebb lesüllyed.","A tall steel vessel with thick walls. The water circulates in it without pumps: in the middle the hot water with bubbles rises, along the wall the colder water sinks."],
    ["2","Üzemanyag","Fuel","Uránrudak a tartály alján. Itt keletkezik a hő, ugyanúgy, mint a nagy atomerőművekben.","Uranium rods at the bottom of the vessel. The heat is made here, just as in large nuclear plants."],
    ["3","Acélburok","Steel containment","Zárt burok a tartály körül. Ennek kell bent tartania a sugárzó anyagot, ha a reaktorban valami elromlik.","A closed shell around the vessel. It has to keep the radioactive material inside if something goes wrong in the reactor."],
    ["4","Betonakna","Concrete shaft","Mély, kerek akna a földben, fölötte a reaktorépület. A föld véd, és kevesebb építmény kell a felszínen. A rajz elöl fölvágva mutatja.","A deep, round shaft in the ground with the reactor building above it. The ground gives protection, and fewer structures are needed on the surface. The drawing shows it cut open at the front."],
    ["5","Vízmedence hűtőcsövekkel","Water pool with cooling pipes","Leállás után a gőz ezekbe a csövekbe száll, lecsapódik, és magától visszafolyik. A medence vize lassan elforr, és viszi a hőt. Nem kell hozzá szivattyú.","After a shutdown the steam rises into these pipes, condenses and flows back by itself. The water of the pool slowly boils away and carries off the heat. No pump is needed."],
    ["6","Turbina és generátor","Turbine and generator","A reaktorból jövő gőz egyenesen a turbinát hajtja. A generátorból villamos energia megy a hálózatra.","The steam from the reactor drives the turbine directly. Electricity goes from the generator to the grid."],
    ["7","Hálózati csatlakozás","Grid connection","Transzformátor és távvezeték. Egy ilyen kis blokk a gyengébb hálózatra vagy egy bezárt szénerőmű helyére is befér.","Transformer and power line. Such a small unit also suits a weaker grid or the site of a closed coal plant."]
  ];
  const GR0={x0:-190,x1:216,y0:-110,y1:40,z:-128},CX=-104,CY=GR0.y1,R=56,W=7,TOP=78,BOT=-118,C0=26,V0=10.5;
  const lerp=(a,b,t)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("");
  // a metszősík az y = CY lap; mögötte félhengerek. AS: innentől látszik a hengerfal belülről
  const AS=Math.atan2(1,.854),W3=(r,a,z)=>P(CX+r*Math.cos(a),CY-r*Math.sin(a),z),F=(x0,x1,z0,z1,c,st="#46565d",sw=.7)=>poly([P(x0,CY,z0),P(x1,CY,z0),P(x1,CY,z1),P(x0,CY,z1)],c,st,sw);
  function inner(r,z0,z1,a,b,n=20){let s="";for(let i=0;i<n;i++){const p=AS+(Math.PI-AS)*i/n,q=AS+(Math.PI-AS)*(i+1)/n;s+=poly([W3(r,p,z0),W3(r,q,z0),W3(r,q,z1),W3(r,p,z1)],lerp(a,b,i/(n-1)),"none",0);}return s;}
  function outer(r,z0,z1,a,b,n=8){let s="";for(let i=0;i<n;i++){const p=AS*i/n,q=AS*(i+1)/n;s+=poly([W3(r,p,z0),W3(r,q,z0),W3(r,q,z1),W3(r,p,z1)],lerp(a,b,i/(n-1)),"none",0);}return s;}
  const disc=(r,z,c,st="#46565d")=>poly(Array.from({length:25},(_,i)=>W3(r,i*Math.PI/24,z)),c,st,.7);
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x,y-13,47),P(x,y+13,47)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x,y+o,47),P(x,y+o,42)],"#d9e2e6",2.4)).join("");
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0,40),P(GR0.x1,GR0.y0,56),P(GR0.x1,GR0.y1,GR0.z),P(GR0.x0,GR0.y1,GR0.z),P(CX-20,CY-R,TOP+16)]);}
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"";
    const top=animated?["#a9b9ac","#70827a","#8d9f93"]:["#cfd9cd","#8a9890","#a4b1a4"],soil="#b09a7c",soil2="#8e7b62";
    let s=defs+poly([P(GR0.x0,GR0.y0,0),P(GR0.x1,GR0.y0,0),P(GR0.x1,GR0.y1,0),P(GR0.x0,GR0.y1,0)],top[0],"#5d6d64",.8)+poly([P(GR0.x1,GR0.y0,0),P(GR0.x1,GR0.y1,0),P(GR0.x1,GR0.y1,GR0.z),P(GR0.x1,GR0.y0,GR0.z)],soil2,"#6d5d48",.8);
    // hátul: hálózat és transzformátor
    const ln=[[150,-52,32],[190,-84,42]];
    s+=g("7",pylon(190,-84)+Q.transformer({x:132,y:-64,z:0,w:24,d:22,h:20,fins:{n:3,off:1.5,pitch:6.4,lift:3,len:5,t:2.6,h:13},conservator:{from:3,to:19,at:5,up:7,r:3.4},bushings:{x:15,y:[5,11,17],h:8,w:2.2,r:1.6,sw:.5}})+[-7,0,7].map(d=>path3([[147,-53+d*.8,29],[190,-84+d*1.8,42]],"#ba7540",1.3)).join(""))+flow(ln,"energy",1.5);
    // a reaktorépület és az akna: külső fal jobbra, belső fal hátul
    s+=g("4",outer(R+W,0,TOP,"#c4ced2","#dfe6e8")+inner(R,BOT,TOP,"#8c9aa1","#d3dcdf")+disc(R,BOT,"#9aa7ad"));
    // medence a tető alatt: födém, víz, hűtőcsövek
    const coil=m=>[[CX+m*42,CY,50],[CX+m*20,CY,50],[CX+m*20,CY,44],[CX+m*42,CY,44],[CX+m*42,CY,38],[CX+m*20,CY,38]];
    s+=g("5",disc(R,54,"#a9dcee")+F(CX-R,CX+R,24,54,"#6fb9d8")+F(CX-R,CX+R,17,24,"#a7b2b8")+[1,-1].map(m=>path3(coil(m),"#7d4a22",4.4)+path3(coil(m),"#ffb36b",2.4)).join(""));
    // acélburok, benne a tartály
    s+=g("3",inner(C0,BOT+4,8,"#8fa3ad","#dfe8ec",14)+disc(C0,BOT+4,"#8fa3ad")+line([P(CX-C0,CY,8),P(CX-C0,CY,BOT+4),P(CX+C0,CY,BOT+4),P(CX+C0,CY,8),P(CX-C0,CY,8)],"#4d626c",2.6));
    const up=m=>[[CX+m*8,CY,4],[CX+m*8,CY,14],[CX+m*46,CY,14],[CX+m*46,CY,50],[CX+m*42,CY,50]],dn=m=>[[CX+m*20,CY,38],[CX+m*20,CY,-22],[CX+m*V0,CY,-22]];
    s+=g("5",[1,-1].map(m=>path3(up(m),"#5f737d",3)+path3(dn(m),"#5f737d",3)+path3(dn(m),"#7fc4e6",1.4)).join(""));
    s+=g("1",F(CX-V0,CX+V0,-104,4,"#e9f1f4","#3f535c",2)+F(CX-V0+1,CX+V0-1,-103,-22,"#7fc4e6","none",0)+[-5,0,5].map(d=>line([P(CX+d,CY,-66),P(CX+d,CY,-32)],"#4d7f9a",1.2)).join(""));
    s+=g("2",F(CX-6,CX+6,-94,-70,"#ff9a4a","#8a4a1c",.9)+[-3.6,-1.2,1.2,3.6].map(d=>line([P(CX+d,CY,-93),P(CX+d,CY,-71)],"#8a4a1c",.8)).join(""));
    s+=flow([[CX,CY,-68],[CX,CY,-24]],"primaryHot",1.5)+flow([[CX+8,CY,-28],[CX+8,CY,-98]],"water",1.3)+flow([[CX-8,CY,-28],[CX-8,CY,-98]],"water",1.3);
    // tető és metszett falak
    s+=g("4",disc(R+W,TOP+6,"#eef2f3")+F(CX-R-W,CX+R+W,TOP,TOP+6,"#c3ced3")+F(CX-R-W,CX-R,0,TOP,"#c3ced3")+F(CX+R,CX+R+W,0,TOP,"#c3ced3"));
    // a felvágott talaj eleje, az akna betonfala
    s+=F(GR0.x0,CX-R-W,GR0.z,0,soil,"#6d5d48",.8)+F(CX+R+W,GR0.x1,GR0.z,0,soil,"#6d5d48",.8)+F(CX-R-W,CX+R+W,GR0.z,BOT-6,soil,"none",0)+g("4",F(CX-R-W,CX-R,BOT-6,0,"#c3ced3")+F(CX+R,CX+R+W,BOT-6,0,"#c3ced3")+F(CX-R-W,CX+R+W,BOT-6,BOT,"#c3ced3"));
    // turbinacsarnok: nyitott gépalap, gőzvezeték, turbina, generátor
    const st=[[CX+V0,CY,-4],[CX+R+W+4,CY,-4],[CX+R+W+4,CY,20],[-22,CY-30,20],[-22,-6,20]],fw=[[30,-2,4],[30,CY-8,4],[CX+R+W+14,CY-8,4]],SY=-6,SZ=24;
    s+=g("6",prism(-34,-38,0,168,64,6,["#dfe4e2","#9aa5a2","#bcc6c3"])+prism(-8,-22,6,70,32,9,["#cbd7dc","#5b8193","#7aa0b2"])+Q.turbine({t0:-14,t1:14,c1:SY,c2:SZ,r0:8,r1:12,cut:true,hot:true,stages:[-10,-3,4,10]})+cyl("x",14,20,SY,SZ,2.4,2.4,U(G.m))+Q.turbine({t0:20,t1:58,c1:SY,c2:SZ,r0:11,r1:19,cut:true,stages:[25,34,43,53]})+cyl("x",58,70,SY,SZ,2.4,2.4,U(G.m))+Q.generator({axis:"x",t0:70,t1:112,c1:SY,c2:SZ,r:13,bands:[78,87,96,105],collars:[{len:5,r:7}],box:{t:12,u:-6,v:12,len:14,w:12,h:5}}));
    const cab=[[110,-6,38],[124,-6,38],[124,-52,30],[138,-52,24]];
    s+=g("6",path3(st,"#5f737d",5.4)+path3(st,"#f3d9c4",3)+path3(cab,"#ba7540",1.8))+flow(st,"steam",1.6)+flow(cab,"energy",1.5);
    for(const m of [["1",CX,CY,-8],["2",CX-20,CY,-82],["3",CX+C0-4,CY,-108],["4",CX-R-3,CY,-60],["5",CX,CY,44],["6",44,-6,52],["7",190,-84,62]])s+=mark(...m);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-smr",title:["Kis moduláris reaktor (SMR), térbeli rajz","Small modular reactor (SMR), spatial drawing"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Szemléltető rajz egy tervezett típusról, nem méretarányos; a talaj, az akna és az épület elöl fölvágva látszik, a turbinacsarnok fala hiányzik. Nem konkrét telep és nem üzemi mérés.","Illustrative drawing of a planned type, not to scale; the ground, the shaft and the building are cut open at the front, and the walls of the turbine hall are left out. Not a specific site and not operational measurement."]});
  }
  root.GFIsoSmr={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoSmr;
})(typeof window!=="undefined"?window:globalThis);

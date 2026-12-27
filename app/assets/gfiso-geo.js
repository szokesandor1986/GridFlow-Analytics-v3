/* EuroPhase – geotermikus erőmű térhatású rajza (E28c): a földtömb elöl átvágva, benne a két kút és a forró vizes réteg; a felszínen hőcserélő, turbina, hűtő, üvegház.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a binary geothermal plant; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Termelőkút","Production well","Acélcsővel bélelt, mély fúrt kút. Ezen át jön fel a forró víz, gyakran szivattyú segítségével.","A deep drilled well lined with steel pipe. The hot water comes up through it, often with the help of a pump."],
    ["2","Forró vizes kőzetréteg","Hot water-bearing rock","A víz a kőzet apró réseiben mozog, és közben átveszi a mélység hőjét. A visszasajtolt víz ugyanitt melegszik föl újra.","The water moves in the tiny gaps of the rock and takes over the heat of the depth. The returned water warms up here again."],
    ["3","Hőcserélő","Heat exchanger","A forró víz átadja a hőjét egy könnyen forró anyagnak, például butánnak. A kettő nem keveredik, csőfal választja el őket.","The hot water hands over its heat to a substance that boils easily, such as butane. The two do not mix, a tube wall separates them."],
    ["4","Turbina és generátor","Turbine and generator","A nyomás alatt elforrt anyag gőze megforgatja a turbinát, az pedig a generátort.","The vapour of the substance boiled under pressure turns the turbine, and the turbine turns the generator."],
    ["5","Hűtő","Cooler","Ventilátorok fújják át a levegőt a csövek között. A gőz itt újra folyadékká válik, és visszamegy a hőcserélőbe.","Fans blow air between the tubes. The vapour turns back into liquid here and returns to the heat exchanger."],
    ["6","Üvegház","Greenhouse","Az erőműből kijövő víz még elég meleg a fűtéshez. Üvegházat, lakásokat vagy fürdőt láthat el hővel.","The water leaving the plant is still warm enough for heating. It can supply greenhouses, homes or baths with heat."],
    ["7","Visszasajtoló kút","Reinjection well","A lehűlt vizet távolabb visszanyomják a mélybe. Így megmarad a réteg nyomása, és a sós víz nem kerül a patakokba.","The cooled water is pushed back into the depth further away. This keeps up the pressure of the layer, and the salty water does not reach the streams."],
    ["8","Transzformátor és kivezetés","Transformer and line outlet","A transzformátor a hálózat szintjére emeli a feszültséget, innen vezeték viszi tovább a villamos energiát.","The transformer raises the voltage to the level of the grid, and a line carries the electrical energy on."]
  ];
  // x: a termelőkúttól a visszasajtoló kút felé, y: hátra, z: fölfelé; a felszín z = 0, a metszetsík y = 0
  const X0=-140,X1=186,D=136,ZB=-150,XP=-112,XI=162,ZR=-124;
  function viewBox(){return boxOf([P(X0,-D,0),P(X1,-D,10),P(X1,0,ZB),P(X0,0,ZB),P(40,-D,62),P(-96,-124,58),P(-150,-150,46),P(X0,0,10)],6);}
  const BASE=["#cfd4cf","#8f9a98","#a9b3b0"];
  const S=(x,z)=>P(x,.4,z),flat=(pts,fill,stroke="none",sw=0)=>poly(pts.map(([x,z])=>S(x,z)),fill,stroke,sw);
  const LAYERS=[[0,-10,"#8aa36a"],[-10,-38,"#b9a684"],[-38,-70,"#a58b6c"],[-70,-104,"#a07458"],[-104,ZB,"#9a5a44"]];
  function ground(){
    let s=prism(X0,-D,ZB,X1-X0,D,-ZB,["#b9cf9e","#9a5a44","#8b6b55"]);
    for(const [a,b,c] of LAYERS)s+=flat([[X0,a],[X1,a],[X1,b],[X0,b]],c)+poly([P(X1+.3,0,a),P(X1+.3,-D,a),P(X1+.3,-D,b),P(X1+.3,0,b)],Q.mix(c,"#3a2b22",.18),"none",0);
    return s+line([S(X0,0),S(X1,0)],"#5e7143",1)+line([P(X1,0,0),P(X1,-D,0)],"#5e7143",1);
  }
  function reservoir(){
    let s=flat([[X0,ZR+13],[X1,ZR+13],[X1,ZR-11],[X0,ZR-11]],"#d0603c")+poly([P(X1+.4,0,ZR+13),P(X1+.4,-D,ZR+13),P(X1+.4,-D,ZR-11),P(X1+.4,0,ZR-11)],"#a94a2e","none",0);
    for(let i=0;i<54;i++){const x=X0+6+((i*.7548777)%1)*(X1-X0-12),z=ZR-8+((i*.569840291)%1)*18;s+=poly(Array.from({length:8},(_,j)=>S(x+(1.4+i%3*.5)*Math.cos(j*Math.PI/4),z+(1.2+i%3*.4)*Math.sin(j*Math.PI/4))),i%3?"#f2a27f":"#7fc0d8","none",0);}
    return s;
  }
  const well=(x,col)=>flat([[x-4.5,0],[x+4.5,0],[x+4.5,-46],[x-4.5,-46]],"#d5dcdc","#52656f",.7)+flat([[x-3,-46],[x+3,-46],[x+3,ZR-4],[x-3,ZR-4]],"#c2cbcb","#52656f",.7)+flat([[x-1.7,0],[x+1.7,0],[x+1.7,ZR-4],[x-1.7,ZR-4]],col);
  const head=(x,y)=>cyl("z",0,5,x,y,5,5,U(G.w))+cyl("z",5,15,x,y,2.6,2.6,U(G.m))+bands("z",[8,12],x,y,2.8,"#a8342a",1.6)+cyl("x",x-6,x+6,y,16,2.2,2.2,U(G.h));
  function fan(x,y,z,r,animated){
    let s=cyl("z",z,z+6,x,y,r,r-1.5,U(G.w));
    if(animated)return s+M().rotor("z",P(x,y,z+6.2),"fan",poly(M().circle(r-2),"#51666f","#36505b",.6)+[0,1,2,3].map(i=>{const a=i*Math.PI/2;return poly([M().round(2,a-.3),M().round(r-3,a-.3),M().round(r-3,a+.25),M().round(2,a+.5)],"#dbe5e8","#46565f",.5);}).join("")+poly(M().circle(2.4),"#e2b36a","#8a6428",.5));
    return s+poly(ring("z",z+6.2,x,y,r-2),"#51666f","#36505b",.6)+[0,1,2,3].map(i=>{const a=i*Math.PI/2,p=(q,b)=>P(x+q*Math.cos(b),y+q*Math.sin(b),z+6.3);return poly([p(2,a-.3),p(r-3,a-.3),p(r-3,a+.25),p(2,a+.5)],"#dbe5e8","#46565f",.5);}).join("");
  }
  function greenhouse(x,y,w,d){
    // hat egymás melletti nyeregtető; a hátsótól az elülsőig rajzolva
    let s=poly([P(x,y+1,.4),P(x+w,y+1,.4),P(x+w,y+d,.4),P(x,y+d,.4)],"#8a6f4d","none",0);const n=3,k=w/n;
    for(let i=0;i<n;i++){const a=x+i*k,b=a+k,m=a+k/2,g="rgba(214,238,236,.62)",e="#5f7f86";
      for(let j=0;j<5;j++){const v=y+6+j*(d-10)/4;s+=line([P(m-4,v,1),P(m-4,v,6)],"#3f7a44",2.4)+line([P(m+4,v,1),P(m+4,v,7)],"#4d8f50",2.4);}
      s+=poly([P(a,y,0),P(b,y,0),P(b,y,12),P(m,y,19),P(a,y,12)],g,e,.8)+poly([P(a,y,12),P(m,y,19),P(m,y+d,19),P(a,y+d,12)],"rgba(236,248,247,.72)",e,.8)+poly([P(m,y,19),P(b,y,12),P(b,y+d,12),P(m,y+d,19)],"rgba(188,220,219,.72)",e,.8)+poly([P(a,y+d,0),P(b,y+d,0),P(b,y+d,12),P(m,y+d,19),P(a,y+d,12)],g,e,.8);}
    return s+poly([P(x+w,y,0),P(x+w,y+d,0),P(x+w,y+d,12),P(x+w,y,12)],"rgba(188,220,219,.6)","#5f7f86",.8);
  }
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x-12,y,48),P(x+12,y,48)],"#5f737d",2.2)+[-12,0,12].map(o=>line([P(x+o,y,48),P(x+o,y,43)],"#d9e2e6",2.4)).join("");
  function scene(animated=false){
    const GR=K.grouper(parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"";
    const HOT="#c9603a",WARM="#c79a54",BUT="#5b9a74",COLD="#4d8296";
    let s=defs+ground()+g("2",reservoir())+flow([[XI-14,.6,ZR+5],[30,.6,ZR+5],[XP+14,.6,ZR+5]],"primaryHot",1.8)+flow([[XI-14,.6,ZR-6],[30,.6,ZR-6],[XP+14,.6,ZR-6]],"primaryHot",1.8);
    // hátulról előre: transzformátor és vezeték, hűtő, turbina, hőcserélő, üvegház, kútfejek
    const cab=[[-6,-98,6],[-34,-98,6],[-34,-112,8]];
    s+=g("8",prism(-70,-128,0,58,34,1.6,["#cfd4cf","#8f9a98","#a9b3b0"])+Q.transformer({x:-52,y:-122,z:1.6,w:18,d:20,h:16,fins:{n:3,off:1.5,pitch:6,lift:3,len:4,t:2.4,h:10},bushings:{x:9,y:[4,10,16],h:7,w:2,r:1.5,sw:.5}})+path3(cab,"#ba7540",1.8)+pylon(-96,-124)+[-12,0,12].map((o,i)=>path3([[-43,-118+i*6,24.6],[-96+o,-124,43]],"#ba7540",1.2)+path3([[-96+o,-124,43],[-150+o,-150,40]],"#ba7540",1.1)).join(""))+flow(cab,"energy",1.6)+flow([[-43,-112,24.6],[-96,-124,43],[-150,-150,40]],"energy",1.4);
    s+=g("5",[[40,-124],[136,-124],[40,-84],[136,-84]].map(([x,y])=>line([P(x,y,0),P(x,y,20)],"#5f737d",2.4)).join("")+prism(36,-128,20,104,48,9,["#c7d3d7","#7a8d96","#9bacb3"])+Array.from({length:12},(_,i)=>line([P(40+i*8.6,-80,21),P(40+i*8.6,-80,28)],"#5a6c75",.8)).join("")+fan(62,-104,29,19,animated)+fan(113,-104,29,19,animated))+flow([[62,-104,37],[62,-104,58]],"air",1.4)+flow([[113,-104,37],[113,-104,58]],"air",1.4);
    // butángőz a turbinától a hűtőbe, folyadék vissza
    const v1=[[-52,-58,20],[-52,-58,30],[-22,-58,30],[-22,-84,30],[-22,-84,19]],v2=[[8,-84,20],[8,-84,34],[24,-84,34],[24,-104,25],[36,-104,25]],v3=[[60,-80,22],[60,-66,22],[60,-66,4],[-14,-66,4],[-14,-46,8],[-22,-46,8]];
    s+=g("4",prism(-34,-100,0,92,32,4,BASE)+Q.turbine({axis:"x",t0:-28,t1:10,c1:-84,c2:15,r0:6,r1:11,bands:[-18,-8,2]})+Q.generator({axis:"x",t0:16,t1:44,c1:-84,c2:15,r:10,bands:[24,34],collars:[{len:5,r:6}]})+cyl("x",10,16,-84,15,2.4,2.4,U(G.m)));
    s+=g("5",path3(v2,BUT,3.6))+flow(v2,"air",1.8)+g("3",path3(v3,COLD,3))+flow(v3,"water",1.6);
    s+=g("3",prism(-84,-62,0,8,26,5,BASE)+prism(-32,-62,0,8,26,5,BASE)+cyl("x",-92,-18,-49,16,11,11,U(G.w))+bands("x",[-84,-26],-49,16,11.3,"#4d606a",1.4)+path3(v1,BUT,3.6))+flow(v1,"air",1.8);
    // meleg víz: hőcserélő – üvegház – visszasajtoló kút
    const h1=[[XP+4,-10,10],[XP+4,-49,10],[-92,-49,10]],h2=[[-70,-38,10],[-70,-26,4],[70,-26,4],[78,-26,4]],h3=[[136,-26,4],[XI,-26,4],[XI,-12,4],[XI,-10,9]];
    s+=g("1",path3(h1,HOT,4))+flow(h1,"primaryHot",2)+g("6",path3(h2,WARM,3.6))+flow(h2,"steam",1.8)+g("6",greenhouse(78,-66,60,56))+g("7",path3(h3,COLD,3.6))+flow(h3,"water",1.8);
    s+=g("1",well(XP,"#e98a5c")+head(XP,-6))+g("7",well(XI,"#7fc0d8")+head(XI,-6))+flow([[XP,.6,ZR+8],[XP,.6,-4]],"primaryHot",2)+flow([[XI,.6,-4],[XI,.6,ZR+8]],"water",2);
    for(const a of [["1",XP+13,1,-58],["2",24,1,ZR+1],["3",-58,-38,18],["4",26,-74,18],["5",88,-80,30],["6",108,-9,12],["7",XI-13,1,-58],["8",-42,-104,18]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-geo",title:["Geotermikus erőmű","Geothermal power plant"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"3",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos rajz: a kutak a valóságban több kilométer mélyek, és messzebb vannak egymástól. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual drawing, not to scale: in reality the wells are kilometres deep and further apart. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoGeo={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoGeo;
})(typeof window!=="undefined"?window:globalThis);

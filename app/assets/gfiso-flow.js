/* EuroPhase – folyadékáramos akkumulátor térhatású rajza (E28m): két fölnyitott tartály a kétféle folyadékkal, szivattyúk, cellakötegek, átalakító, transzformátor, hálózati csatlakozás.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét telep, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a vanadium flow battery; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,ring,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Cellakötegek","Cell stacks","Itt lesz a folyadékból villamos energia, és töltéskor fordítva. Sok vékony cella áll egymás mellett, mindegyikben egy hártya két folyadék között. Több köteg nagyobb teljesítményt ad.","Here the liquid turns into electricity, and the other way round during charging. Many thin cells stand side by side, each with a membrane between two liquids. More stacks give more power."],
    ["2","Negatív folyadék tartálya","Tank of the negative liquid","Savas víz föloldott vanádiummal. Töltve lila, lemerülve zöld. A folyadék szintje nem változik, csak a színe. A rajz fölnyitva mutatja a tartályt.","Acidic water with dissolved vanadium. It is violet when charged and green when discharged. The level of the liquid does not change, only its colour. The drawing shows the tank cut open."],
    ["3","Pozitív folyadék tartálya","Tank of the positive liquid","Ugyanaz a fém, más állapotban. Töltve sárga, lemerülve kék. A két tartály mérete dönti el, hány óráig bírja a tároló.","The same metal in another state. It is yellow when charged and blue when discharged. The size of the two tanks decides how many hours the store can last."],
    ["4","Szivattyúk","Pumps","Ezek keringetik a folyadékot a tartály és a cellák között. Ha leállnak, a töltés a tartályokban marad.","They move the liquid between the tank and the cells. When they stop, the charge stays in the tanks."],
    ["5","Csövek","Pipes","Két külön kör, mert a két folyadéknak nem szabad keverednie. Saválló műanyagból készülnek.","Two separate circuits, because the two liquids must not mix. They are made of acid-resistant plastic."],
    ["6","Átalakító és transzformátor","Converter and transformer","A cellák egyenárama itt lesz a hálózathoz illő váltakozó, és itt kap nagyobb feszültséget. Töltéskor visszafelé működik.","Here the direct current of the cells becomes alternating current for the grid and gets a higher voltage. During charging it works backwards."],
    ["7","Hálózati csatlakozás","Grid connection","Innen jön a töltés, ha sok a nap- vagy a szélenergia, és ide megy vissza, amikor kevés.","The charge comes from here when there is plenty of solar or wind energy, and goes back here when there is little."]
  ];
  const GR0={x0:-252,x1:250,y0:-118,y1:92},R=46,RT=5,H=92,LV=80,A=[-176,-34],B=[-52,-34];
  const FI=Math.atan2(1,.854),ON=(c,r,a,z)=>[c[0]+r*Math.cos(a),c[1]+r*Math.sin(a),z],lerp=(a,b,t)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("");
  const half=(c,r,z,n=24)=>Array.from({length:n+1},(_,i)=>P(...ON(c,r,FI+Math.PI/2+i*Math.PI/n,z))),S=(c,u,z)=>P(...ON(c,u,FI-Math.PI/2,z));
  // fölnyitott tartály: hátsó belső fal, perem, metszett fal, benne a folyadék a metszősíkban
  function tank(c,col){
    const lo=half(c,R,0),hi=half(c,R,H),out=half(c,R+RT,H);let s=poly(ring("z",.4,c[0],c[1],R+RT),"#c3ccce","#6b777b",.8);
    for(let i=0;i<24;i++)s+=poly([lo[i],lo[i+1],hi[i+1],hi[i]],lerp("#eef3f5","#b3c2c9",Math.abs(i-15)/15),"none",0);
    s+=poly(hi.concat(out.slice().reverse()),"#f4f7f8","#5f6d73",.8);
    s+=[[-R-RT,-R],[R,R+RT]].map(w=>poly([S(c,w[0],0),S(c,w[1],0),S(c,w[1],H),S(c,w[0],H)],"#d3dde1","#5f6d73",.8)).join("");
    s+=poly(half(c,R,LV).concat([S(c,R,LV)]),lerp(col,"#ffffff",.35),"#46565d",.6)+poly([S(c,-R,0),S(c,R,0),S(c,R,LV),S(c,-R,LV)],col,"#46565d",.7);
    return s+[.25,.5,.75].map(t=>line([S(c,-R+6,LV*t),S(c,-R+20,LV*t)],"#ffffff",1.2)).join("");
  }
  const NEG="#8f63dc",POS="#e6b52c",pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x,y-13,47),P(x,y+13,47)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x,y+o,47),P(x,y+o,42)],"#d9e2e6",2.4)).join("");
  // egy cellaköteg: véglapok, közöttük váltakozó lapok
  function stack(x,y,z){let s=prism(x,y,z,6,30,30,["#dfe7ea","#87969d","#aebbc1"]);for(let i=0;i<9;i++)s+=prism(x+6+i*5,y+2,z+1,5,26,27,[["#b79cf0","#7f57cc","#9a74e0"],["#f5d976","#c9981c","#e0b233"]][i%2]);return s+prism(x+51,y,z,6,30,30,["#dfe7ea","#87969d","#aebbc1"]);}
  function pumpAt(x,y,c){return prism(x-10,y-8,0,20,16,3,["#dfe4e2","#9aa5a2","#bcc6c3"])+prism(x-8,y-6,3,16,12,12,["#e7edef","#7f8e94","#a9b7bd"])+M().fan(P(x,y,15.4),6)+line([P(x-8,y+6.2,6),P(x+8,y+6.2,6)],c,2.4);}
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0,30),P(GR0.x1,GR0.y0,34),P(GR0.x1,GR0.y1),P(GR0.x0,GR0.y1),P(A[0],A[1]-50,104)]);}
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,c,w=4)=>path3(pts,"#46565d",w+2)+path3(pts,c,w);
    let s=defs+prism(GR0.x0,GR0.y0,-4,GR0.x1-GR0.x0,GR0.y1-GR0.y0,4,animated?["#a9b9ac","#70827a","#8d9f93"]:["#cfd9cd","#8a9890","#a4b1a4"]);
    // hátul jobbra: hálózat, transzformátor, átalakító
    const cab=[[70,-20,16],[70,-62,16],[96,-62,16]],ln=[[196,-70,34],[232,-92,42]];
    s+=g("7",pylon(232,-92));
    s+=g("6",Q.transformer({x:172,y:-86,z:0,w:26,d:24,h:22,fins:{n:3,off:1.5,pitch:7,lift:3,len:5,t:2.6,h:14},conservator:{from:3,to:21,at:6,up:7,r:3.4},bushings:{x:16,y:[5,12,19],h:8,w:2.2,r:1.6,sw:.5}}));
    s+=g("7",[-7,0,7].map(d=>path3([[188,-74+d,30],[232,-92+d*1.8,42]],"#ba7540",1.3)).join(""))+flow(ln,"energy",1.5);
    s+=g("6",path3([[146,-70,12],[172,-74,12]],"#ba7540",2.4)+prism(96,-88,0,50,36,34,["#f3f6f7","#8f9ea3","#c3ced3"])+[0,1,2,3].map(i=>line([P(102,-51.8,8+i*6),P(140,-51.8,8+i*6)],"#5f737d",1.4)).join("")+path3(cab,"#ba7540",2.2))+flow(cab,"energy",1.6);
    // tartályok
    s+=g("2",tank(A,NEG))+g("3",tank(B,POS));
    // cellakötegek állványon
    const rackX=60;
    s+=g("1",prism(rackX-4,-14,0,128,44,8,["#dfe4e2","#9aa5a2","#bcc6c3"])+stack(rackX,-8,8)+stack(rackX+62,-8,8)+[0,62].map(d=>line([P(rackX+d+2,22.2,40),P(rackX+d+55,22.2,40)],"#5f737d",1.6)).join(""));
    // csövek: két külön kör, elöl
    const n1=[[A[0]+30,A[1]+44,8],[A[0]+30,64,8],[6,64,8]],n2=[[26,64,8],[88,64,8],[88,24,16]],p1=[[B[0]+30,B[1]+44,8],[B[0]+30,40,8],[6,40,8]],p2=[[26,40,8],[150,40,8],[150,24,16]];
    s+=g("5",pipe(p1,POS)+pipe(p2,POS)+pipe(n1,NEG)+pipe(n2,NEG))+flow(p1,"water",1.5)+flow(p2,"water",1.5)+flow(n1,"water",1.5)+flow(n2,"water",1.5);
    s+=g("4",pumpAt(16,40,POS)+pumpAt(16,64,NEG));
    for(const m of [["1",rackX+90,8,50],["2",...ON(A,18,FI+Math.PI,H+10)],["3",...ON(B,18,FI+Math.PI,H+10)],["4",16,64,28],["5",-80,64,18],["6",121,-70,46],["7",232,-92,62]])s+=mark(...m);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-flow",title:["Folyadékáramos akkumulátor, térbeli rajz","Flow battery, spatial drawing"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Szemléltető rajz, nem méretarányos; a tartályok elölről nyitva látszanak, a visszatérő csövek nincsenek kirajzolva. Nem konkrét telep és nem üzemi mérés.","Illustrative drawing, not to scale; the tanks are shown open at the front and the return pipes are not drawn. Not a specific site and not operational measurement."]});
  }
  root.GFIsoFlow={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoFlow;
})(typeof window!=="undefined"?window:globalThis);

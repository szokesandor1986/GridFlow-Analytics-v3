/* EuroPhase – lendkerekes tároló térhatású rajza (E28k): fölnyitott légüres ház a koronggal, két zárt gép, vákuumszivattyú, átalakító, akkumulátorok, hálózat.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét telep, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a flywheel energy store; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Acélkorong","Steel disc","Nehéz, tömör korong. Az energia a forgásában van: ha gyorsul, tölt, ha lassul, visszaadja. Minél gyorsabban forog, annál több fér bele.","A heavy, solid disc. The energy is in its rotation: speeding up charges it, slowing down gives the energy back. The faster it spins, the more it holds."],
    ["2","Légüres ház","Vacuum housing","Erős acélház, amelyből kiszivattyúzták a levegőt, hogy a korongot semmi se fékezze. Ha a korong megsérülne, a ház fogja föl a darabjait. Az egyiket a rajz fölnyitva mutatja.","A strong steel housing with the air pumped out, so that nothing brakes the disc. If the disc were damaged, the housing would catch the pieces. The drawing shows one of them cut open."],
    ["3","Motor és generátor","Motor and generator","Ugyanaz a gép pörgeti föl a korongot, és ugyanez fékezi le, amikor a hálózatnak kell az energia. Fékezéskor villamos energiát termel.","The same machine speeds the disc up and slows it down when the grid needs the energy. While braking it generates electricity."],
    ["4","Vákuumszivattyú","Vacuum pump","Időnként újra kiszívja a házakba beszivárgó levegőt. Kevés energiát használ, de nélküle a korong hamar kifulladna.","From time to time it removes the air that leaks into the housings. It uses little energy, but without it the disc would soon run down."],
    ["5","Átalakító","Converter","A korong fordulata folyton változik, a hálózaté nem. Az átalakító illeszti össze a kettőt, és ezredmásodpercek alatt irányt vált.","The speed of the disc keeps changing, that of the grid does not. The converter matches the two and changes direction within milliseconds."],
    ["6","Akkumulátorok","Batteries","Gyakori társai a lendkeréknek: ők a lassú, hosszú változásokat veszik át, a lendkerék pedig a gyors rángásokat, amelyek koptatnák őket.","Common partners of flywheels: they take over the slow, long changes, while the flywheel deals with the fast jerks that would wear them out."],
    ["7","Transzformátor és hálózat","Transformer and grid","Ezen át jön és megy az energia. A telep a hálózat frekvenciáját figyeli, és aszerint tölt vagy kisüt.","The energy comes and goes through here. The plant watches the frequency of the grid and charges or discharges accordingly."]
  ];
  const GR0={x0:-240,x1:262,y0:-158,y1:72},CX=-150,CY=0,RI=54,RT=8,H=48,DR=45;
  // FI: a néző iránya az alaprajzon; hozzá mérve a hengerfal hátsó fele látszik belülről
  const FI=Math.atan2(1,.854),at=(r,a,z)=>[CX+r*Math.cos(a),CY+r*Math.sin(a),z],lerp=(a,b,t)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("");
  const half=(r,z,n=24)=>Array.from({length:n+1},(_,i)=>P(...at(r,FI+Math.PI/2+i*Math.PI/n,z)));
  function openHouse(){
    const lo=half(RI,4),hi=half(RI,H),out=half(RI+RT,H),ol=half(RI+RT,0);let s=cyl("z",0,4,CX,CY,RI+RT,RI+RT,U(G.g))+poly(ring("z",4.1,CX,CY,RI),"#8fa1a9","#5f6d73",.7);
    for(let i=0;i<24;i++)s+=poly([lo[i],lo[i+1],hi[i+1],hi[i]],lerp("#dfe7ea","#8ea2ab",Math.abs(i-15)/15),"none",0);
    return s+poly([ol[0],lo[0],hi[0],out[0]],"#7f949d","#4f5d63",.7)+poly(hi.concat(out.slice().reverse()),"#c6d2d6","#5f6d73",.8)+poly([ol[24],lo[24],hi[24],out[24]],"#93a6ae","#4f5d63",.7);
  }
  function motor(x,y,z){return cyl("z",z,z+4,x,y,17,17,U(G.w))+cyl("z",z+4,z+32,x,y,14,14,U(G.b))+bands("z",[z+10,z+17,z+24],x,y,14.3,"#2f5f78",1)+cyl("z",z+32,z+36,x,y,9,9,U(G.w))+prism(x+8,y+6,z+9,11,11,11,["#dbe4e8","#6f8791","#a8bac2"]);}
  function unit(x,y){return cyl("z",0,H,x,y,RI-6,RI-6,U(G.w))+bands("z",[7,H-7],x,y,RI-5.6,"#7a8d96",1.2)+poly(ring("z",H+.2,x,y,RI-14),"none","#8ea0a8",.9)+motor(x,y,H);}
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x-13,y,47),P(x+13,y,47)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x+o,y,47),P(x+o,y,42)],"#d9e2e6",2.4)).join("");
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0,30),P(GR0.x1,GR0.y0),P(GR0.x1,GR0.y1),P(GR0.x0,GR0.y1),P(-130,-104,100)]);}
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w}),cable=(pts)=>path3(pts,"#ba7540",2.2);
    let s=defs+prism(GR0.x0,GR0.y0,-4,GR0.x1-GR0.x0,GR0.y1-GR0.y0,4,animated?["#aab8b6","#70827f","#8d9f9b"]:["#d0d8d1","#8a9890","#a4b1a8"]);
    // hátul: két zárt gép, transzformátor és vezeték
    s+=g("7",Q.transformer({x:196,y:-120,z:0,w:22,d:20,h:20,fins:{n:3,off:1.5,pitch:5.8,lift:3,len:5,t:2.6,h:13},conservator:{from:2,to:17,at:5,up:7,r:3.4},bushings:{x:14,y:[4,10,16],h:8,w:2.2,r:1.6,sw:.5}})+pylon(244,-112)+[-7,0,7].map(d=>path3([[210,-110+d*.7,28],[244+d*2,-112,42]],"#ba7540",1.3)).join(""));
    const vac=[[-150,-88,12],[-196,-88,12],[-196,-88,6],[-196,-20,6]];
    s+=g("2",unit(-104,-104))+g("2",unit(4,-104));
    s+=g("4",pipe(vac,"air",3));
    // a felnyitott gép
    s+=g("2",openHouse());
    const hub=[0,45,90,135,180,225,270,315].map(d=>{const t=d*Math.PI/180,q=(r,o)=>[+(r*Math.cos(t+o)).toFixed(2),+(r*Math.sin(t+o)).toFixed(2)];return poly([q(15,-.1),q(DR-5,-.035),q(DR-5,.035),q(15,.1)],"#8fb3c4","#4d6873",.5);}).join("");
    s+=g("1",cyl("z",4,13,CX,CY,8,8,U(G.g))+cyl("z",13,31,CX,CY,DR,DR,U(G.b))+M().rotor("z",P(CX,CY,31.2),"flywheel",'<circle r="'+DR+'" fill="#000" fill-opacity="0" stroke="none" pointer-events="none"/>'+hub)+cyl("z",31,H,CX,CY,5,5,U(G.g)));
    // a gerenda tartja a villamos gépet a korong fölött
    const a=FI+Math.PI/2,ux=Math.cos(a),uy=Math.sin(a),w=9,L=RI+RT,cor=(u,v,z)=>P(CX+ux*u-uy*v,CY+uy*u+ux*v,z);
    s+=g("3",poly([cor(-L,-w,H+5),cor(L,-w,H+5),cor(L,w,H+5),cor(-L,w,H+5)],"#dfe7ea","#5f6d73",.8)+poly([cor(-L,-w,H),cor(L,-w,H),cor(L,-w,H+5),cor(-L,-w,H+5)],"#93a6ae","#5f6d73",.8)+motor(CX,CY,H+5));
    // vákuumszivattyú elöl balra
    s+=g("4",pipe([[-222,-20,6],[-222,30,6]],"air",3)+prism(-234,30,0,26,22,5,Q.C.skid)+cyl("y",33,50,-221,14,8,8,U(G.g))+bands("y",[38,44],-221,14,8.3));
    // átalakítók
    const cab=(x,y)=>prism(x,y,0,30,20,42,["#e7edef","#8f9ea3","#b9c6cb"])+[8,14,20].map(z=>line([P(x+4,y+20.2,z),P(x+26,y+20.2,z)],"#5f737d",1.1)).join("")+prism(x+6,y+20,28,18,.8,8,["#26323a","#1c2a31","#26323a"]);
    const ex=CX-ux*(L+1),ey=CY-uy*(L+1),c1=[[CX+14,CY+6,H+18],[CX+14,CY+6,H+8],[ex,ey,H+8],[ex,ey,3],[-66,10,3],[-52,22,3]],c2=[[-90,-93,H+14],[-90,-93,H+1],[-55,-93,H+1],[-55,-93,3],[-38,-60,3],[-38,12,3]],c3=[[18,-93,H+14],[18,-93,H+1],[18,-57,H+1],[18,-57,3],[2,-30,3],[2,12,3]];
    s+=g("5",cable(c2)+cable(c3))+flow(c2,"energy",1.6)+flow(c3,"energy",1.6)+g("5",cab(-52,12)+cab(-16,12)+cable(c1))+flow(c1,"energy",1.6);
    // akkumulátorok és a közös sín a transzformátorig
    const bat=(x,y)=>prism(x,y,0,86,26,28,["#eef3f4","#9fb1b9","#c6d2d6"])+[12,28,44,60,74].map(o=>line([P(x+o,y+26.2,4),P(x+o,y+26.2,24)],"#7a8d96",1)).join("")+M().fan(P(x+20,y+13,28.4),7)+M().fan(P(x+66,y+13,28.4),7);
    const bus=[[14,22,5],[28,22,3],[28,40,3],[210,40,3],[210,-96,3],[210,-104,8]],b1=[[150,-24,3],[210,-24,3]];
    s+=g("7",cable(bus)+cable(b1))+flow(bus,"energy",1.7)+flow(b1,"energy",1.5)+g("6",bat(76,-66)+bat(76,-14))+flow([[210,-110,28],[244,-112,42]],"energy",1.5);
    for(const m of [["1",CX-26,CY+30,34],["2",36,-92,H+10],["3",CX,CY,H+54],["4",-221,41,32],["5",-22,24,54],["6",118,0,42],["7",207,-110,46]])s+=mark(...m);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-fly",title:["Lendkerekes tároló, térbeli rajz","Flywheel energy store, spatial drawing"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Szemléltető rajz, nem méretarányos; az egyik ház elölről nyitva látszik. Nem konkrét telep és nem üzemi mérés.","Illustrative drawing, not to scale; one of the housings is shown open at the front. Not a specific site and not operational measurement."]});
  }
  root.GFIsoFly={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoFly;
})(typeof window!=="undefined"?window:globalThis);

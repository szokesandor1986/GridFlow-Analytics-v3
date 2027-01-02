/* EuroPhase – folyékonylevegős tároló térhatású rajza (E28j): cseppfolyósító, fölnyitott szigetelt tartály, meleg- és hidegtároló, elpárologtató, turbina, hálózat.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét telep, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a liquid air energy storage plant; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Cseppfolyósító","Liquefier","A kompresszor összenyomja a megszűrt levegőt. A magas, szigetelt toronyban a levegő lehűl, majd hirtelen kitágul, és folyékonnyá válik.","The compressor squeezes the filtered air. In the tall, insulated tower the air cools, then expands suddenly and turns into a liquid."],
    ["2","Szigetelt tartályok","Insulated tanks","Kettős falú, vastagon szigetelt tartályok, akár egy óriási termosz. A folyékony levegő alig nagyobb nyomáson áll bennük, mint a szabad levegő. Az egyiket a rajz fölnyitva mutatja.","Double-walled, thickly insulated tanks, like a giant thermos flask. The liquid air stands in them at a pressure barely above that of the open air. The drawing shows one of them cut open."],
    ["3","Melegtároló","Heat store","Az összenyomáskor keletkező hőt őrzi. Kisütéskor ez hevíti föl a turbinába menő levegőt, ezért nem kell semmit elégetni.","It keeps the heat produced by the compression. During discharge it warms the air going into the turbine, so nothing has to be burned."],
    ["4","Hidegtároló","Cold store","Amikor a folyékony levegő elpárolog, nagyon lehűti a környezetét. Ezt a hideget kavicságyban teszik el, és a következő töltésnél használják föl.","When the liquid air evaporates it cools its surroundings strongly. This cold is kept in a bed of gravel and used at the next charge."],
    ["5","Szivattyú és elpárologtató","Pump and evaporator","A szivattyú folyadékként viszi nagy nyomásra a levegőt, amihez kevés energia kell. Az elpárologtatóban újra gáz lesz belőle.","The pump brings the air to high pressure while it is still a liquid, which takes little energy. In the evaporator it becomes a gas again."],
    ["6","Turbina és generátor","Turbine and generator","A nagy nyomású levegő kitágul, és forgatja a turbinát. A végén tiszta levegő távozik. A generátor forgó tömege a hálózat frekvenciáját is támasztja.","The high-pressure air expands and turns the turbine. Clean air leaves at the end. The rotating mass of the generator also supports the frequency of the grid."],
    ["7","Transzformátor és hálózat","Transformer and grid","Töltéskor innen jön a villamos energia a cseppfolyósítóhoz, kisütéskor ide megy vissza a nagyobbik fele.","During charging the electricity for the liquefier comes from here, and during discharge the larger half of it returns here."]
  ];
  const GR0={x0:-262,x1:262,y0:-158,y1:62},CX=-14,CY=-72,RI=46,RT=9,H=88,LIQ=56;
  // FI: a néző iránya az alaprajzon; hozzá mérve a hengerfal hátsó fele látszik belülről
  const FI=Math.atan2(1,.854),at=(r,a,z)=>[CX+r*Math.cos(a),CY+r*Math.sin(a),z],lerp=(a,b,t)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("");
  const half=(r,z,n=24)=>Array.from({length:n+1},(_,i)=>P(...at(r,FI+Math.PI/2+i*Math.PI/n,z))),front=(r,z,n=24)=>Array.from({length:n+1},(_,i)=>P(...at(r,FI-Math.PI/2+i*Math.PI/n,z)));
  function openTank(){
    const lo=half(RI,0),hi=half(RI,H),out=half(RI+RT,H),ol=half(RI+RT,0),fl=front(RI,3),fu=front(RI,LIQ);let s=poly(ring("z",.4,CX,CY,RI+RT),"#c3ccce","#6b777b",.8);
    s+=poly([ol[0],lo[0],hi[0],out[0]],"#e3c98f","#5f6d73",.7);
    for(let i=0;i<24;i++)s+=poly([lo[i],lo[i+1],hi[i+1],hi[i]],lerp("#dfe7ea","#9fb1b9",Math.abs(i-15)/15),"none",0);
    s+=poly(hi.concat(out.slice().reverse()),"#e9d5a6","#5f6d73",.8)+poly([ol[24],lo[24],hi[24],out[24]],"#d3b777","#5f6d73",.7);
    for(let i=0;i<24;i++)s+=poly([fl[i],fl[i+1],fu[i+1],fu[i]],lerp("#7fc4e6","#3f7f9f",Math.abs(i-9)/15),"none",0);
    return s+poly(ring("z",LIQ,CX,CY,RI),"#b5e2f3","#5c9db8",.9)+line(fl,"#2f6680",.9);
  }
  // zárt tartály domború tetővel
  function tank(x,y,r,h){let s=cyl("z",0,h,x,y,r,r,U(G.w))+bands("z",[h*.33,h*.66],x,y,r+.3,"#8ea0a8",.8);for(let i=0;i<5;i++){const a=i*Math.PI/10,b=(i+1)*Math.PI/10;s+=cyl("z",h+r*.28*Math.sin(a),h+r*.28*Math.sin(b),x,y,r*Math.cos(a),Math.max(1,r*Math.cos(b)),U(G.w));}return s;}
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x-13,y,47),P(x+13,y,47)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x+o,y,47),P(x+o,y,42)],"#d9e2e6",2.4)).join("");
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0,40),P(GR0.x1,GR0.y0),P(GR0.x1,GR0.y1),P(GR0.x0,GR0.y1),P(-110,-120,122)]);}
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w}),TY=-8,CZ=24,AYc=-6;
    let s=defs+prism(GR0.x0,GR0.y0,-4,GR0.x1-GR0.x0,GR0.y1-GR0.y0,4,animated?["#aab8b6","#70827f","#8d9f9b"]:["#d0d8d1","#8a9890","#a4b1a8"]);
    // hátul: légszűrő, hűtőtorony-doboz, zárt tartály, transzformátor
    s+=g("1",prism(-250,-120,0,40,36,42,["#dfe5e4","#8f9ea3","#b3c0c3"])+[8,16,24,32].map(z=>line([P(-248,-83.8,z),P(-212,-83.8,z)],"#5f737d",1)).join(""));
    s+=g("1",prism(-146,-122,0,40,40,112,["#eef3f4","#9fb1b9","#c6d2d6"])+[28,56,84].map(z=>line([P(-146,-82,z),P(-106,-82,z),P(-106,-122,z)],"#7a8d96",.8)).join("")+prism(-138,-114,112,24,24,8,["#d7dfe2","#7f949d","#a3b4bb"]));
    s+=g("2",tank(96,-104,40,76));
    s+=g("7",Q.transformer({x:196,y:-120,z:0,w:22,d:20,h:20,fins:{n:3,off:1.5,pitch:5.8,lift:3,len:5,t:2.6,h:13},conservator:{from:2,to:17,at:5,up:7,r:3.4},bushings:{x:14,y:[4,10,16],h:8,w:2.2,r:1.6,sw:.5}})+pylon(244,-112)+[-7,0,7].map(d=>path3([[210,-110+d*.7,28],[244+d*2,-112,42]],"#ba7540",1.3)).join(""));
    const air=[[-210,-100,14],[-196,-100,14],[-196,AYc,14],[-200,AYc,CZ-4]],up=[[-164,AYc,CZ+10],[-164,AYc,52],[-126,AYc,52],[-126,-82,52]];
    s+=g("1",pipe(air,"air",4))+flow(air,"air",1.7);
    s+=g("2",openTank());
    const li=[[-106,-92,12],[-86,-92,12],[-86,-72,12],[-70,-72,12]];
    s+=g("1",pipe(li,"water",3.4))+flow(li,"water",1.6);
    // kompresszor és villamos motor
    s+=g("1",prism(-246,AYc-16,0,92,32,6,Q.C.skid)+cyl("x",-242,-214,AYc,CZ,12,12,U(G.g))+bands("x",[-236,-228,-220],AYc,CZ,12.3)+cyl("x",-214,-204,AYc,CZ,3,3,U(G.w))+cyl("x",-204,-160,AYc,CZ,16,10,U(G.b))+bands("x",[-194,-184,-174],AYc,CZ,14.6)+pipe(up,"air",4))+flow(up,"air",1.7);
    // hőtárolók
    const hotIn=[[-172,8,16],[-172,36,16],[-112,36,16]],hotOut=[[-66,54,14],[-66,58,4],[140,58,4],[140,TY+18,4],[140,TY+18,16]],cIn=[[84,-2,48],[84,22,48],[46,22,48],[46,30,44]],cOut=[[0,40,16],[-6,56,4],[-128,56,4],[-128,-81,4],[-128,-81,20]];
    s+=g("4",pipe(cOut,"water",3))+flow(cOut,"water",1.5);
    s+=g("3",pipe(hotIn,"hot",3.4))+flow(hotIn,"primaryHot",1.6);
    s+=g("3",[-98,-66].map(x=>cyl("z",0,42,x,38,14,14,U(G.h))+bands("z",[10,21,32],x,38,14.3,"#7d4a2c",1)).join(""));
    s+=g("4",[8,40].map(x=>cyl("z",0,42,x,38,14,14,U(G.b))+bands("z",[10,21,32],x,38,14.3,"#2f6680",1)).join(""));
    // szivattyú, elpárologtató
    const lo=[[33,-52,8],[60,-52,8],[60,-14,8],[72,-14,8]],va=[[95,-14,62],[95,-14,70],[128,-14,70],[128,TY,40]];
    s+=g("5",pipe(lo,"water",3.4))+flow(lo,"water",1.6);
    s+=g("5",cyl("z",0,14,64,-26,6,6,U(G.g))+prism(74,-26,0,24,24,60,["#d7dfe2","#7f949d","#a3b4bb"])+[0,1,2,3,4].map(i=>line([P(76.5+i*4.7,-1.8,6),P(76.5+i*4.7,-1.8,54)],"#e7f1f5",1.4)).join("")+pipe(va,"air",4))+flow(va,"air",1.7);
    s+=g("4",pipe(cIn,"water",3))+flow(cIn,"water",1.5);
    // turbina és generátor
    const ex=[[172,TY,CZ+18],[172,TY,72]];
    s+=g("6",prism(114,TY-17,0,122,34,6,Q.C.skid)+Q.turbine({t0:120,t1:174,c1:TY,c2:CZ,r0:10,r1:19,cut:true,stages:[127,139,151,163]})+pipe(ex,"air",6)+cyl("x",174,184,TY,CZ,3,3,U(G.w))+Q.generator({axis:"x",t0:184,t1:224,c1:TY,c2:CZ,r:15,bands:[192,202,212],collars:[{len:4,r:8}],box:{t:12,u:-6,v:13,len:14,w:12,h:5}}))+flow(ex,"air",1.8);
    s+=g("3",pipe(hotOut,"hot",3))+flow(hotOut,"primaryHot",1.5);
    const cab=[[206,TY+15,14],[206,20,2],[246,20,2],[246,-86,2],[218,-86,2],[214,-100,8]];
    s+=g("7",path3(cab,"#ba7540",2))+flow(cab,"energy",1.6)+flow([[210,-110,28],[244,-112,42]],"energy",1.5);
    for(const a of [["1",-126,-102,132],["2",CX,CY,LIQ+2],["3",-82,38,58],["4",24,38,58],["5",86,-14,76],["6",150,TY,52],["7",207,-110,46]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-laes",title:["Folyékonylevegős tároló, térbeli rajz","Liquid air energy storage, spatial drawing"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"2",onSelect:options.onSelect,
      note:["Szemléltető rajz, nem méretarányos; az egyik tartály elölről nyitva látszik. Európában ekkora telep még nem működik. Nem konkrét telep és nem üzemi mérés.","Illustrative drawing, not to scale; one of the tanks is shown open at the front. No plant of this size works in Europe yet. Not a specific site and not operational measurement."]});
  }
  root.GFIsoLaes={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoLaes;
})(typeof window!=="undefined"?window:globalThis);

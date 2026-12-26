/* EuroPhase – egyenáramú összeköttetés térhatású metszete (E18): átalakítóállomás fölnyitott csarnokkal, tenger alatti kábelpár, túlparti állomás.
   Két változat: modulos (VSC) és tirisztoros (LCC). Szemléltető geometria a közös készletből; nem egy konkrét állomás, nincs benne üzemi adat. Magyar és angol.
   Conceptual cut-away of a direct-current link with an opened converter hall; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Hálózati csatlakozás","Grid connection","A távvezeték itt adja át a háromfázisú váltakozó áramú energiát. Megfordított átvitelnél ugyanitt lép ki a hálózatba.","The transmission line hands over the three-phase alternating-current energy here. When the transfer is reversed, this is where it leaves for the grid."],
    ["2","Átalakító-transzformátorok","Converter transformers","A hálózat feszültségét az átalakítónak megfelelő szintre állítják, és elválasztják egymástól a két rendszert.","They adjust the voltage of the grid to the level the converter needs, and separate the two systems."],
    ["3","Ági fojtótekercsek","Arm reactors","Simítják az átalakító ágainak áramát, és hiba esetén lassítják az áram növekedését. Ehhez az átalakítóhoz alig kell szűrő.","They smooth the current in the arms of the converter and slow its rise in a fault. This type of converter hardly needs any filters."],
    ["4","Átalakítócsarnok","Converter hall","A tornyokban sok egyforma modul van sorba kötve, mindegyikben kondenzátor és kapcsolható tranzisztor (IGBT). A vezérlés a modulokat egyenként iktatja be, így lépcsőkből áll össze a szinuszos feszültség.","Many identical modules are connected in series in the towers, each with a capacitor and transistor switches (IGBTs). The control inserts the modules one by one, building the sine wave from small steps."],
    ["5","Egyenáramú kivezetés","DC terminals","Itt lép ki a csarnokból a pozitív és a negatív sarok, és itt csatlakozik a két kábel. Az energia innen egyenárammal megy tovább.","The positive and the negative pole leave the hall here and connect to the two cables. From here the energy travels as direct current."],
    ["6","Tenger alatti kábelpár","Submarine cable pair","Két kábel fut a fenékbe ásva, ellentétes feszültségen. Nincs bennük váltakozó töltőáram, ezért több száz kilométer hosszúak lehetnek; csak a vezető ellenállása okoz veszteséget.","Two cables run buried in the seabed at opposite voltages. They carry no alternating charging current, so they can be hundreds of kilometres long; only the resistance of the conductor causes a loss."],
    ["7","Túlparti állomás","Station on the far shore","Ugyanilyen átalakító állít elő újra váltakozó áramot, a másik hálózat ütemében. A két hálózatnak nem kell együtt járnia.","The same kind of converter produces alternating current again, in step with the other grid. The two grids need not run in step."]
  ];
  const LCC={
    3:["3","Szűrők és kondenzátorok","Filters and capacitors","A tirisztoros átalakító lépcsős áramot vesz fel, és sok meddő teljesítményt fogyaszt. A szűrők a felharmonikusokat nyelik el, a kondenzátorok a meddő teljesítményt adják. Emiatt nagy az állomás udvara.","A thyristor converter draws a stepped current and consumes plenty of reactive power. The filters absorb the harmonics and the capacitors supply the reactive power. This is why the station needs a large yard."],
    4:["4","Átalakítócsarnok","Converter hall","A tornyokban tirisztorok vannak sorba kötve. Egy jel bekapcsolja őket, kikapcsolni a hálózat feszültsége tudja. Kicsi a veszteségük, de erős hálózat kell hozzájuk mindkét végén.","Thyristors are connected in series in the towers. A pulse turns them on, and the voltage of the grid turns them off. Their losses are low, but they need a strong grid at both ends."],
    5:["5","Simítótekercs és kivezetés","Smoothing reactors and DC terminals","A tekercs simítja az egyenáramot, mielőtt a kábelbe lép. Az áram mindig egy irányban folyik; ha az energiát vissza kell küldeni, a két kábel feszültsége vált előjelet.","The reactors smooth the direct current before it enters the cable. The current always flows the same way; to send the energy back, the voltage of the two cables changes sign."]
  };
  const partsLcc=parts.map(p=>LCC[p[0]]||p);
  const X0=-168,XA=74,XB=100,XC=200,XD=228,X1=326,D=150,ZL=6,ZB=-88,ZS=-52,F=(x,z)=>P(x,0,z);
  const HALL={x0:-58,x1:28,y0:-130,y1:-34,z:ZL,h:66},YP=-96,YN=-66,TY=[-122,-88,-54];
  function viewBox(){return boxOf([P(X0,-D,ZL),P(X0,0,ZB),P(X1,0,ZB),P(X1,-D,ZL),P(HALL.x0,HALL.y0,ZL+HALL.h+4),P(-146,-120,92),P(312,-112,64)],4);}
  // front=false: tengerfenék, bal parti rézsű és szárazföld; front=true: ami a víz elé kerül (metszett oldal, jobb part)
  function soil(front){
    const ed="#6f6651",top="#7f8d72",tc="#c6d2ba",sand="#cdc3a4",se="#8d8570";
    if(!front)return poly([P(XB,-D,ZS),P(XC,-D,ZS),P(XC,0,ZS),P(XB,0,ZS)],sand,se,.6)+poly([P(XA,-D,ZL),P(XA,0,ZL),P(XB,0,ZS),P(XB,-D,ZS)],"#b3aa8c",se,.6)+poly([P(X0,-D,ZL),P(XA,-D,ZL),P(XA,0,ZL),P(X0,0,ZL)],tc,top,.6);
    let s=poly([F(X0,ZL),F(XA,ZL),F(XB,ZS),F(XC,ZS),F(XD,ZL),F(X1,ZL),F(X1,ZB),F(X0,ZB)],"#b8aa8c",ed,.9)+poly([P(X1,0,ZL),P(X1,-D,ZL),P(X1,-D,ZB),P(X1,0,ZB)],"#a0957a",ed,.9);
    for(const z of [-70,-79])s+=line([F(X0,z),F(-60,z-2),F(90,z+1),F(X1,z-1)],"#978b6d",1);
    return s+poly([P(XD,-D,ZL),P(X1,-D,ZL),P(X1,0,ZL),P(XD,0,ZL)],tc,top,.6);
  }
  function water(){
    const k=(0-ZS)/(ZL-ZS),xl=XB-(XB-XA)*k,xr=XC+(XD-XC)*k;
    return '<g style="pointer-events:none">'+poly([F(xl,0),F(xr,0),F(XC,ZS),F(XB,ZS)],"rgba(92,156,190,.34)","#5f8fa6",.8)+poly([P(xl,-D,0),P(xr,-D,0),P(xr,0,0),P(xl,0,0)],"rgba(143,195,218,.5)","#d9f0f8",1)+
      [[92,-24],[112,-134],[128,-46],[150,-112],[166,-18],[182,-126]].map(([x,y])=>line([P(x,y,0),P(x+9,y-3,.6),P(x+18,y,0),P(x+27,y-3,.6)],"rgba(255,255,255,.75)",1)).join("")+"</g>";
  }
  const cable=y=>[[56,y,ZL+16],[56,y,ZL+1],[XA,y,ZL+1],[XB,y,ZS+1],[XC,y,ZS+1],[XD,y,ZL+1],[246,y,ZL+1],[246,y,ZL+14]];
  const pylon=(x,y,h)=>line([P(x-6,y,ZL),P(x,y,ZL+h)],"#5f737d",2)+line([P(x+6,y,ZL),P(x,y,ZL+h)],"#5f737d",2)+line([P(x-4,y,ZL+h*.32),P(x+4.6,y,ZL+h*.2)],"#5f737d",1)+[.72,.9].map(k=>line([P(x,y-15,ZL+h*k),P(x,y+15,ZL+h*k)],"#5f737d",2.2)).join("");
  const tower=(x,lcc)=>{ // függesztett szeleptorony: szigetelők és egymás alatti emeletek
    let s="";const y=-112,w=16,d=56,c=lcc?["#e0c7a0","#8d7048","#b3956a"]:["#cfe0ea","#5d7f94","#7fa0b3"],n=lcc?5:6,st=lcc?10:8.4,h=lcc?6:5.2;
    for(const [a,b] of [[2,3],[w-2,3],[2,d-3],[w-2,d-3]])s+=line([P(x+a,y+b,ZL+HALL.h-1),P(x+a,y+b,ZL+12)],"#c18a56",1.3);
    for(let i=0;i<n;i++)s+=prism(x,y,ZL+10+i*st,w,d,h,c)+(lcc?"":[0,1,2,3,4].map(j=>line([P(x+w,y+8+j*10,ZL+10.8+i*st),P(x+w,y+8+j*10,ZL+14.6+i*st)],"#35505f",1)).join(""));
    return s;
  };
  const reactor=(x,y,z,r,h)=>[[-r*.6,0],[r*.6,0]].map(q=>line([P(x+q[0],y,z),P(x+q[0],y,z+7)],"#9a6b43",1.8)).join("")+cyl("z",z+7,z+7+h,x,y,r,r,U(G.g))+bands("z",[.3,.6].map(k=>z+7+h*k),x,y,r+.2,"#8a5a34",1);
  const bank=(x,y,w)=>prism(x,y,ZL,w,12,2,["#d2d7d2","#8b9691","#aab4ae"])+[0,1].map(i=>[4,w-6].map(a=>line([P(x+a,y+6,ZL+2+i*16),P(x+a,y+6,ZL+8+i*16)],"#9a6b43",1.8)).join("")+prism(x+1,y+1,ZL+8+i*16,w-2,10,9,["#dbe5e8","#74909c","#92abb5"])+[1,2,3,4].map(j=>line([P(x+1+j*(w-2)/5,y+11,ZL+9+i*16),P(x+1+j*(w-2)/5,y+11,ZL+16+i*16)],"#4d6975",.9)).join("")).join("");
  function scene(animated=false,o={}){
    const lcc=o.set==="lcc",GR=K.grouper(lcc?partsLcc:parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind="energy",w=1.7)=>animated?M().flow(pts,kind,w):"",wire=(pts,w=1.6)=>path3(pts,"#ba7540",w),cab=(pts,c)=>path3(pts,"#5a3d22",4)+path3(pts,c,2.6);
    let s=defs+soil(false);
    const CP=cable(YP),CN=cable(YN);
    // a kábelpár a fenéken
    const run=(a,b)=>g("6",cab(CP.slice(a,b),"#c65b3c")+cab(CN.slice(a,b),"#4f86a0"))+flow(CP.slice(a,b),"dc")+flow(CN.slice(a,b).reverse(),"dc");
    s+=run(1,6)+water()+soil(true)+run(5,7);   // a jobb part eltakarja a kábelek felkapaszkodó szakaszát
    // hálózat: oszlop, vezetékek, gyűjtősín
    const inl=[-1,0,1].map(i=>[[X0-2,-88+i*15,ZL+72],[-150,-88+i*15,ZL+70],[-136,TY[i+1],ZL+36],[-122,TY[i+1],ZL+31]]);
    s+=g("1",pylon(-150,-88,78)+TY.map(y=>line([P(-136,y,ZL),P(-136,y,ZL+35)],"#7e9198",2.2)+cyl("z",ZL+26,ZL+36,-136,y,2.4,2.4,U(G.m))).join("")+path3([[-136,TY[0],ZL+36],[-136,TY[2],ZL+36]],"#566a74",2)+inl.map(p=>wire(p)).join(""));
    s+=inl.map(p=>flow(p,"energy",1.4)).join("");
    // transzformátorok
    s+=g("2",TY.map(y=>Q.transformer({x:-128,y:y-9,z:ZL,w:20,d:19,h:20,fins:{n:3,off:1.5,pitch:5.6,lift:3,len:4.5,t:2.4,h:13},conservator:{from:2,to:16,at:5,up:6,r:3},bushings:{x:13,y:[4,9.5,15],h:8,w:2,r:1.5,sw:.5}})).join(""));
    const link=TY.map(y=>[[-113,y,ZL+29],[-84,y,ZL+32],[-60,y,ZL+38]]);
    if(!lcc)s+=g("3",TY.map(y=>reactor(-84,y,ZL,7,15)).join(""));
    s+=g("2",link.map(p=>wire(p)).join(""))+link.map(p=>flow(p,"energy",1.4)).join("");
    // csarnok fölnyitva: hátsó falak, tornyok, váz
    s+=g("4",K.shell(HALL,{walls:["#dfe5e4","#93a2a5","#b1bebf"],floor:["#c3cbc8","#7d8a89","#98a5a3"],t:3})+(lcc?[-48,-24,0]:[-50,-25,0]).map(x=>tower(x,lcc)).join("")+K.frame(HALL,{t:2.4,n:3}));
    // egyenáramú oldal: átvezetők, tekercs, kábelvég
    const out=y=>[[HALL.x1,y,ZL+30],[42,y,ZL+30],[56,y,ZL+24],[56,y,ZL+14]];
    s+=g("5",[[YP,"#c65b3c"],[YN,"#4f86a0"]].map(([y,c])=>cyl("x",HALL.x1,HALL.x1+9,y,ZL+30,2.6,1.8,U(G.h))+(lcc?reactor(45,y,ZL,8,17):line([P(44,y,ZL),P(44,y,ZL+29)],"#7e9198",2)+cyl("z",ZL+20,ZL+30,44,y,2.2,2.2,U(G.m)))+path3(out(y),c,2.2)+cyl("z",ZL,ZL+15,56,y,3,1.8,U(G.h))+bands("z",[ZL+5,ZL+10],56,y,2.7,c,1.1)).join(""));
    s+=flow(out(YP),"dc",1.5)+flow(out(YN).reverse(),"dc",1.5);
    if(lcc)s+=g("3",[-160,-128,-96].map(x=>bank(x,-24,26)).join("")+path3([[-136,TY[2],ZL+36],[-140,-30,ZL+34],[-148,-18,ZL+34]],"#ba7540",1.4)+path3([[-148,-18,ZL+34],[-84,-18,ZL+34]],"#566a74",1.8));
    // túlparti állomás
    s+=g("7",[[YP,"#c65b3c"],[YN,"#4f86a0"]].map(([y,c])=>cyl("z",ZL,ZL+13,246,y,3,1.8,U(G.h))+path3([[246,y,ZL+13],[256,y,ZL+20]],c,2)).join("")+prism(254,-124,ZL,36,84,38,["#e3eaea","#8d9da1","#acbabc"])+line([P(254,-82,ZL+38),P(290,-82,ZL+38)],"#8d9da1",1)+Q.transformer({x:296,y:-92,z:ZL,w:15,d:16,h:16,fins:{n:2,off:2,pitch:6,lift:2,len:3.6,t:2.2,h:10},conservator:{from:2,to:13,at:4,up:5,r:2.4},bushings:{x:9,y:[3,8,13],h:6,w:1.7,r:1.2,sw:.5}})+pylon(314,-112,56)+[-6,0,6].map(d=>wire([[305,-84+d*.8,ZL+22],[314,-112+d*2,ZL+46]],1.2)).join(""));
    s+=flow([[305,-84,ZL+22],[314,-112,ZL+46]],"energy",1.4);
    for(const a of [["1",-150,-88,44],["2",-118,-88,46],lcc?["3",-116,-18,20]:["3",-84,-54,38],["4",-16,-84,ZL+HALL.h+4],["5",48,YN,50],["6",150,-81,ZS+4],["7",272,-82,56]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const lcc=options.set==="lcc";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-hvdc",title:lcc?["Tirisztoros (LCC) átalakítóállomás tenger alatti kábellel","Thyristor (LCC) converter station with a submarine cable"]:["Modulos (VSC) átalakítóállomás tenger alatti kábellel","Modular (VSC) converter station with a submarine cable"],
      parts:lcc?partsLcc:parts,scene:()=>scene(!!options.animated,options),viewBox,narrowMin:460,minWidth:560,defaultId:options.defaultId||"4",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos metszet: a két part a valóságban több száz kilométerre van egymástól. Nem konkrét állomás, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual section, not to scale: in reality the two shores are hundreds of kilometres apart. Not a specific station, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoHvdc={mount,scene,parts,partsLcc,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoHvdc;
})(typeof window!=="undefined"?window:globalThis);

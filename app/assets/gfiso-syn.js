/* EuroPhase – szinkronkompenzátor és STATCOM térhatású rajza (E28g): két transzformátor, szinkrongép lendkerékkel, átalakítócsarnok modulokkal, hűtők, gyűjtősín.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét állomás, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a synchronous condenser and a STATCOM; no telemetry, no station data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Szinkrongép","Synchronous machine","Olyan, mint egy erőművi generátor, de nincs mellette turbina. A hálózattal együtt forog, és a mágnesezésével adja vagy elnyeli a meddő teljesítményt.","It is like the generator of a power plant, but there is no turbine next to it. It turns together with the grid and supplies or absorbs reactive power through its magnetisation."],
    ["2","Lendkerék","Flywheel","Nehéz acéltárcsa zárt házban, a gép tengelyén. Ha a frekvencia esni kezd, a lendületéből ad át energiát a hálózatnak, külön parancs nélkül.","A heavy steel disc in a closed housing on the shaft of the machine. If the frequency starts to fall, it gives energy from its momentum to the grid without any command."],
    ["3","STATCOM átalakítója","STATCOM converter","Három fázisoszlop, mindegyikben sok egyforma modul kondenzátorral és gyors kapcsolókkal. Lépcsőnként rakják össze a szükséges feszültséghullámot.","Three phase columns, each with many identical modules holding a capacitor and fast switches. They build the voltage wave that is needed step by step."],
    ["4","Hűtés","Cooling","A forgó gép és az átalakító kapcsolói is melegednek. A hőt víz viszi ki a szabadtéri ventilátoros hűtőkhöz.","The rotating machine and the switches of the converter both warm up. Water carries the heat out to the coolers with fans in the open air."],
    ["5","Transzformátorok","Transformers","Mindkét készülék kisebb feszültségen dolgozik, mint a hálózat. A transzformátorok kötik össze őket a nagyfeszültségű gyűjtősínnel.","Both devices work at a lower voltage than the grid. The transformers connect them with the high-voltage busbar."],
    ["6","Gyűjtősín és távvezeték","Busbar and transmission line","Itt találkozik a két készülék a hálózattal. A meddő teljesítmény ide-oda leng köztük, és közben a helyén tartja a feszültséget.","This is where the two devices meet the grid. Reactive power swings back and forth between them and holds the voltage in place."]
  ];
  const X0=-240,X1=240,D=190,ZB=-10;
  function viewBox(){return boxOf([P(X0,-D,86),P(X1,-D,60),P(X1,0,ZB),P(X0,0,ZB),P(0,-D,96)],4);}
  const pylon=(x,y)=>line([P(x-6,y,0),P(x,y,70)],"#5f737d",2)+line([P(x+6,y,0),P(x,y,70)],"#5f737d",2)+line([P(x,y-16,58),P(x,y+16,58)],"#5f737d",2.4)+line([P(x-4,y,24),P(x+3,y,42)],"#5f737d",1.2)+line([P(x+4,y,24),P(x-3,y,42)],"#5f737d",1.2)+[-15,0,15].map(o=>line([P(x,y+o,58),P(x,y+o,52)],"#d9e2e6",2.6)).join("");
  const portal=(x)=>line([P(x,-168,0),P(x,-168,44)],"#7a8d96",3)+line([P(x,-132,0),P(x,-132,44)],"#7a8d96",3)+line([P(x,-170,44),P(x,-130,44)],"#7a8d96",3);
  const trafo=(x,y)=>Q.transformer({x,y,z:0,w:30,d:26,h:26,fins:{n:4,off:2,pitch:5.8,lift:4,len:6,t:2.6,h:17},conservator:{from:3,to:22,at:6,up:8,r:4},bushings:{x:20,y:[5,13,21],h:12,w:2.4,r:1.8,sw:.5}});
  // egy modul az átalakító oszlopában: kondenzátorláda és előtte a kapcsoló hűtőlapja
  const cell=(x,y,z,lit)=>prism(x,y,z,24,16,6.4,["#dbe4e8",lit?"#caa24a":"#6f8791","#a8bac2"])+poly([P(x+3,y+16.2,z+1.6),P(x+14,y+16.2,z+1.6),P(x+14,y+16.2,z+4.8),P(x+3,y+16.2,z+4.8)],lit?"#ffe08a":"#3b4f59","none",0)+line([P(x+18,y+16.2,z+1.6),P(x+18,y+16.2,z+4.8)],"#dfe9ee",1.2);
  function scene(animated=false){
    const GR=K.grouper(parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.7)=>animated?M().flow(pts,kind,w):"",wall=["#dfe5e4","#8f9ea3","#b3c0c3"];
    let s=defs+prism(X0,-D,ZB,X1-X0,D,-ZB,["#c9cfc6","#8b957f","#9aa48e"]);
    const bus=[-15,0,15].map(o=>[[-226,-150+o,44],[226,-150+o,44]]);
    s+=g("6",pylon(-226,-150)+portal(-120)+portal(110)+bus.map(b=>path3(b,"#ba7540",1.7)).join("")+pylon(226,-150)+flow(bus[2],"energy",1.5));
    const T1=[-134,-118],T2=[92,-118],down=(x)=>[-15,0,15].map((o,i)=>path3([[x+20,-150+o,44],[x+20,-113+i*8,38]],"#ba7540",1.3)).join("");
    s+=g("5",trafo(...T1)+trafo(...T2)+down(T1[0])+down(T2[0]))+flow([[T1[0]+20,-150,44],[T1[0]+20,-105,38]],"energy",1.5)+flow([[T2[0]+20,-150,44],[T2[0]+20,-105,38]],"energy",1.5);
    // forgó gép csarnoka: hátfal és oldalfal, elöl nyitva
    const HX=-214,HY=-82,HW=206,HD=66,HH=13,AY=-46,CZ=24,sh=(a,b)=>cyl("x",a,b,AY,CZ,2.6,2.6,U(G.w)),ped=(x)=>prism(x,AY-9,4,8,18,14,["#dcd9d0","#8f8d85","#b1aea5"])+cyl("x",x+1,x+7,AY,CZ,6,6,U(G.b));
    s+=g("1",prism(HX,HY,0,HW,HD,4,["#cfd6d4","#8f9ea3","#a9b6b9"])+prism(HX,HY,4,HW,3,HH,wall)+prism(HX,HY,4,3,HD,HH,wall));
    s+=g("1",prism(-196,AY-17,4,96,34,5,Q.C.skid)+cyl("x",-200,-186,AY,CZ,8,8,U(G.r||G.m))+sh(-186,-180)+Q.generator({axis:"x",t0:-180,t1:-114,c1:AY,c2:CZ,r:18,bands:[-170,-159,-148,-137,-126],collars:[{len:4,r:11}],box:{t:26,u:-7,v:16,len:18,w:14,h:6}})+sh(-110,-94));
    s+=g("2",ped(-94)+sh(-88,-78)+prism(-80,AY-22,4,50,44,5,Q.C.skid)+
      cyl("x",-78,-70,AY,CZ,25,25,U(G.b))+cyl("x",-70,-52,AY,CZ,22,22,U(G.g))+M().rotor("x",P(-51.6,AY,CZ),"flywheel",'<circle r="21" fill="#000" fill-opacity="0" stroke="none" pointer-events="none"/>'+[0,60,120,180,240,300].map(d=>{const t=d*Math.PI/180,q=(r,o)=>[r*Math.cos(t+o),r*Math.sin(t+o)];return poly([q(7,-.3),q(18,-.12),q(18,.12),q(7,.3)],"#7aa0b2","#4d6873",.5);}).join(""))+poly(ring("x",-51.4,AY,CZ,5),"#33454e","#263d4c",.6)+
      [["x",-34]].map(q=>poly(ring("x",q[1],AY,CZ,25),"none","#7a8d96",1.2)).join("")+sh(-51,-28)+ped(-28));
    // STATCOM csarnoka
    const SX=36,SY=-82,SW=132,SD=66;
    s+=g("3",prism(SX,SY,0,SW,SD,4,["#cfd6d4","#8f9ea3","#a9b6b9"])+prism(SX,SY,4,SW,3,13,wall)+prism(SX,SY,4,3,SD,13,wall));
    for(let c=0;c<3;c++){const x=SX+12+c*39;let q=[[2,-1],[26,-1]].map(o=>line([P(x+o[0]-1,-46,4),P(x+o[0]-1,-46,56)],"#c18a56",1.8)).join("");for(let i=0;i<6;i++)q+=cell(x,-52,8+i*8,(i+c*2)%5<2);s+=g("3",q);}
    s+=g("3",[-0,1,2].map(c=>path3([[SX+24+c*39,-46,56],[SX+24+c*39,-46,61]],"#ba7540",1.6)).join("")+path3([[SX+24,-46,61],[SX+102,-46,61]],"#ba7540",1.8))+flow([[SX+24,-46,61],[SX+102,-46,61]],"energy",1.5);
    const cabA=[[T1[0]+15,-92,22],[T1[0]+15,-80,40],[-134,AY-4,48]],cabB=[[T2[0]+15,-92,22],[T2[0]+15,-74,50],[SX+63,-46,61]];
    s+=g("5",path3(cabA,"#ba7540",1.8)+path3(cabB,"#ba7540",1.8))+flow(cabA,"energy",1.5)+flow(cabB,"energy",1.5);
    // hűtők a szabadban
    const cool=(x)=>prism(x,-10-20,0,34,20,13,Q.C.box)+M().fan(P(x+9,-20,13.3),7)+M().fan(P(x+25,-20,13.3),7);
    s+=g("4",path3([[-6,-44,5],[4,-44,5],[4,-30,5]],"#5a91b2",3)+cool(-6)+path3([[172,-44,5],[190,-44,5],[190,-30,5]],"#5a91b2",3)+cool(178));
    for(const a of [["1",-148,AY,56],["2",-62,AY,58],["3",102,-50,72],["4",195,-20,30],["5",T1[0]+12,-106,54],["6",0,-150,60]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-syn",title:["Szinkronkompenzátor és STATCOM","Synchronous condenser and STATCOM"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"2",onSelect:options.onSelect,
      note:["Szemléltető rajz, nem méretarányos: a két készülék a valóságban ritkán áll egymás mellett. Nem konkrét állomás, nem üzemi mérés és nem kapcsolási utasítás.","Illustrative drawing, not to scale: in reality the two devices rarely stand side by side. Not a specific station, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoSyn={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoSyn;
})(typeof window!=="undefined"?window:globalThis);

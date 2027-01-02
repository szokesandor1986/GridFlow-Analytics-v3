/* EuroPhase – árapály-erőmű térhatású rajza (E28b): a gát elöl átvágva, benne a vízút a bulbagéppel; mögötte a kapuk és a hajózsilip, balra a tenger, jobbra a medence.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a tidal range plant; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Tenger","The sea","A tenger szintje naponta kétszer megemelkedik, és kétszer visszahúzódik. Az erőmű csak ott éri meg, ahol a dagály és az apály között sok méter a különbség.","The level of the sea rises twice a day and falls back twice. The plant only pays where there are many metres between high and low tide."],
    ["2","Medence","Basin","A gát mögött elzárt öböl vagy folyótorkolat. Dagálykor megtelik, apálykor ez a víz hajtja a gépeket.","The bay or estuary closed off behind the dam. It fills at high tide, and at low tide this water drives the machines."],
    ["3","Kapuk","Gates","Dagálykor felhúzzák őket, és a víz magától beáramlik. A dagály tetőzésekor leengedik, így a víz bent marad.","They are raised on the rising tide, and the water flows in by itself. At the top of the tide they are lowered and the water stays inside."],
    ["4","Vízút","Water passage","Széles, majdnem egyenes csatorna a gát alján. A víz ezen át folyik vissza a tengerbe.","A wide, almost straight channel at the foot of the dam. The water flows back to the sea through it."],
    ["5","Bulbagép","Bulb unit","A generátor vízhatlan acélburokban ül a víz alatt, előtte forog a járókerék. A lapátok elfordíthatók, ezért a gép mindkét irányban dolgozhat, és szivattyúzni is tud.","The generator sits under water in a watertight steel shell, with the runner turning in front of it. The blades can be turned, so the machine can work in both directions and can pump as well."],
    ["6","Gépcsarnok és akna","Machine hall and shaft","A gát üreges: belül daru és kapcsolóberendezés van. A szerelők a csarnokból egy aknán jutnak le a géphez.","The dam is hollow: there is a crane and switchgear inside. Mechanics reach the machine from the hall through a shaft."],
    ["7","Transzformátor és kivezetés","Transformer and line outlet","A transzformátor a hálózat szintjére emeli a feszültséget, innen vezeték viszi tovább a villamos energiát.","The transformer raises the voltage to the level of the grid, and a line carries the electrical energy on."],
    ["8","Út és hajózsilip","Road and ship lock","A gát tetején út köti össze a két partot. A hajók a zsilipen át jutnak a tengerről a medencébe, a két vízszint között.","A road on top of the dam links the two banks. Ships pass between the sea and the basin, and between the two water levels, through the lock."]
  ];
  // x: a tengertől a medence felé, y: a gát hossza mentén hátra, z: magasság; a metszetsík y = 0
  const X0=-142,X1=172,D=196,XA=-34,XB=54,TOP=84,ZS=26,ZB=52,ZC=17;
  function viewBox(){return boxOf([P(X0,-D,60),P(X1,-D,60),P(X1,0,-16),P(X0,0,-16),P(30,-90,146)],4);}
  const CONC=["#dfe3e0","#a5b0b1","#bfc8c8"],DEEP=["#8fbcd0","#5f93ae","#75a6be"],BASIN=["#9fd0cf","#5fa5a3","#7bbab7"],BED=["#c9bd9c","#8d8062","#a89a78"];
  const S=(x,z)=>P(x,.3,z),flat=(pts,fill,stroke="#52656f",sw=.8)=>poly(pts.map(([x,z])=>S(x,z)),fill,stroke,sw);
  const waves=(x0,x1,z,n,col)=>Array.from({length:n},(_,i)=>{const x=x0+14+((i*.618034)%1)*(x1-x0-44),y=-D+10+(i+.5)/n*(D-22);return line([P(x,y,z+.3),P(x+7,y-1.5,z+.3),P(x+14,y,z+.3),P(x+21,y-1.5,z+.3)],col,1);}).join("");
  const boat=(x,y,z,k)=>poly([P(x-11*k,y,z+1),P(x+11*k,y,z+1),P(x+14*k,y,z+6*k),P(x-13*k,y,z+6*k)],"#f3f5f2","#52656f",.8)+line([P(x,y,z+6*k),P(x,y,z+34*k)],"#52656f",1.4)+poly([P(x+1,y,z+32*k),P(x+11*k,y,z+9*k),P(x+1,y,z+9*k)],"#ffffff","#8b9aa1",.7)+poly([P(x-1,y,z+28*k),P(x-9*k,y,z+9*k),P(x-1,y,z+9*k)],"#e6b45c","#8a6428",.7);
  const car=(x,y,z,c)=>prism(x,y,z+1.4,5,11,3,c)+prism(x+.6,y+2.6,z+4.4,3.8,5.6,2.6,["#dfe9ec","#8fa3ab","#b7c6cc"]);
  const pylon=(x,y,z)=>line([P(x-5,y,z),P(x,y,z+56)],"#5f737d",1.8)+line([P(x+5,y,z),P(x,y,z+56)],"#5f737d",1.8)+line([P(x-12,y,z+48),P(x+12,y,z+48)],"#5f737d",2.2)+[-12,0,12].map(o=>line([P(x+o,y,z+48),P(x+o,y,z+43)],"#d9e2e6",2.4)).join("");
  function gates(){
    // három kapunyílás a gát medence felőli oldalán, a felhúzott kapukkal és a beömlő vízzel
    let s="";
    for(let i=0;i<3;i++){const y=-150+i*23,f=(a,b,z0,z1,c,st,sw)=>poly([P(XB+.3,a,z0),P(XB+.3,b,z0),P(XB+.3,b,z1),P(XB+.3,a,z1)],c,st||"#52656f",sw==null?.8:sw);
      s+=f(y,y+15,ZB,72,"#46606c")+f(y+1,y+14,62,72,"#7f97a1")+line([P(XB+.5,y+1,67),P(XB+.5,y+14,67)],"#4d626c",1)+poly([P(XB,y+1,ZB+3),P(XB,y+14,ZB+3),P(XB+26,y+16,ZB+.4),P(XB+26,y-1,ZB+.4)],"rgba(236,248,252,.85)","none",0);
      s+=prism(16,y-1,TOP,10,17,13,["#d3dde1","#7a8d96","#9bacb3"])+line([P(21,y+7,TOP+13),P(21,y+7,TOP+20)],"#46565f",1.4);}
    return s;
  }
  function machine(animated){
    // bulba: hátul gömbölyű acélburok, elöl a járókerék; a generátor a burok felvágott ablakában látszik
    let s=flat([[-2,30],[-2,4],[2,4],[2,30]],"#8d9fa8","#46565f",.6)+cyl("x",2,30,-1,ZC,8.6,8.6,U(G.m))+cyl("x",30,39,-1,ZC,8.6,2.6,U(G.m))+bands("x",[4,29],-1,ZC,8.8,"#4d606a",1);
    s+=flat([[7,12],[25,12],[25,22],[7,22]],"#33454e","#263d4c",.7)+flat([[8,19.2],[24,19.2],[24,21.2],[8,21.2]],"#c98f5e","#774730",.5)+flat([[8,12.8],[24,12.8],[24,14.8],[8,14.8]],"#c98f5e","#774730",.5)+flat([[9,15.8],[23,15.8],[23,18.2],[9,18.2]],"#dfe8e9","#617782",.5);
    s+=cyl("x",-7,-3,-1,ZC,2.4,4.4,U(G.w));
    if(animated)return s+Q.runner({kind:"kaplan",at:[-3,-1,ZC],r:12.6,axis:"x"});
    return s+[0,1,2,3].map(i=>{const a=i*Math.PI/2+.4,c=(r,b)=>P(-3,-1+r*Math.cos(a+b),ZC+r*Math.sin(a+b));return poly([c(4,-.35),c(12.4,-.28),c(12.6,.24),c(4,.5)],"#d2e1e6","#46565f",.7);}).join("")+poly(ring("x",-2.6,-1,ZC,4.4),"#aebfc6","#46565f",.7);
  }
  function scene(animated=false){
    const GR=K.grouper(parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"";
    let s=defs+prism(X0,-D,-16,X1-X0,D,16,BED);
    // tenger, hátul a hajózsilip, a gát hátulról előre
    s+=g("1",prism(X0,-D,0,XA-X0,D,ZS,DEEP)+waves(X0,XA,ZS,7,"#dff1f8")+boat(-92,-112,ZS,1));
    s+=prism(XA,-D,0,XB-XA,54,TOP,CONC);
    s+=g("8",prism(XA+20,-D+4,TOP-20,XB-XA-20,18,20,["#7bbab7","#a5b0b1","#bfc8c8"])+poly([P(XB+.3,-D+4,40),P(XB+.3,-D+22,40),P(XB+.3,-D+22,TOP),P(XB+.3,-D+4,TOP)],"#54707c","#36505b",.9)+line([P(XB+.5,-D+13,40),P(XB+.5,-D+13,TOP)],"#dfe8e9",1.2)+line([P(XB+.5,-D+4,62),P(XB+.5,-D+22,62)],"#dfe8e9",.8));
    s+=g("3",prism(XA,-156,0,XB-XA,72,TOP,CONC)+gates());
    s+=prism(XA,-84,0,XB-XA,84,TOP,CONC);
    s+=g("8",prism(-20,-D,TOP,30,D,1.4,["#6b757a","#4d565b","#59636a"])+Array.from({length:10},(_,i)=>line([P(-5,-D+8+i*21,TOP+1.6),P(-5,-D+18+i*21,TOP+1.6)],"#f2efe4",1.4)).join("")+[XA+3,12].map(x=>line([P(x,-D,TOP+7),P(x,0,TOP+7)],"#6d7f88",1.2)+Array.from({length:12},(_,i)=>line([P(x,-D+4+i*18,TOP),P(x,-D+4+i*18,TOP+7)],"#6d7f88",1)).join("")).join("")+car(-16,-132,TOP+1.4,["#c94f43","#7a2a22","#9c3a30"])+car(0,-70,TOP+1.4,["#4f7fa8","#2a4c66","#3a6484"])+car(-16,-30,TOP+1.4,["#e2b36a","#8a6428","#b58538"]));
    // metszet: gépcsarnok, vízút, gép
    s+=g("6",flat([[-20,40],[42,40],[42,76],[-20,76]],"#7f8e97")+flat([[-17,43],[39,43],[39,73],[-17,73]],"#d6dfe0")+line([S(-17,69),S(39,69)],"#6d7f88",2.2)+flat([[-6,66],[6,66],[6,70],[-6,70]],"#e2b36a","#8a6428",.7)+line([S(0,66),S(0,57)],"#39434a",1.2)+[24,29,34].map(x=>flat([[x,43],[x+4,43],[x+4,57],[x,57]],"#9bb0b8","#52656f",.6)).join("")+flat([[12,24],[18,24],[18,43],[12,43]],"#a7b8c0","#46565f",.8)+[28,32,36,40].map(z=>line([S(12.8,z),S(17.2,z)],"#46565f",.8)).join(""));
    s+=g("4",flat([[XA,34],[XA,2],[-8,4],[32,4],[XB,1],[XB,37],[32,31],[-8,31]],"#8fc3d2","#3f7488",1));
    s+=g("5",machine(animated));
    s+=flow([[52,0,9],[30,0,6.5],[-6,0,6.5],[-34,0,7]],"water",2)+flow([[52,0,30],[30,0,28],[-6,0,28],[-34,0,29]],"water",2);
    // medence elöl, jobbra: a gát oldalát a vízszintig takarja
    s+=g("2",prism(XB,-D,0,X1-XB,D,ZB,BASIN)+waves(XB+22,X1,ZB,6,"#e6f6f4")+boat(132,-128,ZB,.8)+boat(140,-34,ZB,.65));
    for(let i=0;i<3;i++){const y=-150+i*23;s+=g("3",poly([P(XB,y+1,ZB+3),P(XB,y+14,ZB+3),P(XB+26,y+16,ZB+.4),P(XB+26,y-1,ZB+.4)],"rgba(236,248,252,.9)","none",0));if(animated)s+=flow([[XB+2,y+7,ZB+2],[XB+30,y+7,ZB+.6]],"water",1.6);}
    // villamos út a gát tetején
    const cab=[[31,-6,57],[31,-6,TOP],[31,-26,TOP]];
    s+=g("7",Q.transformer({x:22,y:-50,z:TOP,w:16,d:20,h:16,fins:{n:3,off:1.5,pitch:6,lift:3,len:4,t:2.4,h:10},bushings:{x:8,y:[4,10,16],h:7,w:2,r:1.5,sw:.5}})+path3(cab,"#ba7540",1.8)+pylon(30,-66,TOP)+pylon(38,-150,TOP)+[-12,0,12].map((o,i)=>path3([[30,-46+i*6,TOP+23],[30+o,-66,TOP+43]],"#ba7540",1.2)+path3([[30+o,-66,TOP+43],[38+o,-150,TOP+43]],"#ba7540",1.1)+path3([[38+o,-150,TOP+43],[38+o,-D-14,TOP+36]],"#ba7540",1.1)).join(""))+flow(cab,"energy",1.6)+flow([[30,-40,TOP+23],[30,-66,TOP+43],[38,-150,TOP+43],[38,-D-14,TOP+36]],"energy",1.4);
    for(const a of [["1",-104,-44,ZS+4],["2",116,-74,ZB+4],["3",XB+6,-116,ZB+22],["4",-23,2,9],["5",36,2,ZC+1],["6",27,2,64],["7",40,-40,TOP+14],["8",-8,-176,TOP+6]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-tidal",title:["Árapály-erőmű","Tidal power plant"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"5",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos rajz: a kapuk és a gép egyszerre látszanak működés közben, a valóságban felváltva dolgoznak. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual drawing, not to scale: the gates and the machine are shown working at the same time, in reality they take turns. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoTidal={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoTidal;
})(typeof window!=="undefined"?window:globalThis);

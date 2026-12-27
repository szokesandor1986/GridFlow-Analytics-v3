/* EuroPhase – úszó naperőmű és agrár-napelem térhatású rajza (E28p): balra elöl felvágott víztározó úszó napelemekkel és horgonyokkal, jobbra szántóföld magas állványon álló napelemekkel és traktorral, hátul inverter és hálózat.
   Szemléltető geometria; nem egy konkrét telep, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of floating solar and agrivoltaics; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Úszó napelemek","Floating panels","Lapos szögben álló táblák a víz fölött. A víz közelsége hűti őket, ezért forró napokon jobban termelnek, és árnyékot adnak a víznek.","Panels at a flat angle above the water. The nearby water cools them, so they work better on hot days, and they shade the water."],
    ["2","Úszók és horgonyok","Floats and anchors","Levegővel telt műanyag testek tartják a táblákat. Kötelek kötik őket a tó fenekéhez, de hagyják, hogy a vízszinttel együtt mozogjanak.","Plastic bodies filled with air carry the panels. Ropes tie them to the bottom of the lake but let them move with the water level."],
    ["3","Inverter és transzformátor","Inverter and transformer","A napelemek egyenárama itt lesz olyan, amilyet a hálózat használ. A parton áll, hogy szárazon legyen.","The direct current of the panels becomes here the kind that the grid uses. It stands on the shore to stay dry."],
    ["4","Napelemek magas állványon","Panels on a tall frame","Olyan magasan vannak, hogy a gépek elférnek alattuk. A sorok között rés marad, így fény jut a növényekre.","They are so high that machines fit underneath. There are gaps between the rows, so that light reaches the plants."],
    ["5","Termés","Crops","A föld szántóföld marad. A növény kevesebb fényt kap, ezért többnyere kisebb a termés, forró nyáron viszont az árnyék segíthet.","The land stays farmland. The plants get less light, so the harvest is mostly smaller, but in a hot summer the shade can help."],
    ["6","Traktor","Tractor","A szokásos gépekkel lehet dolgozni az állvány alatt. Az oszlopok köré kis, meg nem művelt sáv kerül.","The usual machines can work under the frame. A small strip around the posts is left unfarmed."],
    ["7","Hálózati csatlakozás","Grid connection","Távvezeték viszi el a villamos energiát. Vízerőmű mellett ugyanazt a vezetéket használhatja a nap és a víz.","A power line carries off the electricity. Next to a hydro plant, sun and water can share the same line."]
  ];
  const GR0={x0:-236,x1:236,y0:-126,y1:62,z:-66},WX=-14,WL=-5,BED=-46,Y1=GR0.y1,FY=-112,FX=58;
  const F=(x0,x1,z0,z1,c,st="none",sw=0)=>poly([P(x0,Y1,z0),P(x1,Y1,z0),P(x1,Y1,z1),P(x0,Y1,z1)],c,st,sw);
  // ferde tábla: hátul magasabb, a rajz nézője felé lejt
  function panel(x,y,w,d,z0,z1,n){let s=poly([P(x,y,z1),P(x+w,y,z1),P(x+w,y+d,z0),P(x,y+d,z0)],"#2f5f93","#dfe9ee",.9);for(let i=1;i<n;i++)s+=line([P(x+w*i/n,y,z1),P(x+w*i/n,y+d,z0)],"#8fb4d6",.6);return s+line([P(x,y+d/2,(z0+z1)/2),P(x+w,y+d/2,(z0+z1)/2)],"#8fb4d6",.6);}
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x-13,y,47),P(x+13,y,47)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x+o,y,47),P(x+o,y,42)],"#d9e2e6",2.4)).join("");
  function tractor(x,y){return cyl("y",y-1,y+3,x+8,6,6,6,U(G.g))+cyl("y",y-1,y+4,x+27,9,9,9,U(G.g))+prism(x+2,y+2,6,18,10,9,["#7fb77e","#3e7a4b","#5a9a63"])+prism(x+19,y+1,8,14,12,18,["#8cc48b","#3e7a4b","#5a9a63"])+poly([P(x+21,y+13.2,16),P(x+31,y+13.2,16),P(x+31,y+13.2,24),P(x+21,y+13.2,24)],"#cfe6f0","#3e7a4b",.6)+cyl("y",y+11,y+15,x+8,6,6,6,"#38444a")+cyl("y",y+15,y+15.4,x+8,6,2.4,2.4,"#d9b36b")+cyl("y",y+12,y+17,x+27,9,9,9,"#38444a")+cyl("y",y+17,y+17.4,x+27,9,3.6,3.6,"#d9b36b");}
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0,30),P(GR0.x1,GR0.y0,58),P(GR0.x1,GR0.y1,GR0.z),P(GR0.x0,GR0.y1,GR0.z)]);}
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",top=animated?"#a9b9ac":"#cfd9cd";
    let s=defs+poly([P(WX,GR0.y0,0),P(GR0.x1,GR0.y0,0),P(GR0.x1,Y1,0),P(WX,Y1,0)],top,"#5d6d64",.8)+poly([P(GR0.x0,GR0.y0,WL),P(WX-3,GR0.y0,WL),P(WX-3,Y1,WL),P(GR0.x0,Y1,WL)],"#8ecbe6","#4d8aa6",.8);
    s+=[-104,-60,-16,28].map(y=>line([P(-232,y+20,WL),P(-216,y+20,WL)],"#e3f3fa",1.2)+line([P(-42,y,WL),P(-26,y,WL)],"#e3f3fa",1.2)).join("");
    s+=poly([P(GR0.x1,GR0.y0,0),P(GR0.x1,Y1,0),P(GR0.x1,Y1,GR0.z),P(GR0.x1,GR0.y0,GR0.z)],"#8e7b62","#6d5d48",.8)+poly([P(GR0.x0,Y1,GR0.z),P(GR0.x1,Y1,GR0.z),P(GR0.x1,Y1,0),P(WX,Y1,0),P(WX-26,Y1,BED),P(GR0.x0,Y1,BED)],"#b09a7c","#6d5d48",.8)+poly([P(GR0.x0,Y1,WL),P(WX-3,Y1,WL),P(WX-26,Y1,BED),P(GR0.x0,Y1,BED)],"#5aa7cb","#3b7797",.8)+line([P(GR0.x0,Y1,WL),P(WX-3,Y1,WL)],"#3b7797",.9);
    // hátul: inverter, transzformátor, hálózat
    s+=g("7",pylon(212,-118));
    const ln=[[34,-112,34],[120,-118,46],[199,-118,44]];
    s+=g("7",path3(ln,"#ba7540",1.6))+flow(ln,"energy",1.5);
    s+=g("3",prism(6,-118,0,34,26,24,["#eef2f3","#8fa1a9","#b9c6cb"])+[4,8,12].map(z=>line([P(10,-91.8,z+4),P(26,-91.8,z+4)],"#7a8d96",.9)).join("")+cyl("z",24,33,16,-110,2,1.6,U(G.w))+cyl("z",24,33,24,-110,2,1.6,U(G.w))+cyl("z",24,33,32,-110,2,1.6,U(G.w)));
    // úszó táblák: négy sor, hat tábla; hátulról előre
    for(const y of [-112,-70,-28,14])s+=g("2",prism(-208,y,WL-2,150,34,5,["#e6ecee","#8fa1a9","#b9c6cb"])+[1,2,3,4,5].map(i=>line([P(-208+25*i,y,WL+3),P(-208+25*i,y+34,WL+3)],"#9fb1b9",.7)).join(""))+g("1",[0,1,2,3,4,5].map(i=>panel(-206+25*i,y+3,21,26,WL+5,WL+14,3)).join(""));
    s+=g("2",[-190,-130,-76].map((x,i)=>line([P(x,48,WL),P(x+[-16,6,14][i],Y1,WL-2),P(x+[-26,12,22][i],Y1,BED+4)],"#dfe9ee",1.3)+F(x+[-32,6,16][i],x+[-20,18,28][i],BED,BED+6,"#8a989e","#46565d",.7)).join(""));
    const dc=[[-58,-96,2],[-20,-96,2],[-20,-104,6],[4,-104,10]];
    s+=g("3",path3(dc,"#a8843a",2.4))+flow(dc,"dc",1.6);
    // szántóföld: növénysorok
    s+=poly([P(FX,FY,.2),P(228,FY,.2),P(228,54,.2),P(FX,54,.2)],"#a58a62","#7d684a",.7);
    const row=y=>g("5",prism(FX+3,y,.4,164,5,5,["#79b56c","#3f7a46","#5b9958"]));
    const posts=y=>[FX+6,FX+82,FX+158].map(x=>line([P(x,y,0),P(x,y,44)],"#6d7f88",2.4)).join("");
    const rack=y=>g("4",posts(y)+line([P(FX+4,y,44),P(FX+162,y,44)],"#6d7f88",2.2)+[0,1,2,3,4,5].map(i=>panel(FX+5+26*i,y-13,23,24,42,51,3)).join(""));
    for(let i=0;i<4;i++){const y=FY+8+i*41;s+=row(y)+row(y+11)+row(y+22);if(i===3)s+=g("6",tractor(FX+52,y+4));s+=rack(y+16);}
    const ac=[[FX+4,-96,42],[FX-6,-96,42],[FX-6,-100,8],[42,-104,8]];
    s+=g("3",path3(ac,"#a8843a",2.2))+flow(ac,"dc",1.5);
    for(const m of [["1",-134,-14,14],["2",-150,Y1,-24],["3",24,-92,20],["4",FX+82,-60,54],["5",FX+14,50,6],["6",FX+80,38,24],["7",212,-118,34]])s+=mark(...m);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-dual",title:["Úszó naperőmű és agrár-napelem, térbeli rajz","Floating solar and agrivoltaics, spatial drawing"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Szemléltető rajz, nem méretarányos; a tározó elöl fölvágva látszik. Nem konkrét telep és nem üzemi mérés.","Illustrative drawing, not to scale; the reservoir is cut open at the front. Not a specific site and not operational measurement."]});
  }
  root.GFIsoDual={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoDual;
})(typeof window!=="undefined"?window:globalThis);

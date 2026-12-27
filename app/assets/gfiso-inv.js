/* EuroPhase – hálózatkövető és hálózatképző inverter térhatású rajza (E28q): balra napelemsorok és a követő inverter nyitott szekrénye, jobbra akkumulátorkonténerek és a hálózatképző inverter, hátul transzformátor és távvezeték, középen elöl házak.
   Szemléltető geometria; nem egy konkrét berendezés, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a following and a forming inverter; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const parts=[
    ["1","Követő inverter","Following inverter","Méri a hálózat hullámát, és pontosan arra a ritmusra táplál be. Ha a hálózat kiesik vagy túl gyenge, nincs mit követnie, ezért leáll.","It measures the wave of the grid and feeds in exactly to that rhythm. If the grid is lost or too weak, it has nothing to follow, so it stops."],
    ["2","Napelemek","Solar panels","Egyenáramot adnak, annyit, amennyit a napsütés enged. A követő inverter mindig a lehető legtöbbet veszi ki belőlük.","They give direct current, as much as the sunshine allows. The following inverter always takes as much out of them as possible."],
    ["3","Hálózatképző inverter","Forming inverter","Saját belső órája van, és maga tartja a feszültséget. Zavarnál azonnal segít, és egyedül is elláthatja a környéket.","It has its own internal clock and holds the voltage itself. It helps at once in a disturbance and can also supply the neighbourhood alone."],
    ["4","Akkumulátor","Battery","Tartalék energia a hálózatképző mögött. Nélküle nem volna miből azonnal segíteni, amikor megzavarodik a hálózat.","Energy in reserve behind the forming inverter. Without it there would be nothing to help with at once when the grid is disturbed."],
    ["5","Transzformátor","Transformer","Itt találkozik a két inverter betáplálása, és innen megy tovább nagyobb feszültségen a távvezetékre.","Here the output of the two inverters meets, and from here it goes on to the power line at a higher voltage."],
    ["6","Távvezeték","Power line","A nagy hálózat felé vezet. Erejét a rákapcsolt forgó gépek adják: minél több van belőlük, annál nehezebb megzavarni.","It leads to the large grid. Its strength comes from the rotating machines connected to it: the more there are, the harder it is to disturb."],
    ["7","Fogyasztók","Consumers","A környék házai. Ha a távvezeték kiesik, a hálózatképző inverter ellátja őket, amíg az akkumulátorban van energia.","The houses nearby. If the power line fails, the forming inverter supplies them as long as there is energy in the battery."]
  ];
  const GR0={x0:-232,x1:232,y0:-112,y1:104,z:-12};
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0,40),P(GR0.x1,GR0.y0,66),P(GR0.x1,GR0.y1,GR0.z),P(GR0.x0,GR0.y1,GR0.z)]);}
  const slab=(x,y,w,d)=>prism(x,y,0,w,d,2.4,["#dfe4e0","#9aa6a1","#b9c3be"]);
  // napelemsor: elöl alacsonyabb, hátul magasabb
  function row(x,y,n){let s="";for(let i=0;i<n;i++){const a=x+30*i;s+=line([P(a+14,y+4,0),P(a+14,y+4,18)],"#6d7f88",2)+line([P(a+14,y+20,0),P(a+14,y+20,8)],"#6d7f88",2)+poly([P(a,y,22),P(a+27,y,22),P(a+27,y+24,7),P(a,y+24,7)],"#2f5f93","#dfe9ee",.9);for(const t of [1,2])s+=line([P(a+9*t,y,22),P(a+9*t,y+24,7)],"#8fb4d6",.6);s+=line([P(a,y+12,14.5),P(a+27,y+12,14.5)],"#8fb4d6",.6);}return s;}
  // inverterszekrény nyitott első oldallal: felül vezérlés, alatta félvezető modulok
  function cabinet(x,y,col){
    const w=58,d=30,h=46,f=y+d;let s=slab(x-5,y-4,w+10,d+9)+prism(x,y,2.4,w,d,h,["#eef2f3","#8fa1a9","#b9c6cb"])+poly([P(x+3,f,6),P(x+w-3,f,6),P(x+w-3,f,h-1),P(x+3,f,h-1)],"#26343b","#5f737d",.8);
    s+=poly([P(x+6,f,35),P(x+w-6,f,35),P(x+w-6,f,43),P(x+6,f,43)],"#33464f","#8fa1a9",.6)+line(Array.from({length:21},(_,i)=>P(x+9+i*(w-18)/20,f+.2,39+2.6*Math.sin(i*Math.PI/5))),col,1.5);
    for(let r=0;r<2;r++)for(let c=0;c<4;c++){const a=x+7+c*11.6,b=9+r*12.5;s+=poly([P(a,f,b),P(a+9,f,b),P(a+9,f,b+9.5),P(a,f,b+9.5)],"#dfe6e9","#8fa1a9",.6)+line([P(a+2,f+.2,b+4.7),P(a+7,f+.2,b+4.7)],col,1.6);}
    return s+poly([P(x+w,f,4),P(x+w+20,f+12,4),P(x+w+20,f+12,h),P(x+w,f,h)],"#d5dde0","#6d7f88",.8);
  }
  function battery(x,y){let s=slab(x-4,y-3,64,30)+prism(x,y,2.4,56,24,28,["#eef2f3","#7f939c","#b9c6cb"]);for(let i=0;i<4;i++)s+=poly([P(x+4+13*i,y+24,6),P(x+14+13*i,y+24,6),P(x+14+13*i,y+24,27),P(x+4+13*i,y+24,27)],"#cfe3d2","#5d7f68",.7)+line([P(x+6+13*i,y+24.2,13),P(x+12+13*i,y+24.2,13)],"#4f8a5f",1.6)+line([P(x+6+13*i,y+24.2,18),P(x+12+13*i,y+24.2,18)],"#4f8a5f",1.6);return s;}
  const house=(x,y,w,d,h)=>prism(x,y,0,w,d,h,["#e7dfd0","#b8a98c","#cdbfa4"])+poly([P(x,y+d,h),P(x+w,y+d,h),P(x+w/2,y+d,h+11)],"#cdbfa4","#6b604c",.7)+poly([P(x+w,y+d,h),P(x+w,y,h),P(x+w/2,y,h+11),P(x+w/2,y+d,h+11)],"#a86d55","#6b4636",.7)+[.16,.6].map(q=>poly([P(x+w*q,y+d+.2,6),P(x+w*q+6,y+d+.2,6),P(x+w*q+6,y+d+.2,13),P(x+w*q,y+d+.2,13)],"#ffe6a6","#6b604c",.6)).join("");
  const pylon=(x,y)=>line([P(x-6,y,0),P(x,y,62)],"#5f737d",1.9)+line([P(x+6,y,0),P(x,y,62)],"#5f737d",1.9)+[14,28,42].map(z=>line([P(x-6+z*.097,y,z),P(x+6-(z+10)*.097,y,z+10)],"#7d919b",1)).join("")+line([P(x-15,y,51),P(x+15,y,51)],"#5f737d",2.3)+[-15,0,15].map(o=>line([P(x+o,y,51),P(x+o,y,45)],"#d9e2e6",2.6)).join("");
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"";
    let s=defs+poly([P(GR0.x0,GR0.y0,0),P(GR0.x1,GR0.y0,0),P(GR0.x1,GR0.y1,0),P(GR0.x0,GR0.y1,0)],animated?"#a9b9ac":"#cfd9cd","#5d6d64",.8)+poly([P(GR0.x1,GR0.y0,0),P(GR0.x1,GR0.y1,0),P(GR0.x1,GR0.y1,GR0.z),P(GR0.x1,GR0.y0,GR0.z)],"#8e9d92","#5d6d64",.8)+poly([P(GR0.x0,GR0.y1,0),P(GR0.x1,GR0.y1,0),P(GR0.x1,GR0.y1,GR0.z),P(GR0.x0,GR0.y1,GR0.z)],"#7d8c82","#5d6d64",.8);
    const cable=(i,pts,kind)=>g(i,path3(pts,"#5f737d",2.6)+(animated?flow(pts,kind,1.7):""));
    // hátul: távvezeték és transzformátor
    s+=g("6",pylon(196,-92)); const ln=[[14,-82,46],[100,-92,42],[181,-92,45]]; s+=g("6",path3(ln,"#ba7540",1.7)+flow(ln,"energy",1.6));
    s+=g("5",slab(-34,-102,72,40)+prism(-24,-94,2.4,50,24,24,["#c3d0d6","#657a84","#8fa1a9"])+[0,1,2,3,4].map(i=>line([P(-20+10*i,-69.8,6),P(-20+10*i,-69.8,23)],"#51656f",1.4)).join("")+[-14,0,14].map(o=>cyl("z",26.4,46,o,-82,2.6,2,U(G.w))).join("")+[-18,18].map(o=>cyl("z",26.4,34,o,-74,2,1.8,U(G.w))).join(""));
    // két betáplálás a transzformátorhoz
    s+=cable("1",[[-72,-30,3],[-72,-60,3],[-18,-60,3]],"ac")+cable("3",[[78,-30,3],[78,-60,3],[18,-60,3]],"ac");
    s+=g("1",cabinet(-104,-30,"#7fb4ff"))+g("3",cabinet(48,-30,"#ffcf6b"));
    s+=cable("4",[[148,-12,4],[126,-12,4],[110,-12,4]],"dc")+g("4",battery(150,-62)+battery(150,-24)+battery(150,14));
    s+=cable("2",[[-150,-10,3],[-120,-10,3],[-106,-10,3]],"dc")+g("2",row(-226,-34,3)+row(-226,2,3)+row(-226,38,3)+row(-226,74,3));
    const hm=[[0,-60,3],[0,30,3],[0,48,3]]; s+=g("7",path3(hm,"#ba7540",2.2)+flow(hm,"energy",1.6)+house(-44,48,36,30,20)+house(8,48,36,30,23));
    for(const m of [["1",-74,0,24],["2",-196,60,20],["3",78,0,24],["4",178,8,34],["5",2,-68,16],["6",196,-92,30],["7",26,78,12]])s+=mark(...m);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-inv",title:["Hálózatkövető és hálózatképző inverter, térbeli rajz","Grid-following and grid-forming inverter, spatial drawing"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"3",onSelect:options.onSelect,
      note:["Szemléltető rajz, nem méretarányos; a szekrények ajtaja nyitva van. Nem konkrét berendezés és nem üzemi mérés.","Illustrative drawing, not to scale; the cabinet doors are open. Not a specific device and not operational measurement."]});
  }
  root.GFIsoInv={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoInv;
})(typeof window!=="undefined"?window:globalThis);

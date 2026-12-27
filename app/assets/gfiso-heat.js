/* EuroPhase – hőtároló (kőtorony) térhatású rajza (E28l): fölnyitott szigetelt torony a kővel, fűtő- és ventilátorház, hőcserélő, távhővezeték, házak, hálózati csatlakozás.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét telep, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a rock-filled heat store with district heating; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Forró kőzúzalék","Hot crushed rock","Ez őrzi a hőt. A közepe a legforróbb, kifelé egyre hűvösebb. Nem ég, nem forr föl, és nem kopik el a sok fölmelegítéstől.","This is what holds the heat. The middle is hottest, and it gets cooler towards the outside. It does not burn or boil, and heating it again and again does not wear it out."],
    ["2","Szigetelt torony","Insulated tower","Acélhenger, vastag hőszigeteléssel. A torony attól tart sokáig meleget, hogy nagy: kevés a felülete ahhoz képest, amennyi kő belefér. A rajz fölnyitva mutatja.","A steel cylinder with thick insulation. The tower stays warm for long because it is large: it has little surface for the amount of rock it holds. The drawing shows it cut open."],
    ["3","Fűtőszál és ventilátor","Heating coil and fan","Töltéskor a villamos energia izzó fűtőszálakat hevít. A ventilátor levegőt fúj át rajtuk, és a forró levegő csövekben járja át a követ.","During charging, electricity heats glowing coils. The fan blows air across them, and the hot air flows through pipes in the rock."],
    ["4","Hőcserélő","Heat exchanger","Fűtéskor a kőtől fölforrósodott levegő itt adja át a hőjét a távhő vizének. A levegő és a víz nem keveredik.","During heating, the air made hot by the rock gives its heat to the water of the district heating here. Air and water do not mix."],
    ["5","Távhővezeték","District heating pipes","Szigetelt csőpár a föld alatt: az egyikben forró víz megy a házakhoz, a másikban lehűlve jön vissza.","A pair of insulated pipes in the ground: one carries hot water to the houses, the other brings it back cooled."],
    ["6","Lakóházak","Homes","Itt lesz a tárolt hőből meleg szoba és meleg víz. A házakban nem kell kazán.","Here the stored heat becomes warm rooms and hot water. The houses need no boiler."],
    ["7","Hálózati csatlakozás","Grid connection","Innen jön a villamos energia, lehetőleg akkor, amikor sok a szél- vagy a napenergia. Visszafelé nem megy semmi: a torony csak hőt ad.","The electricity comes from here, preferably when there is plenty of wind or solar energy. Nothing goes back: the tower only gives heat."]
  ];
  const GR0={x0:-250,x1:262,y0:-150,y1:72},CX=-70,CY=-60,RI=50,RT=10,H=104,LV=84;
  // FI: a néző iránya az alaprajzon; hozzá mérve a hengerfal hátsó fele látszik belülről
  const FI=Math.atan2(1,.854),at=(r,a,z)=>[CX+r*Math.cos(a),CY+r*Math.sin(a),z],lerp=(a,b,t)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("");
  const half=(r,z,n=24)=>Array.from({length:n+1},(_,i)=>P(...at(r,FI+Math.PI/2+i*Math.PI/n,z)));
  // a metszősík pontja: u vízszintesen a tengelytől, z fölfelé
  const S=(u,z)=>P(...at(u,FI-Math.PI/2,z));
  function tower(){
    const lo=half(RI,0),hi=half(RI,H),out=half(RI+RT,H);let s=poly(ring("z",.4,CX,CY,RI+RT),"#c3ccce","#6b777b",.8);
    for(let i=0;i<24;i++)s+=poly([lo[i],lo[i+1],hi[i+1],hi[i]],lerp("#dfe7ea","#9fb1b9",Math.abs(i-15)/15),"none",0);
    s+=poly(hi.concat(out.slice().reverse()),"#e9d5a6","#5f6d73",.8);
    return s+poly([S(-RI-RT,0),S(-RI,0),S(-RI,H),S(-RI-RT,H)],"#e3c98f","#5f6d73",.8)+poly([S(RI,0),S(RI+RT,0),S(RI+RT,H),S(RI,H)],"#e3c98f","#5f6d73",.8);
  }
  // a kő a metszősíkban: kívül hűvös, belül forró; benne a légcsövek
  function rock(){
    let s=poly(half(RI,LV).concat([S(RI,LV)]),"#a58d75","#5b4a3c",.8);
    [["#8b7460",50,0,LV],["#b3683f",40,8,LV-8],["#dd7b3c",29,16,LV-16],["#ffb15c",17,25,LV-25]].forEach(q=>{s+=poly([S(-q[1],q[2]),S(q[1],q[2]),S(q[1],q[3]),S(-q[1],q[3])],q[0],"none",0);});
    let d="";for(let i=0;i<70;i++){const u=-47+(i*37)%95,z=4+(i*53)%(LV-8),p=S(u,z);d+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="1.1" fill="#3d2c20" fill-opacity=".45"/>';}
    return s+d;
  }
  const duct=()=>[[S(-44,LV+8),S(44,LV+8)],...[-34,-17,0,17,34].map(u=>[S(u,LV+8),S(u,9)]),[S(-34,9),S(34,9)]].map(l=>line(l,"#44555d",3.6)+line(l,"#dfe9ee",1.8)).join("");
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x,y-13,47),P(x,y+13,47)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x,y+o,47),P(x,y+o,42)],"#d9e2e6",2.4)).join("");
  function house(x,y,w,d){const h=20,r=14;return prism(x,y,0,w,d,h,["#f0e6d6","#b9a88f","#d8c8ae"])+poly([P(x,y+d,h),P(x+w,y+d,h),P(x+w,y+d/2,h+r),P(x,y+d/2,h+r)],"#a4553f","#6d3626",.7)+poly([P(x,y,h),P(x+w,y,h),P(x+w,y+d/2,h+r),P(x,y+d/2,h+r)],"#8c4634","#6d3626",.7)+poly([P(x+w,y,h),P(x+w,y+d,h),P(x+w,y+d/2,h+r)],"#d8c8ae","#6d3626",.7)+[.2,.62].map(o=>poly([P(x+w*o,y+d+.2,7),P(x+w*(o+.2),y+d+.2,7),P(x+w*(o+.2),y+d+.2,14),P(x+w*o,y+d+.2,14)],"#ffe2a0","#7a5b2c",.6)).join("");}
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0,30),P(GR0.x1,GR0.y0),P(GR0.x1,GR0.y1),P(GR0.x0,GR0.y1),P(CX-30,CY-50,128)]);}
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w});
    let s=defs+prism(GR0.x0,GR0.y0,-4,GR0.x1-GR0.x0,GR0.y1-GR0.y0,4,animated?["#a9b9ac","#70827a","#8d9f93"]:["#cfd9cd","#8a9890","#a4b1a4"]);
    // hátul balra: hálózat és transzformátor
    const cab=[[-206,-62,2],[-206,-26,2],[-190,-26,8]];
    s+=g("7",pylon(-232,-112)+Q.transformer({x:-218,y:-84,z:0,w:22,d:20,h:20,fins:{n:3,off:1.5,pitch:5.8,lift:3,len:5,t:2.6,h:13},conservator:{from:2,to:17,at:5,up:7,r:3.4},bushings:{x:14,y:[4,10,16],h:8,w:2.2,r:1.6,sw:.5}})+[-7,0,7].map(d=>path3([[-232,-112+d*1.8,42],[-204,-74+d*.7,28]],"#ba7540",1.3)).join("")+path3(cab,"#ba7540",2.2))+flow([[-232,-112,42],[-204,-74,28]],"energy",1.5)+flow(cab,"energy",1.6);
    // a torony fölnyitva
    s+=g("2",tower())+g("1",rock()+duct());
    // fűtőház: elöl nyitott doboz izzó spirállal és ventilátorral
    const hot=[[-158,-26,44],[-158,-26,LV+22],[CX-34,CY+2,LV+22],[CX-34,CY+2,LV+8]],ret=[[CX-26,CY+34,9],[CX-26,CY+52,9],[-146,CY+52,9]];
    s+=g("3",pipe(hot,"hot",4))+flow(hot,"primaryHot",1.7)+g("3",pipe(ret,"air",3.6))+flow(ret,"air",1.6);
    let coil="";for(let i=0;i<6;i++)coil+=line([P(-186+i*8,.4,12),P(-186+i*8,.4,36)],"#ff8a3c",2.6)+(i<5?line([P(-186+i*8,.4,i%2?12:36),P(-178+i*8,.4,i%2?12:36)],"#ff8a3c",2.6):"");
    s+=g("3",prism(-194,-44,0,54,44,44,["#e7edef","#8f9ea3","#b9c6cb"])+poly([P(-191,.2,5),P(-143,.2,5),P(-143,.2,40),P(-191,.2,40)],"#26323a","#5f737d",.7)+coil+M().fan(P(-167,-22,44.4),12));
    // hőcserélő
    const up=[[CX+38,CY-6,LV+8],[CX+38,CY-6,LV+20],[62,CY-6,LV+20],[62,CY-6,40]],dn=[[46,CY+14,9],[CX+64,CY+14,9],[CX+36,CY+34,9]];
    s+=g("4",pipe(up,"hot",4))+flow(up,"primaryHot",1.7)+g("4",pipe(dn,"air",3.6))+flow(dn,"air",1.6);
    s+=g("4",prism(40,-86,0,46,40,40,["#e7edef","#8f9ea3","#b9c6cb"])+[0,1,2,3,4].map(i=>line([P(44,-45.8,8+i*6),P(82,-45.8,8+i*6)],i%2?"#7fc4e6":"#ff9f6b",2)).join("")+M().fan(P(63,-66,40.4),9));
    // távhő: hátsó házak, csőpár, első házak
    s+=g("6",house(130,-128,36,28)+house(196,-128,36,28));
    const h1=[[86,-62,6],[108,-62,6],[108,-24,3],[240,-24,3]],h2=[[240,-12,3],[98,-12,3],[98,-54,6],[86,-54,6]],br=[[148,-24,3],[148,-98,3]],br2=[[214,-24,3],[214,-98,3]],bf=[[148,-24,3],[148,12,3]],bf2=[[214,-24,3],[214,12,3]];
    s+=g("5",[br,br2].map(b=>pipe(b,"hot",2.6)).join("")+pipe(h1,"hot",3.6)+pipe(h2,"water",3.6)+[bf,bf2].map(b=>pipe(b,"hot",2.6)).join(""))+flow(h1,"primaryHot",1.6)+flow(h2,"water",1.6)+[br,br2,bf,bf2].map(b=>flow(b,"primaryHot",1.3)).join("");
    s+=g("6",house(130,12,36,28)+house(196,12,36,28));
    const T=at(0,FI-Math.PI/2,LV/2);
    for(const m of [["1",T[0],T[1],T[2]+4],["2",...at(RI+RT,FI+Math.PI*.9,H+6)],["3",-167,-22,62],["4",80,-66,54],["5",120,-18,14],["6",214,26,44],["7",-206,-80,46]])s+=mark(...m);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-heat",title:["Hőtároló (kőtorony), térbeli rajz","Heat store (rock tower), spatial drawing"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Szemléltető rajz, nem méretarányos; a torony elölről nyitva látszik, a csövek a valóságban a föld alatt futnak. Nem konkrét telep és nem üzemi mérés.","Illustrative drawing, not to scale; the tower is shown open at the front, and in reality the pipes run underground. Not a specific site and not operational measurement."]});
  }
  root.GFIsoHeat={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoHeat;
})(typeof window!=="undefined"?window:globalThis);

/* EuroPhase – tározós vízerőmű térhatású metszete két turbinával (E22): Francis (az alvíz alatt ül), illetve Pelton (az alvíz fölött, levegőben forog).
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual cut-away of a reservoir hydropower plant with a Francis or a Pelton turbine; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,poly,line,path3,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const COMMON={
    1:["1","Tározó tó és gát","Reservoir lake and dam","A gát mögött gyűlik össze az eső és az olvadó hó vize. A tó télire vagy száraz hónapokra teszi el a vizet, és az erőmű akkor engedi le, amikor kell a villamos energia. A súlygát a saját tömegével tartja a víz nyomását.","Rain and melting snow collect behind the dam. The lake saves the water for winter or for dry months, and the plant releases it when electricity is needed. A gravity dam holds the pressure of the water with its own weight."],
    2:["2","Alagút, nyomócső és kiegyenlítő akna","Tunnel, penstock and surge shaft","A víz alagúton, majd meredek acélcsövön jut a mélybe, és lent már nagy nyomással érkezik. Ha a gép hirtelen megáll, a mozgó víz a kiegyenlítő aknában fut föl, így nem éri káros lökés a csövet.","The water travels through a tunnel and then a steep steel pipe into the depths, and arrives at the bottom under great pressure. If the machine stops suddenly, the moving water runs up the surge shaft, so no harmful shock hits the pipe."],
    4:["4","Generátor","Generator","A turbina fölött ül, ugyanazon a függőleges tengelyen. A gép lassan forog, ezért a forgórészén sok mágnespólus van. A nagy forgó tömeg segít tartani a hálózat frekvenciáját.","It sits above the turbine on the same vertical shaft. The machine turns slowly, so its rotor carries many magnetic poles. The large rotating mass helps to hold the grid frequency."],
    5:["5","Gépterem és főelzáró","Machine hall and main valve","A gépterem sokszor a hegy belsejében van. A főelzáró a nyomócső végén zárja el a víz útját leálláskor és karbantartáskor.","The machine hall is often inside the mountain. The main valve at the end of the penstock closes the water path at shutdown and for maintenance."],
    7:["7","Transzformátor és hálózat","Transformer and grid","A transzformátor nagy feszültségre emeli a generátor villamos energiáját, a távvezeték pedig elviszi a fogyasztókhoz.","The transformer raises the generator's electricity to a high voltage, and the overhead line carries it to consumers."]};
  const FR=[COMMON[1],COMMON[2],
    ["3","Francis-turbina","Francis turbine","A járókereket teljesen kitölti a víz. Oldalról, körben érkezik, a lapátok között irányt vált, a nyomása csökken, és lefelé távozik. Közepes és nagy esésnél használják.","Water fills the runner completely. It arrives from the side all around, changes direction between the blades, loses pressure and leaves downwards. It is used for medium and high heads."],COMMON[4],COMMON[5],
    ["6","Szívócső és alvíz","Draft tube and tailwater","A turbina az alvíz szintje alatt ül. A bővülő szívócső lelassítja a távozó vizet, így annak mozgásából is marad haszon, és a víz nem szakad meg a járókerék alatt.","The turbine sits below the tailwater level. The widening draft tube slows the departing water, so some of its motion is used as well, and the water column does not break below the runner."],COMMON[7],
    ["8","Csigaház és vezetőlapátok","Spiral casing and guide vanes","A csigaház körbevezeti a vizet, és egyre szűkül, hogy mindenhol egyenletes legyen az áramlás. Az elforduló vezetőlapátok szabályozzák, mennyi víz jut a járókerékre.","The spiral casing leads the water round and gets narrower, so the flow is even on every side. The turning guide vanes control how much water reaches the runner."]];
  const PE=[COMMON[1],COMMON[2],
    ["3","Pelton-turbina","Pelton turbine","A kerék levegőben forog, a peremén kanalak ülnek. A vízsugár a kanál közepén kettéválik, és a két fél kanál visszafordítja, így szinte minden erejét átadja. Nagyon nagy esésnél és kevés víznél használják.","The wheel turns in air and carries buckets on its rim. The jet splits in the middle of the bucket, and the two halves turn it back, so it hands over almost all its force. It is used for very high heads and little water."],COMMON[4],COMMON[5],
    ["6","Alvízcsatorna","Tailrace channel","A kanalakról a víz sebesség nélkül hull le, és szabad felszínű csatornán folyik a folyóba. A keréknek az alvíz fölött kell maradnia, ezért itt nincs szívócső.","The water drops off the buckets without speed and flows to the river in a channel with a free surface. The wheel has to stay above the tailwater, so there is no draft tube here."],COMMON[7],
    ["8","Fúvókák és sugárelterelők","Nozzles and jet deflectors","A körvezetékből fúvókák lövik a vizet a kanalakra. A fúvókában mozgó tű vékonyítja a sugarat. Vészleálláskor a sugárelterelő azonnal félretolja a sugarat, a tű pedig utána, lassan zár.","Nozzles on the ring pipe shoot the water at the buckets. A needle moving in the nozzle makes the jet thinner. In an emergency the jet deflector pushes the jet aside at once, and the needle then closes slowly."]];
  const SETS={francis:{parts:FR,hall:{x:18,z:-92,w:150,h:88,d:70},cx:82,cy:-34,z:-80,t0:-45,t1:-27,pool:[[172,38],[190,12],[206,-10]],level:4,out:[[178,0,-100],[204,0,-60],[222,0,-6]],
      title:["Tározós vízerőmű Francis-turbinával, térbeli metszet","Reservoir hydropower plant with a Francis turbine, spatial section"]},
    pelton:{parts:PE,hall:{x:18,z:-66,w:150,h:90,d:70},cx:82,cy:-36,z:-46,t0:-13,t1:4,pool:[[172,38],[196,-66],[210,-96]],level:-80,out:[[216,0,-84]],
      title:["Tározós vízerőmű Pelton-turbinával, térbeli metszet","Reservoir hydropower plant with a Pelton turbine, spatial section"]}};
  const key=s=>s==="pelton"?"pelton":"francis";
  const ROCK="#a59d88",GRASS=["#c6d2ba","#b3c1a6"],WAT=["#8fc3da","#5f9db8","#74afc8"],D=110,X0=-178,X1=304,ZB=-124,LAKE=116,DAM=[-150,-122,-113];
  // a felszín balról jobbra: völgy a gát alatt, tómeder, hegytető, lejtő, terasz, majd az alvíz medre
  const topOf=S=>[[X0,78],[-104,78],[-34,126],[-10,126],[56,38]].concat(S.pool,[[X1,S.pool[2][1]]]);
  const F=(x,z)=>P(x,0,z),cross=(a,b,z)=>a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1]);
  function viewBox(){return boxOf([P(X0,-D,140),P(X1,-D,84),P(X1,0,ZB),P(X0,0,ZB),P(X0,0,78),P(-22,-60,146)],4);}
  function waves(x0,x1,z){let s="";for(const [u,v] of [[.18,-28],[.5,-62],[.3,-88],[.72,-34],[.66,-92]]){const x=x0+(x1-x0)*u;s+=line([P(x-7,v,z),P(x+7,v,z)],"#d9f0f8",1.2);}return s;}
  // víztest: felszín és a metszet síkjába eső oldal
  const lake=(x0,x1,z,bed)=>poly([P(x0,-D,z),P(x1,-D,z),P(x1,0,z),P(x0,0,z)],WAT[0],"#d9f0f8",.8)+waves(x0,x1,z)+poly([F(x0,z),F(x1,z)].concat(bed.map(p=>F(...p))),WAT[1],"#3f7c96",.8);
  function strip(a,b,i){return poly([P(a[0],-D,a[1]),P(b[0],-D,b[1]),P(b[0],0,b[1]),P(a[0],0,a[1])],GRASS[i],"#7f8d72",.6);}
  function land(S){
    const T=topOf(S),zr=S.pool[2][1];let s="";
    for(let i=1;i<T.length;i++)s+=strip(T[i-1],T[i],T[i-1][1]===T[i][1]?0:1);
    for(const [x,y] of [[2,-88],[14,-70],[26,-92],[38,-76],[12,-40],[28,-52]]){const z=126-(x+10)*88/66;s+=poly([P(x-3.4,y,z),P(x+3.4,y,z),P(x,y,z+13)],"#6f8a6a","#52664e",.6);}
    s+=poly([P(X1,0,ZB),P(X1,-D,ZB),P(X1,-D,zr),P(X1,0,zr)],"#b9b09a","#7a6f58",.8)+poly(T.map(p=>F(...p)).concat([F(X1,ZB),F(X0,ZB)]),ROCK,"#6f6651",1);
    for(const [z,x1] of [[52,20],[8,14],[-40,14],[-86,12]])s+=line([F(X0,z+6),F((X0+x1)/2,z-3),F(x1,z+2)],"#8d8570",1);
    return s;
  }
  function dam(){
    const [a,b,c]=DAM,z=78,t=122;
    return poly([P(b,-D,t),P(c,-D,t),P(c,0,t),P(b,0,t)],"#e2e6e5","#6d7f88",.8)+poly([P(c,-D,LAKE),P(c,-D,t),P(c,0,t),P(c,0,LAKE)],"#aeb9bb","#6d7f88",.6)+poly([F(a,z),F(b,t),F(c,t),F(c,z)],"#c5cdcd","#5f6d73",1)+line([F(a+14,z+1),F(b+2,z+20)],"#98a4a6",1)+line([F(-128,z+1),F(-118,z+28)],"#98a4a6",1);
  }
  const tube=(pts,w=8.6)=>path3(pts,"#5d5747",w+2.4)+path3(pts,"#4f86a0",w),water=(pts,w=2.6)=>M().flow(pts,"water",w);
  const valve=(x,y,z)=>cyl("x",x-5,x+5,y,z,7.4,7.4,U(G.m))+cyl("z",z+6,z+13,x,y,2.4,2.4,U(G.h));
  const upper=S=>[[-86,0,88],[-70,0,84],[-20,0,82],[-2,0,S.z+20],[7,0,S.z+7],[S.hall.x+3,0,S.z+7]];
  function pylon(x,y,z){let s=line([P(x-5,y,z),P(x,y,z+46)],"#5f737d",1.8)+line([P(x+5,y,z),P(x,y,z+46)],"#5f737d",1.8)+line([P(x-13,y,z+39),P(x+13,y,z+39)],"#5f737d",2.2);for(const o of [-13,0,13])s+=line([P(x+o,y,z+39),P(x+o,y,z+34)],"#d9e2e6",2.4);return s;}
  // Francis: csigaház vezetőlapátokkal, a fedele fölnyitva; a víz lefelé, a szívócsőbe távozik
  function francis(S,on){
    const {cx,cy,z,hall:H}=S,r=20,yo=cy+r*1.43;
    return {c:Q.pipe({pts:[[H.x+2,-3,z+7],[cx-r*1.6,yo,z+7]],medium:"water",w:10})+Q.pump({form:"volute",x:cx,y:cy,z,r,h:14,rot:Math.PI/2,outlet:r*2,runner:"francis",dir:1})+(on?water([[H.x+2,-3,z+8],[cx-6,yo,z+8]],2.2):""),r:"",
      tail:Q.pipe({pts:[[cx,cy,z],[cx,-8,H.z+1]],medium:"water",w:12}),z1:z+15};
  }
  // Pelton: körvezeték öt fúvókával, sugarakkal és elterelőkkel, középen a kanalas kerék; a víz a csatornába hull
  function pelton(S,on){
    const {cx,cy,z,hall:H}=S,r=22,R=37,at=(q,a,h=0)=>[cx+q*Math.cos(a),cy+q*Math.sin(a),z+h],ring=[];let c="",j="",drops="";
    for(let i=0;i<=36;i++)ring.push(at(R,Math.PI*.75-i*Math.PI*1.85/36));
    c+=Q.pipe({pts:[[H.x+2,-3,z+7],[H.x+26,-6,z],ring[0]],medium:"water",w:9})+Q.pipe({pts:ring,medium:"water",w:7});
    for(let i=0;i<5;i++){
      const a=Math.PI*.55-i*2*Math.PI/5,ux=Math.sin(a),uy=-Math.cos(a),px=cx+r*.88*Math.cos(a),py=cy+r*.88*Math.sin(a),q=d=>[px+ux*d,py+uy*d,z],s=(d,o)=>[px+ux*d+Math.cos(a)*o,py+uy*d+Math.sin(a)*o,z];
      c+=path3([at(R,a+.75),q(-24)],"#4d6b78",7.4)+path3([at(R,a+.75),q(-24)],"#b9ccd4",5.4)+path3([q(-24),q(-15)],"#4d6b78",5.2)+path3([q(-24),q(-15)],"#dbe6ea",3.4);
      j+=path3([q(-14),q(1)],"#cfeefc",2.6)+line([P(...s(-13,4)),P(...s(-7,5))],"#c98a5c",2.6)+(on?water([q(-14),q(1)],1.8):"");
      drops+=on?water([at(r*.8,a+.3,-3),at(r*.8,a+.3,H.z-z+1)],1.6):"";
    }
    return {c:drops+c+j+(on?water([[H.x+2,-3,z+8],[H.x+26,-6,z+1],ring[0]],2.2)+water(ring.filter((_,i)=>i%3===0),2):""),r:Q.runner({kind:"pelton",at:[cx,cy,z+2],r,dir:-1})+cyl("z",z+2,z+6,cx,cy,5,5,U(G.m)),tail:"",z1:z+6};
  }
  function scene(animated=false,o={}){
    const S=SETS[key(o.set)],GR=K.grouper(S.parts),g=(id,s)=>GR.group(id,s),{hall:H,cx,cy}=S,T=topOf(S),pel=S===SETS.pelton,m=(pel?pelton:francis)(S,animated),zb=H.z-9;
    let s=defs+land(S);
    s+=g("1",lake(DAM[2],cross(T[1],T[2],LAKE),LAKE,[[-104,78],[DAM[2],78]])+dam());
    const p2=S.pool[1],p3=S.pool[2],xs=S.level<p2[1]?cross(p2,p3,S.level):cross(S.pool[0],p2,S.level);
    s+=g("6",lake(xs,X1,S.level,[[X1,p3[1]],p3].concat(S.level>p2[1]?[p2]:[]))+poly([P(X1,0,p3[1]),P(X1,-D,p3[1]),P(X1,-D,S.level),P(X1,0,S.level)],WAT[2],"#3f7c96",.7));
    s+=g("2",tube(upper(S))+tube([[-20,0,82],[-20,0,126]],6)+cyl("z",126,142,-20,-7,7,7,U(G.c))+bands("z",[131,137],-20,-7,7.2));
    s+=g("5",Q.cavern({shape:"hall",x:H.x,y:0,z:H.z,w:H.w,h:H.h,d:H.d}));
    const tail=[[cx,0,H.z],[cx+(pel?0:8),0,zb]].concat(pel?[[150,0,zb-1]]:[],S.out);
    s+=g("6",tube(tail,pel?10:9)+m.tail);
    s+=g("8",m.c)+(m.r?g("3",m.r):g("3",'<g pointer-events="all">'+Q.runner({kind:"francis",at:[cx,cy,S.z+14.4],r:19})+"</g>"))+g("5",valve(H.x+16,-3,S.z+7));
    let e=cyl("z",m.z1,S.t0,cx,cy,3.4,3.4,U(G.w))+bands("z",[S.t0-9,S.t0-5],cx,cy,4.8,"#c3b17a",2);
    for(const a of [2.36,5.5])e+=line([P(cx+20*Math.cos(a),cy+20*Math.sin(a),m.z1-2),P(cx+20*Math.cos(a),cy+20*Math.sin(a),S.t0)],"#6d7f88",2.6);
    s+=g("4",e+Q.generator({axis:"z",t0:S.t0,t1:S.t1,c1:cx,c2:cy,r:22,bands:[S.t0+4,S.t0+9,S.t0+14],collars:[{len:3,r:12},{len:3,r:5,fill:"h"}]}));
    if(animated)s+=water(upper(S),3)+water(tail,3);
    // villamos út: kábelakna a teraszra, transzformátor, távvezeték
    const zt=38,cable=[[cx+21,cy-4,S.t1-6],[128,cy-4,S.t1-6],[128,cy-4,zt+6]],link=[[128,cy-4,zt+6],[124,-50,zt+9]],ends=[[117,-51,zt+25],[158,-92,zt+34],[262,-104,zt+40]];
    let v=path3(cable,"#ba7540",2.2)+Q.transformer({x:104,y:-60,z:zt,w:20,d:18,h:18,fins:{n:3,off:1.5,pitch:5.2,lift:3,len:4.5,t:2.4,h:11},conservator:{from:2,to:15,at:5,up:6,r:3},bushings:{x:13,y:[4,9,14],h:7,w:2.2,r:1.5,sw:.5}})+path3(link,"#ba7540",2.2)+pylon(158,-92,zt);
    for(const d of [-6.5,0,6.5])v+=path3([[117,-51+d*.7,zt+25],[158+d*2,-92,zt+34],[262+d*2,-104,zt+40]],"#ba7540",1.3);
    if(animated)v+=M().flow(cable,"energy",1.7)+M().flow(link,"energy",1.7)+M().flow(ends,"energy",1.7);
    s+=g("7",v);
    for(const a of [["1",-80,-60,LAKE+8],["2",-10,0,20],["3",cx-16,cy+10,S.z+(pel?6:18)],["4",cx+3,cy+3,S.t1+9],["5",44,0,H.z+H.h*.6],["6",262,-40,S.level+8],["7",114,-46,zt+34],["8",cx+(pel?30:34),cy+(pel?24:20),S.z+(pel?2:4)]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const S=SETS[key(options.set)];
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-hydrores",title:S.title,parts:S.parts,scene:()=>scene(!!options.animated,options),viewBox,narrowBox:"300 60 420 330",narrowMin:480,minWidth:640,defaultId:options.defaultId||"3",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos metszet; a gépterem a láthatóság miatt nagyított, a hegy és az esés a valóságban sokkal nagyobb. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual section, not to scale; the machine hall is enlarged for visibility, and in reality the mountain and the head are much larger. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoHydroRes={mount,scene,sets:SETS,parts:FR,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoHydroRes;
})(typeof window!=="undefined"?window:globalThis);

/* EuroPhase – szivattyús tározó térhatású metszete két gépelrendezéssel (E15): reverzibilis szivattyú-turbina, illetve háromgépes gépcsoport.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual cut-away of a pumped-storage plant with two machine arrangements; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,poly,line,path3,prism,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Felső tározó","Upper reservoir","A magasan fekvő medence a tároló: a fölemelt víz helyzeti energiája az eltett energia. Szivattyúzáskor telik, termeléskor ürül. Van, ahol természetes hozzáfolyása is van, máshol zárt, mesterséges medence.","The reservoir high up is the store: the potential energy of the lifted water is the energy put aside. It fills when pumping and empties when generating. Some have a natural inflow, others are closed, artificial basins."],
    ["2","Nyomócső és kiegyenlítő akna","Penstock and surge shaft","Alagút és meredek nyomócső köti össze a felső tározót a gépteremmel; ugyanaz a cső szolgál lefelé és fölfelé. A kiegyenlítő akna fogja fel a nyomáslökést, amikor a mozgó víz hirtelen megáll vagy megindul.","A tunnel and a steep penstock connect the upper reservoir with the machine hall; the same pipe serves both ways, down and up. The surge shaft absorbs the pressure surge when the moving water suddenly stops or starts."],
    ["3","Szivattyú-turbina","Pump-turbine","Egyetlen járókerék végzi mindkét feladatot. Az egyik forgásirányban turbina, amelyet a víz hajt, a másikban szivattyú, amely a vizet emeli. Az átálláshoz a gépnek meg kell állnia. A vezetőlapátok a vízhozamot szabályozzák.","A single runner does both jobs. In one direction of rotation it is a turbine driven by the water, in the other a pump that lifts the water. To change over, the machine has to stop. The guide vanes control the flow."],
    ["4","Motor-generátor","Motor-generator","Ugyanaz a szinkrongép termeléskor generátor, szivattyúzáskor motor. A fordulatszámát a hálózat frekvenciája tartja, a nagy forgó tömege mindkét üzemben segíti a frekvencia tartását.","The same synchronous machine is a generator when generating and a motor when pumping. The grid frequency holds its speed, and its large rotating mass helps to hold the frequency in both modes."],
    ["5","Gépterem és főelzáró","Machine hall and main valve","A gépterem gyakran hegy belsejében, az alsó tározó szintje alatt van, hogy a szivattyú megfelelő nyomással kapja a vizet. A főelzáró a nyomócső végén zárja el a víz útját leálláskor és karbantartáskor.","The machine hall is often inside the mountain, below the level of the lower reservoir, so that the pump receives the water at sufficient pressure. The main valve at the end of the penstock closes the water path at shutdown and for maintenance."],
    ["6","Alsó tározó és alvízi alagút","Lower reservoir and tailrace","Ide érkezik a víz termeléskor, és innen szívja a gép szivattyúzáskor. Lehet folyó, tó vagy külön medence. A víz a két tározó között jár, ezért a párolgáson túl alig fogy.","The water arrives here when generating, and the machine draws it from here when pumping. It can be a river, a lake or a separate basin. The water moves between the two reservoirs, so apart from evaporation hardly any is lost."],
    ["7","Transzformátor és hálózat","Transformer and grid","A transzformátor köti össze a gépet a nagyfeszültségű hálózattal. Az energia iránya az üzemtől függ: termeléskor a hálózat felé, szivattyúzáskor a gép felé tart.","The transformer connects the machine with the high-voltage grid. The direction of the energy depends on the mode: towards the grid when generating, towards the machine when pumping."]
  ];
  const partsTern=parts.map(p=>p[0]==="3"?["3","Turbina és szivattyú külön","Separate turbine and pump","Két vízgép ül ugyanazon a tengelyen: a turbina csak termel, a szivattyú csak emel. A forgásirány mindig ugyanaz, ezért az átálláshoz nem kell megállni. A kettő egyszerre is mehet: ez a hidraulikus rövidzár, amellyel szivattyúzás közben is szabályozható a teljesítmény.","Two hydraulic machines sit on the same shaft: the turbine only generates, the pump only lifts. The direction of rotation never changes, so there is no need to stop when changing over. Both can run at once: this is the hydraulic short circuit, which makes the power controllable even while pumping."]
    :p[0]==="4"?["4","Motor-generátor és tengelykapcsoló","Motor-generator and clutch",p[3]+" A tengelykapcsoló termeléskor leválasztja a szivattyút.",p[4]+" The clutch disconnects the pump when generating."]:p);
  const ROCK="#a59d88",GRASS=["#c6d2ba","#b3c1a6","#bccaaf"],D=110,X0=-178,X1=304,ZB=-116;
  // a hegy felszíne balról jobbra: fennsík, lejtő, terasz, völgy
  const TOP=[[X0,118],[-18,118],[52,38],[172,38],[188,12],[X1,12]];
  const S=(x,z)=>P(x,0,z);
  const HALL={x:18,z:-92,w:150,h:88,d:52},CX=92,CY=-27,TX=36,PX=120;
  function viewBox(){return boxOf([P(X0,-D,140),P(X1,-D,74),P(X1,0,ZB),P(X0,0,ZB),P(X0,0,118),P(-40,-60,150)],4);}
  function land(){
    let s="";
    for(let i=1;i<TOP.length;i++){const [a,b]=[TOP[i-1],TOP[i]];s+=poly([P(a[0],-D,a[1]),P(b[0],-D,b[1]),P(b[0],0,b[1]),P(a[0],0,a[1])],GRASS[a[1]===b[1]?0:1],"#7f8d72",.6);}
    // fák a lejtőn: a méret érzékeltetése
    for(const [x,y] of [[-6,-88],[6,-70],[18,-92],[30,-76],[4,-40],[20,-52]]){const z=118-(x+18)*80/70;s+=poly([P(x-3.4,y,z),P(x+3.4,y,z),P(x,y,z+13)],"#6f8a6a","#52664e",.6);}
    s+=poly([P(X1,0,ZB),P(X1,-D,ZB),P(X1,-D,12),P(X1,0,12)],"#b9b09a","#7a6f58",.8);
    s+=poly(TOP.map(p=>S(...p)).concat([S(X1,ZB),S(X0,ZB)]),ROCK,"#6f6651",1);
    // rétegek és repedések a metszeten
    for(const [z,x1] of [[70,24],[22,18],[-30,16],[-78,14]])s+=line([S(X0,z+6),S((X0+x1)/2,z-3),S(x1,z+2)],"#8d8570",1);
    for(const z of [-30,-72])s+=line([S(172,z+3),S(240,z-4),S(X1,z+1)],"#8d8570",1);
    return s;
  }
  const tube=(pts,w=8.6)=>path3(pts,"#5d5747",w+2.4)+path3(pts,"#4f86a0",w);
  // a vízutak a metszet síkjában: fölülről a gépteremig, illetve a gépteremtől az alsó tározóig
  const upper=tern=>[[-92,0,112],[-86,0,101],[-46,0,97]].concat(tern?[[-6,0,-28],[4,0,-34]]:[[-2,0,-62],[6,0,-72]],[[HALL.x+3,0,tern?-34:-72]]);
  const water=(pts,rev,w=2.6)=>M().flow(rev?pts.slice().reverse():pts,"water",w);
  function surge(){return tube([[-46,0,97],[-46,0,118]],6)+cyl("z",118,136,-46,-7,7,7,U(G.c))+bands("z",[124,130],-46,-7,7.2);}
  function pylon(x,y,z){
    let s=line([P(x-5,y,z),P(x,y,z+52)],"#5f737d",1.8)+line([P(x+5,y,z),P(x,y,z+52)],"#5f737d",1.8)+line([P(x-14,y,z+44),P(x+14,y,z+44)],"#5f737d",2.2);
    for(const o of [-14,0,14])s+=line([P(x+o,y,z+44),P(x+o,y,z+39)],"#d9e2e6",2.4);
    return s;
  }
  const valve=(x,y,z)=>cyl("x",x-5,x+5,y,z,7.4,7.4,U(G.m))+cyl("z",z+6,z+13,x,y,2.4,2.4,U(G.h));

  // reverzibilis gép: álló tengely, alul a csigaház, fölötte a motor-generátor
  function reversible(GR,back,on){
    const z=-78,r=17;let m="",g="";
    m+=Q.pipe({pts:[[HALL.x+2,-3,z+6],[CX-r*1.6,CY+r*1.43,z+6]],medium:"water",w:9});
    m+=Q.pump({form:"volute",x:CX,y:CY,z,r,h:12,rot:Math.PI/2,outlet:r*2,runner:"francis",dir:back?-1:1});
    if(on)m+=water([[HALL.x+2,-3,z+7],[CX-6,CY+r*1.43,z+7]],back,2.2);
    g+=cyl("z",z+13,-49,CX,CY,3.2,3.2,U(G.w))+bands("z",[-58,-54],CX,CY,4.6,"#c3b17a",2);
    for(const a of [2.36,5.5])g+=line([P(CX+18*Math.cos(a),CY+18*Math.sin(a),z+13),P(CX+18*Math.cos(a),CY+18*Math.sin(a),-49)],"#6d7f88",2.6);
    g+=Q.generator({axis:"z",t0:-49,t1:-32,c1:CX,c2:CY,r:20,bands:[-45,-41,-37],collars:[{len:3,r:11},{len:3,r:5,fill:"h"}]});
    return {m,g,v:valve(HALL.x+20,-3,z+6),lead:[[CX+13,CY+8,-33],[118,0,-8]]};
  }
  // háromgépes gépcsoport: vízszintes tengelyen turbina, motor-generátor, tengelykapcsoló, szivattyú
  function ternary(GR,mode,on){
    const z=-65,y=-20,top=-34,low=HALL.z+2,tx=TX,px=PX,turb=mode!=="pump",pump=mode!=="turbine";let m="",g="",v="";
    const down=[[tx,y,z-12],[tx,y,low+3],[tx,-1,low]],suck=[[px,y,z-12],[px,y,low+3],[px,-1,low]];
    m+=Q.pipe({pts:[[HALL.x+2,-1,top],[tx,y,top],[px,y,top]],medium:"water",w:7})+Q.pipe({pts:down,medium:"water",w:8})+Q.pipe({pts:suck,medium:"water",w:8});
    m+=Q.pipe({pts:[[tx,y,top],[tx,y,z+13]],medium:"water",w:7});
    m+=cyl("x",tx-7,tx+6,y,z,15.5,15.5,U(G.b))+Q.runner({kind:"francis",axis:"x",at:[tx+6.4,y,z],r:13});
    g+=cyl("x",tx+6,62,y,z,2.6,2.6,U(G.w));
    g+=Q.generator({axis:"x",t0:62,t1:90,c1:y,c2:z,r:16.5,bands:[67,72,77,82,86],box:{t:7,u:-6,v:15.5,len:14,w:12,h:5}});
    g+=cyl("x",90,95,y,z,2.8,2.8,U(G.w))+cyl("x",94,97,y,z,9,9,U(G.h))+cyl("x",pump?97:100,pump?100:103,y,z,9,9,U(G.h))+cyl("x",pump?100:103,PX-8,y,z,2.6,2.6,U(G.w));
    m+=Q.pipe({pts:[[px,y,top],[px,y,z+13]],medium:"water",w:7});
    let p=cyl("x",PX-8,PX+8,y,z,14,14,U(G.b))+bands("x",[PX-4,PX,PX+4],y,z,14.3);
    p+=pump||!on?Q.runner({kind:"impeller",axis:"x",at:[PX+8.4,y,z],r:12}):Q.runner({kind:"impeller",axis:"x",at:[PX+8.4,y,z],r:12}).replace("gfiso-rotor","gfiso-idle");
    if(on){
      const t=[[HALL.x+2,-1,top],[tx,y,top],[tx,y,z+14]],q=[[px,y,z+14],[px,y,top],[tx+6,y,top]];
      if(turb)m+=water(t,false,2.2)+water([[tx,y,z-18],[tx,y,low]],false,2.2);
      if(pump)m+=water(q,false,2.2)+(mode==="pump"?water([[tx,y,top],[HALL.x+2,-1,top]],false,2.2):"");
      if(pump)p+=water([[px,y,low],[px,y,z-17]],false,2.2);
    }
    v+=valve(HALL.x+10,-3,top);
    return {m,g,v,p,lead:[[76,y,-44],[84,0,-14]]};
  }
  function scene(animated=false,o={}){
    const tern=o.set==="tern",mode=o.mode==="pump"||(o.mode==="short"&&tern)?o.mode:"turbine",up=mode!=="turbine",level=o.level==null?.62:o.level;
    const GR=K.grouper(tern?partsTern:parts),g=(id,s)=>GR.group(id,s);
    let s=defs+land();
    // tározók: a felső magas töltésű medence, az alsó a völgyben
    s+=g("1",Q.basin({x:-170,y:-D+4,z:118,w:112,d:D-12,h:13,berm:8,depth:12,level}));
    s+=g("6",Q.basin({x:196,y:-D+4,z:12,w:102,d:D-12,h:9,berm:7,depth:9,level:Math.max(0,1-level)}));
    s+=g("2",tube(upper(tern))+surge());
    // gépterem a hegyben, benne a gépcsoport
    s+=g("5",Q.cavern({shape:"hall",x:HALL.x,y:0,z:HALL.z,w:HALL.w,h:HALL.h,d:HALL.d}));
    const zb=HALL.z-8,tail=(tern?[[PX,0,zb]]:[[CX,0,HALL.z],[CX+8,0,zb]]).concat([[178,0,zb],[206,0,-70],[224,0,4]]),low=tern?[[TX,0,zb],[PX,0,zb]]:null;
    s+=g("6",(tern?[TX,PX].map(x=>tube([[x,0,HALL.z],[x,0,zb]])).join(""):"")+tube(low?low.concat(tail.slice(1)):tail));
    const u=tern?ternary(GR,mode,animated):reversible(GR,up,animated);
    if(!tern)s+=g("6",Q.pipe({pts:[[CX,CY,-80],[CX,-8,HALL.z+1]],medium:"water",w:9}));
    s+=g("3",u.m)+g("5",u.v)+g("4",u.g)+(u.p?g("3",u.p):"");
    if(animated)s+=water(upper(tern).slice(1),up,3)+water(tail,up,3)+(tern&&mode!=="pump"?water(low,false,3):"");
    // villamos út: kábelakna a teraszra, transzformátor, távvezeték
    const zt=38,rx=u.lead[1][0],cable=u.lead.concat([[rx,0,14],[158,0,14],[158,0,zt]]),out=[[136,-52,zt+30],[196,-88,zt+22],[250,-100,zt+20]];
    let e=path3(cable,"#ba7540",2.2)+Q.transformer({x:122,y:-60,z:zt,w:20,d:18,h:18,fins:{n:3,off:1.5,pitch:5.2,lift:3,len:4.5,t:2.4,h:11},conservator:{from:2,to:15,at:5,up:6,r:3},bushings:{x:13,y:[4,9,14],h:7,w:2.2,r:1.5,sw:.5}});
    e+=path3([[158,0,zt],[158,-44,zt+4],[146,-52,zt+8]],"#ba7540",2.2)+pylon(196,-88,20);
    for(const d of [-7,0,7])e+=path3([[135,-51+d*.7,zt+25],[196+d*2,-88,59],[262+d*2,-104,66]],"#ba7540",1.3);
    if(animated){const f=(a)=>M().flow(up?a.slice().reverse():a,"energy",1.7);e+=f(cable)+f([[158,0,zt],[158,-44,zt+4],[146,-52,zt+8]])+f([[135,-51,zt+25],[196,-88,59],[262,-104,66]]);}
    s+=g("7",e);
    const at=tern?[["1",-114,-55,128],["2",-26,0,30],["3",TX,0,-62],["4",74,0,-62],["5",152,0,-80],["6",246,-50,20],["7",132,-46,72]]
      :[["1",-114,-55,128],["2",-26,0,30],["3",CX+31,0,-72],["4",CX+4,0,-38],["5",42,0,-36],["6",246,-50,20],["7",132,-46,72]];
    for(const a of at)s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const tern=options.set==="tern";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-phs",title:tern?["Szivattyús tározó – háromgépes elrendezés, térbeli metszet","Pumped storage – three-machine arrangement, spatial section"]:["Szivattyús tározó – reverzibilis gép, térbeli metszet","Pumped storage – reversible machine, spatial section"],
      parts:tern?partsTern:parts,scene:()=>scene(!!options.animated,options),viewBox,narrowBox:"300 60 420 330",narrowMin:480,minWidth:640,defaultId:options.defaultId||"3",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos metszet; a gépterem a láthatóság miatt nagyított, a hegy és a szintkülönbség a valóságban sokkal nagyobb. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual section, not to scale; the machine hall is enlarged for visibility, and in reality the mountain and the head are much larger. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoPHS={mount,scene,parts,partsTern,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoPHS;
})(typeof window!=="undefined"?window:globalThis);

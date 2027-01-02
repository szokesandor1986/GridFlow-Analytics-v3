/* EuroPhase – sűrített levegős tározó térhatású metszete két változatban (E16): földgázzal melegített (diabatikus), illetve hőtárolós (adiabatikus).
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual cut-away of a compressed-air storage plant in two versions; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,poly,line,path3,prism,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Sókavernák","Salt caverns","A kősóba vízzel oldott üregek; ezek tárolják a levegőt. A só nem engedi át, ezért nagy nyomáson is bent marad. A készletet a nyomás jelzi, és mindig bent marad annyi levegő, amennyi a falakat megtámasztja.","Cavities dissolved in rock salt with water; these store the air. Salt is airtight, so the air stays inside even at high pressure. The pressure shows how much is stored, and enough air always remains to support the walls."],
    ["2","Kompresszor","Compressor","Töltéskor külső levegőt szív be, és több fokozatban nagy nyomásra sűríti. A villamos gép hajtja, amely ilyenkor motor. Kisütéskor áll, mert a tengelykapcsoló leválasztja.","When charging, it draws in outside air and compresses it to a high pressure in several stages. The electrical machine drives it, working as a motor. When discharging it stands still, because the clutch disconnects it."],
    ["3","Motor-generátor és tengelykapcsolók","Motor-generator and clutches","Egyetlen villamos gép töltéskor motor, kisütéskor generátor. Két tengelykapcsoló dönti el, hogy a kompresszorral vagy a turbinával forog együtt. A két gépsor egyszerre nem dolgozik.","A single electrical machine is a motor when charging and a generator when discharging. Two clutches decide whether it turns with the compressor or with the turbine. The two trains never work at the same time."],
    ["4","Turbina","Turbine","Kisütéskor a fölmelegített levegő két fokozatban tágul, és forgatja a tengelyt. A levegő már össze van sűrítve, ezért a turbina szinte teljes teljesítménye a generátorra jut.","When discharging, the heated air expands in two stages and turns the shaft. The air is already compressed, so almost all of the turbine's power reaches the generator."],
    ["5","Hűtők és égőterek","Coolers and combustors","Töltéskor a hűtők elviszik a sűrítés hőjét, és az kárba vész. Kisütéskor ezt a hőt pótolni kell, ezért a turbina előtt földgáz ég a levegőben. Emiatt az erőmű kétféle energiát vesz fel: villamos energiát és földgázt.","When charging, the coolers remove the heat of compression, and it is lost. When discharging, this heat has to be replaced, so natural gas burns in the air ahead of the turbine. The plant therefore takes two kinds of energy: electricity and natural gas."],
    ["6","Kútfejek, légvezeték és szelep","Wellheads, air pipe and valve","A kutak kötik össze a kavernákat a felszínnel; ugyanaz az út szolgál befelé és kifelé. A szabályozószelep kisütéskor állandó nyomást ad a turbinának, miközben a kaverna nyomása csökken.","The wells connect the caverns with the surface; the same path serves both ways. When discharging, the control valve gives the turbine a constant pressure while the pressure in the cavern falls."],
    ["7","Transzformátor és hálózat","Transformer and grid","A transzformátor köti össze a villamos gépet a nagyfeszültségű hálózattal. Az energia töltéskor az erőmű felé, kisütéskor a hálózat felé tart.","The transformer connects the electrical machine with the high-voltage grid. Energy flows towards the plant when charging and towards the grid when discharging."]
  ];
  const partsAdi=parts.map(p=>p[0]==="5"?["5","Hőtároló","Heat store","Töltéskor a forró levegő átadja a hőjét a kőágynak, és lehűlve megy a kavernába. Kisütéskor a levegő fordított irányban halad át, és visszakapja a hőt. Ezért nem kell hozzá földgáz.","When charging, the hot air gives its heat to the rock bed and goes cooled into the cavern. When discharging, the air passes in the opposite direction and gets the heat back. That is why no natural gas is needed."]:p);
  const X0=-226,X1=236,D=130,ZB=-184,SALT=-58,AX=-62,Z=24,WELL=[[-74,30,-168,-76],[44,33,-174,-72]];
  const S=(x,z)=>P(x,0,z);
  function viewBox(){return boxOf([P(X0,-D,112),P(X1,-D,60),P(X1,0,ZB),P(X0,0,ZB),P(X0,0,10),P(150,-90,128)],4);}
  function land(){
    const face=(z0,z1,c)=>poly([S(X0,z1),S(X1,z1),S(X1,z0),S(X0,z0)],c,"none",0),side=(z0,z1,c)=>poly([P(X1,0,z1),P(X1,-D,z1),P(X1,-D,z0),P(X1,0,z0)],c,"none",0);
    let s=poly([P(X0,-D,0),P(X1,-D,0),P(X1,0,0),P(X0,0,0)],"#c6d2ba","#7f8d72",.6);
    s+=face(-14,0,"#b8aa8c")+face(SALT,-14,"#a59d88")+face(ZB,SALT,"#dcd9d0")+side(-14,0,"#a89a7c")+side(SALT,-14,"#97907b")+side(ZB,SALT,"#c6c3ba");
    for(const z of [-26,-41])s+=line([S(X0,z+2),S(-60,z-3),S(90,z+1),S(X1,z-2)],"#8d8570",1);
    s+=line([S(X0,SALT),S(X1,SALT),P(X1,-D,SALT)],"#8d8570",1.2);
    for(const [x,z] of [[-196,-92],[-150,-138],[-20,-112],[-8,-150],[108,-94],[150,-130],[196,-104]])s+=line([S(x,z),S(x+16,z+3),S(x+27,z-3)],"#bdbab1",1);
    return s+line([S(X0,ZB),S(X1,ZB),S(X1,0),S(X0,0),S(X0,ZB)],"#6f6651",1)+line([P(X1,0,ZB),P(X1,-D,ZB),P(X1,-D,0)],"#6f6651",1);
  }
  const flow=(pts,kind,rev,w=2)=>M().flow(rev?pts.slice().reverse():pts,kind,w),pipe=(pts,medium="air",w=5.4)=>path3(pts,"#5f737d",w+1.8)+Q.pipe({pts,medium,w});
  function clutch(x,closed){return cyl("x",x,x+3,AX,Z,8,8,U(G.h))+cyl("x",x+(closed?3:7),x+(closed?6:10),AX,Z,8,8,U(G.h));}
  function machines(mode,on){
    const run=mode==="run",still=(s,stop)=>on&&stop?s.split("gfiso-rotor").join("gfiso-idle"):s,shaft=(a,b)=>cyl("x",a,b,AX,Z,2.4,2.4,U(G.w));
    const pad=(x,w)=>prism(x,AX-16,0,w,32,5,Q.C.skid);
    const comp=pad(-196,98)+still(Q.turbine({t0:-196,t1:-150,c1:AX,c2:Z,r0:21,r1:14,cut:true,stages:[-190,-181,-172,-163,-155]})+shaft(-150,-140)+Q.turbine({t0:-140,t1:-108,c1:AX,c2:Z,r0:12,r1:8,cut:true,stages:[-135,-127,-119,-112]}),run)+shaft(-108,-94);
    const gen=clutch(-94,!run)+shaft(-84,-74)+pad(-72,54)+Q.generator({axis:"x",t0:-74,t1:-24,c1:AX,c2:Z,r:17,bands:[-66,-57,-48,-39,-31],collars:[{len:4,r:10}],box:{t:16,u:-7,v:15,len:16,w:14,h:6}})+shaft(-20,-10)+clutch(-10,run);
    const turb=shaft(0,10)+pad(8,100)+still(Q.turbine({t0:10,t1:36,c1:AX,c2:Z,r0:9,r1:14,cut:true,hot:true,stages:[14,21,28,34]})+shaft(36,54)+Q.turbine({t0:54,t1:96,c1:AX,c2:Z,r0:15,r1:25,cut:true,hot:true,stages:[60,70,80,91]}),!run)+cyl("x",96,106,AX,Z,26,20,U(G.b));
    return {comp,gen,turb};
  }
  function pylon(x,y){let s=line([P(x-5,y,0),P(x,y,62)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,62)],"#5f737d",1.8)+line([P(x-14,y,52),P(x+14,y,52)],"#5f737d",2.2);for(const o of [-14,0,14])s+=line([P(x+o,y,52),P(x+o,y,47)],"#d9e2e6",2.4);return s;}
  const valve=(x,y,z)=>cyl("x",x-5,x+5,y,z,5.4,5.4,U(G.m))+cyl("z",z+4,z+11,x,y,2,2,U(G.h));
  function scene(animated=false,o={}){
    const adi=o.set==="adi",run=o.mode!=="charge",level=o.level==null?.78:o.level,GR=K.grouper(adi?partsAdi:parts),g=(id,s)=>GR.group(id,s),m=machines(run?"run":"charge",animated);
    let s=defs+land();
    s+=g("1",WELL.map(([x,r,z0,z1])=>Q.cavern({x,y:0,z0,z1,r,fill:level,well:0})).join(""));
    if(animated)s+=WELL.map(([x,,,z1])=>flow([[x,0,2],[x,0,z1+6]],"air",run,2)).join("");
    // a háttérben: légbeszívás, hőtároló, kémény, transzformátor
    s+=g("2",prism(-214,-116,0,34,30,46,Q.C.duct)+[8,17,26,35].map(z=>line([P(-213,-86,z),P(-181,-86,z)],"#7a8d96",1.2)).join("")+pipe([[-197,-101,46],[-197,-101,58],[-197,AX,58],[-197,AX,40]],"air",9));
    if(adi)s+=g("5",[-66,-32].map(x=>cyl("z",0,74,x,-108,14,14,U(G.b))+[14,26,38,50,62].map(z=>bands("z",[z],x,-108,14.4,"#c4694a",3)).join("")+cyl("z",74,79,x,-108,9,9,U(G.m))).join("")+pipe([[-124,AX,36],[-124,-86,50],[-124,-108,86],[-66,-108,86],[-32,-108,86],[22,-108,86],[22,-86,50],[22,AX,38]],"heat",5)+[-66,-32].map(x=>pipe([[x,-108,86],[x,-108,78]],"heat",5)).join(""));
    s+=g("4",cyl("z",0,adi?62:112,128,-84,10,9,U(G.b))+bands("z",adi?[50,56]:[98,105],128,-84,9.6,adi?"#7a8d96":"#c4694a",2)+pipe([[106,AX,Z],[118,AX,Z],[128,-74,Z]],adi?"air":"flue",9));
    if(animated&&adi)s+=flow([[-124,AX,36],[-124,-86,50],[-124,-108,86],[-40,-108,86]],"heat",false,2.2).repeat(run?0:1)+(run?flow([[-40,-108,86],[22,-108,86],[22,-86,50],[22,AX,38]],"heat",false,2.2):"");
    s+=g("7",Q.transformer({x:168,y:-112,z:0,w:22,d:20,h:20,fins:{n:3,off:1.5,pitch:5.8,lift:3,len:5,t:2.6,h:13},conservator:{from:2,to:17,at:5,up:7,r:3.4},bushings:{x:14,y:[4,10,16],h:8,w:2.2,r:1.6,sw:.5}})+pylon(218,-104)+[-7,0,7].map(d=>path3([[182,-102+d*.7,28],[218+d*2,-104,47]],"#ba7540",1.3)).join(""));
    const cable=[[-50,AX+8,45],[-50,-40,45],[-50,-40,3],[158,-40,3],[158,-100,3],[168,-100,12]];
    if(adi)s+=g("6",pipe([[-49,-94,6],[-49,-40,6]]));   // a géppad alatt átmenő szakasz: a gép eltakarja
    s+=g("2",m.comp)+g("3",m.gen)+g("4",m.turb)+g("7",path3(cable.slice(2),"#ba7540",2.2));
    // az előtérben: hűtők és égőterek, légvezeték, kútfejek
    const y=-14,head=WELL.map(w=>[w[0],y,8]);
    if(!adi){
      let c="";
      for(const x of [-164,-124])c+=pipe([[x+2,AX+14,14],[x+2,-34,14]],"hot",4.6)+prism(x-10,-36,0,24,18,15,Q.C.box)+M().fan(P(x+2,-27,15.2),8);
      c+=pipe([[-120,y,8],[-120,-20,8]],"air",4.6)+pipe([[X1,-4,4],[24,-4,4]],"gas",3.6);
      for(const [x,r] of [[24,8],[62,10]]){c+=cyl("z",3,30,x,-28,r,r,U(G.b))+poly([P(x-r*.5,-28+r*.86,9),P(x+r*.5,-28+r*.86,9),P(x+r*.5,-28+r*.86,25),P(x-r*.5,-28+r*.86,25)],"#33454e","#263d4c",.6)+(animated&&run?Q.flame(x,-28+r*.9,10,r*.085):"")+pipe([[x,-28,32],[x,AX+10,32]],"hot",4.4)+pipe([[x,-4,4],[x,-16,4]],"gas",3);}
      s+=g("5",c);
    }
    const line0=adi?[[-49,-42,6],[-49,y,8]]:null,main=adi?[head[0],head[1]]:run?[head[0],head[1],[56,y,8]]:[[-120,y,8],head[0],head[1]];
    s+=g("6",pipe(adi?main:[[-120,y,8],head[0],head[1],[56,y,8]])+(adi?pipe(line0):pipe([[24,y,8],[24,-20,8]],"air",4.4))+WELL.map(w=>pipe([[w[0],y,8],[w[0],-1,8]])+cyl("z",0,15,w[0],-5,5,5,U(G.m))+cyl("z",15,20,w[0],-5,2.4,2.4,U(G.h))).join("")+valve(adi?-18:-14,y,8));
    if(animated){
      s+=adi?flow([[head[0][0],y,8],[-49,y,8]],"air",!run,2)+flow([[head[1][0],y,8],[-49,y,8]],"air",!run,2)+flow(line0,"air",run,2):run?flow([head[0],[24,y,8]],"air",false,2):flow([[-120,y,8],head[0],head[1]],"air",false,2);
      if(!adi&&run)s+=flow([[X1,-4,4],[24,-4,4]],"energy",false,1.6);
      s+=flow(cable.slice(2),"energy",!run,1.7)+flow([[182,-102,28],[218,-104,47]],"energy",!run,1.6);
    }
    const at=[["1",WELL[1][0],0,-150],["2",-158,AX,56],["3",-50,AX,54],["4",82,AX,60],adi?["5",-32,-108,100]:["5",-124,-27,28],["6",WELL[0][0]+2,-5,30],["7",182,-100,46]];
    for(const a of at)s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const adi=options.set==="adi";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-caes",title:adi?["Sűrített levegős tározó hőtárolóval, térbeli metszet","Compressed-air storage with heat store, spatial section"]:["Sűrített levegős tározó földgázzal, térbeli metszet","Compressed-air storage with natural gas, spatial section"],
      parts:adi?partsAdi:parts,scene:()=>scene(!!options.animated,options),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos metszet: a kavernák a valóságban jóval mélyebben vannak, és sokkal nagyobbak a gépsornál. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual section, not to scale: in reality the caverns are much deeper and far larger than the machines. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoCAES={mount,scene,parts,partsAdi,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCAES;
})(typeof window!=="undefined"?window:globalThis);

/* EuroPhase – atomerőmű-család térhatású metszete (E23): EPR (négy hurok, kettős védőépület), forralóvizes (egy kör, kondenzációs medence) és CANDU (vízszintes csatornák, átrakógépek).
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual cut-away of three reactor types with a shared turbine hall; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {tr,P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const COMMON=[
    ["8","Turbógenerátor és transzformátor","Turbine-generator and transformer","A telített gőz a nagynyomású, majd a kisnyomású részekben tágul, és forgatja a közös tengelyt. A generátor villamos energiát ad, a transzformátor nagy feszültségre emeli. A nagy forgó tömeg segít tartani a hálózat frekvenciáját.","Saturated steam expands in the high-pressure and then in the low-pressure sections and turns the common shaft. The generator supplies electricity, and the transformer raises it to a high voltage. The large rotating mass helps to hold the grid frequency."],
    ["9","Kondenzátor és hűtővíz","Condenser and cooling water","A munkát végzett gőz a kondenzátorban lecsapódik. A felszabaduló hőt külön csövekben a tenger vagy a folyó vize viszi el, a kondenzvíz pedig visszamegy a reaktor köréhez.","The spent steam condenses in the condenser. Sea or river water in separate tubes carries the released heat away, and the condensate returns to the reactor side."]];
  const EPR=[
    ["1","Reaktor","Reactor","A vastag falú acéltartályban áll a zóna. A nagy nyomású víz hűti és lassítja a neutronokat, de nem forr fel. A szabályozórudak felülről nyúlnak be, és vészleálláskor a saját súlyuktól esnek be.","The core stands in a thick-walled steel vessel. High-pressure water cools it and slows the neutrons but does not boil. The control rods reach in from above and drop in under their own weight in an emergency."],
    ["2","Négy hurok: gőzfejlesztők és szivattyúk","Four loops: steam generators and pumps","Mindegyik hurokban egy álló gőzfejlesztő és egy szivattyú van. A forró reaktorvíz a gőzfejlesztő csöveiben átadja a hőjét, és a csöveken kívül egy másik kör vize forr fel.","Each loop has an upright steam generator and a pump. The hot reactor water hands over its heat in the tubes of the steam generator, and the water of another circuit boils outside the tubes."],
    ["3","Nyomástartó","Pressuriser","Álló tartály, felül gőzzel, alul vízzel. Fűtéssel és hideg víz permetezésével tartja a reaktor körének nyomását, ezért nem forr fel a víz.","An upright vessel with steam at the top and water below. Heaters and a spray of colder water hold the pressure of the reactor circuit, which is why the water does not boil."],
    ["4","Kettős védőépület","Double containment","A belső fal gáztömör, és kibírja a csőtöréskor keletkező nyomást. A külső vastag betonfal a kívülről jövő veszélyektől véd, például egy repülőgép becsapódásától. A rajz elöl fölnyitva mutatja.","The inner wall is gas-tight and withstands the pressure after a pipe break. The thick outer concrete wall protects against external hazards, such as an aircraft crash. The drawing shows it cut open at the front."],
    ["5","Olvadékcsapda","Core catcher","Ha egy súlyos balesetben a zóna megolvadna, az olvadék ide folyna. A nagy, lapos térben szétterül, és víz hűti le. Üzem közben üres.","If the core melted in a severe accident, the melt would flow here. It spreads out in the large flat space, and water cools it. It is empty in operation."],
    ["6","Négy biztonsági épület","Four safety buildings","A fő biztonsági rendszerek négyszer készültek el, négy külön épületben. Így egy tűz vagy meghibásodás nem viheti el mindet egyszerre.","The main safety systems were built four times, in four separate buildings. A fire or a failure therefore cannot take all of them out at once."],
    ["7","Főgőzvezeték","Main steam lines","A gőzfejlesztők gőze a turbinacsarnokba megy. Ez a gőz nem érintkezett a reaktor vizével, ezért nem radioaktív.","The steam of the steam generators goes to the turbine hall. This steam has not touched the reactor water, so it is not radioactive."]].concat(COMMON);
  const BWR=[
    ["1","Reaktor","Reactor","A víz itt magában a reaktortartályban forr fel, a pálcák között. A keletkező gőz egyenesen a turbinához megy, ezért nincs szükség külön gőzfejlesztőre.","The water boils in the reactor vessel itself, between the fuel rods. The steam goes straight to the turbine, so no separate steam generator is needed."],
    ["2","Cseppleválasztó és gőzszárító","Steam separator and dryer","A zónából felszálló keverékből a cseppleválasztó kipörgeti a vizet, a gőzszárító pedig elveszi a maradékot. A turbinára csak száraz gőz mehet, mert a vízcseppek koptatnák a lapátokat.","The separator spins the water out of the mixture rising from the core, and the dryer takes the rest. Only dry steam may go to the turbine, because droplets would wear the blades."],
    ["3","Belső keringtető szivattyúk","Internal recirculation pumps","A tartály alján ülnek, és a vizet újra a zónába nyomják. Ha gyorsabban járnak, kisodorják a buborékokat a zónából, és nő a teljesítmény.","They sit at the bottom of the vessel and push the water into the core again. When they run faster, they sweep the bubbles out of the core, and the power rises."],
    ["4","Szabályozórudak hajtásai","Control rod drives","A rudak alulról nyúlnak a zónába, mert fölül a cseppleválasztó és a gőzszárító van. Vészleálláskor nagy nyomású víz löki be őket.","The rods reach into the core from below because the separator and the dryer are above it. In an emergency high-pressure water shoots them in."],
    ["5","Védőtartály és reaktorépület","Containment and reactor building","A reaktort nyomásálló betontartály veszi körül. Üzem közben nitrogén tölti ki, hogy a hidrogén ne robbanhasson. Kívül még egy épület fogja közre.","A pressure-proof concrete containment surrounds the reactor. Nitrogen fills it during operation so that hydrogen cannot explode. Another building encloses it from the outside."],
    ["6","Kondenzációs medence","Condensation pool","Csőtörésnél a gőz lefelé nyúló csöveken át a medence vizébe fúj, és lecsapódik. Így a nyomás alacsony marad, és kisebb védőtartály is elég.","If a pipe breaks, the steam blows into the water of the pool through pipes that reach down, and condenses. The pressure stays low, and a smaller containment is enough."],
    ["7","Főgőzvezeték","Main steam lines","A reaktor gőze közvetlenül a turbinára megy. A gőz enyhén radioaktív, ezért üzem közben a turbinacsarnok is sugárvédett terület. A vezetékeken gyorszáró szelepek vannak.","The steam of the reactor goes directly to the turbine. It is slightly radioactive, so the turbine hall is a shielded area during operation. Fast-closing valves sit on the lines."]].concat(COMMON);
  const CDU=[
    ["1","Reaktor nehézvízzel","Reactor with heavy water","Fekvő, hengeres tartály, tele hideg nehézvízzel, amely lassítja a neutronokat. Nincs nagy nyomás alatt, mert a forró víz csak az átmenő csövekben kering.","A cylinder lying on its side, full of cold heavy water that slows the neutrons. It is not under high pressure, because the hot water circulates only in the tubes that run through it."],
    ["2","Gőzfejlesztők és szivattyúk","Steam generators and pumps","A csatornákból kilépő forró nehézvíz itt adja át a hőjét a közönséges víznek, és az forr fel. A szivattyúk visszanyomják a nehézvizet a szomszédos csatornákba.","The hot heavy water leaving the channels hands its heat to ordinary water here, and that water boils. The pumps push the heavy water back into the neighbouring channels."],
    ["3","Üzemanyag-csatornák","Fuel channels","Több száz vízszintes nyomáscső megy át a reaktoron. Mindegyikben rövid üzemanyagkötegek fekszenek egymás után, természetes, dúsítatlan uránnal.","Hundreds of horizontal pressure tubes run through the reactor. Short fuel bundles of natural uranium, without enrichment, lie one after the other in each of them."],
    ["4","Átrakógépek","Fuelling machines","Üzem közben egyszerre kapcsolódnak egy csatorna két végére. Az egyik friss kötegeket tol be, a másik átveszi a kiégetteket, így az üzemanyagcseréhez nem kell leállni.","During operation they lock onto both ends of a channel at once. One pushes fresh bundles in, the other takes the spent ones, so there is no need to stop for refuelling."],
    ["5","Leállító rudak","Shutoff rods","Felülről esnek be a nehézvízbe, és megállítják a láncreakciót. Van egy második, ettől független rendszer is, amely neutronelnyelő oldatot fecskendez be.","They drop into the heavy water from above and stop the chain reaction. A second, independent system injects a neutron-absorbing solution."],
    ["6","Védőépület és tetőtartály","Containment and roof tank","A betonépület tetejében víztartály van. Csőtörésnél abból zuhog a víz, lecsapja a gőzt, és csökkenti a nyomást. A rajz elöl fölnyitva mutatja az épületet.","There is a water tank under the roof of the concrete building. If a pipe breaks, water pours from it, condenses the steam and lowers the pressure. The drawing shows the building cut open at the front."],
    ["7","Főgőzvezeték","Main steam lines","A gőzfejlesztők gőze a turbinacsarnokba megy. Ez közönséges víz gőze, nem érintkezett a reaktor nehézvizével.","The steam of the steam generators goes to the turbine hall. It is the steam of ordinary water and has not touched the heavy water of the reactor."]].concat(COMMON);
  const SETS={epr:{parts:EPR,title:["Harmadik generációs nyomottvizes blokk (EPR), térbeli metszet","Third-generation pressurised-water unit (EPR), spatial section"]},
    bwr:{parts:BWR,title:["Forralóvizes blokk, térbeli metszet","Boiling-water unit, spatial section"]},
    cdu:{parts:CDU,title:["Nehézvizes blokk (CANDU), térbeli metszet","Heavy-water unit (CANDU), spatial section"]}};
  const key=s=>SETS[s]?s:"epr";
  const CX=85,CY=-130,GR0={x0:-74,x1:600,y0:-272,y1:34},TH={x0:252,x1:452,y0:-212,y1:-84,h:74},SY=-148,SZ=42,HX=214,HY=-112;
  const STEAM="#c4694a",HOT="#c4694a",COLD="#4f86a0",ORANGE="#ef8b4f",WAT=["#8fc3da","#5f9db8"];
  // FI: a néző iránya az alaprajzon; hozzá mérve a hengerfal hátsó fele látszik belülről, a metszősík pedig szemben áll a nézővel
  const FI=Math.atan2(1,.854),UX=Math.sin(FI),UY=-Math.cos(FI),deg=a=>a*Math.PI/180,at=(r,a,z,x=CX,y=CY)=>[x+r*Math.cos(a),y+r*Math.sin(a),z],S=(u,z,x=CX,y=CY)=>P(x+u*UX,y+u*UY,z);
  const near=p=>p[0]*Math.cos(FI)+p[1]*Math.sin(FI),lerp=(a,b,t)=>"#"+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,"0")).join("");
  const half=(r,z,n=24)=>Array.from({length:n+1},(_,i)=>P(...at(r,FI+Math.PI/2+i*Math.PI/n,z)));
  // elöl fölnyitott hengerfal: belső felület sávokban, fölül a fal vastagsága, a két végén a metszett lap
  function wall(r,t,z1,a="#cfd3cd",b="#9aa39f"){
    const lo=half(r,0),hi=half(r,z1),out=half(r+t,z1),ol=half(r+t,0);let s="";
    s+=poly([ol[0],lo[0],hi[0],out[0]],"#b9bdb6","#5f6d73",.7);
    for(let i=0;i<24;i++)s+=poly([lo[i],lo[i+1],hi[i+1],hi[i]],lerp(a,b,Math.abs(i-15)/15),"none",0);
    s+=line(lo,"#6b777b",.8)+poly(hi.concat(out.slice().reverse()),"#e6e7e0","#5f6d73",.8)+poly([ol[24],lo[24],hi[24],out[24]],"#a5aaa3","#5f6d73",.7);
    return s;
  }
  const floor=(r,fill="#c3c9c3")=>poly(ring("z",.4,CX,CY,r),fill,"#6b777b",.8);
  // félbevágott álló tartály a metszősíkban: fal, belső tér, alul és fölül kupola; inner(u,z) a belső részek
  function vessel(r,z0,z1,inner,t=2.4,dome=.55){
    const cap=(q,z,s)=>Array.from({length:13},(_,i)=>{const a=Math.PI*i/12;return S(q*Math.cos(a),z+s*q*dome*Math.sin(a));});
    const o=cap(r,z1,1).concat(cap(r,z0,-1).reverse()),i=cap(r-t,z1,1).concat(cap(r-t,z0,-1).reverse());
    return poly(o,"#8ea2ac","#40525b",1)+poly(i,"#33454e","#40525b",.6)+inner;
  }
  const flat=(u0,u1,z0,z1,fill,st="none",w=0)=>poly([S(u0,z0),S(u1,z0),S(u1,z1),S(u0,z1)],fill,st,w);
  const coreAt=(w,z0,z1,n)=>{let s=flat(-w,w,z0,z1,ORANGE,"#8a4a25",.8);for(let i=1;i<n;i++){const u=-w+2*w*i/n;s+=line([S(u,z0+1),S(u,z1-1)],"#a85a2e",.9);}return s;};
  const F=(pts,m,w=1.8)=>M().flow(pts,m,w);
  // álló gőzfejlesztő: alul keskeny csöves rész, fölül gőzdob
  const sgen=(x,y,z,r=8.5,h=88)=>cyl("z",z,z+h*.52,x,y,r,r,U(G.m))+bands("z",[z+h*.16,z+h*.34],x,y,r+.3)+cyl("z",z+h*.52,z+h*.6,x,y,r,r*1.45,U(G.m))+cyl("z",z+h*.6,z+h*.9,x,y,r*1.45,r*1.45,U(G.g))+bands("z",[z+h*.72],x,y,r*1.45+.3)+cyl("z",z+h*.9,z+h,x,y,r*1.45,r*.5,U(G.g));
  const can=(x,y,z,k=1)=>Q.pump({form:"can",x,y,z,h:12*k,r:5*k,mh:13*k,mr:3.6*k});

  function epr(g,on){
    const right=FI-Math.PI/2,left=FI+Math.PI/2,sg=[right-deg(26),right+deg(26),left-deg(26),left+deg(26)].map(a=>at(63,a,0)),pu=[right-deg(66),right+deg(60),left-deg(60),left+deg(66)].map(a=>at(41,a,0));
    let s=g("6",prism(158,-262,0,34,52,44,["#d5d8d0","#8d948e","#abb1ab"]))+g("4",floor(111)+wall(105,6,116)+wall(92,4,106,"#dfe2dc","#abb2ac"));
    const items=[];
    sg.forEach((p,i)=>{const q=pu[i],a=Math.atan2(p[1]-CY,p[0]-CX),b=Math.atan2(q[1]-CY,q[0]-CX),hot=[at(13,a,38),[p[0],p[1],24]],cold=[[p[0],p[1],20],[q[0],q[1],20],at(13,b,32)];
      items.push([near(p),()=>g("2",path3(hot,"#6d3a22",5)+path3(hot,HOT,3.4)+path3(cold,"#2f5668",5)+path3(cold,COLD,3.4)+(on?F(hot,"hot")+F(cold,"water"):"")+sgen(p[0],p[1],16))]);items.push([near(q)+.1,()=>g("2",can(q[0],q[1],14))]);});
    const pr=at(64,FI+Math.PI*.89,0);items.push([near(pr),()=>g("3",path3([[pr[0],pr[1],32],at(13,FI+Math.PI*.7,38)],HOT,2)+cyl("z",28,72,pr[0],pr[1],6.4,6.4,U(G.m))+bands("z",[40,56],pr[0],pr[1],6.7)+cyl("z",72,77,pr[0],pr[1],6.4,2.6,U(G.m)))]);
    let v=vessel(14,20,48,flat(-11.4,11.4,14,48,"#5f9db8")+coreAt(8,20,42,5));for(const u of [-6,0,6])v+=line([S(u,56),S(u,42)],"#d9e2e6",1.4)+cyl("z",56,80,CX+u*UX,CY+u*UY,1.7,1.7,U(G.w));
    items.push([near([CX,CY]),()=>g("1",v)]);items.sort((a,b)=>a[0]-b[0]).forEach(x=>{s+=x[1]();});
    // olvadékcsapda: a reaktor alól csatorna vezet a lapos, vízzel hűtött térbe
    const T=(u,v,z)=>P(CX+u*UX+v*Math.cos(FI),CY+u*UY+v*Math.sin(FI),z);
    s+=g("5",poly([T(-6,18,1),T(6,18,1),T(6,42,1),T(-6,42,1)],"#4b5a61","#35444b",.8)+poly([T(-34,40,1),T(34,40,1),T(34,72,1),T(-34,72,1)],"#4b5a61","#35444b",.9)+poly([T(-31,43,1),T(31,43,1),T(31,69,1),T(-31,69,1)],"#7c8d94","#35444b",.6)+[-24,-16,-8,0,8,16,24].map(u=>line([T(u,46,1.2),T(u,67,1.2)],ORANGE,1.5,"4 4")).join("")+line([T(0,19,1.2),T(0,42,1.2)],ORANGE,1.8,"4 4"));
    s+=g("6",prism(-52,-72,0,52,34,44,["#d5d8d0","#8d948e","#abb1ab"])+prism(74,-2,0,44,28,20,["#d5d8d0","#8d948e","#abb1ab"])+prism(196,-84,0,30,46,20,["#d5d8d0","#8d948e","#abb1ab"]));
    let st="";sg.forEach((p,i)=>{const z=112+i*2.2,l=[[p[0],p[1],104],[p[0],p[1],z],[HX,p[1],z],[HX,HY,z]];st+=path3(l,STEAM,2.4)+(on?F(l,"steam",1.6):"");});
    const feed=[[HX,HY,72],[HX,sg[1][1],72],[sg[1][0]+12,sg[1][1],72]];
    return {s:s+g("7",st)+g("9",path3(feed,COLD,2.2)+(on?F(feed,"water",1.5):"")),z:112,fz:72,marks:[["1",...at(27,FI-.55,12)],["2",sg[2][0],sg[2][1],86],["3",pr[0],pr[1],84],["4",...at(98,FI+Math.PI*.86,112)],["5",...at(58,FI,4)],["6",-26,-55,50],["7",HX,sg[1][1],126]]};
  }
  function bwr(g,on){
    const RB={x0:-18,x1:192,y0:-238,y1:-30,h:134};
    let s=g("5",K.shell(RB,{walls:["#dfe2dc","#9aa39f","#b9c0ba"]})+floor(80)+wall(74,6,122));
    // a medence körgyűrű alakú; fölötte a hátsó födém és a lefelé nyúló csövek
    const pipes=(f)=>Array.from({length:10},(_,i)=>FI+Math.PI*(i+.5)/5).filter(a=>f(Math.cos(a-FI))).map(a=>{const p=at(53,a,0);return cyl("z",12,48,p[0],p[1],3,3,U(G.m));}).join("");
    s+=g("6",poly(ring("z",13,CX,CY,73),WAT[0],"#3f7c96",.8)+poly(ring("z",13,CX,CY,28),"#c3c9c3","#3f7c96",.8)+(on?[.4,1.3,2.2,3.4,4.4,5.6].map(a=>line([P(...at(62,a,13.2)),P(...at(62,a+.2,13.2))],"#e3f4fa",1.2)).join(""):"")+pipes(c=>c<0));
    s+=g("5",poly(half(73,49).concat(half(24,49).reverse()),"#d6d9d2","#5f6d73",.8));
    let d="";for(const u of [-9,-3,3,9])d+=cyl("z",4,20,CX+u*UX,CY+u*UY,1.8,1.8,U(G.g))+line([S(u,20),S(u,44)],"#c3d0d6",1.6);
    s+=g("4",d);
    let inner=flat(-17.4,17.4,40,98,"#5f9db8")+coreAt(12.5,54,80,7);for(const u of [-9,-3,3,9])inner+=line([S(u,46),S(u,62)],"#dfe8ec",1.6);
    s+=g("1",vessel(20,46,122,inner)+(on?F([[CX-14*UX,CY-14*UY,96],[CX-14*UX,CY-14*UY,48]],"water",1.5)+F([[CX+14*UX,CY+14*UY,96],[CX+14*UX,CY+14*UY,48]],"water",1.5):""));
    let e="";for(const u of [-11,-5.5,0,5.5,11])e+=flat(u-1.9,u+1.9,86,103,"#c6d6dd","#40525b",.7);
    e+=line(Array.from({length:11},(_,i)=>S(-14+i*2.8,i%2?121:111)),"#e8eef0",1.8);s+=g("2",e);
    s+=g("3",[-15,15].map(u=>cyl("z",24,40,CX+u*UX,CY+u*UY,3.4,3.4,U(G.g))+cyl("z",40,46,CX+u*UX,CY+u*UY,4.4,4.4,U(G.b))).join(""))+g("6",pipes(c=>c>=0));
    const l=[[CX+15,CY-13,122],[HX,CY-13,122],[HX,HY,122]],feed=[[HX,HY,92],[HX,CY-6,92],[CX+15,CY-13,92]];
    return {s:s+g("9",path3(feed,COLD,2.4)+(on?F(feed,"water",1.5):""))+g("7",path3(l,STEAM,3.2)+(on?F(l,"steam",1.8):"")),z:122,fz:92,marks:[["1",CX+21*UX,CY+21*UY,70],["2",CX-20*UX,CY-20*UY,106],["3",CX+23*UX,CY+23*UY,34],["4",...at(6,FI,10)],["5",...at(80,FI+Math.PI*.82,118)],["6",...at(62,FI+.75,14)],["7",HX-26,CY-13,130]]};
  }
  function cdu(g,on){
    const L=46,R=128,ZC=50,RR=33,sg=[[30,-198],[30,-62],[140,-198],[140,-62]];
    let s=g("6",floor(108)+wall(100,8,148)+poly(half(99,140).concat(half(82,140).reverse()),WAT[0],"#3f7c96",.8)+poly(half(82,140).concat(half(82,126).reverse()),WAT[1],"#3f7c96",.8));
    const loop=(i)=>{const [x,y]=sg[i],f=i>1?1:-1,ex=i>1?R+5:L-5,dy=i%2?13:-13,py=CY+dy*2.9,px=ex+f*5,hot=[[ex,CY+dy,ZC+RR*.72],[ex,CY+dy,96],[x,y,96]],cold=[[x,y,90],[px,py,90],[px,py,84],[ex,CY+dy*.4,ZC+RR*.8]];
      return g("2",cyl("z",0,88,x,y,2.6,2.6,U(G.c))+path3(hot,"#6d3a22",4.4)+path3(hot,HOT,3)+path3(cold,"#2f5668",4.4)+path3(cold,COLD,3)+(on?F(hot,"hot",1.5)+F(cold,"water",1.5):"")+can(px,py,84,.8)+sgen(x,y,88,7,56));};
    const machine=(x)=>g("4",prism(x-8,CY-2,0,16,34,5,["#d9b36b","#8f7134","#b08d4a"])+prism(x-4,CY+2,5,8,5,ZC-25,["#d9b36b","#8f7134","#b08d4a"])+prism(x-4,CY+22,5,8,5,ZC-25,["#d9b36b","#8f7134","#b08d4a"])+prism(x-6,CY-1,ZC-20,12,32,3,["#d9b36b","#8f7134","#b08d4a"])+cyl("x",x-13,x+13,CY+15,ZC-9,8,8,U(G.h))+bands("x",[x-5,x+4],CY+15,ZC-9,8.3));
    s+=loop(0)+machine(22)+loop(1);
    // a reaktor: fekvő henger, a felénk eső végén a csatornák zárófejei
    s+=g("1",prism(L+8,CY-24,0,10,48,18,["#cfd5d0","#8a938e","#a7afa9"])+prism(R-18,CY-24,0,10,48,18,["#cfd5d0","#8a938e","#a7afa9"])+cyl("x",L,R,CY,ZC,RR,RR,"#7f97c2")+bands("x",[L+16,L+32,L+48,L+64],CY,ZC,RR+.3)+poly(ring("x",R+.2,CY,ZC,RR),"#a9b9d6","#40525b",1)+poly(ring("x",R+.3,CY,ZC,RR-3),"#c9d4e6","#5f6d8a",.6));
    let c="";for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){const y=CY-j*6.4,z=ZC+i*6.4;if(Math.hypot(y-CY,z-ZC)>RR-5)continue;c+=cyl("x",R,R+6,y,z,2,2,U(G.m))+poly(ring("x",R+6.1,y,z,1.5),ORANGE,"#8a4a25",.5);}
    s+=g("3",c);
    s+=g("5",[60,72,84,96,108].map(x=>line([P(x,CY,ZC+RR-1),P(x,CY,ZC+RR+16)],"#dfe8ec",1.8)+cyl("z",ZC+RR+14,ZC+RR+28,x,CY,2.6,2.6,U(G.g))).join(""));
    s+=loop(2)+machine(R+21)+loop(3);
    let st="";sg.forEach((p,i)=>{const z=150+i*2,l=[[p[0],p[1],144],[p[0],p[1],z],[HX,p[1],z],[HX,HY,z]];st+=path3(l,STEAM,2.2)+(on?F(l,"steam",1.5):"");});
    const feed=[[HX,HY,122],[HX,sg[3][1],122],[sg[3][0]+9,sg[3][1],122]];
    return {s:s+g("9",path3(feed,COLD,2.2)+(on?F(feed,"water",1.5):""))+g("7",st),z:150,fz:122,marks:[["1",78,CY+26,ZC+20],["2",30,-62,130],["3",R+8,CY-34,ZC-6],["4",R+30,CY+32,8],["5",84,CY,ZC+RR+34],["6",...at(90,FI+Math.PI*.8,146)],["7",HX-16,-168,164]]};
  }
  // közös turbinacsarnok: gőzvezeték, egy gépcsoport, két kondenzátor, transzformátor, hűtővíz
  function hall(g,on,B){
    let s=g("8",K.shell(TH,{left:false}));
    const cond=(x)=>prism(x,SY-22,0,36,44,18,["#c7d5db","#6b7f89","#8b9da5"])+[SY-14,SY-4,SY+6,SY+16].map(y=>line([P(x+36,y,5),P(x+36,y,14)],"#566a74",1)).join("");
    const cw=[[[540,-52,2],[322,-52,2],[322,SY+22,8]],[[362,SY+22,8],[362,-36,2],[540,-36,2]]];
    s+=g("9",cond(304)+cond(346));
    const st=[[HX,HY,B.z],[HX,HY,78],[279,HY,78],[279,SY,78],[279,SY,SZ+10]],feed=[[304,HY,6],[HX,HY,6],[HX,HY,B.fz]];
    s+=g("8",cyl("x",286,330,SY-34,30,7,7,U(G.m))+bands("x",[298,308,318],SY-34,30,7.3));
    const part=(a,b,r,bs,ss)=>Q.turbine({t0:a,t1:b,c1:SY,c2:SZ,r0:r,bands:bs,cut:on,stages:ss})+cyl("x",b,b+5,SY,SZ,4,4,U(G.w));
    s+=g("8",part(268,291,11,[275,283],[272,280,288])+part(299,337,18,[308,318,328],[302,311,323,334])+part(343,381,18,[352,362,372],[346,355,367,378])+Q.generator({t0:387,t1:436,c1:SY,c2:SZ,r:18,bands:[398,410,422],collars:[{len:10,r:8,fill:"h"}],box:{t:20,u:-7,v:17,len:14,w:14,h:8}}));
    const cr=[[375,SY,SZ+18],[300,SY-34,64],[300,SY-34,38]];
    s+=g("8",path3([[279,SY,SZ+10],[279,SY-34,58],[290,SY-34,38]],"#c98a5c",2.2)+path3([[326,SY-34,38],[326,SY-34,70],[318,SY,70],[318,SY,SZ+18]],"#c98a5c",2.2)+path3([[318,SY,70],[362,SY,70],[362,SY,SZ+18]],"#c98a5c",2.2));
    s+=g("7",path3(st,STEAM,3.6)+(on?F(st,"steam",2):""));
    s+=g("8",K.frame(TH,{open:true}));
    s+=g("9",path3(feed,COLD,2.6)+Q.pump({form:"can",x:236,y:HY,z:0,h:12,r:5,mh:11,mr:3.6})+(on?F(feed,"water",1.7):""));
    const e=[[414,SY,SZ+26],[414,SY,82],[486,SY,82],[486,SY,40]];
    s+=g("8",path3(e,"#566a74",4)+Q.transformer({x:470,y:SY-18,z:0,w:32,d:36,h:28,fins:{n:5,off:4,pitch:6.4,lift:5,len:7,t:3.2,h:20},conservator:{axis:"y",from:3,to:33,at:12,up:8,r:3.4},bushings:{x:20,y:[9,18,27],h:12,w:3,r:2.4,sw:.6}})+(on?F(e,"energy",2.2):""));
    return s+g("9",cw.map(p=>path3(p,COLD,3,"6 3")).join("")+(on?cw.map(p=>F(p,"water",1.8)).join(""):""));
  }
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0),P(GR0.x1,GR0.y0),P(GR0.x1,GR0.y1),P(GR0.x0,GR0.y1),P(-23,-243,134)]);}
  function scene(animated=false,o={}){
    const id=key(o.set),R=SETS[id],GP=K.grouper(R.parts),g=(i,s)=>GP.group(i,s);
    let s=defs+prism(GR0.x0,GR0.y0,-4,GR0.x1-GR0.x0,GR0.y1-GR0.y0,4,animated?["#aab8b6","#70827f","#8d9f9b"]:["#d0d8d1","#8a9890","#a4b1a8"]);
    let w=poly([P(540,GR0.y0,.2),P(GR0.x1,GR0.y0,.2),P(GR0.x1,GR0.y1,.2),P(540,GR0.y1,.2)],"#9ac3d4","#6c99ad",.8);for(let i=0;i<8;i++){const y=-255+i*36;w+=line([P(550,y,.4),P(560,y+6,.4),P(570,y,.4),P(580,y+6,.4)],"#cfe5ee",.9);}
    s+=g("9",w);
    const B=(id==="bwr"?bwr:id==="cdu"?cdu:epr)(g,animated);s+=B.s+hall(g,animated,B);
    for(const a of B.marks.concat([["8",362,SY,SZ+36],["9",340,SY+26,14]]))s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const R=SETS[key(options.set)];
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-reactors",title:R.title,parts:R.parts,scene:()=>scene(!!options.animated,options),viewBox,narrowBox:"240 -80 560 420",narrowMin:620,minWidth:660,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos metszet, a reaktorépület elöl fölnyitva. Nem konkrét blokk, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual section, not to scale, with the reactor building cut open at the front. Not a specific unit, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoReactors={mount,scene,sets:SETS,parts:EPR,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoReactors;
})(typeof window!=="undefined"?window:globalThis);

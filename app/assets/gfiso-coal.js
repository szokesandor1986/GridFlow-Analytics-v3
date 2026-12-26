/* EuroPhase – szén- és lignittüzelésű gőzerőműblokk térhatású rajza két tüzelővel (E21): kőszén forró levegővel szárító malmokkal, lignit füstgázzal szárító malmokkal.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a hard coal and a lignite steam unit; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const COMMON=[
    ["4","Gőzturbina három részben","Steam turbine in three parts","A gőz előbb a nagynyomású részben dolgozik, azután visszamegy a kazánba, és újra felhevül. Utána a közép- és a kisnyomású részen halad át.","The steam first works in the high-pressure part, then returns to the boiler and is reheated. After that it passes through the intermediate and low-pressure parts."],
    ["5","Generátor és transzformátor","Generator and transformer","A generátor a forgásból villamos energiát állít elő, a transzformátor nagyobb feszültségre emeli, és a hálózathoz csatlakoztatja.","The generator turns rotation into electricity; the transformer raises its voltage and connects it to the grid."],
    ["6","Kondenzátor és hűtőtorony","Condenser and cooling tower","A turbinából kilépő gőz a kondenzátorban lecsapódik, a víz visszamegy a kazánba. A hűtővíz a toronyban adja le a hőjét a levegőnek; a fehér felhő pára.","The steam leaving the turbine condenses in the condenser and the water returns to the boiler. The cooling water gives its heat to the air in the tower; the white cloud is mist."],
    ["7","Nitrogén-oxid-mentesítő és porszűrő","Nitrogen oxide removal and dust filter","A katalizátoron a nitrogén-oxidokból nitrogén és víz lesz. A porszűrőben elektromos tér húzza ki a füstgázból a pernyét.","On the catalyst, nitrogen oxides become nitrogen and water. In the dust filter an electric field pulls the fly ash out of the flue gas."],
    ["8","Kéntelenítő és kémény","Desulphurisation and stack","A mosótoronyban mészköves víz köti meg a kén-dioxidot, és gipsz lesz belőle. A megtisztított füstgáz a kéményen távozik, a szén-dioxid benne marad.","In the scrubber, water with limestone binds the sulphur dioxide and turns it into gypsum. The cleaned flue gas leaves through the stack; the carbon dioxide stays in it."]
  ];
  const parts=[
    ["1","Kőszén: szállítószalag és bunker","Hard coal: conveyor and bunker","A kőszén hajón, vonaton érkezik, és szabad téren tárolható. A szalag a bunkerbe viszi, onnan jut a malmokba.","Hard coal arrives by ship or train and can be stored in the open. The belt takes it to the bunker, from where it goes to the mills."],
    ["2","Malmok forró levegővel","Mills with hot air","A malom lisztfinomra őrli a szenet. Forró levegő szárítja, és a port az égőkhöz fújja.","The mill grinds the coal as fine as flour. Hot air dries it and blows the dust to the burners."],
    ["3","Kazán","Boiler","A szénpor lebegve ég el. A falakat csövek alkotják: a nagy nyomású víz bennük melegszik fel, és buborékok nélkül válik gőzzé.","The coal dust burns while floating. The walls are made of tubes: the high-pressure water heats up in them and turns into steam without bubbles."],...COMMON];
  const partsLig=[
    ["1","Lignit: szállítószalag és bunker","Lignite: conveyor and bunker","A lignit a közeli külszíni bányából, szalagon érkezik. Fele víz, ezért sokkal több kell belőle, mint kőszénből.","Lignite arrives by belt from a nearby open-cast mine. Half of it is water, so much more of it is needed than of hard coal."],
    ["2","Malmok forró füstgázzal","Mills with hot flue gas","A malom a kazánból szívja vissza a forró füstgázt. Az szárítja meg a nedves lignitet, miközben a malom porrá őrli.","The mill draws hot flue gas back from the boiler. It dries the wet lignite while the mill grinds it to dust."],
    ["3","Kazán","Boiler","Nagyobb és magasabb, mint egy hasonló kőszénblokké, mert a nedves tüzelőből több füstgáz keletkezik. A falait csövek alkotják.","It is larger and taller than that of a similar hard coal unit, because the wet fuel gives more flue gas. Its walls are made of tubes."],...COMMON];
  const SETS={hard:parts,lig:partsLig};
  const X0=-250,X1=250,D=170,ZB=-10;
  function viewBox(){return boxOf([P(X0,-D,132),P(X1,-D,60),P(X1,0,ZB),P(X0,0,ZB),P(182,-84,132),P(-160,-D,74)],4);}
  const land=()=>prism(X0,-D,ZB,X1-X0,D,-ZB,["#c3cdbb","#8b957f","#9aa48e"]);
  const lumps=(pts,c)=>pts.map(([x,y,z,r])=>{const p=P(x,y,z);return '<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+r+'" fill="'+c[0]+'" stroke="'+c[1]+'" stroke-width=".7"/>';}).join("");
  // hűtőtorony: egymásra rakott csonkakúpok, alul oszlopok és levegőrés
  function tower(x,y,r,h){
    const R=[1,.86,.75,.68,.655,.67,.7],n=R.length-1,z0=h*.09;let s=cyl("z",0,2,x,y,r*1.02,r*1.02,U(G.b));
    for(let i=0;i<22;i++){const a=i*Math.PI/11;s+=line([P(x+r*1.01*Math.cos(a),y+r*1.01*Math.sin(a),0),P(x+r*Math.cos(a+.14),y+r*Math.sin(a+.14),z0)],"#8f8f86",1.5);}
    for(let i=0;i<n;i++)s+=cyl("z",z0+(h-z0)*i/n,z0+(h-z0)*(i+1)/n,x,y,r*R[i],r*R[i+1],U(G.c)).replace(/stroke="[^"]*"/g,'stroke="#a9a89f"').replace(/stroke-width="[^"]*"/g,'stroke-width=".3"');
    return s+cyl("z",h,h+1.2,x,y,r*R[n]*1.02,r*R[n]*1.02,"#8d8c84");
  }
  function mill(x,y){return prism(x-9,y-9,0,18,18,3,Q.C.skid)+cyl("z",3,17,x,y,8,8,U(G.g))+cyl("z",17,22,x,y,8,3.4,U(G.m))+bands("z",[7,13],x,y,8.3,"#4b6471",1);}
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,58)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,58)],"#5f737d",1.8)+line([P(x-13,y,49),P(x+13,y,49)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x+o,y,49),P(x+o,y,44)],"#d9e2e6",2.4)).join("");
  function scene(animated=false,o={}){
    const set=SETS[o.set]?o.set:"hard",lig=set==="lig",GR=K.grouper(SETS[set]),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4.6)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w});
    const coal=lig?["#7a573c","#4a3323"]:["#39434a","#1c2327"],H=lig?112:92,W=lig?52:46,BX=-178,BY=-160,BD=lig?46:42;
    let s=defs+land();
    // füstgáz útja a háttérben: kazán, katalizátor, porszűrő, mosótorony, kémény
    const duct=[[BX+W,-140,H*.82],[-104,-140,H*.82],[-104,-140,64]],d2=[[-104,-140,30],[-104,-140,20],[-84,-140,20]],d3=[[-32,-140,20],[-6,-140,20]],d4=[[8,-140,72],[8,-140,80],[34,-140,80],[34,-140,26],[52,-140,26]];
    s+=g("8",cyl("z",0,132,60,-140,8,5.4,U(G.c))+[104,116,128].map(z=>bands("z",[z],60,-140,6.1,"#b5564a",2.2)).join(""));
    s+=g("3",Q.boiler({x:BX,y:BY,z:0,w:W,d:BD,h:H,pass:0,load:.85}));
    s+=g("7",pipe(duct,"flue",7)+prism(-116,-154,30,24,28,34,["#d3dde1","#7a8d96","#9bacb3"])+[37,44,51,58].map(z=>line([P(-115,-125.8,z),P(-93,-125.8,z)],"#5b6f79",1.6)).join("")+[-114,-96].map(x=>prism(x,-129,0,3,3,30,Q.C.duct)).join("")+pipe(d2,"flue",6)+
      prism(-84,-158,14,52,36,34,["#d3dde1","#7a8d96","#9bacb3"])+[-82,-65,-48].map(x=>poly([P(x,-121.8,14),P(x+14,-121.8,14),P(x+7,-128,3)],"#7a8d96","#52656f",.8)).join("")+[-74,-58,-42].map(x=>prism(x-4,-146,48,8,8,5,["#e2b36a","#8a6428","#b58538"])).join("")+[-66,-50].map(x=>line([P(x,-121.8,15),P(x,-121.8,47)],"#5b6f79",1.2)).join(""))+flow(duct,"flue",2)+flow(d2,"flue",1.8);
    s+=g("8",pipe(d3,"flue",6)+cyl("z",0,64,8,-140,17,17,U(G.b))+cyl("z",64,72,8,-140,17,7,U(G.m))+bands("z",[14,30,46,62],8,-140,17.3,"#4f6470",1.1)+pipe(d4,"flue",5.4)+prism(18,-112,0,20,14,3,Q.C.skid)+lumps([[22,-108,5,5],[30,-106,5,5.6],[26,-104,6.5,4.6]],["#f2f0e6","#b3afa0"]))+flow(d3,"flue",1.8)+flow(d4,"flue",1.8);
    // hűtőtorony; a kondenzátor a kisnyomású turbina alatt áll, a két hűtővízcső onnan indul
    const TY=-32,CZ=36,cw1=[[-4,-58,7],[132,-58,7]],cw2=[[132,-46,7],[-4,-46,7]];
    s+=g("6",pipe(cw1,"hot",4)+tower(182,-84,50,118)+pipe(cw2,"cold",4))+flow(cw1,"primaryHot",1.6)+flow(cw2,"primaryCold",1.6);
    // malmok sora a kazán bal elülső oldalán, fölöttük a bunker, előttük a szalag
    const my=lig?[-108,-88,-68,-48]:[-104,-78,-52],mx=-212,B0=-120,B1=-34,bx=i=>-168+i*(lig?9:11);
    const gasLine=lig?[[-168,BY+BD+1,H*.72],[-168,-108,H*.72],[-192,-108,H*.72],[-192,-108,28],[-192,my[my.length-1],28]]:[[-122,-114,7],[-122,-40,7],[-192,-40,7],[-192,my[0],7]],tap=lig?28:7,med=lig?"flue":"air";
    s+=g("1",[[mx-10,B0+4],[mx-10,B1-6],[mx+8,B0+4]].map(q=>prism(q[0],q[1],0,3,3,42,Q.C.duct)).join(""));
    my.forEach((y,i)=>{s+=g("2",mill(mx,y)+path3([[mx,y,34],[mx,y,22]],coal[0],3.4)+pipe([[-192,y,tap],[mx+8,y,tap]],med,2.8));});
    const dust=my.map((y,i)=>[[mx+6,y,19],[bx(i),y,19],[bx(i),BY+BD+1,H*.2]]);
    s+=g("2",pipe(gasLine,med,3.6)+dust.slice().reverse().map(p=>path3(p,"#5f737d",4.4)+path3(p,lig?"#a07a58":"#6d767c",3)).join(""))+flow(gasLine,med,1.6);
    s+=g("1",prism(mx+8,B1-6,0,3,3,42,Q.C.duct)+my.map(y=>poly([P(mx+12,y-8,42),P(mx+12,y+8,42),P(mx,y+2,33),P(mx,y-2,33)],"#6c808a","#52656f",.7)).join("")+prism(mx-12,B0,42,24,B1-B0,22,["#c9d6db","#5f7884","#86a0ab"])+poly([P(mx-9,B0+3,64.2),P(mx+9,B0+3,64.2),P(mx+9,B1-3,64.2),P(mx-9,B1-3,64.2)],coal[1],"#52656f",.8)+
      lumps(Array.from({length:22},(_,i)=>[mx-6+(i*7)%13,B0+6+i*3.5,65,2.8+(i%3)*.5]),coal)+path3([[mx-22,-3,8],[mx,B1-10,74]],"#5f737d",6.4)+path3([[mx-22,-3,10],[mx,B1-10,76]],"#2f3a40",3.4)+[.12,.5].map(k=>line([P(mx-22+22*k,-3+(B1-7)*k,0),P(mx-22+22*k,-3+(B1-7)*k,8+66*k)],"#7c8f98",2)).join("")+lumps(Array.from({length:9},(_,i)=>{const k=i/8.4;return [mx-22+22*k,-3+(B1-7)*k,12+66*k,2.7+(i%3)*.4];}),coal));
    // turbinasor a gépasztalon, alatta a kondenzátor
    const feed=[[-52,-46,6],[-52,-72,12],[-146,-72,12],[-146,BY+BD+1,16]];
    s+=g("3",pipe(feed,"water",3)+cyl("x",-104,-92,-72,12,5,5,U(G.g))+cyl("x",-92,-86,-72,12,6.5,6.5,U(G.b)))+flow(feed,"water",1.4);
    const live=[[-136,-116,H*.74],[-136,-58,H*.74],[-140,-58,H*.74],[-140,TY,H*.74],[-140,TY,CZ+12]],cold=[[-114,TY,CZ+12],[-114,TY,CZ+22],[-114,-62,CZ+22],[-130,-116,CZ+22]],reh=[[-134,-116,H*.9],[-102,-66,H*.9],[-102,TY,H*.9],[-102,TY,CZ+14]],over=[[-84,TY,CZ+15],[-84,TY,CZ+26],[-34,TY,CZ+26],[-34,TY,CZ+12]];
    const col=x=>prism(x,TY-12,0,5,24,14,["#dcd9d0","#8f8d85","#b1aea5"]);
    s+=g("4",col(-150)+col(-120)+col(-90)+col(20)+col(46));
    s+=g("6",prism(-72,TY-13,0,72,26,13,["#cbd7dc","#5b8193","#7aa0b2"])+[4,8].map(z=>line([P(-70,TY+13.2,z),P(-2,TY+13.2,z)],"#3e6c80",1)).join(""));
    s+=g("4",prism(-150,TY-14,14,206,28,7,["#dcd9d0","#8f8d85","#b1aea5"])+Q.turbine({t0:-146,t1:-120,c1:TY,c2:CZ,r0:7,r1:10,cut:true,hot:true,stages:[-142,-136,-130,-124]})+cyl("x",-120,-110,TY,CZ,2.2,2.2,U(G.w))+Q.turbine({t0:-110,t1:-78,c1:TY,c2:CZ,r0:9,r1:14,cut:true,hot:true,stages:[-105,-98,-91,-84]})+cyl("x",-78,-70,TY,CZ,2.2,2.2,U(G.w))+
      cyl("x",-70,-35,TY,CZ,20,11,U(G.m))+cyl("x",-35,0,TY,CZ,11,20,U(G.m))+path3(over,"#5f737d",5.6)+path3(over,"#c4694a",4)+cyl("x",0,12,TY,CZ,2.2,2.2,U(G.w)));
    s+=g("3",pipe(live,"steam",3.4)+pipe(cold,"water",3)+pipe(reh,"steam",3.4))+flow(live,"steam",1.6)+flow(cold,"primaryCold",1.4)+flow(reh,"steam",1.6)+flow(over,"steam",1.6);
    const TR=[76,-40],PY=[128,-16],cab=[[44,TY+14,18],[62,TY+14,18],[62,TY+14,3],[TR[0],TY+14,3]];
    s+=g("5",Q.generator({axis:"x",t0:12,t1:48,c1:TY,c2:CZ,r:12,bands:[18,25,32,40],collars:[{len:4,r:7}],box:{t:10,u:-6,v:11,len:13,w:12,h:5}})+path3(cab,"#ba7540",1.8)+Q.transformer({x:TR[0],y:TR[1],z:0,w:20,d:19,h:19,fins:{n:3,off:1.5,pitch:5.6,lift:3,len:4.5,t:2.4,h:12},conservator:{from:2,to:16,at:5,up:6,r:3},bushings:{x:13,y:[4,9.5,15],h:7,w:2,r:1.5,sw:.5}})+pylon(...PY)+[-13,0,13].map((d,i)=>path3([[TR[0]+13,TR[1]+[4,9.5,15][i],26],[PY[0]+d,PY[1],44]],"#ba7540",1.2)).join(""))+flow(cab,"energy",1.6)+flow([[TR[0]+13,TR[1]+9.5,26],[PY[0],PY[1],44]],"energy",1.4);
    for(const a of [["1",mx,B1-24,78],["2",mx+8,my[my.length-1],20],["3",BX+W/2,BY+BD,H*.5],["4",-94,TY,58],["5",30,TY,56],["6",182,-50,70],["7",-58,-122,54],["8",8,-122,60]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const set=SETS[options.set]?options.set:"hard";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-coal",title:{hard:["Kőszéntüzelésű erőműblokk","Hard coal power unit"],lig:["Lignittüzelésű erőműblokk","Lignite power unit"]}[set],
      parts:SETS[set],scene:()=>scene(!!options.animated,options),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"3",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos rajz: a hűtőtorony és a kémény a valóságban jóval magasabb. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual drawing, not to scale: in reality the cooling tower and the stack are much taller. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoCoal={mount,scene,parts,partsLig,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCoal;
})(typeof window!=="undefined"?window:globalThis);

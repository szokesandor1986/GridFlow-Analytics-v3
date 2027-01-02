/* EuroPhase – gázhűtésű reaktor (AGR) térhatású metszete (E28i): feszített betontartály, grafitzóna, kazánok, gázkeringtetők, átrakógép, turbinacsarnok.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual cut-away of an advanced gas-cooled reactor; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Grafitzóna","Graphite core","Egymásra rakott grafittéglák, bennük függőleges csatornákkal. A csatornákban állnak az uránrudak, mellettük fut fölfelé a gáz. A grafit lassítja a neutronokat, és nagy tömege miatt lassan melegszik.","Graphite bricks stacked on top of each other, with vertical channels in them. The uranium rods stand in the channels, and the gas runs upwards beside them. The graphite slows the neutrons and, being so heavy, warms up slowly."],
    ["2","Kazánok","Boilers","A zóna körül állnak, a betontartályon belül. A forró gáz fölülről lefelé megy át köztük, és a csöveikben forró, száraz gőz keletkezik.","They stand around the core, inside the concrete vessel. The hot gas passes through them from top to bottom, and hot, dry steam forms in their tubes."],
    ["3","Gázkeringtetők","Gas circulators","Nagy ventilátorok a tartály alján. A kazánokból kilépő lehűlt gázt visszanyomják a zóna alá. Sok villamos energiát fogyasztanak.","Large fans at the bottom of the vessel. They push the cooled gas leaving the boilers back under the core. They use a lot of electricity."],
    ["4","Feszített betontartály","Prestressed concrete vessel","A vastag beton egyszerre nyomástartó edény és sugárvédelem. Megfeszített acélkábelek szorítják össze, és belülről acélburkolat teszi gáztömörré. A rajz elöl fölnyitva mutatja.","The thick concrete is a pressure vessel and a radiation shield at the same time. Steel cables under tension squeeze it together, and a steel lining makes it gas-tight. The drawing shows it open at the front."],
    ["5","Átrakógép","Fuelling machine","A tartály tetején, sínen jár. Fölülről húzza ki a kiégett üzemanyagot, és tolja be a frisset, csatornáról csatornára.","It moves on rails on top of the vessel. It pulls out the spent fuel from above and lowers in the fresh fuel, channel by channel."],
    ["6","Főgőzvezeték","Main steam line","A kazánok gőzét viszi a turbinához. Ez a gőz nem érintkezik a reaktor gázával, ezért nem radioaktív.","It takes the steam of the boilers to the turbine. This steam does not touch the gas of the reactor, so it is not radioactive."],
    ["7","Turbina, generátor és transzformátor","Turbine, generator and transformer","A gőz hasonlóan forró és száraz, mint egy széntüzelésű erőműben, ezért a turbina is hasonló. A generátor nagy forgó tömege segít tartani a hálózat frekvenciáját.","The steam is about as hot and dry as in a coal plant, so the turbine is similar too. The large rotating mass of the generator helps to hold the frequency of the grid."],
    ["8","Kondenzátor és hűtővíz","Condenser and cooling water","A munkát végzett gőz itt csapódik le. A hőjét a tenger vize viszi el külön csövekben, a kondenzvíz pedig visszamegy a kazánokba.","The spent steam condenses here. Sea water carries away its heat in separate pipes, and the condensate goes back to the boilers."]
  ];
  const CX=85,CY=-130,GR0={x0:-74,x1:600,y0:-272,y1:34},TH={x0:252,x1:452,y0:-212,y1:-84,h:74},SY=-148,SZ=42,HX=226,HY=-112;
  const STEAM="#c4694a",HOT="#c4694a",COLD="#4f86a0",ORANGE="#ef8b4f";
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
  const flat=(u0,u1,z0,z1,fill,st="none",w=0)=>poly([S(u0,z0),S(u1,z0),S(u1,z1),S(u0,z1)],fill,st,w);
  const F=(pts,m,w=1.8)=>M().flow(pts,m,w);
  const RI=76,RT=26,H=124;                                                                 // a betontartály belső sugara, falvastagsága és magassága
  // kazán: négyszögletes kötegek a fal mentén, elöl a csőkígyó látszik
  function boiler(a){const p=at(58,a,0),w=22,d=16,x=p[0]-w/2,y=p[1]-d/2;let s=prism(x,y,30,w,d,64,["#d7dfe2","#7f949d","#a3b4bb"]);for(let i=0;i<7;i++)s+=line([P(x+2,y+d+.2,37+i*8),P(x+w-2,y+d+.2,40+i*8)],"#c4694a",1.5);return s;}
  function circulator(a){const p=at(58,a,0);return cyl("z",4,16,p[0],p[1],9,9,U(G.g))+M().fan(P(p[0],p[1],16.4),7.6);}
  function reactor(g,on){
    const right=FI-Math.PI/2,left=FI+Math.PI/2,A=[left+deg(18),left+deg(58),right-deg(58),right-deg(18)];
    let s=g("4",poly(ring("z",.4,CX,CY,RI+RT),"#c3c9c3","#6b777b",.8)+wall(RI,RT,H,"#d3d6cf","#98a19c")+[0,1,2,3,4,5,6].map(i=>{const a=FI+Math.PI/2+(i+.5)*Math.PI/7,p=at(RI+RT*.55,a,H);return cyl("z",H,H+4,p[0],p[1],2.6,2.6,U(G.b));}).join(""));
    const items=A.map(a=>{const p=at(58,a,0),t=[at(20,a,104),[p[0],p[1],104],[p[0],p[1],95]],b=[[p[0],p[1],29],[p[0],p[1],17]];return [near(p),()=>g("3",circulator(a))+g("2",boiler(a))+(on?F(t,"hot")+F(b,"water"):"")];});
    // zóna a metszősíkban: grafittéglák, köztük csatornák az uránrudakkal
    let c=flat(-34,34,26,92,"#59656d","#2d3940",1)+[1,2,3,4,5].map(i=>line([S(-34,26+i*11),S(34,26+i*11)],"#7b8890",.6)).join("");
    for(let i=0;i<7;i++){const u=-28.5+i*9.5;c+=flat(u-2.1,u+2.1,26,92,"#26333a")+flat(u-1,u+1,30,88,ORANGE);}
    const back=poly(half(34,92).concat([S(34,92)]),"#7d8a92","#2d3940",.8);
    const hood=line(Array.from({length:13},(_,i)=>{const a=Math.PI*i/12;return S(40*Math.cos(a),96+14*Math.sin(a));}),"#d9e2e6",1.6)+line([S(-40,96),S(-40,22)],"#d9e2e6",1.4)+line([S(40,96),S(40,22)],"#d9e2e6",1.4);
    let r="";for(const u of [-19,0,19])r+=line([S(u,H+2),S(u,74)],"#e3ebee",1.6);
    items.push([near([CX,CY]),()=>g("1",back+c+hood+r)+(on?F([at(50,left,18),at(12,left,18)],"water",1.5)+F([at(50,right,18),at(12,right,18)],"water",1.5)+F([[CX-23.7*UX,CY-23.7*UY,30],[CX-23.7*UX,CY-23.7*UY,98]],"hot",1.4)+F([[CX+23.7*UX,CY+23.7*UY,30],[CX+23.7*UX,CY+23.7*UY,98]],"hot",1.4):"")]);
    items.sort((a,b)=>a[0]-b[0]).forEach(x=>{s+=x[1]();});   // a csoport csak a sorrend után készül el, így a legelső darab lesz a billentyűzettel elérhető gomb
    // átrakógép: híd a tartály hátsó peremén, rajta a gép
    const B0=S(-92,H+6),B1=S(92,H+6);
    s+=g("5",line([B0,B1],"#8f7134",5)+line([S(-92,H+9),S(92,H+9)],"#d9b36b",2.4)+cyl("z",H-6,H+10,CX,CY,3.4,3.4,U(G.g))+cyl("z",H+10,H+40,CX,CY,9,9,"#d9b36b")+bands("z",[H+18,H+30],CX,CY,9.2)+cyl("z",H+40,H+45,CX,CY,9,5,"#b08d4a"));
    const p=at(58,A[3],0),l=[[p[0]+11,p[1],84],[HX,p[1],84],[HX,HY,84]],f=[[HX,HY,56],[HX,p[1]+8,56],[p[0]+11,p[1]+8,56]];
    return s+g("8",path3(f,COLD,2.2)+(on?F(f,"water",1.5):""))+g("6",path3(l,STEAM,3)+(on?F(l,"steam",1.8):""));
  }
  // turbinacsarnok (a reaktorcsalád rajzával azonos felépítés): gőzvezeték, egy gépcsoport, két kondenzátor, transzformátor, hűtővíz
  function hall(g,on,B){
    let s=g("7",K.shell(TH,{left:false}));
    const cond=(x)=>prism(x,SY-22,0,36,44,18,["#c7d5db","#6b7f89","#8b9da5"])+[SY-14,SY-4,SY+6,SY+16].map(y=>line([P(x+36,y,5),P(x+36,y,14)],"#566a74",1)).join("");
    const cw=[[[540,-52,2],[322,-52,2],[322,SY+22,8]],[[362,SY+22,8],[362,-36,2],[540,-36,2]]];
    s+=g("8",cond(304)+cond(346));
    const st=[[HX,HY,B.z],[HX,HY,78],[279,HY,78],[279,SY,78],[279,SY,SZ+10]],feed=[[304,HY,6],[HX,HY,6],[HX,HY,B.fz]];
    s+=g("7",cyl("x",286,330,SY-34,30,7,7,U(G.m))+bands("x",[298,308,318],SY-34,30,7.3));
    const part=(a,b,r,bs,ss)=>Q.turbine({t0:a,t1:b,c1:SY,c2:SZ,r0:r,bands:bs,cut:on,stages:ss})+cyl("x",b,b+5,SY,SZ,4,4,U(G.w));
    s+=g("7",part(268,291,11,[275,283],[272,280,288])+part(299,337,18,[308,318,328],[302,311,323,334])+part(343,381,18,[352,362,372],[346,355,367,378])+Q.generator({t0:387,t1:436,c1:SY,c2:SZ,r:18,bands:[398,410,422],collars:[{len:10,r:8,fill:"h"}],box:{t:20,u:-7,v:17,len:14,w:14,h:8}}));
    const cr=[[375,SY,SZ+18],[300,SY-34,64],[300,SY-34,38]];
    s+=g("7",path3([[279,SY,SZ+10],[279,SY-34,58],[290,SY-34,38]],"#c98a5c",2.2)+path3([[326,SY-34,38],[326,SY-34,70],[318,SY,70],[318,SY,SZ+18]],"#c98a5c",2.2)+path3([[318,SY,70],[362,SY,70],[362,SY,SZ+18]],"#c98a5c",2.2));
    s+=g("6",path3(st,STEAM,3.6)+(on?F(st,"steam",2):""));
    s+=g("7",K.frame(TH,{open:true}));
    s+=g("8",path3(feed,COLD,2.6)+Q.pump({form:"can",x:236,y:HY,z:0,h:12,r:5,mh:11,mr:3.6})+(on?F(feed,"water",1.7):""));
    const e=[[414,SY,SZ+26],[414,SY,82],[486,SY,82],[486,SY,40]];
    s+=g("7",path3(e,"#566a74",4)+Q.transformer({x:470,y:SY-18,z:0,w:32,d:36,h:28,fins:{n:5,off:4,pitch:6.4,lift:5,len:7,t:3.2,h:20},conservator:{axis:"y",from:3,to:33,at:12,up:8,r:3.4},bushings:{x:20,y:[9,18,27],h:12,w:3,r:2.4,sw:.6}})+(on?F(e,"energy",2.2):""));
    return s+g("8",cw.map(p=>path3(p,COLD,3,"6 3")).join("")+(on?cw.map(p=>F(p,"water",1.8)).join(""):""));
  }
  function viewBox(){return boxOf([P(GR0.x0,GR0.y0),P(GR0.x1,GR0.y0),P(GR0.x1,GR0.y1),P(GR0.x0,GR0.y1),P(-23,-243,134)]);}
  function scene(animated=false){
    const GP=K.grouper(parts),g=(i,s)=>GP.group(i,s);
    let s=defs+prism(GR0.x0,GR0.y0,-4,GR0.x1-GR0.x0,GR0.y1-GR0.y0,4,animated?["#aab8b6","#70827f","#8d9f9b"]:["#d0d8d1","#8a9890","#a4b1a8"]);
    let w=poly([P(540,GR0.y0,.2),P(GR0.x1,GR0.y0,.2),P(GR0.x1,GR0.y1,.2),P(540,GR0.y1,.2)],"#9ac3d4","#6c99ad",.8);for(let i=0;i<8;i++){const y=-255+i*36;w+=line([P(550,y,.4),P(560,y+6,.4),P(570,y,.4),P(580,y+6,.4)],"#cfe5ee",.9);}
    s+=g("8",w)+reactor(g,animated)+hall(g,animated,{z:84,fz:56});
    for(const a of [["1",CX+14,CY+18,60],["2",...at(60,FI+Math.PI/2+deg(58),104)],["3",...at(60,FI+Math.PI/2+deg(6),20)],["4",...at(90,FI+Math.PI*.68,H+12)],["5",CX,CY,H+56],["6",HX,-124,98],["7",362,SY,SZ+36],["8",340,SY+26,14]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-agr",title:["Gázhűtésű reaktor (AGR), térbeli metszet","Advanced gas-cooled reactor (AGR), spatial section"],parts,scene:()=>scene(!!options.animated),viewBox,narrowBox:"240 -80 560 420",narrowMin:620,minWidth:660,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Szemléltető metszet, nem méretarányos; a tartály elölről nyitva látszik. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Illustrative section, not to scale; the vessel is shown open at the front. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoAgr={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoAgr;
})(typeof window!=="undefined"?window:globalThis);

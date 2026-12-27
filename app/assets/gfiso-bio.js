/* EuroPhase – biomassza-erőmű térhatású rajza (E28d): fatelep, szállítószalag, homokágyas tűztér, kazán, gőzturbina, távhő, porszűrő és kémény; mellette egy biogázüzem.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a biomass power plant and a biogas plant; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Fatelep","Wood yard","Kamionok hozzák az aprítékot: ágat, fűrészipari maradékot, napraforgóhéjat. A halomban a fa szárad is, mert a nedves fából több kell.","Lorries bring the chips: branches, leftovers of sawmills, sunflower husks. The wood also dries in the pile, because more is needed if it is wet."],
    ["2","Szállítószalag","Conveyor belt","A szalag folyamatosan viszi fel az aprítékot a kazánhoz. Útközben mágnes és rosta szedi ki belőle a fémet és a túl nagy darabokat.","The belt carries the chips up to the boiler without a break. On the way a magnet and a screen take out metal and oversized pieces."],
    ["3","Homokágyas tűztér","Sand bed furnace","Alulról befújt levegő lebegteti a forró homokot. A homok azonnal megszárítja és meggyújtja a nedves aprítékot is, és egyenletesen osztja el a hőt.","Air blown in from below makes the hot sand float. The sand dries and lights even wet chips at once and spreads the heat evenly."],
    ["4","Kazán","Boiler","A forró füstgáz a csövekben vizet forral, és túlhevíti a gőzt. A lehűlt füstgáz a porszűrőbe megy tovább.","The hot flue gas boils water in the tubes and superheats the steam. The cooled flue gas goes on to the dust filter."],
    ["5","Gőzturbina és generátor","Steam turbine and generator","A gőz megforgatja a turbinát, a generátor villamos energiát állít elő, a transzformátor pedig a hálózathoz csatlakoztatja.","The steam turns the turbine, the generator makes electricity, and the transformer connects it to the grid."],
    ["6","Távhő","District heating","A turbina közepéről elvett gőz a távfűtés vizét melegíti. A forró víz szigetelt csövön jut a házakhoz, és lehűlve tér vissza.","Steam taken from the middle of the turbine heats the water of the district heating network. The hot water reaches the homes in insulated pipes and returns cooled."],
    ["7","Porszűrő és kémény","Dust filter and stack","A szűrő visszatartja a hamut, amely sokszor trágyának is jó. A kéményen kilépő szén-dioxidot korábban a növények vették fel a levegőből.","The filter holds back the ash, which is often good as fertiliser. The carbon dioxide leaving the stack was taken from the air earlier by the plants."],
    ["8","Biogázüzem","Biogas plant","A zárt, langyos tartályban baktériumok bontják le a trágyát és a növényi maradékot. A keletkező metán gázmotort hajt, a maradék visszakerül a szántóföldre.","Bacteria break down slurry and plant residues in the closed, warm tank. The methane they make drives a gas engine, and what is left goes back to the field."]
  ];
  const X0=-250,X1=250,D=170,ZB=-10;
  function viewBox(){return boxOf([P(X0,-D,112),P(X1,-D,60),P(X1,0,ZB),P(X0,0,ZB),P(106,-140,136)],4);}
  const land=()=>prism(X0,-D,ZB,X1-X0,D,-ZB,["#c3cdbb","#8b957f","#9aa48e"]);
  const WOOD=["#b98d57","#9a7040","#d0a872"];
  // halom: szétszórt lapkák egy kúp felületén, hátulról előre
  const chip=(p,i,q=1)=>{const a=i*47%180*Math.PI/180,u=3.2*q*Math.cos(a),v=1.6*q*Math.sin(a);return '<path d="M'+(p[0]-u).toFixed(1)+" "+(p[1]-v).toFixed(1)+"L"+(p[0]+u).toFixed(1)+" "+(p[1]+v).toFixed(1)+'" stroke="'+WOOD[i%3]+'" stroke-width="'+(2.2*q).toFixed(1)+'"/>';};
  function pile(x,y,r,h){
    let s=poly(Array.from({length:28},(_,i)=>P(x+r*Math.cos(i*Math.PI/14),y+r*Math.sin(i*Math.PI/14),0)),"#8a6438","#5d4526",.8)+poly([P(x-r*.72,y+r*.72,0),P(x-r*.3,y+r*.3,h*.62),P(x,y,h),P(x+r*.3,y-r*.3,h*.62),P(x+r*.72,y-r*.72,0),P(x+r*.95,y+r*.3,0),P(x+r*.3,y+r*.95,0)],"#a2784a","none",0);
    return s+Array.from({length:170},(_,i)=>{const a=(i*.618034)%1*2*Math.PI,q=Math.sqrt((i*.7548777)%1);return [x+r*q*Math.cos(a),y+r*q*Math.sin(a),h*(1-q)*1.02];}).filter(p=>p[0]+p[1]>x+y-r*.75).sort((a,b)=>a[0]+a[1]-b[0]-b[1]).map((p,i)=>chip(P(...p),i)).join("");
  }
  function lorry(x,y){
    let s=[8,20,50].map(d=>cyl("y",y,y+18,x+d,4.4,4.4,4.4,U(G.d||G.m))).join("");
    s+=prism(x,y,6,40,18,14,["#c9d6da","#4f7f8f","#6f9caa"])+Array.from({length:26},(_,i)=>chip(P(x+3+34*((i*.618034)%1),y+3+12*((i*.7548777)%1),21),i,.9)).join("");
    return s+prism(x+43,y,5,13,18,17,["#e8b75a","#8f6420","#c08a35"])+poly([P(x+56.2,y+2,13),P(x+56.2,y+16,13),P(x+56.2,y+16,20),P(x+56.2,y+2,20)],"#2c3f49","#1c2a31",.6);
  }
  const house=(x,y,w,d,h)=>prism(x,y,0,w,d,h,["#e7dfd0","#b8a98c","#cdbfa4"])+poly([P(x,y+d,h),P(x+w,y+d,h),P(x+w/2,y+d,h+9)],"#cdbfa4","#6b604c",.7)+poly([P(x+w,y+d,h),P(x+w,y,h),P(x+w/2,y,h+9),P(x+w/2,y+d,h+9)],"#a8654c","#6b3b2a",.7)+[[.18,.35],[.58,.35]].map(q=>poly([P(x+w*q[0],y+d+.2,h*q[1]),P(x+w*(q[0]+.24),y+d+.2,h*q[1]),P(x+w*(q[0]+.24),y+d+.2,h*(q[1]+.35)),P(x+w*q[0],y+d+.2,h*(q[1]+.35))],"#ffd9a0","#7a5a2e",.6)).join("");
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,54)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,54)],"#5f737d",1.8)+line([P(x-12,y,46),P(x+12,y,46)],"#5f737d",2.2)+[-12,0,12].map(o=>line([P(x+o,y,46),P(x+o,y,41)],"#d9e2e6",2.4)).join("");
  function scene(animated=false){
    const GR=K.grouper(parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4.6)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w});
    const wall=["#dfe5e4","#8f9ea3","#b3c0c3"],FX=-150,FY=-160,FW=78,FD=44;
    let s=defs+land();
    const d1=[[-72,-140,76],[-44,-140,76],[-44,-140,50],[-34,-140,50]],d3=[[34,-140,44],[50,-140,44],[50,-140,12],[64,-140,12]];
    s+=g("7",cyl("z",0,136,86,-140,7.5,5,U(G.c))+[108,120,132].map(z=>bands("z",[z],86,-140,5.8,"#b5564a",2.2)).join(""));
    // fatelep és kamion
    s+=g("1",pile(-206,-112,40,44));
    // tűztér: elöl nyitott, benne a homokágy, fölötte a kazán
    s+=g("4",Q.boiler({x:FX+6,y:FY,z:30,w:FW-6,d:FD,h:66,pass:0,load:.7})+cyl("x",FX+18,FX+64,FY+20,102,6,6,U(G.b)));
    const fy=FY+FD-13.8,F=(x,z)=>P(FX+x,fy,z);
    s+=g("3",prism(FX,FY,0,FW,FD-14,32,wall)+poly([F(3,31),F(FW-3,31),F(FW-3,18),F(3,18)],"#e8743c","#7a3a1c",.9)+poly([F(3,18),F(FW-3,18),F(FW-3,7),F(3,7)],"#d9a24e","#7a5a2e",.9)+
      Array.from({length:46},(_,i)=>{const p=F(5+(FW-10)*((i*.7548777)%1),8+10.5*((i*.5698403)%1));return '<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(.8+i%3*.4).toFixed(1)+'" fill="'+["#f7d08a","#a8702c","#fff0cc"][i%3]+'"/>';}).join("")+
      [.18,.38,.58,.8].map((q,i)=>Q.flame?Q.flame(FX+FW*q,fy,17,.5+(i%2)*.12):"").join("")+poly([F(3,7),F(FW-3,7),F(FW-3,2),F(3,2)],"#6f8a96","#3b4f59",.8)+[14,26,38,50,62].map(x=>line([F(x,3),F(x,8.5)],"#dfe9ee",1.3)).join(""))+[20,38,56].map(x=>flow([[FX+x,fy,2],[FX+x,fy,13]],"air",1.3)).join("");
    // szalag a halomtól az adagolóig
    const belt=[[-198,-86,10],[-162,-126,62],[-146,-126,62]];
    s+=g("2",line([P(-180,-106,0),P(-180,-106,34)],"#5f737d",2.2)+line([P(-164,-124,0),P(-164,-124,56)],"#5f737d",2.2)+path3(belt,"#5f737d",7)+path3(belt.map(p=>[p[0],p[1],p[2]+1.8]),"#2f3a40",4)+[0,.12,.24,.36,.48,.6,.72,.84,.96].map((k,i)=>chip(P(-198+36*k,-86-40*k,14+52*k),i*5+1,1)).join("")+prism(-152,-132,58,14,14,14,["#cbd7dc","#5b8193","#7aa0b2"]))+flow(belt.map(p=>[p[0],p[1],p[2]+5]),"fuel",1.6);
    // porszűrő, ventilátor, kémény alja
    s+=g("7",pipe(d1,"flue",6)+prism(-34,-158,20,68,36,34,["#d3dde1","#7a8d96","#9bacb3"])+[0,1,2].map(i=>poly([P(-34+i*22.6,-121.8,20),P(-11.4+i*22.6,-121.8,20),P(-22.7+i*22.6,-128,4)],"#7a8d96","#52656f",.8)).join("")+[-32,-12,10,30].map(x=>line([P(x,-122,0),P(x,-122,20)],"#5f737d",2)).join("")+Array.from({length:9},(_,i)=>prism(-29+i*6.8,-121.8,26,3.4,.4,24,["#f2efe4","#cfcabb","#e4dfd0"])).join("")+pipe(d3,"flue",5.6)+cyl("y",-150,-130,50,16,11,11,U(G.b))+cyl("y",-130,-118,50,16,4,4,U(G.g)))+flow(d1,"flue",1.9)+flow(d3,"flue",1.8);
    s+=g("1",lorry(-240,-52));
    // turbinasor
    const TY=-56,CZ=30,X=x=>x+38,live=[[-100,FY+20,108],[-60,FY+20,108],[-60,TY,108],[-60,TY,CZ+4],[X(-124),TY,CZ+4]],feed=[[X(-60),TY+14,5],[-154,TY+14,5],[-154,FY+FD+2,5],[-154,FY+FD+2,34],[-142,FY+FD+2,34]],col=x=>prism(X(x),TY-12,0,5,24,10,["#dcd9d0","#8f8d85","#b1aea5"]);
    s+=g("4",pipe(feed,"water",3))+flow(feed,"water",1.4);
    s+=g("5",col(-128)+col(-100)+col(-10)+col(14)+prism(X(-84),TY-12,0,46,24,10,["#cbd7dc","#5b8193","#7aa0b2"])+prism(X(-130),TY-14,10,160,28,6,["#dcd9d0","#8f8d85","#b1aea5"])+Q.turbine({t0:X(-124),t1:X(-92),c1:TY,c2:CZ,r0:7,r1:12,cut:true,hot:true,stages:[-119,-112,-105,-98].map(X)})+cyl("x",X(-92),X(-86),TY,CZ,2.2,2.2,U(G.w))+Q.turbine({t0:X(-86),t1:X(-44),c1:TY,c2:CZ,r0:11,r1:19,cut:true,hot:false,stages:[-79,-70,-61,-52].map(X)})+cyl("x",X(-44),X(-34),TY,CZ,2.2,2.2,U(G.w)));
    s+=g("4",pipe(live,"steam",3.6))+flow(live,"steam",1.7);
    const TR=[84,-66],PY=[143,-62],cab=[[X(-6),TY+14,14],[X(20),TY+14,14],[X(20),TY+14,3],[TR[0],TY+14,3]];
    s+=g("5",Q.generator({axis:"x",t0:X(-34),t1:X(0),c1:TY,c2:CZ,r:12,bands:[-28,-21,-14,-7].map(X),collars:[{len:4,r:7}],box:{t:10,u:-6,v:11,len:13,w:12,h:5}})+pylon(...PY)+path3(cab,"#ba7540",1.8)+Q.transformer({x:TR[0],y:TR[1],z:0,w:20,d:19,h:19,fins:{n:3,off:1.5,pitch:5.6,lift:3,len:4.5,t:2.4,h:12},conservator:{from:2,to:16,at:5,up:6,r:3},bushings:{x:13,y:[4,9.5,15],h:7,w:2,r:1.5,sw:.5}})+[-12,0,12].map((d,i)=>path3([[TR[0]+13,TR[1]+[4,9.5,15][i],26],[PY[0]+d,PY[1],41]],"#ba7540",1.2)).join(""))+flow(cab,"energy",1.6);
    // távhő: hőcserélő a turbina előtt, vezetékpár hátra a házakhoz
    const ext=[[X(-88),TY+4,CZ-8],[X(-88),-26,CZ-8],[X(-88),-26,14]],hotw=[[X(-52),-26,7],[118,-26,7],[118,-104,7],[164,-104,7]],cold=[[164,-94,7],[128,-94,7],[128,-16,7],[X(-52),-16,7]];
    s+=g("6",house(164,-150,32,30,26)+house(208,-150,30,30,30)+house(164,-108,32,32,28)+house(208,-106,30,30,24)+pipe(ext,"steam",3)+cyl("x",X(-96),X(-54),-24,9,8,8,U(G.r||G.m))+bands("x",[-88,-75,-62].map(X),-24,9,8.3,"#5b3a2c",1.2)+pipe(hotw,"hot",4)+pipe(cold,"cold",4))+flow(ext,"steam",1.5)+flow(hotw,"primaryHot",1.6)+flow(cold,"primaryCold",1.6);
    // biogáz: fermentor gáztároló kupolával, motorkonténer
    const BX=208,BY=-38,R=30,dome=n=>poly(Array.from({length:33},(_,i)=>{const a=-Math.PI/4+i*Math.PI/32,c=P(BX,BY,22),u=P(BX+R*Math.SQRT1_2,BY-R*Math.SQRT1_2,22),w=u[0]-c[0];return [c[0]+w*Math.cos(Math.PI*i/32),c[1]-n*Math.sin(Math.PI*i/32)];}),"#5f8f6a","#3d6146",.9);
    const gasp=[[BX-24,BY+18,24],[BX-40,BY+18,24],[BX-40,BY+18,13]];
    s+=g("8",cyl("z",0,22,BX,BY,R,R,U(G.w))+bands("z",[7,14],BX,BY,R+.2,"#8a9a98",1)+dome(26)+[.25,.5,.75].map(q=>{const c=P(BX,BY,22),r=P(BX+R*Math.SQRT1_2,BY-R*Math.SQRT1_2,22)[0]-c[0],x=c[0]+r*Math.cos(Math.PI*q),y=c[1]-26*Math.sin(Math.PI*q);return '<path d="M'+x.toFixed(1)+" "+y.toFixed(1)+"Q"+((x+c[0])/2+(q-.5)*-30).toFixed(1)+" "+(c[1]-2).toFixed(1)+" "+(c[0]+r*Math.cos(Math.PI*q)*1.05).toFixed(1)+" "+(c[1]+10).toFixed(1)+'" fill="none" stroke="#86b592" stroke-width=".8"/>';}).join("")+path3(gasp,"#5b9a74",3)+prism(BX-54,BY+6,0,26,18,14,["#dfe5e4","#56737f","#7c97a1"])+[0,1,2,3].map(i=>line([P(BX-50+i*5,BY+24.2,3),P(BX-50+i*5,BY+24.2,11)],"#36505b",1.2)).join("")+cyl("z",14,26,BX-48,BY+12,2,2,U(G.m)))+flow(gasp,"fuel",1.5);
    for(const a of [["1",-206,-82,22],["2",-180,-104,48],["3",FX+12,FY+FD-12,16],["4",FX+66,FY+FD,72],["5",X(-17),TY,50],["6",70,-20,14],["7",0,-122,58],["8",BX+6,BY+R,10]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-bio",title:["Biomassza-erőmű és biogáz","Biomass power plant and biogas"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"3",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos rajz: a fatelep a valóságban jóval nagyobb, és a biogázüzem nem az erőmű mellett áll. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual drawing, not to scale: in reality the wood yard is much larger and the biogas plant does not stand next to the power plant. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoBio={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoBio;
})(typeof window!=="undefined"?window:globalThis);

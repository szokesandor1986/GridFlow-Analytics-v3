/* EuroPhase – hulladékhasznosító mű térhatású rajza (E28a): bunker daruval, rostélyos tűztér, kazán, gőzturbina, távhő, félszáraz füstgáztisztítás, salak.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét mű, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a waste-to-energy plant; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Bunker és daru","Bunker and crane","A kukásautók a mély bunkerbe ürítenek. A daru markolója összekeveri a száraz és a nedves hulladékot, hogy egyenletesen égjen, azután a garatba adagolja.","The trucks empty into the deep bunker. The grab of the crane mixes dry and wet waste so that it burns evenly, then feeds it into the hopper."],
    ["2","Garat és rostély","Hopper and grate","A hulladék forgó hengereken halad lefelé a tűztérben: megszárad, elég, végül teljesen kiég. A levegőt alulról fújják be.","The waste travels down through the furnace on turning rollers: it dries, burns and finally burns out. Air is blown in from below."],
    ["3","Kazán","Boiler","A füstgáz több aknán halad át, és a csövekben gőzt fejleszt. A gőz hidegebb, mint egy szénerőműben, mert a hulladék klórtartalma forrón megtámadná a csöveket.","The flue gas passes through several shafts and makes steam in the tubes. The steam is cooler than in a coal plant, because the chlorine in the waste would attack hot tubes."],
    ["4","Gőzturbina és generátor","Steam turbine and generator","A gőz megforgatja a turbinát, a generátor villamos energiát állít elő, a transzformátor pedig a hálózathoz csatlakoztatja.","The steam turns the turbine, the generator makes electricity, and the transformer connects it to the grid."],
    ["5","Távhő","District heating","A turbina közepéről elvett gőz a hőcserélőben a távfűtés vizét melegíti. A forró víz szigetelt csövön jut a házakhoz, és lehűlve tér vissza.","Steam taken from the middle of the turbine heats the water of the district heating network. The hot water reaches the homes in insulated pipes and returns cooled."],
    ["6","Mosótorony és zsákos szűrő","Spray tower and bag filter","A toronyban porlasztott mészpép megköti a savas gázokat, az aktív szén a nehézfémeket és a dioxint. A port a szűrőzsákok tartják vissza; ez a maradék veszélyes hulladék.","Lime slurry sprayed into the tower binds the acid gases, activated carbon binds heavy metals and dioxins. The filter bags hold back the dust; this residue is hazardous waste."],
    ["7","Salak és vas","Bottom ash and iron","Ami a rostélyon megmarad, vízfürdőben hűl le. A salakból mágnes húzza ki a vasat, amely újra acél lehet.","What is left on the grate cools in a water bath. A magnet pulls the iron out of the ash, and it can become steel again."],
    ["8","Ventilátor és kémény","Fan and stack","A ventilátor az egész úton szívja a füstgázt, így a hulladék szaga sem jut ki. A megtisztított gáz a kéményen távozik, a szén-dioxid benne marad.","The fan draws the flue gas along the whole path, so the smell of the waste does not escape either. The cleaned gas leaves through the stack; the carbon dioxide stays in it."]
  ];
  const X0=-250,X1=250,D=170,ZB=-10;
  function viewBox(){return boxOf([P(X0,-D,112),P(X1,-D,60),P(X1,0,ZB),P(X0,0,ZB),P(106,-140,136)],4);}
  const land=()=>prism(X0,-D,ZB,X1-X0,D,-ZB,["#c3cdbb","#8b957f","#9aa48e"]);
  const COL=["#7f9a6a","#c0a884","#6f8fa8","#b5735a"];
  // hulladékhalom: mindig ugyanazok a foltok, hátulról előre
  const heap=(x,y,z,w,d,h,n,r)=>Array.from({length:n},(_,i)=>{const a=(i*.618034)%1,b=i/n;return [x+w*a,y+d*b,z+h*(1-Math.abs(2*a-1)*.55)*(1-b*.5),r+(i%3)*.7,COL[i%4]];}).map(q=>{const p=P(q[0],q[1],q[2]);return '<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+q[3].toFixed(1)+'" fill="'+q[4]+'" stroke="#4c4a42" stroke-width=".6"/>';}).join("");
  const house=(x,y,w,d,h)=>prism(x,y,0,w,d,h,["#e7dfd0","#b8a98c","#cdbfa4"])+poly([P(x,y+d,h),P(x+w,y+d,h),P(x+w/2,y+d,h+9)],"#cdbfa4","#6b604c",.7)+poly([P(x+w,y+d,h),P(x+w,y,h),P(x+w/2,y,h+9),P(x+w/2,y+d,h+9)],"#a8654c","#6b3b2a",.7)+[[.18,.35],[.58,.35]].map(q=>poly([P(x+w*q[0],y+d+.2,h*q[1]),P(x+w*(q[0]+.24),y+d+.2,h*q[1]),P(x+w*(q[0]+.24),y+d+.2,h*(q[1]+.35)),P(x+w*q[0],y+d+.2,h*(q[1]+.35))],"#ffd9a0","#7a5a2e",.6)).join("");
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,54)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,54)],"#5f737d",1.8)+line([P(x-12,y,46),P(x+12,y,46)],"#5f737d",2.2)+[-12,0,12].map(o=>line([P(x+o,y,46),P(x+o,y,41)],"#d9e2e6",2.4)).join("");
  function scene(animated=false){
    const GR=K.grouper(parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4.6)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w});
    const wall=["#dfe5e4","#8f9ea3","#b3c0c3"];
    let s=defs+land();
    // füstgáz útja: kazán, mosótorony, zsákos szűrő, ventilátor, kémény
    const d1=[[-82,-140,76],[-52,-140,76],[-52,-140,68]],d2=[[-38,-140,18],[-14,-140,18]],d3=[[54,-140,44],[70,-140,44],[70,-140,12],[84,-140,12]];
    s+=g("8",cyl("z",0,136,106,-140,7.5,5,U(G.c))+[108,120,132].map(z=>bands("z",[z],106,-140,5.8,"#b5564a",2.2)).join(""));
    // bunker hátfala és oldala, benne a hulladék; elöl nyitott
    const BX=-240,BY=-164,BW=74,BD=74;
    s+=g("1",prism(BX,BY,0,BW,5,84,wall)+prism(BX,BY,0,5,BD,84,wall)+poly([P(BX+5,BY+5,.4),P(BX+BW,BY+5,.4),P(BX+BW,BY+BD,.4),P(BX+5,BY+BD,.4)],"#6d6a60","#4d4a42",.8)+heap(BX+12,BY+12,3,BW-22,BD-20,30,64,4.2)+
      prism(BX+5,BY+BD-4,0,BW-5,4,16,["#cfd3cd","#8e938c","#a8ada6"])+line([P(BX+4,BY+34,74),P(BX+BW+20,BY+34,74)],"#5f737d",4)+prism(BX+36,BY+28,75,14,12,5,["#e2b36a","#8a6428","#b58538"])+[0,8].map(o=>line([P(BX+39+o,BY+34,74),P(BX+39+o,BY+34,54)],"#39434a",1.2)).join("")+
      prism(BX+35,BY+28,48,16,12,6,["#e2b36a","#8a6428","#b58538"])+[[-3,0],[8,0]].map(o=>poly([P(BX+38+o[0],BY+40,48),P(BX+45+o[0],BY+40,48),P(BX+43+o[0]*.6,BY+38,38)],"#7a8d96","#39434a",.8)).join("")+heap(BX+37,BY+34,38,12,4,5,7,3.2));
    // tűztér: ferde rostély, fölötte a kazán
    const FX=-160,FY=-160,FW=78,FD=44;
    s+=g("3",Q.boiler({x:FX+6,y:FY,z:26,w:FW-6,d:FD,h:68,pass:0,load:.7})+cyl("x",FX+18,FX+64,FY+20,100,6,6,U(G.b)));
    const roll=i=>[FX+10+i*11,24-i*3];
    s+=g("2",prism(FX,FY,0,FW,FD-14,26,wall)+poly([P(FX,FY+FD-14,26),P(FX+FW,FY+FD-14,26),P(FX+FW,FY+FD-14,2),P(FX,FY+FD-14,14)],"#e8743c","#7a3a1c",.9)+[0,1,2,3,4].map(i=>[.22+i*.16,.55-i*.07]).map((q,i)=>Q.flame?Q.flame(FX+FW*q[0],FY+FD-12,13-i*1.6,.55):"").join("")+
      [0,1,2,3,4,5].map(i=>cyl("y",FY+FD-14,FY+FD+2,roll(i)[0],roll(i)[1]-10,5,5,U(G.m))).join("")+prism(FX-8,FY+8,62,18,22,4,wall)+poly([P(FX-10,FY+30,84),P(FX+12,FY+30,84),P(FX+6,FY+30,62),P(FX-4,FY+30,62)],"#86a0ab","#52656f",.9)+heap(FX-8,FY+28,82,18,4,4,10,3)+prism(FX-4,FY+22,20,10,9,42,Q.C.duct));
    s+=g("6",pipe(d1,"flue",6.4)+cyl("z",18,64,-52,-140,16,16,U(G.b))+cyl("z",64,70,-52,-140,16,7,U(G.m))+cyl("z",4,18,-52,-140,4,16,U(G.m))+[[-62,-128],[-42,-128]].map(q=>line([P(q[0],q[1],0),P(q[0],q[1],20)],"#5f737d",2)).join("")+bands("z",[30,44,58],-52,-140,16.3,"#4f6470",1.1)+pipe(d2,"flue",6)+
      prism(-14,-158,20,68,36,34,["#d3dde1","#7a8d96","#9bacb3"])+[0,1,2].map(i=>poly([P(-14+i*22.6,-121.8,20),P(8.6+i*22.6,-121.8,20),P(-2.7+i*22.6,-128,4)],"#7a8d96","#52656f",.8)).join("")+[-12,8,30,50].map(x=>line([P(x,-122,0),P(x,-122,20)],"#5f737d",2)).join("")+Array.from({length:9},(_,i)=>prism(-9+i*6.8,-121.8,26,3.4,.4,24,["#f2efe4","#cfcabb","#e4dfd0"])).join("")+cyl("z",0,30,-28,-106,8,8,U(G.g))+cyl("z",30,34,-28,-106,8,2,U(G.m)))+flow(d1,"flue",2)+flow(d2,"flue",1.8);
    s+=g("8",pipe(d3,"flue",5.6)+cyl("y",-150,-130,70,16,11,11,U(G.b))+cyl("y",-130,-118,70,16,4,4,U(G.g)))+flow(d3,"flue",1.8);
    // salak a rostély végén: vízfürdő, szalag előre, mágnes, két halom
    const belt=[[-86,-104,9],[-122,-70,20]],grey=q=>q.replace(/fill="#[0-9a-f]{6}"/g,'fill="#8d8a80"');
    s+=g("7",prism(-98,-116,0,24,16,10,["#a9d0e2","#6c808a","#8a9ca4"])+path3(belt,"#5f737d",6)+path3(belt.map(p=>[p[0],p[1],p[2]+1.6]),"#2f3a40",3.2)+[0,.17,.34,.51,.68,.85,1].map((k,i)=>{const p=P(-86-36*k,-104+34*k,13+11*k);return '<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="'+(2.2+(i%3)*.4)+'" fill="#8d8a80" stroke="#4c4a42" stroke-width=".6"/>';}).join("")+
      line([P(-104,-87,30),P(-104,-87,44)],"#5f737d",2)+prism(-111,-93,28,15,11,5,["#c94f43","#7a2a22","#9c3a30"])+grey(heap(-146,-76,1,28,18,15,34,3.1))+heap(-100,-66,1,16,12,8,14,2.7).replace(/fill="#[0-9a-f]{6}"/g,'fill="#a8623c"'));
    // turbinasor és kondenzátor
    const TY=-40,CZ=30,X=x=>x+66,live=[[-110,FY+20,106],[-74,FY+20,106],[-74,TY,106],[-74,TY,CZ+4],[X(-124),TY,CZ+4]],feed=[[X(-60),TY+14,5],[-163,TY+14,5],[-163,FY+FD+2,5],[-163,FY+FD+2,30],[-150,FY+FD+2,30]],col=x=>prism(X(x),TY-12,0,5,24,10,["#dcd9d0","#8f8d85","#b1aea5"]);
    s+=g("3",pipe(feed,"water",3))+flow(feed,"water",1.4);
    s+=g("4",col(-128)+col(-100)+col(-10)+col(14)+prism(X(-84),TY-12,0,46,24,10,["#cbd7dc","#5b8193","#7aa0b2"])+prism(X(-130),TY-14,10,160,28,6,["#dcd9d0","#8f8d85","#b1aea5"])+Q.turbine({t0:X(-124),t1:X(-92),c1:TY,c2:CZ,r0:7,r1:12,cut:true,hot:true,stages:[-119,-112,-105,-98].map(X)})+cyl("x",X(-92),X(-86),TY,CZ,2.2,2.2,U(G.w))+Q.turbine({t0:X(-86),t1:X(-44),c1:TY,c2:CZ,r0:11,r1:19,cut:true,hot:false,stages:[-79,-70,-61,-52].map(X)})+cyl("x",X(-44),X(-34),TY,CZ,2.2,2.2,U(G.w)));
    s+=g("3",pipe(live,"steam",3.6))+flow(live,"steam",1.7);
    const TR=[100,-50],PY=[146,-62],cab=[[X(-6),TY+14,14],[X(20),TY+14,14],[X(20),TY+14,3],[TR[0],TY+14,3]];
    s+=g("4",Q.generator({axis:"x",t0:X(-34),t1:X(0),c1:TY,c2:CZ,r:12,bands:[-28,-21,-14,-7].map(X),collars:[{len:4,r:7}],box:{t:10,u:-6,v:11,len:13,w:12,h:5}})+path3(cab,"#ba7540",1.8)+Q.transformer({x:TR[0],y:TR[1],z:0,w:20,d:19,h:19,fins:{n:3,off:1.5,pitch:5.6,lift:3,len:4.5,t:2.4,h:12},conservator:{from:2,to:16,at:5,up:6,r:3},bushings:{x:13,y:[4,9.5,15],h:7,w:2,r:1.5,sw:.5}})+pylon(...PY)+[-12,0,12].map((d,i)=>path3([[TR[0]+13,TR[1]+[4,9.5,15][i],26],[PY[0]+d,PY[1],41]],"#ba7540",1.2)).join(""))+flow(cab,"energy",1.6)+flow([[TR[0]+13,TR[1]+9.5,26],[PY[0],PY[1],41]],"energy",1.4);
    // távhő: elvétel, hőcserélő, vezetékpár, házak
    const ext=[[X(-88),TY+4,CZ-8],[X(-88),-14,CZ-8],[X(-88),-14,14]],hotw=[[X(-52),-16,7],[172,-16,7]],cold=[[172,-6,7],[X(-52),-6,7]];
    s+=g("5",house(172,-104,32,30,26)+house(212,-84,30,30,30)+pipe(ext,"steam",3)+cyl("x",X(-96),X(-54),-12,9,8,8,U(G.r||G.m))+bands("x",[-88,-75,-62].map(X),-12,9,8.3,"#5b3a2c",1.2)+pipe(hotw,"hot",4)+pipe(cold,"cold",4)+house(172,-44,32,38,28)+house(212,-38,30,32,24))+flow(ext,"steam",1.5)+flow(hotw,"primaryHot",1.6)+flow(cold,"primaryCold",1.6);
    for(const a of [["1",BX+30,BY+BD,40],["2",FX+60,FY+FD+4,22],["3",FX+40,FY+FD,64],["4",X(-64),TY,54],["5",130,-6,16],["6",18,-122,58],["7",-132,-62,24],["8",106,-132,92]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-wte",title:["Hulladékhasznosító mű","Waste-to-energy plant"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"2",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos rajz: a bunker a valóságban mélyen a talajszint alá nyúlik. Nem konkrét mű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual drawing, not to scale: in reality the bunker reaches deep below ground. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoWte={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoWte;
})(typeof window!=="undefined"?window:globalThis);

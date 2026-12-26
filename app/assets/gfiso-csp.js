/* EuroPhase – sóolvadékos naphőerőmű térhatású metszete két változatban (E19): parabolavályús (olajkörrel, közvetett sótárolóval) és tornyos (a só maga melegszik).
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a solar thermal plant with molten-salt storage in two versions; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Parabolavályúk","Parabolic troughs","Hosszú, ívelt tükörsorok észak–déli irányban. Egy tengely körül követik a Napot, és a fényt egyetlen vonalba gyűjtik. Csak a közvetlen napfényt hasznosítják, a felhőn átszűrődő fényt nem.","Long curved rows of mirrors running north–south. They follow the Sun around one axis and gather the light into a single line. They use only direct sunlight, not light scattered by clouds."],
    ["2","Elnyelőcső és olajkör","Receiver tube and oil circuit","A tükrök fókuszvonalában fekete acélcső fut, körülötte üvegcső, köztük vákuum. Benne hőálló olaj kering, amely a soron végigfutva felforrósodik, és a hőt az erőműhöz viszi.","A dark steel tube runs along the focal line, inside a glass tube with a vacuum in between. Heat-resistant oil circulates in it, gets hot along the row and carries the heat to the plant."],
    ["3","Olaj–só hőcserélő","Oil–salt heat exchanger","Nappal a forró olaj itt melegíti a sót, amely közben a hideg tartályból a forróba folyik. Éjjel fordítva: a só melegíti az olajat.","In the daytime the hot oil heats the salt here while the salt flows from the cold tank to the hot one. At night it is the other way round: the salt heats the oil."],
    ["4","Két sótartály","Two salt tanks","Nátrium- és kálium-nitrát olvadéka, légköri nyomáson. A forró tartály szintje mutatja, mennyi hő van eltéve. A só lehűlve megdermed, ezért a „hideg” tartály is forróbb, mint egy sütő.","A melt of sodium and potassium nitrate at atmospheric pressure. The level of the hot tank shows how much heat is stored. The salt solidifies when it cools, so even the “cold” tank is hotter than an oven."],
    ["5","Gőzfejlesztő","Steam generator","A forró közeg hője vizet forral, és a gőzt túlhevíti. Innentől az erőmű úgy működik, mint bármelyik gőzturbinás hőerőmű.","The heat of the hot fluid boils water and superheats the steam. From here on the plant works like any other steam-turbine power plant."],
    ["6","Gőzturbina és generátor","Steam turbine and generator","A gőz a turbinát, a turbina a generátort forgatja. A gép a hálózat ütemében forog, ezért tehetetlenséget is ad a hálózatnak.","The steam turns the turbine, and the turbine turns the generator. The machine rotates in step with the grid, so it also provides inertia."],
    ["7","Kondenzátor és hűtőtorony","Condenser and cooling tower","A kilépő gőzt itt hűtik vissza vízzé. A hő nagyobb része itt távozik, víz elpárolgásával. Száraz vidéken ez a legnagyobb vízfogyasztó.","The exhaust steam is cooled back to water here. Most of the heat leaves at this point, by evaporating water. In a dry region this is the largest user of water."],
    ["8","Transzformátor és hálózat","Transformer and grid","A transzformátor nagyfeszültségre emeli a generátor feszültségét, és a távvezetékhez csatlakozik.","The transformer raises the voltage of the generator to high voltage and connects to the transmission line."]
  ];
  const TW={
    1:["1","Napkövető tükrök (heliosztátok)","Sun-tracking mirrors (heliostats)","Több ezer egyforma tükör, mind külön forog két tengely körül. Úgy állnak be, hogy a napfény a torony tetejére essen. Erős szélben vízszintesbe fordulnak.","Thousands of identical mirrors, each turning around two axes. They are set so that the sunlight falls on the top of the tower. In strong wind they are laid flat."],
    2:["2","Torony és hőelnyelő","Tower and receiver","A torony tetején sötét csövek gyűjtik be a tükrök fényét. Bennük olvadt só folyik, amely itt melegszik fel, jóval forróbbra, mint a vályúk olaja.","Dark tubes at the top of the tower take in the light of the mirrors. Molten salt flows inside them and becomes much hotter here than the oil of the troughs."],
    3:["3","Sóvezetékek","Salt pipes","A hideg só fölmegy a toronyba, a forró lefolyik a forró tartályba. A só maga a hőhordozó is, ezért itt nem kell külön hőcserélő. A csöveket fűtik, hogy a só ne dermedjen beléjük.","Cold salt goes up the tower and hot salt runs down to the hot tank. The salt itself carries the heat, so no separate heat exchanger is needed here. The pipes are heated so that the salt does not freeze in them."]
  };
  const partsTower=parts.map(p=>TW[p[0]]||p);
  const X0=-236,X1=246,D=156,ZB=-12,TX=-128,TY=-84,TH=116;
  function viewBox(){return boxOf([P(X0,-D,30),P(X1,-D,56),P(X1,0,ZB),P(X0,0,ZB),P(TX,TY,TH+12),P(232,-134,66)],4);}
  const land=()=>prism(X0,-D,ZB,X1-X0,D,-ZB,["#d8cfae","#a4946e","#b5a67f"])+[[-214,-8],[-120,-3],[-10,-10],[96,-6],[186,-12]].map(([x,y])=>line([P(x,y,0),P(x+14,y+1,0)],"#b9ab82",1)).join("");
  // parabolavályú: a metszet a saját tengelye körül billentve; csíkonként rajzolva, a belső (tükröző) vagy a külső oldal színével
  const A=17,FOC=10.5,TILT=.42,ZA=13;
  function at(x,u,v){const c=Math.cos(TILT),s=Math.sin(TILT);return [x+u*c+v*s,ZA+v*c-u*s];}
  function trough(x,y0,y1){
    const n=14,cr=Array.from({length:n+1},(_,i)=>{const u=-A+2*A*i/n;return at(x,u,u*u/(4*FOC)-2);});let s="";
    for(let y=y0+6;y<=y1-4;y+=(y1-y0-12)/3)s+=line([P(x,y,0),P(x,y,ZA-2)],"#7e9198",2.4);
    const f=at(x,0,FOC-2),strip=[];
    for(let i=0;i<n;i++){
      const a=cr[i],b=cr[i+1],q=[P(a[0],y0,a[1]),P(b[0],y0,b[1]),P(b[0],y1,b[1]),P(a[0],y1,a[1])],ar=(q[1][0]-q[0][0])*(q[3][1]-q[0][1])-(q[1][1]-q[0][1])*(q[3][0]-q[0][0]);
      strip.push(poly(q,ar>0?Q.mix("#8fbdd2","#e4f2f8",Math.pow(i/n,.8)):"#7b8c94","none",0));
    }
    s+=strip.join("")+line(cr.map(p=>P(p[0],y1,p[1])),"#4d5f68",1.3)+line([P(cr[0][0],y0,cr[0][1]),P(cr[0][0],y1,cr[0][1])],"#4d5f68",1)+line([P(cr[n][0],y0,cr[n][1]),P(cr[n][0],y1,cr[n][1])],"#4d5f68",1)+line(cr.map(p=>P(p[0],y0,p[1])),"#6c7f88",.8);
    for(let k=1;k<4;k++){const y=y0+(y1-y0)*k/4;s+=line(cr.map(p=>P(p[0],y,p[1])),"rgba(77,95,104,.45)",.7);}
    return {mirror:s,tube:[[y0,.16],[y0+(y1-y0)/2,.5],[y1,.84]].map(([y])=>line([P(x,y,ZA-2),P(f[0],y,f[1])],"#6c7f88",1)).join("")+line([P(f[0],y0-3,f[1]),P(f[0],y1+3,f[1])],"#e8b79c",4.2)+line([P(f[0],y0-3,f[1]),P(f[0],y1+3,f[1])],"#a9431f",2.2),f};
  }
  // heliosztát: oszlopon álló tükörlap; az állása a rajzolt torony felé fordul
  function helio(x,y,k=1){
    const dx=TX-x,dy=TY-y,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,h=9*k,w=8*k,b=6*k,rise=.72,z=h+1;       // (ux,uy): a torony iránya; a lap alsó éle a torony felé esik
    const q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,c])=>[x-uy*w*a-ux*b*c*rise,y+ux*w*a-uy*b*c*rise,z+b*c*.7]);
    const p=q.map(v=>P(...v)),ar=(p[1][0]-p[0][0])*(p[3][1]-p[0][1])-(p[1][1]-p[0][1])*(p[3][0]-p[0][0]);
    return line([P(x,y,0),P(x,y,h)],"#7e9198",2)+poly(p,ar<0?"#d3e8f1":"#a9cddd","#4d6975",.9)+line([[p[0],p[1]],[p[3],p[2]]].map(e=>[(e[0][0]+e[1][0])/2,(e[0][1]+e[1][1])/2]),"#7fa3b3",.8);
  }
  // tartály ablakkal: a kivágásban látszik a só szintje
  function tank(x,y,r,h,fill,hot){
    const a0=.28,a1=1.42,S=(a,z,k=1.005)=>P(x+r*k*Math.cos(a),y+r*k*Math.sin(a),z),arc=(z,rev)=>{const o=Array.from({length:9},(_,i)=>S(a0+(a1-a0)*i/8,z));return rev?o.reverse():o;},z0=4,z1=h-5,zl=z0+(z1-z0)*fill;
    return cyl("z",0,h,x,y,r,r,U(G.m))+cyl("z",h,h+5,x,y,r,r*.35,U(G.m))+poly(arc(z0).concat(arc(z1,true)),"#2f3d44","#4d5f68",.8)+poly(arc(z0).concat(arc(zl,true)),hot?"#d9662c":"#b3924c","none",0)+line(arc(zl),hot?"#ffc08a":"#e0c78a",1.3)+bands("z",[1.5],x,y,r+.3,"#5e7580",1);
  }
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,58)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,58)],"#5f737d",1.8)+line([P(x-13,y,49),P(x+13,y,49)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x+o,y,49),P(x+o,y,44)],"#d9e2e6",2.4)).join("");
  function scene(animated=false,o={}){
    const tw=o.set==="tower",level=o.level==null?.68:o.level,GR=K.grouper(tw?partsTower:parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4.6)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w});
    let s=defs+land();
    const HOT=[60,-112],COLD=[2,-112],HX=[[-18,-62,12],[34,-62,12]];
    if(!tw){
      const rows=[-206,-162,-118,-74].map(x=>trough(x,-142,-20)),zf=rows[0].f[1],yh=-14,yc=-147,rx=rows.map(r=>r.f[0]);
      const cold=[[-52,-62,5],[-52,yc,5],[rx[3],yc,zf],[rx[0],yc,zf]],hot=[[rx[0],yh,zf],[rx[3],yh,zf],[-46,yh,zf],[-46,-50,9]];
      s+=g("2",pipe(cold,"cold",3.6))+flow(cold,"primaryCold",1.6);
      rows.forEach((r,i)=>{s+=g("1",r.mirror)+g("2",r.tube)+flow([[rx[i],-144,zf],[rx[i],-16,zf]],"primaryHot",1.4);});
      s+=g("2",pipe(hot,"hot",3.8))+flow(hot,"primaryHot",1.6);
    }else{
      const H=[];for(const [r,n,o0] of [[46,9,.2],[70,14,0],[94,18,.1]])for(let i=0;i<n;i++){const a=o0+2*Math.PI*i/n,x=TX+r*1.06*Math.cos(a),y=TY+r*.74*Math.sin(a);if(x>X0+10&&x<-30&&y>-D+8&&y<-8&&!(x>TX-6&&y>-78&&y<-46))H.push([x,y]);}
      H.sort((a,b)=>(a[0]*.82+a[1]*.96)-(b[0]*.82+b[1]*.96));
      const back=H.filter(h=>h[0]*.82+h[1]*.96<TX*.82+TY*.96),front=H.filter(h=>!back.includes(h)),ray=l=>'<g style="pointer-events:none">'+l.map(([x,y])=>line([P(x,y,11),P(TX,TY,TH-10)],"rgba(240,190,70,.4)",.9)).join("")+"</g>";
      s+=g("1",back.map(h=>helio(...h)).join(""))+ray(back);
      s+=g("2",cyl("z",0,TH-22,TX,TY,8,5.4,U(G.c))+cyl("z",TH-22,TH-18,TX,TY,8.5,8.5,U(G.m))+cyl("z",TH-18,TH,TX,TY,7.4,7.4,U(G.h))+bands("z",[TH-14,TH-10,TH-6,TH-2],TX,TY,7.6,"#fff1bb",1.4)+cyl("z",TH,TH+4,TX,TY,8.5,8.5,U(G.m)));
      s+=g("1",front.map(h=>helio(...h)).join(""))+ray(front);
    }
    // hűtőtorony-cellák, transzformátor, oszlop a háttérben
    s+=g("7",[112,142].map(x=>prism(x,-150,0,28,26,26,["#d3dbd9","#8b9895","#a9b4b1"])+[6,11,16].map(z=>line([P(x+2,-123.9,z),P(x+26,-123.9,z)],"#5f6f6d",1.2)).join("")+cyl("z",26,33,x+14,-137,11,11,U(G.c))+M().fan(P(x+14,-137,33.4),10)).join(""));
    s+=g("8",Q.transformer({x:192,y:-136,z:0,w:20,d:19,h:19,fins:{n:3,off:1.5,pitch:5.6,lift:3,len:4.5,t:2.4,h:12},conservator:{from:2,to:16,at:5,up:6,r:3},bushings:{x:13,y:[4,9.5,15],h:7,w:2,r:1.5,sw:.5}})+pylon(232,-134)+[-6,0,6].map(d=>path3([[205,-127+d*.8,26],[232+d*2,-134,44]],"#ba7540",1.3)).join(""));
    s+=flow([[205,-127,26],[232,-134,44]],"energy",1.4);
    // tartályok
    s+=g("4",tank(...COLD,23,34,1-level*.92,false)+tank(...HOT,23,34,level,true));
    const sg=[[HOT[0]+16,-84,6],[HOT[0]+16,-62,6],[100,-62,12]],back=[[100,-46,6],[100,-34,6],[-8,-34,6],[-8,-78,6]];
    if(!tw){
      s+=g("3",pipe([[COLD[0]+4,-88,6],[COLD[0]+4,-74,6],[-8,-66,12]],"cold",3.8)+cyl("x",HX[0][0],HX[1][0],-62,12,8.5,8.5,U(G.b))+bands("x",[-10,0,10,20,28],-62,12,8.8)+pipe([[26,-64,20],[26,-76,20],[HOT[0]-8,-90,10]],"heat",3.8));
      s+=flow([[COLD[0]+4,-88,6],[COLD[0]+4,-74,6],[-8,-66,12]],"primaryCold",1.6)+flow([[26,-64,20],[26,-76,20],[HOT[0]-8,-90,10]],"heat",1.6);
      const oil=[[-46,-50,9],[-46,-40,9],[100,-40,9],[100,-52,12]],ret=[[100,-46,4],[100,-28,4],[-52,-28,4],[-52,-62,5]],tap=[[-10,-40,9],[-10,-54,10]];
      s+=g("2",pipe(oil,"hot",3.8)+pipe(tap,"hot",3.4)+pipe(ret,"cold",3.6))+flow(oil,"primaryHot",1.6)+flow(tap,"primaryHot",1.4)+flow(ret,"primaryCold",1.6);
    }else{
      const up=[[COLD[0]-14,-92,5],[COLD[0]-14,-66,5],[TX+4,-66,5],[TX+4,-76,5]],dn=[[TX+12,-74,5],[TX+12,-56,5],[HOT[0]-14,-56,5],[HOT[0]-14,-92,8]];
      s+=g("3",pipe(up,"cold",3.8)+pipe(dn,"heat",3.8)+pipe(sg,"heat",3.8)+pipe(back,"cold",3.6))+flow(up,"primaryCold",1.6)+flow(dn,"heat",1.6)+flow(sg,"heat",1.6)+flow(back,"primaryCold",1.6);
    }
    // gőzfejlesztő: két fekvő hőcserélő egymás fölött
    s+=g("5",prism(90,-66,0,30,22,4,Q.C.skid)+cyl("x",88,122,-55,12,7.5,7.5,U(G.b))+cyl("x",92,118,-55,27,7.5,7.5,U(G.h))+bands("x",[96,104,112],-55,27,7.8)+bands("x",[94,104,114],-55,12,7.8));
    const stm=[[112,-55,34],[112,-55,44],[134,-55,44],[134,-55,32]];
    // turbinasor
    s+=g("7",prism(148,-66,0,26,24,9,["#cbd7dc","#6c808a","#8a9ca4"])+pipe([[150,-74,6],[150,-112,6]],"water",3.4)+pipe([[160,-74,6],[160,-112,6]],"cold",3.4))+flow([[150,-112,6],[150,-74,6]],"water",1.5)+flow([[160,-74,6],[160,-112,6]],"primaryCold",1.5);
    s+=g("6",Q.turbine({t0:130,t1:172,c1:-54,c2:22,r0:9,r1:17,cut:true,hot:true,stages:[136,144,152,160,168]})+cyl("x",172,180,-54,22,2.2,2.2,U(G.w))+prism(178,-68,0,40,28,7,Q.C.skid)+Q.generator({axis:"x",t0:180,t1:212,c1:-54,c2:22,r:12,bands:[186,192,198,205],collars:[{len:4,r:7}],box:{t:10,u:-6,v:11,len:13,w:12,h:5}}));
    s+=g("5",pipe(stm,"steam",3.8))+flow(stm,"steam",1.7);
    const cab=[[197,-54,38],[197,-96,38],[205,-112,30],[205,-117,20]];s+=g("8",path3(cab,"#ba7540",1.8))+flow(cab,"energy",1.6);
    for(const a of [tw?["1",TX+34,-22,18]:["1",-140,-60,34],tw?["2",TX,TY,TH-26]:["2",-118,-12,16],tw?["3",-50,-60,14]:["3",8,-58,26],["4",31,-112,44],["5",105,-52,30],["6",166,-52,48],["7",141,-124,16],["8",203,-124,42]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const tw=options.set==="tower";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-csp",title:tw?["Naphőerőmű toronnyal és sóolvadékos tárolóval","Solar tower plant with molten-salt storage"]:["Parabolavályús naphőerőmű sóolvadékos tárolóval","Parabolic trough plant with molten-salt storage"],
      parts:tw?partsTower:parts,scene:()=>scene(!!options.animated,options),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos rajz: a tükörmező a valóságban több száz futballpályányi területet foglal el. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual drawing, not to scale: in reality the mirror field covers the area of hundreds of football pitches. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoCSP={mount,scene,parts,partsTower,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCSP;
})(typeof window!=="undefined"?window:globalThis);

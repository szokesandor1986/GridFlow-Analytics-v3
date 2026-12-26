/* EuroPhase – tengeri szélerőmű térhatású metszete két alappal (E17): cölöpön álló (rögzített), illetve lánccal horgonyzott, félig merülő (úszó).
   Szemléltető geometria a közös készletből; nem egy konkrét erőmű, nincs benne üzemi adat. Magyar és angol.
   Conceptual cut-away of an offshore wind turbine on a fixed and on a floating foundation; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Rotor: lapátok és agy","Rotor: blades and hub","A lapátok a szél energiáját forgatónyomatékká alakítják. A tengeri gép lapátjai hosszabbak a szárazföldiekénél, mert hajóval szállíthatók. Erős szélben a lapátok elfordulnak, és átengedik a szelet.","The blades turn the energy of the wind into torque. The blades of an offshore turbine are longer than onshore ones because they can travel by ship. In a strong wind the blades turn and let the wind through."],
    ["2","Gépház gyűrűgenerátorral","Nacelle with ring generator","A nagy átmérőjű gyűrűgenerátor a rotorral együtt, hajtómű nélkül forog. Az átalakító a változó frekvenciát a hálózatéhoz igazítja, a transzformátor pedig a park kábeleinek feszültségére emel.","The large ring generator turns together with the rotor, without a gearbox. The converter matches the variable frequency to the grid, and the transformer steps up to the voltage of the farm's cables."],
    ["3","Torony és átmeneti rész","Tower and transition piece","A torony az átmeneti részen át ül az alapon. Itt van a hajókikötő, a járda és a kábelek bevezetése, a hullámok fölött.","The tower sits on the foundation through the transition piece. This holds the boat landing, the walkway and the cable entry, above the waves."],
    ["4","Cölöpalap","Monopile foundation","Egyetlen vastag acélcső, amelyet mélyen a tengerfenékbe vernek. A szél és a hullámok terhelését a talaj veszi fel. A cső körül kőszórás akadályozza meg, hogy az áramlás kimossa a homokot.","A single thick steel tube, driven deep into the seabed. The soil takes the load of the wind and the waves. A layer of rock around the tube keeps the current from washing the sand away."],
    ["5","Kábel a tengerfenékben","Cable in the seabed","A park gépeit kábelek fűzik sorba. A fenékbe ássák őket, így a horgonyok és a halászhálók nem sértik meg.","Cables connect the turbines of the farm in strings. They are buried in the seabed so that anchors and fishing nets do not damage them."],
    ["6","Tengeri alállomás","Offshore substation","Összegyűjti a gépsorok termelését, és a transzformátora nagyobb feszültségre emeli. Így ugyanahhoz a teljesítményhez kisebb áram kell a hosszú kábelen.","It collects the output of the strings, and its transformer steps up to a higher voltage. The same power then needs less current in the long cable."],
    ["7","Parti kábel és alállomás","Export cable and onshore substation","A parti kábel a szárazföldi hálózatig viszi az energiát. A hosszú kábel saját töltőáramát fojtótekercs egyenlíti ki. Nagy távolságra egyenfeszültségű összeköttetés épül.","The export cable carries the energy to the grid on land. A shunt reactor compensates for the charging current of the long cable itself. For long distances a direct-current link is built."]
  ];
  const partsFlo=parts.map(p=>p[0]==="4"?["4","Úszótest és horgonyláncok","Floating hull and mooring chains","A félig merülő úszótestet a felhajtóerő tartja, a ballasztvíz pedig mélyen tartja a súlypontját, ezért nem borul fel. Három lánc köti a horgonyokhoz; főleg a láncok súlya tartja a helyén.","Buoyancy carries the half-submerged hull, and ballast water keeps its centre of gravity low, so it does not capsize. Three chains tie it to the anchors; it is mainly their weight that keeps it in place."]
    :p[0]==="5"?["5","Hajlékony kábel","Flexible cable","A kábel ívben lóg az úszótest alatt, és úszók tartják. Így követi a mozgást, és nem feszül meg. A fenéken már ásva fut tovább.","The cable hangs in an arc below the hull, held up by floats. It can follow the motion without being stretched. On the seabed it continues buried."]:p);
  const X0=-124,XS=204,XL=236,X1=312,D=128,ZB=-142,ZL=6,TY=-62,TH=132,ZN=TH+16,YR=TY+42,S=1.1,OX=124,OY=-74;
  const depth=flo=>flo?-124:-56,F=(x,z)=>P(x,0,z);
  function viewBox(){return boxOf([P(X0,-D,0),P(X0,0,ZB),P(X1,0,ZB),P(X1,-D,60),P(0,YR,ZN+98*S)],4);}
  function soil(flo){
    const zs=depth(flo),ed="#8d8570";let s=poly([P(X0,-D,zs),P(XS,-D,zs),P(XS,0,zs),P(X0,0,zs)],"#cdc3a4",ed,.6)+poly([P(XS,-D,zs),P(XL,-D,ZL),P(XL,0,ZL),P(XS,0,zs)],"#d3c9a9",ed,.6);
    s+=poly([F(X0,zs),F(XS,zs),F(XL,ZL),F(X1,ZL),F(X1,ZB),F(X0,ZB)],"#b8aa8c","#6f6651",.9)+poly([P(X1,0,ZL),P(X1,-D,ZL),P(X1,-D,ZB),P(X1,0,ZB)],"#a0957a","#6f6651",.9);
    for(const z of [-131,-137])s+=line([F(X0,z),F(-40,z-2),F(120,z+2),F(X1,z-1)],"#978b6d",1);
    return s+poly([P(XL,-D,ZL),P(X1,-D,ZL),P(X1,0,ZL),P(XL,0,ZL)],"#c6d2ba","#7f8d72",.6);
  }
  function water(flo){
    const zs=depth(flo),xw=XS+(XL-XS)*(0-zs)/(ZL-zs);
    return '<g style="pointer-events:none">'+poly([F(X0,0),F(xw,0),F(XS,zs),F(X0,zs)],"rgba(92,156,190,.34)","#5f8fa6",.8)+poly([P(X0,-D,0),P(xw,-D,0),P(xw,0,0),P(X0,0,0)],"rgba(143,195,218,.5)","#d9f0f8",1)+
      [[-112,-20],[-86,-108],[-64,-12],[56,-114],[88,-26],[170,-110]].map(([x,y])=>line([P(x,y,0),P(x+9,y-3,.6),P(x+18,y,0),P(x+27,y-3,.6)],"rgba(255,255,255,.75)",1)).join("")+"</g>";
  }
  const curve=(a,b,p=2.6)=>Array.from({length:15},(_,i)=>{const t=i/14;return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,b[2]+(a[2]-b[2])*Math.pow(1-t,p)];});
  const COL=[[0,TY+36],[-33,TY-20],[33,TY-20]];
  function shape(){
    const le=[[9,-3.5],[22,-6.5],[55,-4.5],[96,-.8]],te=[[96,.8],[55,3.2],[22,4.8],[9,3.5]],one=th=>{const at=(r,c)=>[S*(r*Math.cos(th)-c*Math.sin(th)),S*(r*Math.sin(th)+c*Math.cos(th))];return poly(le.concat(te).map(([r,c])=>at(r,c)),"#eef3f5","#52656f",.8)+line([at(14,0),at(86,0)],"rgba(82,101,111,.35)",.8);};
    return M().rotor("y",P(0,YR,ZN),"wind",'<circle r="'+100*S+'" fill="#000" fill-opacity="0" stroke="none" pointer-events="none"/>'+[0,1,2].map(i=>one(Math.PI/2+i*2*Math.PI/3)).join(""));
  }
  function scene(animated=false,o={}){
    const flo=o.set==="flo",zs=depth(flo),GR=K.grouper(flo?partsFlo:parts),g=(id,s)=>GR.group(id,s),flow=(pts,w=1.7)=>animated?M().flow(pts,"energy",w):"",cab=(pts,w=2.4,c="#ba7540")=>path3(pts,"#5a3d22",w+1.2)+path3(pts,c,w);
    let s=defs+soil(flo);
    // a fenéken: kábelek, az alap víz alatti része, a horgonyláncok és az alállomás lábai
    const arr=flo?[[70,-56,zs+1],[96,-70,zs+1],[OX-6,OY,zs+1],[OX-6,OY,8]]:[[0,TY+9,zs+1],[34,TY+14,zs+1],[96,OY+6,zs+1],[OX-6,OY,zs+1],[OX-6,OY,8]],exp=[[OX+12,OY,8],[OX+12,OY,zs+1],[XS,OY,zs+1],[XL,OY,ZL+1],[254,OY,ZL+1]];
    s+=g("7",cab(exp.slice(1,4)));
    s+=g("5",cab(arr.slice(0,flo?3:4)));
    if(flo){
      const an=[[-84,-10],[-108,-108],[42,-120]];
      s+=g("4",COL.map((c,i)=>path3(curve([c[0],c[1],-26],[an[i][0],an[i][1],zs+1]),"#3f4f57",2.6,"4 2.4")+prism(an[i][0]-5,an[i][1]-4,zs,10,8,5,["#8d9aa0","#4d5d65","#66777f"])).join(""));
      const dyn=[[0,TY,-32],[4,TY,-58],[14,TY+2,-78],[26,TY+3,-80],[36,TY+4,-68],[46,TY+5,-64],[55,TY+6,-74],[62,TY+6,-100],[70,-56,zs+1]];
      s+=g("5",cab(dyn)+[4,5,6].map(i=>cyl("x",dyn[i][0]-2.6,dyn[i][0]+2.6,dyn[i][1],dyn[i][2],3.6,3.6,U(G.h))).join(""))+flow(dyn);
      let h="";for(const c of [COL[1],COL[2]])h+=cyl("z",-34,0,c[0],c[1],8.5,8.5,U(G.h));
      for(const c of COL)h+=path3([[0,TY,-31],[c[0],c[1],-31]],"#774730",8)+path3([[0,TY,-31],[c[0],c[1],-31]],"#c48a5e",6.4);
      s+=g("4",h+cyl("z",-34,0,0,TY,6.5,6.5,U(G.h))+cyl("z",-34,0,COL[0][0],COL[0][1],8.5,8.5,U(G.h)));
    }else{
      const e=[-6.4,6.4].map(d=>[d,TY]);
      s+=g("4",'<g opacity=".55">'+poly([P(e[0][0],e[0][1],zs),P(e[1][0],e[1][1],zs),P(e[1][0],e[1][1],-134),P(e[0][0],e[0][1],-134)],"#a98a6a","#5a3d22",1)+"</g>"+cyl("z",zs,0,0,TY,6.4,6.4,U(G.h))+
        [[-15,-2],[-11,8],[-2,13],[8,11],[15,4],[-6,4],[4,5]].map(([x,y])=>poly(ring("z",zs+1.5,x,TY+y,5),"#9aa3a0","#59666a",.6)).join(""));
    }
    s+=flow(arr.slice(0,flo?3:4))+g("6",[[-16,-16],[16,-16],[-16,16],[16,16]].map(([x,y])=>path3([[OX+3+x*1.25,OY+y*1.25,zs],[OX+3+x,OY+y,10]],"#c9a53c",3)).join("")+path3([[OX-17,OY+20,zs],[OX+19,OY+16,-2]],"#c9a53c",1.6)+path3([[OX+23,OY+20,zs],[OX-13,OY+16,-2]],"#c9a53c",1.6)+cab(arr.slice(-2),2)+cab(exp.slice(0,2),2));
    s+=flow(exp.slice(0,4));
    s+=water(flo);
    // a víz fölött: part, alállomás, torony, gépház, rotor
    s+=g("7",cab(exp.slice(3),2.2)+Q.transformer({x:254,y:-86,z:ZL,w:20,d:18,h:18,fins:{n:3,off:1.5,pitch:5.2,lift:3,len:4.5,t:2.4,h:11},conservator:{from:2,to:15,at:5,up:6,r:3},bushings:{x:13,y:[3,9,15],h:7,w:2,r:1.4,sw:.5}})+cyl("z",ZL,ZL+15,264,-52,8,8,U(G.g))+bands("z",[ZL+5,ZL+10],264,-52,8.2,"#c18a56",1.2)+line([P(292,-112,ZL),P(296,-112,ZL+52)],"#5f737d",1.8)+line([P(301,-112,ZL),P(296,-112,ZL+52)],"#5f737d",1.8)+line([P(283,-112,ZL+44),P(309,-112,ZL+44)],"#5f737d",2.2)+[-7,0,7].map(d=>path3([[267,-78+d*.6,ZL+25],[296+d*1.6,-112,ZL+42]],"#ba7540",1.2)).join(""));
    s+=flow([[267,-78,ZL+25],[296,-112,ZL+42]],1.4);
    s+=g("6",[[-13,-16],[19,-16],[-13,16],[19,16]].map(([x,y])=>path3([[OX+x,OY+y,0],[OX+x,OY+y,12]],"#c9a53c",3.4)).join("")+prism(OX-20,OY-20,12,46,40,3,["#dfe6e8","#6f828b","#8fa1a9"])+prism(OX-17,OY-17,15,40,18,20,["#e3eaed","#8a9ca5","#a5b4bb"])+Q.transformer({x:OX-10,y:OY+4,z:15,w:15,d:12,h:13,fins:{n:2,off:1.5,pitch:5,lift:2,len:3.6,t:2.2,h:8},conservator:{from:2,to:11,at:4,up:4,r:2.4},bushings:{x:9,y:[2,6,10],h:5,w:1.7,r:1.2,sw:.5}})+cyl("z",15,27,OX+17,OY+9,5,5,U(G.g))+poly(ring("z",36,OX+3,OY-9,9),"#dfe8e9","#52656f",.8));
    if(flo){let h="";for(const c of [COL[1],COL[2]])h+=cyl("z",0,12,c[0],c[1],8.5,8.5,U(G.h));for(const c of COL)h+=path3([[0,TY,10],[c[0],c[1],10]],"#774730",3.4);s+=g("4",h+cyl("z",0,12,0,TY,7,7,U(G.h))+cyl("z",0,12,COL[0][0],COL[0][1],8.5,8.5,U(G.h)));}
    else s+=g("4",cyl("z",0,8,0,TY,6.4,6.4,U(G.h)));
    const z0=flo?12:8;
    s+=g("3",cyl("z",z0,z0+8,0,TY,7.4,7.4,'url(#'+G.h+')')+cyl("z",z0+8,z0+10,0,TY,12,12,U(G.g))+cyl("z",z0+10,TH,0,TY,6.8,4.4,U(G.w))+bands("z",[46,82],0,TY,6.2,"#4a5d67",1.1));
    s+=flow([[0,TY+4.6,TH-2],[0,TY+7,z0+12]],1.4);
    const NB={x0:-11,x1:11,y0:TY-36,y1:TY+12,z:TH+2,h:26};
    s+=g("3",cyl("z",TH-2,TH+2,0,TY,7.6,7.6,U(G.g)));
    s+=g("2",K.shell(NB,{walls:["#e3eaed","#8a9ca5","#a5b4bb"],floor:["#aab8bf","#6d7f89","#8596a0"],t:2})+prism(-8,TY-33,NB.z,15,13,14,["#b4c6cc","#617c85","#819ba2"])+prism(-8,TY-17,NB.z,15,15,17,["#c9d5da","#6c808a","#8a9ca4"])+cyl("y",TY-1,TY+13,0,ZN,3.2,3.2,U(G.w))+K.frame(NB,{t:2,n:2})+cyl("y",TY+13,TY+25,0,ZN,18,18,U(G.h))+bands("y",[TY+16,TY+19,TY+22],0,ZN,18.4,"#774730",1.1));
    s+=g("1",cyl("y",TY+25,YR+3,0,ZN,9.5,9.5,U(G.m))+cyl("y",YR+3,YR+17,0,ZN,9.5,1.6,U(G.w))+shape()+cyl("y",YR-1,YR+3,0,ZN,10.4,10.4,U(G.g)));
    for(const a of [["1",0,YR+4,ZN+32],["2",0,TY-14,NB.z+NB.h+16],["3",0,TY,64],flo?["4",COL[1][0]-6,COL[1][1],-22]:["4",0,TY,-28],flo?["5",76,-62,-108]:["5",60,OY+10,zs+4],["6",OX+3,OY-9,50],["7",264,-86,ZL+38]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    const flo=options.set==="flo";
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-offshore",title:flo?["Úszó tengeri szélerőmű, térbeli metszet","Floating offshore wind turbine, spatial section"]:["Tengeri szélerőmű cölöpalapon, térbeli metszet","Offshore wind turbine on a monopile, spatial section"],
      parts:flo?partsFlo:parts,scene:()=>scene(!!options.animated,options),viewBox,narrowMin:460,minWidth:560,defaultId:options.defaultId||"4",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos metszet: a víz a valóságban mélyebb lehet, az alállomás és a part jóval távolabb van. Nem konkrét erőmű, nem üzemi mérés és nem kapcsolási utasítás.","Conceptual section, not to scale: the water can be deeper in reality, and the substation and the shore are much farther away. Not a specific plant, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoOffshore={mount,scene,parts,partsFlo,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoOffshore;
})(typeof window!=="undefined"?window:globalThis);

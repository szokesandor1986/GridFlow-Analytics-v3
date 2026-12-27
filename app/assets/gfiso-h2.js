/* EuroPhase – hidrogénlánc térhatású rajza (E28f): szélerőmű, elektrolizáló csarnok, sűrítő, sókaverna, gázturbina, hálózat; elöl metszett földtömbbel.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét telep, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a hydrogen chain; no telemetry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,bands,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Szélerőművek","Wind turbines","Erős szélben több villamos energia készülhet, mint amennyi éppen kell. Ez a fölösleg hajtja a láncot.","In strong wind there can be more electricity than is needed at the moment. This surplus drives the chain."],
    ["2","Elektrolizáló","Electrolyser","A cellakötegekben a villamos energia hidrogénre és oxigénre bontja a vizet. A felvett energia nagyjából harmada hővé válik.","In the cell stacks electricity splits water into hydrogen and oxygen. Roughly a third of the energy taken in becomes heat."],
    ["3","Víz és oxigén","Water and oxygen","Egy kilogramm hidrogénhez legalább kilenc kilogramm tisztított víz kell. A keletkező oxigén a levegőbe megy, vagy eladják.","One kilogram of hydrogen needs at least nine kilograms of purified water. The oxygen goes to the air or is sold."],
    ["4","Sűrítő","Compressor","A hidrogén nagyon könnyű gáz, ezért sok helyet foglal. A sűrítő nyomja össze annyira, hogy a kavernába sok beleférjen.","Hydrogen is a very light gas and takes up a lot of space. The compressor squeezes it so that a lot fits into the cavern."],
    ["5","Sókaverna","Salt cavern","A sórétegbe vízzel mosott üreg. A só jól zár, ezért a gáz hetekig, akár hónapokig is eláll benne.","A cavern washed into the salt layer with water. Salt seals well, so the gas keeps in it for weeks or even months."],
    ["6","Gázturbina és generátor","Gas turbine and generator","Szélcsendben a hidrogént elégetik, a forró gáz megforgatja a turbinát, a generátor pedig villamos energiát állít elő. A kéményen vízgőz és nitrogén távozik, szén-dioxid nem.","When there is no wind the hydrogen is burned, the hot gas turns the turbine and the generator makes electricity. Water vapour and nitrogen leave the stack, but no carbon dioxide."],
    ["7","Transzformátor és hálózat","Transformer and grid","Ugyanaz a hálózat adja a fölösleget, és ugyanoda tér vissza belőle valamivel több mint a harmada.","The same grid supplies the surplus, and a little more than a third of it returns there."]
  ];
  const X0=-240,X1=240,D=150,ZB=-168,SALT=-52,CAV={x:8,r:40,z0:-156,z1:-70},Y=-8;
  const S=(x,z)=>P(x,0,z);
  function viewBox(){return boxOf([P(X0,-D,132),P(X1,-D,60),P(X1,0,ZB),P(X0,0,ZB),P(X0,0,8)],4);}
  function land(){
    const face=(z0,z1,c)=>poly([S(X0,z1),S(X1,z1),S(X1,z0),S(X0,z0)],c,"none",0),side=(z0,z1,c)=>poly([P(X1,0,z1),P(X1,-D,z1),P(X1,-D,z0),P(X1,0,z0)],c,"none",0);
    let s=poly([P(X0,-D,0),P(X1,-D,0),P(X1,0,0),P(X0,0,0)],"#c6d2ba","#7f8d72",.6)+face(-12,0,"#b8aa8c")+face(SALT,-12,"#a59d88")+face(ZB,SALT,"#dcd9d0")+side(-12,0,"#a89a7c")+side(SALT,-12,"#97907b")+side(ZB,SALT,"#c6c3ba");
    for(const z of [-24,-38])s+=line([S(X0,z+2),S(-70,z-3),S(80,z+1),S(X1,z-2)],"#8d8570",1);
    s+=line([S(X0,SALT),S(X1,SALT),P(X1,-D,SALT)],"#8d8570",1.2);
    for(const [x,z] of [[-206,-84],[-160,-126],[-96,-94],[-70,-142],[84,-96],[128,-134],[176,-88],[196,-146]])s+=line([S(x,z),S(x+16,z+3),S(x+27,z-3)],"#bdbab1",1);
    return s+line([S(X0,ZB),S(X1,ZB),S(X1,0),S(X0,0),S(X0,ZB)],"#6f6651",1)+line([P(X1,0,ZB),P(X1,-D,ZB),P(X1,-D,0)],"#6f6651",1);
  }
  const pylon=(x,y)=>line([P(x-5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x+5,y,0),P(x,y,56)],"#5f737d",1.8)+line([P(x-13,y,47),P(x+13,y,47)],"#5f737d",2.2)+[-13,0,13].map(o=>line([P(x+o,y,47),P(x+o,y,42)],"#d9e2e6",2.4)).join("");
  // szélerőmű: a lapátok a képernyő síkjában forognak
  function mill(x,y,h,r,ph,animated){
    const c=P(x,y,h),b=[0,120,240].map(a=>'<path d="M0 0C'+(r*.07).toFixed(1)+" "+(-r*.16).toFixed(1)+" "+(r*.06).toFixed(1)+" "+(-r*.6).toFixed(1)+" 0 "+-r+"C"+(-r*.05).toFixed(1)+" "+(-r*.5).toFixed(1)+" "+(-r*.05).toFixed(1)+" "+(-r*.2).toFixed(1)+' 0 0Z" transform="rotate('+(a+ph)+')" fill="#eef3f4" stroke="#7a8d96" stroke-width=".6"/>').join("");
    return cyl("z",0,h,x,y,3.4,2,U(G.w))+'<g transform="translate('+c[0].toFixed(1)+" "+c[1].toFixed(1)+')"><g'+(animated?' class="gfiso-rotor" style="transform-box:view-box;transform-origin:0 0"':"")+">"+b+'</g><circle r="3" fill="#b3c0c3" stroke="#5f737d" stroke-width=".7"/></g>';
  }
  // cellaköteg: két véglap közt sok vékony cella
  function stack(x,y){
    let s=prism(x,y,5,4,18,20,["#7aa0b2","#3f6473","#567f91"])+prism(x+4,y+1,6,22,16,18,["#8fd3c9","#2f7f78","#4aa79c"]);
    for(let i=1;i<8;i++)s+=line([P(x+4+i*2.75,y+17,6),P(x+4+i*2.75,y+17,24),P(x+4+i*2.75,y+1,24)],"#1f5c57",.7);
    return s+prism(x+26,y,5,4,18,20,["#7aa0b2","#3f6473","#567f91"]);
  }
  function scene(animated=false){
    const GR=K.grouper(parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.8)=>animated?M().flow(pts,kind,w):"",pipe=(pts,m,w=4.6)=>path3(pts,"#5f737d",w+1.6)+Q.pipe({pts,medium:m,w});
    const wall=["#dfe5e4","#8f9ea3","#b3c0c3"],HX=-196,HY=-96,HW=130,HD=58,HH=40;
    let s=defs+land();
    s+=g("5",Q.cavern({x:CAV.x,y:0,z0:CAV.z0,z1:CAV.z1,r:CAV.r,fill:.78,well:0}));
    s+=g("1",mill(-214,-136,96,42,12,animated)+mill(-128,-140,104,44,50,animated));
    s+=g("7",Q.transformer({x:172,y:-134,z:0,w:22,d:20,h:20,fins:{n:3,off:1.5,pitch:5.8,lift:3,len:5,t:2.6,h:13},conservator:{from:2,to:17,at:5,up:7,r:3.4},bushings:{x:14,y:[4,10,16],h:8,w:2.2,r:1.6,sw:.5}})+pylon(222,-124)+[-7,0,7].map(d=>path3([[186,-124+d*.7,28],[222+d*2,-124,42]],"#ba7540",1.3)).join(""));
    // csarnok: hátfal, padló, bal oldalfal; elöl nyitott, hogy a kötegek látsszanak
    s+=g("2",prism(HX,HY,0,HW,HD,4,["#cfd6d4","#8f9ea3","#a9b6b9"])+prism(HX,HY,4,HW,3,HH,wall)+prism(HX,HY,4,3,HD,HH,wall)+[0,1].map(r=>[0,1,2].map(i=>stack(HX+12+i*38,HY+9+r*25)).join("")).join(""));
    const ox=[[HX+18,HY+16,30],[HX+HW+8,HY+16,30],[HX+HW+8,HY+16,64]],hy=[[HX+18,HY+HD-6,33],[HX+HW+14,HY+HD-6,33],[HX+HW+14,-24,33],[-34,-24,33],[-34,-24,24]],wat=[[-214,-22,8],[HX+16,-22,8],[HX+16,HY+HD-8,8]];
    s+=g("3",pipe(ox,"air",3.6))+flow(ox,"air",1.6);
    s+=g("2",poly([P(HX,HY,HH+4),P(HX+HW,HY,HH+4),P(HX+HW,HY+16,HH+4),P(HX,HY+16,HH+4)],"#c9d3d3","#7a8d96",.8));
    s+=g("3",cyl("z",0,28,-214,-22,12,12,U(G.b))+bands("z",[9,19],-214,-22,12.3,"#5a91b2",1.4)+pipe(wat,"water",3.4))+flow(wat,"water",1.5);
    s+=g("2",pipe(hy,"gas",3.6))+flow(hy,"gas",1.7);
    // gázturbina és generátor
    const TY=-72,CZ=25,sh=(a,b)=>cyl("x",a,b,TY,CZ,2.4,2.4,U(G.w));
    s+=g("6",cyl("z",0,84,150,-112,8.5,7,U(G.b))+bands("z",[70,77],150,-112,7.6,"#7a8d96",2)+pipe([[142,TY,CZ],[150,TY,CZ],[150,-104,CZ]],"flue",9))+(animated?flow([[150,-104,CZ],[150,-112,CZ],[150,-112,92]],"air",1.8):"");
    s+=g("6",prism(40,TY-15,0,104,30,6,Q.C.skid)+Q.turbine({t0:40,t1:78,c1:TY,c2:CZ,r0:18,r1:10,cut:true,stages:[45,53,61,69]})+cyl("x",78,96,TY,CZ,13,13,U(G.r||G.m))+(animated?Q.flame(87,TY+14,17,.8):"")+Q.turbine({t0:96,t1:128,c1:TY,c2:CZ,r0:10,r1:18,cut:true,hot:true,stages:[101,109,117,124]})+cyl("x",128,140,TY,CZ,18,13,U(G.b)));
    s+=g("6",prism(-22,TY-15,0,52,30,6,Q.C.skid)+Q.generator({axis:"x",t0:-22,t1:22,c1:TY,c2:CZ,r:14,bands:[-14,-6,2,10],collars:[{len:4,r:8}],box:{t:12,u:-6,v:12,len:14,w:12,h:5}})+sh(26,40));
    const cab=[[0,TY+15,12],[0,-46,12],[0,-46,3],[166,-46,3],[166,-120,3],[172,-122,8]];
    s+=g("7",path3(cab,"#ba7540",2))+flow(cab,"energy",1.6)+flow([[186,-124,28],[222,-124,42]],"energy",1.5);
    // sűrítő, kútfej, vezetékek
    const inW=[[-14,Y,8],[CAV.x-5,Y,8]],well=[[CAV.x,-3,6],[CAV.x,-3,CAV.z1+4]],out=[[CAV.x+5,Y,8],[87,Y,8],[87,TY+18,8]];
    s+=g("4",prism(-58,-36,0,44,26,6,Q.C.skid)+cyl("x",-54,-32,-23,17,9,9,U(G.g))+cyl("x",-32,-27,-23,17,3,3,U(G.w))+cyl("x",-27,-17,-23,17,11,11,U(G.b))+pipe([[-22,-12,14],[-14,Y,14],[-14,Y,8]],"gas",3.4));
    s+=g("5",pipe(inW,"gas",4)+cyl("z",0,14,CAV.x,-6,5,5,U(G.m))+cyl("z",14,19,CAV.x,-6,2.4,2.4,U(G.h)))+flow(inW,"gas",1.7)+flow(well,"gas",2);
    s+=g("6",pipe(out,"gas",4))+flow(out,"gas",1.7);
    for(const a of [["1",-128,-140,122],["2",-118,-60,42],["3",-214,-22,40],["4",-38,-23,38],["5",CAV.x,0,-132],["6",112,TY,54],["7",186,-124,46]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-h2",title:["Hidrogénlánc sókavernával","Hydrogen chain with a salt cavern"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"5",onSelect:options.onSelect,
      note:["Elvi, nem méretarányos metszet: a kaverna a valóságban jóval mélyebben van és sokkal nagyobb. Európában ilyen teljes lánc nagyban még nem működik. Nem konkrét telep, nem üzemi mérés.","Conceptual section, not to scale: in reality the cavern is much deeper and far larger. No complete chain of this size works in Europe yet. Not a specific site and not operational measurement."]});
  }
  root.GFIsoH2={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoH2;
})(typeof window!=="undefined"?window:globalThis);

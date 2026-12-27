/* EuroPhase – fázistoló transzformátor térhatású rajza (E28h): soros és gerjesztő egység, fokozatkapcsoló, összekötő kábelek, hűtők, be- és kimenő vezeték.
   Szemléltető geometria a közös készletből (gfiso-kit); nem egy konkrét állomás, nincs benne üzemi adat. Magyar és angol.
   Conceptual view of a phase-shifting transformer; no telemetry, no station data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,poly,line,path3,prism,cyl,ring,G,U,defs,mark,boxOf,mountScene}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const Q=root.GFIsoKit||(typeof require!=="undefined"?require("./gfiso-kit.js"):null);
  const parts=[
    ["1","Soros egység","Series unit","Magában a távvezetékben ül: a teljes teljesítmény átmegy rajta. Itt adódik a hullámhoz az a szelet, amelytől elfordul.","It sits in the power line itself: all of the power passes through it. This is where the slice that turns the wave is added."],
    ["2","Gerjesztő egység","Exciting unit","A hálózat feszültségéből készíti el a hozzáadandó szeletet, mindig a másik két fázisból. Kábelen adja át a soros egységnek.","It makes the slice to be added from the grid voltage, always from the other two phases. It passes it to the series unit through cables."],
    ["3","Fokozatkapcsoló","Tap changer","A tekercs kivezetései között lépked, kikapcsolás nélkül. Ez állítja be, mennyit és melyik irányba forduljon a hullám.","It steps between the taps of the winding without switching off. This sets how much and in which direction the wave turns."],
    ["4","Összekötő kábelek","Connecting cables","A két tartály között futnak, zárt csatornában. A gerjesztő egység szelete ezeken jut a soros egységbe.","They run between the two tanks in a closed duct. The slice made by the exciting unit reaches the series unit through them."],
    ["5","Hűtés","Cooling","A tekercsek olajban állnak. A meleg olaj a bordákon áramlik végig, amelyeket nagy terhelésnél ventilátorok is fújnak.","The windings stand in oil. The warm oil flows through the fins, which are also blown by fans at high load."],
    ["6","Be- és kimenő vezeték","Incoming and outgoing line","Ugyanaz a távvezeték a készülék előtt és után. A feszültség nagysága közel azonos, csak a hullám jár később vagy előbb.","The same power line before and after the device. The size of the voltage is nearly the same, only the wave runs later or earlier."]
  ];
  const X0=-240,X1=240,D=176,ZB=-10;
  function viewBox(){return boxOf([P(X0,-D,92),P(X1,-D,66),P(X1,0,ZB),P(X0,0,ZB),P(0,-D,104)],4);}
  const portal=x=>[-164,-100].map(y=>line([P(x-5,y,0),P(x,y,72)],"#5f737d",2.2)+line([P(x+5,y,0),P(x,y,72)],"#5f737d",2.2)+line([P(x-3,y,30),P(x+2,y,48)],"#5f737d",1.2)).join("")+line([P(x,-168,72),P(x,-96,72)],"#5f737d",3)+[-152,-132,-112].map(y=>line([P(x,y,72),P(x,y,65)],"#d9e2e6",2.8)).join("");
  const bushing=(x,y,z,h)=>line([P(x,y,z),P(x,y,z+h)],"#8a5a3a",3.6)+[.25,.5,.75].map(t=>poly(ring("z",z+h*t,x,y,2.6),"#a8714a","#6d452a",.4)).join("")+poly(ring("z",z+h,x,y,2),"#d9e2e6","#5f737d",.5);
  const coil=(x,y,z,r,h)=>cyl("z",z,z+h,x,y,r,r,"#b87a4c")+[.2,.4,.6,.8].map(t=>poly(ring("z",z+h*t,x,y,r+.2),"none","#7d4d2b",.6)).join("")+poly(ring("z",z+h,x,y,r),"#d79b6c","#7d4d2b",.6)+poly(ring("z",z+h+.1,x,y,r*.45),"#6f8791","#40525b",.5);
  // nyitott tartály: alj, hátfal és bal oldalfal áll, elöl belátni a tekercsekre; fedele hátul keskeny sáv, azon ülnek az átvezetők
  function tank(x,y,w,d,h){const c=["#dfe6e2","#8fa0a4","#b4c1c3"];return prism(x,y,0,w,d,5,["#cfd6d4","#77888e","#94a3a8"])+prism(x,y,5,w,3,h,c)+prism(x,y,5,3,d,h,c)+prism(x,y,5+h,w,20,3,["#e6ece9","#8fa0a4","#b4c1c3"]);}
  function front(x,y,w,d){return prism(x,y+d-3,5,w,3,9,["#dfe6e2","#8fa0a4","#b4c1c3"])+prism(x+w-3,y,5,3,d,9,["#dfe6e2","#8fa0a4","#b4c1c3"]);}
  const fins=(x,y,n,h)=>{let s="";for(let i=0;i<n;i++)s+=prism(x,y+i*7,8,16,3,h,Q.C.fin);return s;};
  function scene(animated=false){
    const GR=K.grouper(parts),g=(id,s)=>GR.group(id,s),flow=(pts,kind,w=1.6)=>animated?M().flow(pts,kind,w):"";
    let s=defs+prism(X0,-D,ZB,X1-X0,D,-ZB,["#c9cfc6","#8b957f","#9aa48e"]);
    const Y=[-152,-132,-112],SX=40,SY=-118,SW=150,SD=76,SH=50,EX=-176,EY=-118,EW=124,ED=70,EH=42;
    // vezeték: bejön balról, a soros egység első átvezetőjén le, a másodikon föl, tovább jobbra
    s+=g("6",portal(-222)+portal(222)+Y.map((y,i)=>path3([[-222,y,65],[SX+44-i*14,y,65]],"#ba7540",1.7)+path3([[SX+134-i*14,y,65],[222,y,65]],"#ba7540",1.7)).join(""))+flow([[-222,-112,65],[SX+16,-112,65]],"energy",1.5)+flow([[SX+106,-112,65],[222,-112,65]],"energy",1.5);
    // gerjesztő egység
    s+=g("5",fins(EX-20,EY+8,8,30))+g("2",tank(EX,EY,EW,ED,EH)+[0,1,2].map(i=>coil(EX+22+i*27,EY+38,6,11,30)).join(""));
    s+=g("3",prism(EX+94,EY+26,5,20,22,6,Q.C.skid)+cyl("z",11,44,EX+104,EY+37,8,8,U(G.g))+[18,24,30,36].map(z=>poly(ring("z",z,EX+104,EY+37,8.3),"none","#c98a4b",1.4)).join("")+cyl("z",44,54,EX+104,EY+37,10,10,U(G.b))+poly(ring("z",54,EX+104,EY+37,10),"#dfe9ee","#40525b",.7));
    s+=g("2",front(EX,EY,EW,ED)+[18,46,74].map((x,i)=>bushing(EX+x,EY+10,EH+8,15)+path3([[EX+x,EY+10,EH+23],[EX+x,Y[2-i],65]],"#ba7540",1.3)).join(""));
    // kábelcsatorna a két tartály között
    const cab=[[EX+EW,-70,16],[SX,-70,16]];
    s+=g("4",prism(EX+EW,-82,0,SX-EX-EW,24,10,["#cfd6d4","#77888e","#94a3a8"])+[-77,-70,-63].map(y=>path3([[EX+EW-6,y,14],[SX+6,y,14]],"#c18a56",3)).join(""))+flow(cab,"energy",1.6);
    // soros egység
    s+=g("1",tank(SX,SY,SW,SD,SH)+[0,1,2].map(i=>coil(SX+30+i*42,SY+42,6,16,38)).join("")+front(SX,SY,SW,SD)+[30,120].map(x=>[0,1,2].map(i=>bushing(SX+x-14+i*14,SY+10,SH+8,12)+path3([[SX+x-14+i*14,SY+10,SH+20],[SX+x-14+i*14,Y[2-i],65]],"#ba7540",1.3)).join("")).join(""));
    s+=flow([[SX+44,Y[0],65],[SX+44,SY+10,SH+20]],"energy",1.4)+flow([[SX+134,SY+10,SH+20],[SX+134,Y[0],65]],"energy",1.4);
    s+=g("5",fins(SX+SW+4,SY+8,9,36)+[0,1].map(i=>prism(SX+SW+22,SY+12+i*30,8,3,24,24,Q.C.box)).join("")+cyl("x",EX+20,EX+92,EY+4,EH+20,5,5,U(G.m))+cyl("x",SX+50,SX+100,SY+4,SH+20,6,6,U(G.m))+
      prism(EX+10,-26,0,44,18,14,Q.C.box)+M().fan(P(EX+22,-17,14.3),7)+M().fan(P(EX+42,-17,14.3),7)+path3([[EX+30,EY+ED,8],[EX+30,-26,8]],"#5a91b2",3)+prism(SX+60,-26,0,44,18,14,Q.C.box)+M().fan(P(SX+72,-17,14.3),7)+M().fan(P(SX+92,-17,14.3),7)+path3([[SX+80,SY+SD,8],[SX+80,-26,8]],"#5a91b2",3));
    for(const a of [["1",SX+72,SY+42,64],["2",EX+48,EY+38,56],["3",EX+104,EY+37,72],["4",-6,-70,28],["5",SX+82,-17,30],["6",-120,-152,80]])s+=mark(...a);
    return s;
  }
  function mount(host,options={}){
    mountScene(host,{fitMobile:!!options.animated,cls:"gfiso-pst",title:["Fázistoló transzformátor","Phase-shifting transformer"],parts,scene:()=>scene(!!options.animated),viewBox,narrowMin:480,minWidth:640,defaultId:options.defaultId||"1",onSelect:options.onSelect,
      note:["Szemléltető rajz, nem méretarányos; a tartályok elölről nyitva látszanak. Nem konkrét állomás, nem üzemi mérés és nem kapcsolási utasítás.","Illustrative drawing, not to scale; the tanks are shown open at the front. Not a specific station, not operational measurement and not a switching instruction."]});
  }
  root.GFIsoPst={mount,scene,parts,viewBox};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoPst;
})(typeof window!=="undefined"?window:globalThis);

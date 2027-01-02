/* Közös géprajz-készlet a térhatású erőműrajzokhoz (E08): turbina, járókerék, generátor, szivattyú, kazán, medence, kaverna,
   transzformátor, cső és részecskeáramlás. Minden elem egy SVG-részletet ad vissza a gfiso-core vetítésében.
   Szabályok: szemléltető geometria, nem egy konkrét gép adata. A mozgás jelent valamit: a részecskék sűrűsége a mennyiséggel
   arányos, az iránya az áramlás iránya, a sebessége állandó. Hiányzó érték (null) nem nulla: külön rajza van.
   Shared machine kit for the axonometric plant views; illustrative geometry, no plant data. */
(function(root){
  "use strict";
  const K=root.GFIsoCore||(typeof require!=="undefined"?require("./gfiso-core.js"):null);
  const {P,xy,poly,line,path3,prism,ring,cyl,bands,G,U}=K;
  const M=()=>root.GFIsoMotion||(typeof require!=="undefined"?require("./gfiso-motion.js"):null);
  const C={
    tank:["#b4c6cc","#617c85","#819ba2"],fin:["#a2b6bc","#536d77","#779098"],box:["#cbd7dc","#6c808a","#8a9ca4"],
    water:["#a9d0e2","#5f93ae","#7aa9c1"],earth:["#b8aa8c","#7a6f58","#978b72"],grass:["#c6d2ba","#7f8d72","#98a68a"],
    rock:["#a9a79b","#77766c","#8d8b80"],salt:["#dcd9d0","#a7a59d","#bdbab1"],casing:["#c9d6db","#5f7884","#86a0ab"],
    duct:["#d3dde1","#7a8d96","#9bacb3"],skid:["#a2b3b8","#687b82","#83979e"]
  };
  // Közegek: a cső színe és az áramlás jele (a gfiso-motion palettája szerint), valamint a részecske színe.
  const MEDIA={
    steam:{pipe:"#c4694a",kind:"steam",dot:"#fff2d6"},hot:{pipe:"#c4694a",kind:"primaryHot",dot:"#fff1bb"},cold:{pipe:"#4f86a0",kind:"primaryCold",dot:"#b6f1ff"},
    water:{pipe:"#4f86a0",kind:"water",dot:"#e1fbff"},gas:{pipe:"#c9a23a",kind:"gas",dot:"#ffe9a8"},air:{pipe:"#6f93a3",kind:"air",dot:"#dff1f7"},
    flue:{pipe:"#8d7f78",kind:"flue",dot:"#f0d9c4"},heat:{pipe:"#b8563c",kind:"heat",dot:"#ffd0b0"},hydrogen:{pipe:"#5f9a84",kind:"hydrogen",dot:"#d6fff0"},
    ac:{pipe:"#ba7540",kind:"energy",dot:"#ffe1a0"},dc:{pipe:"#a8843a",kind:"dc",dot:"#ffe2a0"},bus:{pipe:"#566a74",kind:"energy",dot:"#ffe1a0"}
  };
  const medium=id=>{const m=MEDIA[id];if(!m)throw new Error("unknown medium "+id);return m;};
  const unit=v=>v==null||v===""||!Number.isFinite(Number(v))?null:Math.max(0,Math.min(1,Number(v)));
  const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
  const mix=(a,b,t)=>{const p=hex(a),q=hex(b);return "#"+p.map((v,i)=>Math.round(v+(q[i]-v)*t).toString(16).padStart(2,"0")).join("");};
  // ---- geometria: tetszőleges alaprajzú hasáb és domború vágás
  // A néző felé mutató irány a vetítésből: (0,82; 0,96; 0,77). Függőleges lap akkor látszik, ha a kifelé mutató normálisa erre néz.
  const VX=.82,VY=.96;
  function extrude(outline,z0,z1,c=C.casing,o={}){
    let area=0;
    outline.forEach((a,i)=>{const b=outline[(i+1)%outline.length];area+=a[0]*b[1]-b[0]*a[1];});
    const pts=area<0?outline.slice().reverse():outline,faces=[];
    pts.forEach((a,i)=>{
      const b=pts[(i+1)%pts.length],nx=b[1]-a[1],ny=a[0]-b[0],len=Math.hypot(nx,ny);
      if(len<1e-6||nx*VX+ny*VY<=1e-6)return;
      const px=Math.max(0,nx),py=Math.max(0,ny),fill=mix(c[1],c[2],px/(px+py));
      faces.push([(a[0]+b[0])*VX+(a[1]+b[1])*VY,poly([P(a[0],a[1],z0),P(b[0],b[1],z0),P(b[0],b[1],z1),P(a[0],a[1],z1)],fill,o.smooth?fill:"#52656f",o.smooth?.5:.8)]);
    });
    faces.sort((a,b)=>a[0]-b[0]);
    return faces.map(f=>f[1]).join("")+poly(pts.map(p=>P(p[0],p[1],z1)),c[0]);
  }
  // Sutherland–Hodgman: egy rajzsík-beli sokszög levágása egy domború kerettel (gödör pereme, kaverna metszete).
  function clip(pts,frame){
    let area=0;frame.forEach((a,i)=>{const b=frame[(i+1)%frame.length];area+=a[0]*b[1]-b[0]*a[1];});
    const f=area<0?frame.slice().reverse():frame;
    let out=pts;
    f.forEach((a,i)=>{
      const b=f[(i+1)%f.length],side=p=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]),src=out;out=[];
      src.forEach((p,j)=>{
        const q=src[(j+1)%src.length],sp=side(p),sq=side(q);
        if(sp>=0)out.push(p);
        if((sp>=0)!==(sq>=0)){const t=sp/(sp-sq);out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
      });
    });
    return out;
  }
  const clipped=(pts,frame,fill,stroke="none",sw=0)=>{const c=clip(pts,frame);return c.length>2?poly(c,fill,stroke,sw):"";};
  const inside=(p,frame)=>{let s=0;return frame.every((a,i)=>{const b=frame[(i+1)%frame.length],k=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);if(!s)s=Math.sign(k);return k*s>=0;});};
  // ---- turbina: zárt ház, vagy fölnyitva a forgó lapátsorokkal
  function turbine(o){
    const axis=o.axis||"x",r1=o.r1==null?o.r0:o.r1;
    if(!o.cut)return cyl(axis,o.t0,o.t1,o.c1,o.c2,o.r0,r1,U(G[o.fill||"m"]))+bands(axis,o.bands||[],o.c1,o.c2,Math.max(o.r0,r1)+(o.grow==null?.3:o.grow),o.bandCol);
    if(axis!=="x")throw new Error("a fölnyitott turbina tengelye x irányú");
    const stages=o.stages||[0,1,2,3].map(i=>o.t0+(o.t1-o.t0)*(.1+.27*i));
    if(r1===o.r0)return M().cutRotorX(o.t0,o.t1,o.c1,o.c2,o.r0,stages);
    // táguló ház: a hátsó félhéj marad, előtte a növekvő tárcsák
    const a0=Math.atan2(.797,1)+Math.PI/2,rim=(x,r)=>Array.from({length:25},(_,i)=>{const a=a0+i*Math.PI/24;return P(x,o.c1+(r+1.5)*Math.cos(a),o.c2+(r+1.5)*Math.sin(a));});
    const a=rim(o.t0,o.r0),b=rim(o.t1,r1);let s="";
    for(let i=0;i<24;i++)s+=poly([a[i],a[i+1],b[i+1],b[i]],mix("#c3d0d3","#80959e",i/23),"none",0);
    s+=line(a,"#5e7580",.8)+line(b,"#5e7580",.8)+line([a[0],b[0]],"#52676e",1)+line([a[24],b[24]],"#52676e",1);
    const shaft=Math.max(2,Math.min(o.r0,r1)*.22);s+=cyl("x",o.t0,o.t1,o.c1,o.c2,shaft,shaft,U(G.m));
    for(const x of stages){const r=o.r0+(r1-o.r0)*(x-o.t0)/(o.t1-o.t0);s+=cyl("x",x-.9,x,o.c1,o.c2,r*.9,r,U(G[o.hot?"h":"b"]))+M().disc("x",P(x+.1,o.c1,o.c2),r);}
    return s;
  }
  // ---- járókerekek: Kaplan és Francis felülről, Pelton és szivattyú-járókerék oldalról; dir=-1 fordított forgás
  function vanes(r,n,sweep,hub,c){
    let s="";
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,at=(k,d)=>M().round(r*(.95-(.95-hub)*k),a+sweep*k+d),k=[0,.25,.5,.75,1];
      s+=poly(k.map(v=>at(v,0)).concat(k.slice().reverse().map(v=>at(v,.16+.16*v))),c[i%c.length],"#405864",.4);
    }
    return s;
  }
  function runner(o){
    const m=M(),r=o.r,rev=o.dir===-1,at=o.at,axis=o.axis||"z";let s;
    if(o.kind==="kaplan"){
      const k=r/18;s=poly(m.circle(18*k),"#789aa9","#46565f",.7);
      for(let i=0;i<4;i++){const a=i*Math.PI/2;s+=poly([m.round(4*k,a-.1),m.round(15*k,a-.32),m.round(17*k,a+.15),m.round(6*k,a+.45)],"#d2e1e6","#46565f",.6);}
      s+=poly(m.circle(5*k),"#aebfc6","#46565f",.7);
    }else if(o.kind==="francis")s=poly(m.circle(r),"#54727f","#36505b",.8)+vanes(r,o.n||11,.85,.4,["#cfdfe5","#a9c1cb"])+poly(m.circle(r*.4),"#3f5a66","#36505b",.5)+poly(m.circle(r*.2),"#dfe8e9","#617782",.6);
    else if(o.kind==="impeller")s=poly(m.circle(r),"#6b8894","#36505b",.8)+vanes(r,o.n||7,-1.05,.38,["#d6e3e8","#b3c8d1"])+poly(m.circle(r*.36),"#2f4650","#36505b",.6)+poly(m.circle(r*.13),"#dfe8e9","#617782",.5);
    else if(o.kind==="pelton"){
      const n=o.n||18;s="";
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,q=(u,v)=>{const x=r*.86+u*r*.15,y=v*r*.115;return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];};
        s+=poly(Array.from({length:12},(_,j)=>q(Math.cos(j*Math.PI/6),Math.sin(j*Math.PI/6))),i%2?"#dbe6ea":"#bccfd7","#405864",.5)+line([q(-.8,0),q(.8,0)],"#5e7882",.6);
      }
      s+=poly(m.circle(r*.72),"#8ba3ae","#405864",.8)+poly(m.circle(r*.56),"#a9bcc4","#5e7882",.5)+poly(m.circle(r*.17),"#dfe8e9","#617782",.6);
    }else throw new Error("ismeretlen járókerék: "+o.kind);
    return m.rotor(axis,P(...at),"shaft",s,rev);
  }
  // ---- generátor: állórész, bordák, gallérok (gerjesztő, csapágy), kapocsszekrény; open: látható forgórész a véglapon
  function generator(o){
    const axis=o.axis||"x",r=o.r;let t=o.t1;
    let s=cyl(axis,o.t0,o.t1,o.c1,o.c2,r,r,U(G.g))+bands(axis,o.bands||[],o.c1,o.c2,r+.4);
    if(o.open){
      const c=axis==="x"?P(t+.2,o.c1,o.c2):axis==="z"?P(o.c1,o.c2,t+.2):P(o.c1,t+.2,o.c2);
      s+=poly(ring(axis,t+.1,o.c1,o.c2,r*.86),"#b87a4c","#774730",.7)+poly(ring(axis,t+.15,o.c1,o.c2,r*.66),"#33454e","#263d4c",.6)+poles(axis,c,r*.62,o.poles||6,o.dir===-1);
    }
    for(const g of o.collars||[]){
      s+=cyl(axis,t,t+g.len,o.c1,o.c2,g.r,g.r,U(G[g.fill||"m"]));
      if(g.bands)s+=bands(axis,g.bands,o.c1,o.c2,g.r+.4,g.bandCol);
      t+=g.len;
    }
    if(o.box){const b=o.box;s+=prism(o.t0+b.t,o.c1+b.u,o.c2+b.v,b.len,b.w,b.h,C.box);}
    return s;
  }
  function poles(axis,center,r,n,rev){
    const m=M();let s=poly(m.circle(r*.72),"#8fa6b0","#405864",.6);
    for(let i=0;i<n;i++){const a=i*2*Math.PI/n,w=Math.PI/n*.62;s+=poly([m.round(r*.6,a-w*.7),m.round(r*.98,a-w),m.round(r,a),m.round(r*.98,a+w),m.round(r*.6,a+w*.7)],i%2?"#c9906a":"#dfe8e9","#405864",.5);}
    return m.rotor(axis,center,"shaft",s+poly(m.circle(r*.26),"#dfe8e9","#617782",.6),rev);
  }
  // ---- szivattyú. form: "side" vízszintes tengelyű, a néző felé nyitott; "volute" álló tengelyű csigaház (szivattyú-turbina is); "can" kis álló gép
  function voluteOutline(x,y,r,o={}){
    const rot=o.rot||0,mir=o.mirror?-1:1,len=o.outlet==null?r*1.5:o.outlet,pts=[];
    for(let i=0;i<=40;i++){const a=i/40*2*Math.PI,R=r*(1.2+.46*i/40);pts.push([R*Math.cos(a),R*Math.sin(a)]);}
    pts.push([r*1.66,len],[r*1.2,len]);
    return pts.map(([u,v])=>{v*=mir;return [x+u*Math.cos(rot)-v*Math.sin(rot),y+u*Math.sin(rot)+v*Math.cos(rot)];});
  }
  function pump(o){
    const {x,y,z,r}=o;
    if(o.form==="can")return cyl("z",z,z+o.h,x,y,r,r,U(G.m))+cyl("z",z+o.h,z+o.h+o.mh,x,y,o.mr,o.mr,U(G.g));
    if(o.form==="volute"){
      const h=o.h||r*.8;let s="";
      if(o.suction)s+=cyl("z",z-o.suction,z,x,y,r*.72,r*.62,U(G.b));
      s+=extrude(voluteOutline(x,y,r,o),z,z+h,o.c||C.casing,{smooth:true});
      // vezetőkerék és járókerék a fölnyitott fedélben
      s+=poly(ring("z",z+h+.1,x,y,r*1.1),"#33505c","#36505b",.8);
      for(let i=0;i<16;i++){const a=i*Math.PI/8,p=(R,d)=>P(x+R*Math.cos(a+d),y+R*Math.sin(a+d),z+h+.2);s+=line([p(r*1.09,0),p(r*.99,.16)],"#c3d3d9",1.3);}
      return s+runner({kind:o.runner||"francis",at:[x,y,z+h+.3],r:r*.95,dir:o.dir});
    }
    // vízszintes tengely: villamos motor, tengelykapcsoló, csigaház fölfelé menő nyomócsonkkal
    let s=prism(x-r*3.1,y-r*.95,z-r*1.35,r*3.5,r*1.9,r*.3,C.skid);
    s+=prism(x-r*2.8,y-r*.55,z-r*1.05,r*1.5,r*1.1,r*.45,C.box)+cyl("x",x-r*3,x-r*1.1,y,z,r*.72,r*.72,U(G.g))+bands("x",[-2.8,-2.55,-2.3,-2.05,-1.8,-1.55,-1.3].map(k=>x+k*r),y,z,r*.74)
      +prism(x-r*2.3,y-r*.25,z+r*.66,r*.55,r*.5,r*.3,C.box)+cyl("x",x-r*1.1,x-r*.95,y,z,r*.5,r*.5,U(G.m))+cyl("x",x-r*.95,x-r*.35,y,z,r*.2,r*.2,U(G.w));
    s+=prism(x-r*.25,y-r*.6,z-r*1.05,r*.5,r*1.2,r*.4,C.skid)+cyl("z",z+r*.2,z+r*1.75,x,y+r*.86,r*.36,r*.36,U(G.b))+cyl("z",z+r*1.75,z+r*1.9,x,y+r*.86,r*.52,r*.52,U(G.m));
    s+=cyl("x",x-r*.35,x+r*.35,y,z,r*1.22,r*1.22,U(G.b))+poly(ring("x",x+r*.36,y,z,r*1.02),"#33505c","#36505b",.8);
    return s+runner({kind:"impeller",axis:"x",at:[x+r*.37,y,z],r:r*.96,dir:o.dir});
  }
  // ---- kazán: fölnyitott tűztér csőfalakkal, égőkkel, túlhevítővel, dobbal; a második huzam x-től balra áll (pass: a szélessége, 0: nincs);
  // load: 0–1 a láng mérete, 0: nem ég
  function flame(x,y,z,s){
    const [a,b]=P(x,y,z),f=(k,c)=>'<path d="M'+[a-3.4*s*k,b].map(v=>v.toFixed(1)).join(" ")+' C'+[a-6.2*s*k,b-7*s*k,a-1.4*s*k,b-10*s*k,a+.6*s*k,b-17*s*k].map(v=>v.toFixed(1)).join(" ")+' C'+[a+2.2*s*k,b-11*s*k,a+6*s*k,b-7*s*k,a+3.4*s*k,b].map(v=>v.toFixed(1)).join(" ")+' Z" fill="'+c+'"/>';
    return '<g class="gfiso-flame" pointer-events="none">'+f(1,"#d9662c")+f(.68,"#f2a33c")+f(.36,"#ffe69a")+'</g>';
  }
  function boiler(o){
    const {x,y,z=0,w,d,h}=o,b={x0:x,x1:x+w,y0:y,y1:y+d,z,h},load=unit(o.load==null?.8:o.load),t=o.t||3,pw=o.pass==null?w*.46:o.pass,ph=h*.88;let s="";
    // második huzam a tűztér bal oldalán, hogy a láng szabadon látszódjon; az ablakban túlhevítő- és tápvíz-előmelegítő csőköteg
    if(pw){
      const px=x-t-7-pw,win=(z0,z1,c)=>{let q=poly([P(px+3,y+d+.1,z0),P(px+pw-3,y+d+.1,z0),P(px+pw-3,y+d+.1,z1),P(px+3,y+d+.1,z1)],"#e4e9ea","#5b6f79",.7);for(let k=z0+2.5;k<z1-1;k+=3.4)q+=line([P(px+4,y+d+.2,k),P(px+pw-4,y+d+.2,k)],c,1.6);return q;};
      s+=prism(px,y,z,pw,d,ph,C.duct)+win(z+h*.52,z+h*.78,"#c98a5c")+win(z+h*.14,z+h*.42,"#5f95aa")+prism(px+pw-1,y+d*.08,z+h*.68,9,d*.84,h*.2,C.duct);
    }
    s+=K.shell(b,{walls:["#c9b9a4","#8f7d6b","#a89480"],floor:["#8c7e70","#5f5348","#75685b"],t});
    const n=Math.round(w/4.5),m=Math.round(d/4.5);
    for(let i=1;i<n;i++)s+=line([P(x+i*w/n,y,z+1),P(x+i*w/n,y,z+h-1)],i%2?"#c9835a":"#b3714c",1.1);
    for(let i=1;i<m;i++)s+=line([P(x,y+i*d/m,z+1),P(x,y+i*d/m,z+h-1)],i%2?"#d6946a":"#bf7e58",1.1);
    // égők a hátsó falon, két szinten
    for(const k of [.18,.36])for(const u of [.26,.5,.74])s+=cyl("y",y-1,y+4,x+w*u,z+h*k,2.6,2.6,U(G.m));
    if(load){
      const [cx,cy]=P(x+w*.5,y+d*.5,z+h*.3);
      for(const [k,q] of [[1,.12],[.66,.16]])s+='<ellipse class="gfiso-glow" cx="'+cx.toFixed(1)+'" cy="'+cy.toFixed(1)+'" rx="'+(w*.74*k).toFixed(1)+'" ry="'+(h*(.18+.2*load)*k).toFixed(1)+'" fill="#ff9c3a" opacity="'+q+'" pointer-events="none"/>';
      for(const [u,v,k,q] of [[.24,.26,.2,1.1],[.52,.24,.19,1.35],[.8,.26,.2,1.1],[.3,.6,.1,1.45],[.7,.58,.1,1.5],[.5,.74,.05,1.7]])s+=flame(x+w*u,y+d*v,z+h*k,q*(.5+.85*load)*h/90);
    }
    // függő túlhevítő-lapok
    for(let i=0;i<5;i++){
      const u=x+w*(.18+.16*i),z1=z+h-1,z0=z+h*.7;
      for(let j=0;j<3;j++){const v=y+d*(.12+.1*j),e=y+d*(.88-.1*j);s+=line([P(u,v,z1),P(u,v,z0+j*3),P(u,e,z0+j*3),P(u,e,z1)],["#c4694a","#d98a63","#e8a986"][j],1.5);}
    }
    s+=K.frame(b,{t:Math.max(2,t*.8),n:2,open:true,steel:["#a7b8c0","#5f737d","#7d909a"]});
    // kazándob a tetőn
    return s+cyl("x",x+w*.04,x+w*.96,y+d*.42,z+h+h*.09,h*.075,h*.075,U(G.m))+bands("x",[.2,.5,.8].map(k=>x+w*k),y+d*.42,z+h+h*.09,h*.077);
  }
  // ---- víz és medence. A medence a fölső peremen át látszik; level: 0–1 vízállás, null: nincs adat (vonalkázott fenék)
  const water=o=>prism(o.x,o.y,o.z,o.w,o.d,o.h,o.c||C.water);
  function basin(o){
    const {x,y,z,w,d,h}=o,berm=o.berm==null?Math.min(w,d)*.09:o.berm,dep=o.depth||h*.62,run=o.run==null?dep*.7:o.run,top=z+h,level=unit(o.level);
    const rect=(k,zz)=>[[x+berm+run*k,y+berm+run*k],[x+w-berm-run*k,y+berm+run*k],[x+w-berm-run*k,y+d-berm-run*k],[x+berm+run*k,y+d-berm-run*k]].map(p=>P(p[0],p[1],zz));
    const rim=rect(0,top),bed=rect(1,top-dep);
    let s=prism(x,y,z,w,d,h,[(o.c||C.grass)[0],C.earth[1],C.earth[2]])+poly(rim,"#6f7f86","#52656f",.8);
    s+=clipped([rim[0],rim[1],bed[1],bed[0]],rim,"#9aa8ab","#6b7c84",.6)+clipped([rim[0],rim[3],bed[3],bed[0]],rim,"#b4bfc0","#6b7c84",.6)+clipped(bed,rim,"#7f8e93","#6b7c84",.6);
    if(level==null){
      const e=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      s+='<g class="gfiso-nodata">';
      for(let i=1;i<9;i++)s+=clipped([e(bed[0],bed[1],(i-.12)/9),e(bed[0],bed[1],(i+.12)/9),e(bed[3],bed[2],(i-.9)/9),e(bed[3],bed[2],(i-1.14)/9)],rim,"#dfe8e9");
      s+='</g>';
    }else if(level>0){
      const k=1-level*.93,surf=rect(k,top-dep*k);
      s+=clipped(surf,rim,"#8fc3da","#d9f0f8",1);
      for(const q of [.3,.55,.8]){const e=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],a=e(surf[0],surf[1],q-.12),b=e(surf[0],surf[1],q+.1),v=e(surf[0],surf[3],q),dx=v[0]-surf[0][0],dy=v[1]-surf[0][1];const l=[[a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy]];if(l.every(p=>inside(p,rim)))s+=line(l,"#d9f0f8",1.1);}
    }
    return s+line(rim.concat([rim[0]]),"#52656f",.9);
  }
  // ---- rétegzett földtömb és kaverna a homlokmetszetben (az y = legnagyobb lapon)
  function ground(o){
    let s="",z=o.z;
    for(const [t,c] of o.layers){s+=prism(o.x,o.y,z,o.w,o.d,t,Array.isArray(c)?c:C[c]);z+=t;}
    return s;
  }
  function cavern(o){
    const at=(u,z,v=0)=>P(o.x+u,o.y-v,z);
    if(o.shape==="hall"){
      // boltíves gépterem: a homloksíkon át látszik a padló, a hátsó és a bal oldali fal
      const {w,h,d,z}=o,prof=v=>{const p=[at(0,z,v),at(w,z,v),at(w,z+h*.62,v)];for(let i=1;i<14;i++){const a=i*Math.PI/14;p.push(at(w/2+w/2*Math.cos(a),z+h*.62+h*.38*Math.sin(a),v));}return p.concat([at(0,z+h*.62,v)]);};
      const f=prof(0);
      return poly(f,"#8f9ca1","#46565f",1)+clipped(prof(d),f,"#b9c4c6","#6b7c84",.7)+clipped([at(0,z),at(0,z,d),at(0,z+h*.62,d),at(0,z+h*.62)],f,"#a5b2b6","#6b7c84",.6)+clipped([at(0,z),at(w,z),at(w,z,d),at(0,z,d)],f,"#cfd6d4","#6b7c84",.7)+line(f.concat([f[0]]),"#46565f",1.2);
    }
    // sókaverna: domború körvonal; a pontok sűrűsége a nyomással arányos (gas), vagy folyadékszint (liquid)
    const {r,z0,z1}=o,fill=unit(o.fill),rad=t=>r*Math.pow(Math.max(0,1-Math.pow(Math.abs(2*t-1),2.6)),.5),H=z1-z0,n=22,lev=i=>(1-Math.cos(Math.PI*i/n))/2;
    const side=q=>Array.from({length:n+1},(_,i)=>at(q*rad(lev(i)),z0+H*lev(i)));
    const f=side(1).concat(side(-1).reverse());
    let s=poly(f,"#8597a0","#36444c",1.2);
    for(let i=1;i<n;i++){
      const t=lev(i),R=rad(t),arc=Array.from({length:17},(_,j)=>at(R*Math.cos(j*Math.PI/16),z0+H*t,R*Math.sin(j*Math.PI/16)));
      const up=lev(i+1),R2=rad(up),next=Array.from({length:17},(_,j)=>at(R2*Math.cos((16-j)*Math.PI/16),z0+H*up,R2*Math.sin((16-j)*Math.PI/16)));
      s+=clipped(arc.concat(next),f,mix("#5f727c","#93a5ad",.25+.6*Math.sin(Math.PI*t)));
    }
    if(fill==null)s+='<g class="gfiso-nodata">'+line(f.concat([f[0]]),"#dfe8e9",1.2,"3 4")+'</g>';
    else if(o.mode==="liquid"){
      if(fill>0){const zl=z0+H*(.04+.9*fill),R=rad((zl-z0)/H),body=f.filter((_,i)=>{const k=i<=n?i:2*n+1-i;return z0+H*lev(k)<zl;}),half=body.length/2;
        s+=poly(body.slice(0,half).concat([at(R,zl),at(-R,zl)],body.slice(half)),"#5f93ae","none",0)+clipped(Array.from({length:28},(_,j)=>at(R*Math.cos(j*Math.PI/14),zl,R*Math.sin(j*Math.PI/14))),f,"#a9d0e2","#d9f0f8",.7);}
    }else{
      const dots=Math.round(90*fill),hal=(i,b)=>{let q=0,k=1/b;while(i){q+=k*(i%b);i=Math.floor(i/b);k/=b;}return q;},c=medium(o.medium||"air").dot;
      let g="",made=0;
      for(let i=1;made<dots&&i<600;i++){const t=.05+.9*hal(i,2),u=2*hal(i,3)-1,R=rad(t)*.88;if(Math.abs(u)*r>R)continue;const p=at(u*r,z0+H*t);g+='<circle cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="1.5"/>';made++;}
      s+='<g class="gfiso-gas" data-dots="'+made+'" fill="'+c+'" pointer-events="none">'+g+'</g>';
    }
    if(o.well!=null){
      const a=at(0,z1-H*.012),b=at(0,o.well);
      s+=line([a,b],"#36444c",5.4)+line([a,b],"#c3d0d5",3)+prism(o.x-5,o.y-5,o.well,10,10,5,C.box)+cyl("z",o.well+5,o.well+13,o.x,o.y,2.6,2.6,U(G.m));
    }
    return s;
  }
  // ---- transzformátor: edény, radiátorok, konzervátor, átvezetők
  function transformer(o){
    const {x,y,z,w,d,h}=o,f=o.fins,c=o.conservator,b=o.bushings;
    let s=prism(x,y,z,w,d,h,C.tank);
    if(f)for(let i=0;i<f.n;i++)s+=prism(x+w,y+f.off+i*f.pitch,z+f.lift,f.len,f.t,f.h,C.fin);
    if(c)s+=cyl("y",y+c.from,y+c.to,x+c.at,z+h+c.up,c.r,c.r,U(G.m));
    if(b)for(const v of b.y){s+=line([P(x+b.x,y+v,z+h),P(x+b.x,y+v,z+h+b.h)],"#4b5f69",b.w)+poly(ring("z",z+h+b.h,x+b.x,y+v,b.r),"#c18a56","#7d5430",b.sw);}
    return s;
  }
  // ---- cső és áramlás
  // flow: látszik-e benne az irányjel és a mozgó szakasz (a gfiso-motion jele); reverse: a közeg a pontsor végétől az elejéig halad
  function pipe(o){
    const m=medium(o.medium);
    return path3(o.pts,o.col||m.pipe,o.w,o.dash)+(o.flow?M().flow(o.reverse?o.pts.slice().reverse():o.pts,o.kind||m.kind,o.flowW):"");
  }
  // Részecskeáramlás: a pontok sűrűsége arányos a mennyiséggel (rate: 0–1), a sebességük állandó. 0: üres pálya, null: szaggatott, „nincs adat”.
  const STEP=10,SPEED=26,FAR=100;
  const spacing=rate=>Math.min(FAR,STEP/rate);
  function stream(o){
    const m=medium(o.medium),rate=unit(o.rate),w=o.w||3.2;
    let p=o.points||o.pts.map(q=>P(...q));if(o.reverse)p=p.slice().reverse();
    const pts=p.map(xy).join(" "),base='fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none" aria-hidden="true"';
    if(rate==null)return '<polyline class="gfiso-lane gfiso-nodata" points="'+pts+'" stroke="#93a5ad" stroke-width="1.2" stroke-dasharray="2 5" '+base+'/>';
    const lane='<polyline class="gfiso-lane" points="'+pts+'" stroke="'+m.pipe+'" stroke-width="'+(w*1.9).toFixed(1)+'" '+base+'/>';
    if(!rate)return lane;
    const gap=spacing(rate);
    return lane+M().arrows(p,m.kind)+'<polyline class="gfiso-stream" data-iso-route="'+m.kind+'" points="'+pts+'" stroke="'+m.dot+'" stroke-width="'+w+'" stroke-dasharray="0 '+gap.toFixed(1)+'" style="--gap:'+gap.toFixed(1)+'px;--dur:'+(gap/SPEED).toFixed(2)+'s" '+base+'/>';
  }
  const names={turbine:["Turbina","Turbine"],runner:["Vízturbina-járókerék","Hydro runner"],generator:["Generátor","Generator"],pump:["Szivattyú","Pump"],boiler:["Kazán","Boiler"],
    basin:["Medence","Reservoir"],cavern:["Kaverna","Cavern"],transformer:["Transzformátor","Transformer"],pipe:["Cső","Pipe"],stream:["Részecskeáramlás","Particle flow"]};
  root.GFIsoKit={names,C,MEDIA,turbine,runner,generator,pump,boiler,water,basin,ground,cavern,transformer,pipe,stream,spacing,extrude,clip,flame,mix};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoKit;
})(typeof window!=="undefined"?window:globalThis);

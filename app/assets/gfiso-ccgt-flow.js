/* Generic single-shaft CCGT, functional flow view. Not a P&ID or operational diagram.
   Functional locations are schematic; arrows are directions, not live quantities. */
(function (root) {
  "use strict";
  const K = root.GFIsoCore || (typeof require !== "undefined" ? require("./gfiso-core.js") : null);
  const CCGT = root.GFIsoCCGT || (typeof require !== "undefined" ? require("./gfiso-ccgt.js") : null);
  const parts = CCGT.parts, group = K.grouper(parts), tr = K.tr;
  const colors = {
    gas: "#985329", fuel: "#597238", steam: "#A24B43", water: "#236E88",
    cooling: "#317E71", electric: "#70568D", shaft: "#455664"
  };
  const labels = {
    gas: ["Levegő / füstgáz", "Air / flue gas"], fuel: ["Földgáz", "Natural gas"],
    steam: ["Gőz", "Steam"], water: ["Kondenzátum / tápvíz", "Condensate / feedwater"],
    cooling: ["Hűtővíz", "Cooling water"], electric: ["Villamos energia", "Electricity"],
    shaft: ["Közös tengely", "Common shaft"]
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
  const text = (x,y,hu,en, opts={}) => '<text x="'+x+'" y="'+y+'" text-anchor="'+(opts.anchor || "middle")+'" font-size="'+(opts.size || 15)+'" font-weight="'+(opts.bold ? 650 : 450)+'" fill="'+(opts.color || "#263944")+'" pointer-events="none">'+esc(tr(hu,en))+'</text>';
  const rect = (x,y,w,h,fill="#E1E9EB") => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="7" fill="'+fill+'" stroke="#576B76" stroke-width="1.25"/>';
  const path = (key,id,d,arrow=true) => '<path data-flow="'+key+'" data-link="'+id+'" d="'+d+'" stroke="'+colors[key]+'" stroke-width="'+(key==="shaft"?2.7:2.6)+'" fill="none" stroke-linecap="round" stroke-linejoin="round"'+(key==="shaft"?' stroke-dasharray="7 5"':"")+(arrow?' marker-end="url(#ccflow-'+key+')"':"")+'/>';
  function title(x,y,hu,en) { return text(x,y,hu,en,{bold:true}); }
  function num(x,y,id) {
    return '<circle cx="'+x+'" cy="'+y+'" r="10.5" fill="#263D4C" stroke="#fff" stroke-width="1" pointer-events="none"/><text x="'+x+'" y="'+(y+4)+'" fill="#fff" text-anchor="middle" font-size="12" font-weight="700" pointer-events="none">'+id+'</text>';
  }
  function scene() {
    group.reset();
    let s = '<defs>'+Object.entries(colors).filter(([k])=>k!=="shaft").map(([k,c])=>'<marker id="ccflow-'+k+'" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0 0 L6 3 L0 6Z" fill="'+c+'"/></marker>').join("")+'</defs>';
    s += '<rect width="1040" height="610" rx="14" fill="#F5F7F6"/>';
    // Functional connections, kept separate visually from equipment bodies.
    s += path("gas","air-intake","M164 232 H191");
    s += path("gas","exhaust-hrsg","M418 190 V101 H502");
    s += path("gas","hrsg-stack","M716 101 H790");
    s += path("gas","stack-atmosphere","M827 62 V42");
    s += path("steam","hrsg-steam-turbine","M690 145 V168 H725 V202");
    s += path("steam","steam-turbine-condenser","M804 303 V352");
    s += path("water","condenser-pumps","M710 385 H639");
    s += path("water","pumps-hrsg","M617 415 V458 H1023 V27 H552 V57");
    s += path("cooling","condenser-cooling","M880 369 H921");
    s += path("cooling","cooling-condenser","M921 401 H880");
    s += path("fuel","fuel-combustor","M182 385 H321 V303");
    s += path("electric","generator-transformer","M575 303 V332 H466 V503 H500");
    s += path("electric","transformer-grid","M639 503 H730");
    s += path("shaft","turbine-generator","M450 278 H508",false);
    s += path("shaft","generator-steam-turbine","M640 278 H695",false);
    s += '<path d="M660 270v16m6-16v16" stroke="#455664" stroke-width="2.2" fill="none"/>';
    // Air filter
    s += group.group("1",rect(36,196,128,73,"#E4EAEB")+title(100,220,"Légszűrő","Air filter")+
      '<g stroke="#728791" stroke-width="1.2">'+[56,72,88,104,120,136].map(x=>'<path d="M'+x+' 235v21"/>').join("")+'</g>'+num(44,196,"1"));
    // Gas turbine: internal stages are illustrative, not a cutaway.
    s += group.group("2",rect(191,190,259,113,"#DCE5E6")+title(320,209,"Gázturbina","Gas turbine")+
      '<rect x="200" y="220" width="79" height="47" rx="4" fill="#C5D8DB"/><rect x="282" y="220" width="80" height="47" rx="4" fill="#ECD0B8"/><rect x="366" y="220" width="75" height="47" rx="4" fill="#CBDADC"/>'+
      text(239,244,"Kompresszor","Compressor",{size:12})+text(322,244,"Égőtér","Combustor",{size:12})+text(403,244,"Turbina","Turbine",{size:12})+
      path("gas","compressor-combustor","M210 257 H353")+path("gas","combustor-turbine","M366 257 H433")+
      path("shaft","gt-internal-shaft","M201 278 H441",false)+num(199,190,"2"));
    s += group.group("3",rect(508,229,132,74,"#D8E5E8")+title(574,251,"Generátor","Generator")+
      path("shaft","generator-rotor","M514 278 H634",false)+
      '<circle cx="574" cy="278" r="13" fill="#F5F7F6" stroke="#576B76"/><path d="M565 279q4-10 9 0t9 0" fill="none" stroke="#576B76" stroke-width="1.5"/>'+num(516,229,"3"));
    s += group.group("4",rect(695,202,225,101,"#DEE6E7")+title(807,222,"Gőzturbina","Steam turbine")+
      '<rect x="705" y="233" width="62" height="32" rx="4" fill="#EAD1BD"/><rect x="773" y="233" width="62" height="32" rx="4" fill="#E7D9C6"/><rect x="841" y="233" width="69" height="32" rx="4" fill="#C6DBE4"/>'+
      text(736,253,"HP","HP",{size:13,bold:true})+text(804,253,"IP","IP",{size:13,bold:true})+text(875,253,"LP","LP",{size:13,bold:true})+
      path("shaft","steam-turbine-shaft","M702 278 H912",false)+num(703,202,"4"));
    s += group.group("5",rect(502,57,214,88,"#E5E9E7")+title(609,77,"Hőhasznosító kazán","Heat recovery boiler")+
      text(609,94,"HRSG","HRSG",{size:12})+
      '<g fill="none" stroke-width="2.8"><path d="M527 110v20h14v-20h14v20h14v-20" stroke="#A24B43"/><path d="M584 110v20h14v-20h14v20h14v-20" stroke="#9D8363"/><path d="M641 110v20h14v-20h14v20h14v-20" stroke="#236E88"/></g>'+
      rect(790,62,74,78,"#E3E9E9")+title(827,95,"Kémény","Stack")+
      '<path d="M811 123h32 M811 117h32" stroke="#748892" stroke-width="1.2"/>'+num(510,57,"5"));
    s += group.group("6",rect(710,352,170,63,"#D9E7EA")+title(795,374,"Kondenzátor","Condenser")+
      '<path d="M730 390q10-12 20 0t20 0t20 0t20 0t20 0" stroke="#317E71" fill="none" stroke-width="1.8"/>'+
      rect(921,352,87,63,"#D9E7EA")+title(964,374,"Hűtés","Cooling")+
      '<circle cx="964" cy="395" r="10" stroke="#576B76" fill="none"/><path d="M964 395l-7-7m7 7 9-3m-9 3-2 9" stroke="#576B76" fill="none" stroke-width="1.7"/>'+num(718,352,"6"));
    s += group.group("7",rect(500,475,139,56,"#E3E5ED")+title(570,494,"Transzformátor","Transformer")+
      '<circle cx="562" cy="513" r="10" fill="none" stroke="#70568D" stroke-width="1.6"/><circle cx="577" cy="513" r="10" fill="none" stroke="#70568D" stroke-width="1.6"/>'+num(508,475,"7"));
    s += group.group("8",rect(500,352,139,63,"#D9E7EA")+title(570,372,"Szivattyúk","Pumps")+
      '<circle cx="570" cy="393" r="11" fill="none" stroke="#236E88" stroke-width="1.8"/><path d="M565 388l11 5-11 5z" fill="#236E88"/>'+num(508,352,"8"));
    s += group.group("9",rect(36,352,146,63,"#E2E9D8")+title(109,375,"Gázfogadó","Gas receiving")+
      '<path d="M84 395h50 M100 389l9 6-9 6zm18 0-9 6 9 6z" fill="none" stroke="#597238" stroke-width="1.5"/>'+num(44,352,"9"));
    // Route annotations are functional, not quantitative; no unmeasured values.
    s += text(473,86,"Kipufogógáz","Exhaust gas",{size:12,color:colors.gas,anchor:"end"});
    s += text(657,160,"Gőz","Steam",{size:12,color:colors.steam});
    s += text(469,271,"Tengely","Shaft",{size:11,color:colors.shaft});
    s += text(671,271,"Tengely","Shaft",{size:11,color:colors.shaft});
    s += text(817,324,"Kipufogó gőz","Exhaust steam",{size:12,color:colors.steam,anchor:"start"});
    s += text(895,435,"Hűtővízkör","Cooling-water loop",{size:12,color:colors.cooling});
    s += text(805,450,"Tápvíz vissza a kazánba","Feedwater return to HRSG",{size:12,color:colors.water});
    s += text(744,507,"Hálózat","Grid",{bold:true,anchor:"start",color:colors.electric});
    // Compact legend with line style and text; colour is not the sole encoding.
    const legend = [["gas",36,563],["fuel",273,563],["steam",490,563],["water",690,563],["cooling",36,590],["electric",273,590],["shaft",490,590]];
    legend.forEach(([k,x,y])=>{
      s += path(k,"legend-"+k,"M"+x+" "+(y-5)+"h36",k!=="shaft")+
        text(x+48,y,...labels[k],{size:12,anchor:"start",color:colors[k]});
    });
    return s;
  }
  function mount(host, options={}) {
    K.mountScene(host,{cls:"gfiso-ccgt-flow",title:["Energia- és közegáramlás","Energy and fluid flows"],
      parts,scene,viewBox:()=> "0 0 1040 610",minWidth:820,defaultId:options.defaultId||"2",
      onSelect:options.onSelect,autoZoom:false,panOnInitial:!!options.defaultId && options.defaultId!=="2",
      note:["Elvi egytengelyes folyamatábra, nem méretarányos. HP/IP/LP: nagy-/közepes-/kisnyomású turbinarész. A nyilak irányt jelölnek, nem üzemi értéket; a valós gőz- és hűtőkör, valamint a tengelykapcsoló kialakítása egységenként eltérhet.",
        "Conceptual single-shaft flow diagram, not to scale. HP/IP/LP: high-, intermediate- and low-pressure turbine sections. Arrows indicate direction, not operational values; actual steam and cooling circuits and clutch arrangements vary by unit."]});
  }
  root.GFIsoCCGTFlow={mount,scene,parts,colors};
  if(typeof module!=="undefined"&&module.exports)module.exports=root.GFIsoCCGTFlow;
})(typeof window!=="undefined"?window:globalThis);

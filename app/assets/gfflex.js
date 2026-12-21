/* GridFlow | Hungarian hourly residual-load change decomposition.
   Read-only existing ENTSO-E archive; never fills gaps or requests a TSO API. */
(function (root) {
  "use strict";
  const G = ["nuclear","gas","coal","bio","hydro","other","solar","wind"];
  const B = ["AT","SK","UA","RO","RS","HR","SI"];
  const CATS = {generation:G, load:["load"], flow_physical:B};
  const finite = v => typeof v === "number" && Number.isFinite(v);
  const sum = a => a.reduce((s,v) => s+v,0);
  const round = v => Math.round(v*10)/10;
  const ids = {nuclear:["Atom","Nuclear"],gas:["Gáz","Gas"],coal:["Szén","Coal"],bio:["Biomassza / hulladék","Biomass / waste"],hydro:["Víz","Hydro"],other:["Egyéb termelés","Other generation"],solar:["Napenergia (−Δ)","Solar (−Δ)"],wind:["Szélenergia (−Δ)","Wind (−Δ)"],load:["Fogyasztás (Δ)","Load (Δ)"],net:["Nettó import (Δ)","Net imports (Δ)"],residual:["Mérlegeltérés (Δ)","Balance discrepancy (Δ)"]};

  // Each archive query is checked independently. UTC keys, not array positions, join data.
  function indexed(q, cat) {
    if (!q || q.res !== "h" || q.step !== 3600 || q.unit !== "MW" ||
        q.cat !== cat || q.stat !== "avg" || !Array.isArray(q.keys) || !q.series) {
      throw Error("Incompatible hourly archive query: "+cat);
    }
    const fields = CATS[cat];
    if (fields.some(k => !Array.isArray(q.series[k]) || q.series[k].length !== q.keys.length)) {
      throw Error("Incomplete field schema: "+cat);
    }
    const map = new Map();
    q.keys.forEach((t,i) => {
      if (!Number.isSafeInteger(t) || t%3600 !== 0 || map.has(t)) throw Error("Invalid or duplicate UTC key");
      const values = fields.map(k => q.series[k][i]);
      // Generation/flows may have signed provider values; preserve signs. Do not equate null and zero.
      map.set(t, values.every(finite) ? Object.fromEntries(fields.map((k,j)=>[k,values[j]])) : null);
    });
    return map;
  }

  function decompose(a,b) {
    const d = Object.fromEntries(G.map(k=>[k,b.g[k]-a.g[k]]));
    const load = b.load-a.load, net = b.net-a.net;
    const target = load-d.solar-d.wind;
    const other = G.filter(k=>k!=="solar" && k!=="wind");
    const balanceA = a.load-sum(G.map(k=>a.g[k]))-a.net;
    const balanceB = b.load-sum(G.map(k=>b.g[k]))-b.net;
    const residual = balanceB-balanceA;
    return {
      from:a.t, to:b.t, target,
      left:[["load",load],["solar",-d.solar],["wind",-d.wind]],
      right:[...other.map(k=>[k,d[k]]),["net",net],["residual",residual]],
      balanceA,balanceB,
      netLoadA:a.load-a.g.solar-a.g.wind,netLoadB:b.load-b.g.solar-b.g.wind
    };
  }

  // Only consecutive one-hour archive means from the same local calendar day.
  function analyze(input,start,end) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start%3600 ||
        end%3600 || ![23,24,25].includes((end-start)/3600)) throw Error("Invalid single-day UTC bounds");
    const g=indexed(input.generation,"generation"), l=indexed(input.load,"load"), f=indexed(input.flow_physical,"flow_physical");
    const pairs=[]; let prev=null, validHours=0;
    for(let t=start;t<end;t+=3600) {
      const gg=g.get(t), ll=l.get(t), ff=f.get(t);
      const current=gg && ll && ff ? {t,g:gg,load:ll.load,net:sum(B.map(k=>ff[k]))} : null;
      if(current) {
        validHours++;
        if(prev) pairs.push(decompose(prev,current));
      }
      prev=current;
    }
    const expectedHours=(end-start)/3600;
    return {pairs,validHours,expectedHours,expectedPairs:expectedHours-1};
  }
  function choose(pairs,selection) {
    if (!pairs.length) return null;
    if (selection==="rise" || selection==="fall" || selection==="absolute") {
      const score=p=>selection==="rise"?p.target:selection==="fall"?-p.target:Math.abs(p.target);
      const p=pairs.reduce((a,b)=>score(b)>score(a)?b:a);
      return (selection!=="absolute" && score(p)<=0) ? null : p;
    }
    return pairs.find(p=>String(p.to)===selection)||null;
  }
  function bounds(reader) {
    const a=Object.keys(CATS).map(k=>reader.avail("HU",k));
    if(a.some(x=>!x || !Number.isSafeInteger(x.first) || !Number.isSafeInteger(x.last))) return null;
    const first=Math.max(...a.map(x=>x.first)), last=Math.min(...a.map(x=>x.last));
    if(first>last) return null;
    const min=reader.day(first), max=reader.day(last);
    const latest=last+3600>=reader.midnight(reader.addDays(max,1)) ? max : reader.addDays(max,-1);
    return {min,max,initial:latest<min?min:latest,last};
  }

  function mount(host) {
    if (!host || host.__gfFlex) return;
    host.__gfFlex=true;
    const reader=root.GFHist.createReader();
    const demo=new URLSearchParams(root.location.search).has("demo");
    const tr=(hu,en)=>root.GFI18n?.language==="en"?en:hu;
    const t=k=>tr(...ids[k]);
    const fmt=v=>new Intl.NumberFormat(tr("hu-HU","en-GB"),{maximumFractionDigits:1,signDisplay:"exceptZero"}).format(round(v));
    const label=sec=>new Intl.DateTimeFormat(tr("hu-HU","en-GB"),{timeZone:"Europe/Budapest",hourCycle:"h23",hour:"2-digit",minute:"2-digit",timeZoneName:"shortOffset"}).format(new Date(sec*1000));
    const dt=sec=>new Intl.DateTimeFormat(tr("hu-HU","en-GB"),{timeZone:"Europe/Budapest",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZoneName:"shortOffset"}).format(new Date(sec*1000));
    let state=null, range=null, status="loading", request=0;
    host.setAttribute("data-i18n-ignore","");
    host.classList.add("gf-flex");
    host.innerHTML='<header><h3 data-flex="title"></h3><p class="hint" data-flex="sub"></p></header>'+
      '<div class="gf-flex-ctl"><label><span data-flex="daylabel"></span><input type="date" disabled></label>'+
      '<label><span data-flex="pairlabel"></span><select disabled></select></label></div>'+
      '<p class="hint" data-flex="coverage" role="status" aria-live="polite"></p>'+
      '<div data-flex="body"></div><p class="hint gf-flex-note" data-flex="note"></p>'+
      '<p class="hint" data-flex="source"></p><p class="hint" data-flex="mavir"></p>';
    const el=k=>host.querySelector('[data-flex="'+k+'"]');
    const date=host.querySelector("input"), sel=host.querySelector("select");
    const set=(k,v)=>{el(k).textContent=v;};
    function staticText(){
      set("title",tr("Mi történik, amikor változik a nettó terhelés?","What changes when residual load changes?"));
      set("sub",tr("Magyarország · két egymást követő órás átlag változása, azonos skálán.","Hungary · changes between two consecutive hourly means, on a common scale."));
      set("daylabel",tr("Vizsgált nap","Date"));
      set("pairlabel",tr("Órapár kiválasztása","Select hour pair"));
      set("note",tr("A jobb oldal a többi termelő, a fizikai nettó import és a mérlegeltérés együttes változását mutatja. Ez számviteli jellegű felbontás, nem oksági, tartalék- vagy stabilitásmérés. A mérlegeltérés nem mért veszteség; a mérési határ, az időbeli átlagolás és a hiányosan reprezentált kiserőművek is befolyásolhatják.","The right side describes the joint change in other generation, physical net imports and the balance discrepancy. This is an accounting decomposition, not a causal, reserve or stability measurement. The discrepancy is not measured losses; metering boundaries, time aggregation and incomplete representation of small generators may affect it."));
      set("source",tr("Forrás: ENTSO-E 6.1.A, 16.1.B&C, 12.1.G · meglévő órás adattár, saját számítás. "+(demo?"SZINTETIKUS DEMO, nem valós adat.":"Nem igazolt natív órás felbontás vagy teljes negyedórás lefedettség."),
        "Source: ENTSO-E 6.1.A, 16.1.B&C, 12.1.G · existing hourly archive, own calculation. "+(demo?"SYNTHETIC DEMO, not actual data.":"Native hourly resolution or complete quarter-hour coverage is not verified.")));
      el("mavir").innerHTML=tr('MAVIR külső referencia: <a href="https://www.mavir.hu/web/mavir/rendszerterheles" target="_blank" rel="noopener noreferrer">terhelés</a> · <a href="https://www.mavir.hu/web/mavir/energia-mix-eromuvi-term-prim-forr-szerinti-megoszlasa-netto" target="_blank" rel="noopener noreferrer">termelési összetétel</a> · <a href="https://www.mavir.hu/web/mavir/hatarmetszeki-aramlasok" target="_blank" rel="noopener noreferrer">határáramlás</a>. Nem e számítás adatbemenete.','MAVIR external reference: <a href="https://www.mavir.hu/web/mavir/rendszerterheles" target="_blank" rel="noopener noreferrer">load</a> · <a href="https://www.mavir.hu/web/mavir/energia-mix-eromuvi-term-prim-forr-szerinti-megoszlasa-netto" target="_blank" rel="noopener noreferrer">generation mix</a> · <a href="https://www.mavir.hu/web/mavir/hatarmetszeki-aramlasok" target="_blank" rel="noopener noreferrer">border flows</a>. Not inputs to this calculation.');
    }
    function options(){
      const old=sel.value||"absolute"; sel.replaceChildren();
      [["absolute",tr("Legnagyobb abszolút változás","Largest absolute change")],["rise",tr("Legnagyobb növekedés","Largest rise")],["fall",tr("Legnagyobb csökkenés","Largest fall")]].forEach(([v,txt])=>sel.add(new Option(txt,v)));
      if(state) state.pairs.forEach(p=>sel.add(new Option(label(p.from)+" → "+label(p.to)+" · "+fmt(p.target)+" MW",String(p.to))));
      if(Array.from(sel.options).some(o=>o.value===old))sel.value=old;
      sel.disabled=!state||!state.pairs.length;
    }
    function chart(rows,scale,heading){
      return '<section class="gf-flex-side"><h4>'+heading+'</h4><div class="gf-flex-axis"><span>−'+fmt(scale).replace(/^\+/,"")+'</span><span>0</span><span>'+fmt(scale)+' MW</span></div>'+
        rows.map(([k,v])=>{
          const w=(Math.abs(v)/scale)*50, start=v<0?50-w:50;
          return '<div class="gf-flex-row" data-series="'+k+'"><span>'+t(k)+'</span><strong>'+fmt(v)+' MW</strong><div class="gf-flex-track"><div class="gf-flex-bar '+(v<0?"negative":"positive")+'" style="left:'+start+'%;width:'+w+'%"></div></div></div>';
        }).join("")+'</section>';
    }
    function render(){
      staticText(); options();
      if(status==="loading"||status==="error"||status==="none"||status==="missing_fields"){
        set("coverage",status==="loading"?tr("Órás adatok betöltése…","Loading hourly data…"):status==="none"?tr("Nincs közös órás adattár.","No common hourly archive."):status==="missing_fields"?tr("A felbontáshoz mind a nyolc termelési kategória, a hét fizikai határáramlás és a terhelés szükséges. Legalább egy adatsor hiányzik.","The decomposition requires all eight generation categories, seven physical borders and load. At least one series is missing."):tr("A kiválasztott nap adatai nem tölthetők be, vagy nem egyezik az adatséma.","Selected day unavailable or incompatible data schema."));
        el("body").replaceChildren(); return;
      }
      set("coverage",tr("Lefedettség: "+state.validHours+"/"+state.expectedHours+" teljes adatsorú óra; "+state.pairs.length+"/"+state.expectedPairs+" összevethető óraváltás. "+(state.pairs.length<state.expectedPairs?"Részleges nap – csak az elérhető párok közül választunk.":"")+" Archívum közös záró időpontja: "+dt(range.last)+".",
        "Coverage: "+state.validHours+"/"+state.expectedHours+" hours with all required series; "+state.pairs.length+"/"+state.expectedPairs+" comparable hour changes. "+(state.pairs.length<state.expectedPairs?"Partial day – selection is limited to available pairs.":"")+" Common archive end timestamp: "+dt(range.last)+"."));
      const p=choose(state.pairs,sel.value);
      if(!p){el("body").textContent=tr("Nincs megfelelő változás a kiválasztott irányban, vagy nincs teljes óraspár.","No change in the selected direction, or no complete hour pair.");return;}
      const scale=Math.max(1,Math.ceil(Math.max(Math.abs(p.target),...p.left.concat(p.right).map(r=>Math.abs(r[1])))/100)*100);
      el("body").innerHTML='<div class="gf-flex-total"><span>'+label(p.from)+' → '+label(p.to)+'</span><strong>'+fmt(p.target)+' MW</strong><span>'+tr("A nettó terhelés változása","Change in residual load")+'</span>'+
        '<span class="hint">'+fmt(p.netLoadA)+' → '+fmt(p.netLoadB)+' MW</span></div>'+
        '<div class="gf-flex-sides">'+chart(p.left,scale,tr("Mi alakította?","What shaped it?"))+chart(p.right,scale,tr("Milyen változásokkal járt együtt?","What changed alongside it?"))+'</div>';
    }
    async function loadDay(){
      const id=++request,day=date.value;state=null;status="loading";render();
      try{
        const results=await Promise.all(Object.entries(CATS).map(([cat,series])=>reader.query({zone:"HU",cat,res:"h",from:day,to:day,series,stat:"avg"})));
        if(id!==request) return;
        state=analyze(Object.fromEntries(Object.keys(CATS).map((k,i)=>[k,results[i]])),reader.midnight(day),reader.midnight(reader.addDays(day,1)));
        status="ready";
      }catch(e){if(id!==request)return;status=String(e?.message).startsWith("Incomplete field schema:")?"missing_fields":"error";}
      render();
    }
    date.addEventListener("change",()=>{if(date.value && date.value>=range.min && date.value<=range.max){sel.value="absolute";loadDay();}});
    sel.addEventListener("change",render);
    root.document.addEventListener("gf-language",render);
    render();
    reader.init({root:demo?"demo-hist/":"hist/"}).then(()=>{
      range=bounds(reader);
      if(!range){status="none";render();return;}
      date.min=range.min;date.max=range.max;date.value=range.initial;date.disabled=false;loadDay();
    }).catch(()=>{status="error";render();});
  }
  function lazy(host) {
    if(!host)return;
    if(!root.IntersectionObserver){mount(host);return;}
    const observer=new root.IntersectionObserver(entries=>{
      if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();mount(host);}
    },{rootMargin:"400px"});
    observer.observe(host);
  }
  const api={analyze,choose,bounds,lazy,mount,CATS};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.GFFlex=api;
})(typeof window!=="undefined"?window:globalThis);

/* EuroPhase HU: observed balancing-energy bids alongside residual-load changes.
   Read-only existing hourly archive. Not available/contracted reserve or actual delivered response. */
(function(root){
  "use strict";
  const PRODUCTS={afrr:"bal_afrr",mfrr:"bal_mfrr"};
  const FIELDS=["up_offered","down_offered","up","down"];
  const RAMP=100, MIN_N=20, MIN_COVERAGE=.5;
  const finite=v=>typeof v==="number"&&Number.isFinite(v);
  const magnitude=v=>finite(v)&&v>=0;
  function index(q,cat,fields){
    // Missing source or series is unavailable, not zero; incompatible schema is an error.
    if(q==null)return new Map();
    if(q.cat!==cat||q.res!=="h"||q.step!==3600||q.unit!=="MW"||q.stat!=="avg"||!Array.isArray(q.keys)||!q.series)throw Error("Incompatible hourly archive: "+cat);
    for(const k of fields)if(q.series[k]!==undefined&&(!Array.isArray(q.series[k])||q.series[k].length!==q.keys.length))throw Error("Incompatible series: "+k);
    const out=new Map();
    q.keys.forEach((t,i)=>{
      if(!Number.isSafeInteger(t)||t%3600||out.has(t))throw Error("Duplicate or invalid UTC hour");
      out.set(t,Object.fromEntries(fields.map(k=>[k,magnitude(q.series[k]?.[i])?q.series[k][i]:null])));
    });
    return out;
  }
  function median(a){
    if(!a.length)return null;
    const s=[...a].sort((a,b)=>a-b),mid=Math.floor(s.length/2);
    return s.length%2?s[mid]:(s[mid-1]+s[mid])/2;
  }
  function cohort(r){return r< -RAMP?"fall":r>RAMP?"rise":"flat";}
  function analyze(input,start,end){
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start%3600||end%3600||end<=start||end-start>31*86400+3600)throw Error("Invalid monthly UTC window");
    const g=index(input.generation,"generation",["solar","wind"]),l=index(input.load,"load",["load"]);
    const data=Object.fromEntries(Object.entries(PRODUCTS).map(([p,c])=>[p,index(input[c],c,FIELDS)]));
    const quality={}, observations=[];
    for(const p of Object.keys(PRODUCTS))quality[p]=Object.fromEntries(FIELDS.map(f=>[f,{n:0,last:null,value:null}]));
    let prev=null, rampHours=0;
    for(let t=start;t<end;t+=3600){
      const gg=g.get(t),ll=l.get(t),vals=[ll?.load,gg?.solar,gg?.wind];
      const residual=vals.every(magnitude)?vals[0]-vals[1]-vals[2]:null;
      const r=prev!==null&&residual!==null?residual-prev:null;
      if(r!==null)rampHours++;
      const bids={};
      for(const p of Object.keys(PRODUCTS)){
        bids[p]=data[p].get(t)||{};
        for(const k of FIELDS)if(magnitude(bids[p][k])){
          const q=quality[p][k];q.n++;q.last=t;q.value=bids[p][k];
        }
      }
      if(r!==null)observations.push({t,r,bids});
      prev=residual;  // never bridge a missing hour
    }
    const hours=(end-start)/3600;
    return {start,end,hours,expectedTransitions:Math.max(0,hours-1),rampHours,quality,observations};
  }
  function compare(report,product,direction){
    if(!Object.hasOwn(PRODUCTS,product)||!["up","down"].includes(direction))throw Error("Unknown reserve type/direction");
    const out=["fall","flat","rise"].map(id=>({id,eligible:0,paired:0,offered:[],activated:[]}));
    for(const row of report.observations){
      const group=out.find(x=>x.id===cohort(row.r));group.eligible++;
      const a=row.bids[product]?.[direction+"_offered"],b=row.bids[product]?.[direction];
      if(magnitude(a)&&magnitude(b)){
        group.paired++;group.offered.push(a);group.activated.push(b);
      }
    }
    return out.map(g=>{
      const sufficient=report.expectedTransitions>0&&report.rampHours/report.expectedTransitions>=MIN_COVERAGE&&g.paired>=MIN_N&&g.eligible>0&&g.paired/g.eligible>=MIN_COVERAGE;
      return {id:g.id,eligible:g.eligible,paired:g.paired,sufficient,offered:sufficient?median(g.offered):null,activated:sufficient?median(g.activated):null};
    });
  }
  function monthWindow(reader,month,cutoff){
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!Number.isSafeInteger(cutoff))return null;
    const startDay=month+"-01",d=new Date(startDay+"T00:00Z");
    d.setUTCMonth(d.getUTCMonth()+1);const next=d.toISOString().slice(0,10);
    const start=reader.midnight(startDay),end=Math.min(reader.midnight(next),cutoff+3600);
    return end>start?{start,end,from:startDay,to:reader.addDays(next,-1),partial:end<reader.midnight(next)}:null;
  }
  function availableMonths(reader){
    const l=reader.avail("HU","load"),g=reader.avail("HU","generation"),b=Object.values(PRODUCTS).map(c=>reader.avail("HU",c)).filter(x=>x&&Number.isSafeInteger(x.first)&&Number.isSafeInteger(x.last));
    if(!l||!g||!b.length||![l.first,l.last,g.first,g.last].every(Number.isSafeInteger))return null;
    const first=Math.max(l.first,g.first,Math.min(...b.map(x=>x.first))),cutoff=Math.min(l.last,g.last);
    if(first>cutoff)return null;
    const from=reader.day(first).slice(0,7),to=reader.day(cutoff).slice(0,7),months=[];
    for(let d=new Date(from+"-01T00:00Z");d.toISOString().slice(0,7)<=to;d.setUTCMonth(d.getUTCMonth()+1))months.push(d.toISOString().slice(0,7));
    return {months:months.reverse(),cutoff};
  }
  function mount(host){
    if(!host||host.__gfReg)return;host.__gfReg=true;
    const reader=root.GFHist.createReader(),demo=new URLSearchParams(root.location.search).has("demo");
    const tr=(hu,en)=>root.GFI18n?.language==="en"?en:hu;
    const fmt=v=>new Intl.NumberFormat(tr("hu-HU","en-GB"),{maximumFractionDigits:1}).format(v);
    const stamp=t=>new Intl.DateTimeFormat(tr("hu-HU","en-GB"),{timeZone:"Europe/Budapest",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZoneName:"shortOffset"}).format(new Date(t*1000));
    const monthName=m=>new Intl.DateTimeFormat(tr("hu-HU","en-GB"),{timeZone:"UTC",year:"numeric",month:"long"}).format(new Date(m+"-01T00:00Z"));
    const direction=k=>k.startsWith("up")?tr("Fel","Up"):tr("Le","Down");
    const field=k=>direction(k)+" · "+(k.endsWith("_offered")?tr("ajánlott","offered"):tr("aktivált","activated"));
    const groupLabel=k=>k==="fall"?tr("Csökkenő (&lt; −100 MW)","Falling (&lt; −100 MW)"):k==="rise"?tr("Növekvő (&gt; +100 MW)","Rising (&gt; +100 MW)"):tr("−100…+100 MW","−100…+100 MW");
    const cohortShort=k=>k==="fall"?tr("Csökkenő","Falling"):k==="rise"?tr("Növekvő","Rising"):tr("Kis változás","Small change");
    let range=null,report=null,window=null,status="loading",sequence=0,sourceErrors=[];
    host.classList.add("gf-reg");host.setAttribute("data-i18n-ignore","");
    host.innerHTML='<header><h3 data-r="title"></h3><p class="hint" data-r="sub"></p></header>'+
      '<div class="gf-reg-controls"><label><span data-r="monthlabel"></span><select data-r="month" disabled></select></label>'+
      '<label><span data-r="prodlabel"></span><select data-r="product"><option value="afrr">aFRR</option><option value="mfrr">mFRR</option></select></label>'+
      '<label><span data-r="dirlabel"></span><select data-r="direction"></select></label></div>'+
      '<button type="button" class="gf-reg-example" data-r="example" hidden></button><p class="hint" data-r="status" role="status" aria-live="polite"></p>'+
      '<div data-r="coverage"></div><div data-r="compare"></div>'+
      '<p class="hint" data-r="method"></p><p class="hint" data-r="source"></p><p class="hint" data-r="links"></p>';
    const el=k=>host.querySelector('[data-r="'+k+'"]'),set=(k,v)=>{el(k).textContent=v;};
    function staticText(){
      set("title",tr("Mit mutat a szabályozási adat a nettó terhelés változása mellett?","What do balancing data show alongside residual-load changes?"));
      set("sub",tr("Magyarország · közölt szabályozási energia-ajánlatok órás átlagai. Külön az ajánlott és aktivált mennyiség, külön a két irány.","Hungary · reported balancing-energy bids, hourly averages. Offered and activated quantities, separated by direction."));
      set("monthlabel",tr("Időszak","Period"));set("prodlabel",tr("Termék","Product"));set("dirlabel",tr("Irány","Direction"));
      set("example",tr("Ellenőrzött archív példa: 2026. július · aFRR lefelé","Checked archive example: July 2026 · downward aFRR"));
      el("example").hidden=demo||!range?.months.includes("2026-07");
      set("method",tr("A nettó terhelés = fogyasztás − nap − szél. A váltás utáni órához illesztjük az ajánlatokat. A ±100 MW csoporthatár és a legalább 20 páros óra, 50% páros és 50% teljes rámpaóra-lefedettség elemzési szabály, nem műszaki határ. Különböző terméktípusok aggregálását a nyers közlésből még ellenőrizni kell. Az ajánlat nem azonos a lekötött vagy bizonyítottan igénybe vehető tartalékkal, az aktivált ajánlat nem önálló bizonyíték ténylegesen leadott teljesítményre. Nincs FCR energiaajánlat ebben a forrásban. Nincs kihasználtsági arány, maradéktartalék vagy oksági következtetés.",
        "Residual load = load − solar − wind. Bids are matched to the later hour of the change. The ±100 MW bins and at least 20 paired hours, 50% paired and 50% overall ramp-hour coverage are analytical rules, not technical limits. Aggregation across product types still needs raw-source verification. An offered bid is not contracted or proven available reserve; an activated bid is not independent proof of physically delivered response. This source has no FCR energy bids. No utilization ratio, remaining reserve or causal inference."));
      set("source",tr("Adat: ENTSO-E 12.3.E (A51/A47), 6.1.A, 16.1.B&C · EuroPhase meglévő órás adattára. A natív mintavétel és teljes negyedórás lefedettség nincs igazolva. "+(demo?"SZINTETIKUS DEMO.":"A közelmúlt adatai változhatnak."),
        "Data: ENTSO-E 12.3.E (A51/A47), 6.1.A, 16.1.B&C · existing EuroPhase hourly archive. Native sampling and full quarter-hour coverage are unverified. "+(demo?"SYNTHETIC DEMO.":"Recent data may be revised.")));
      el("links").innerHTML=tr('Módszertani és külső referencia: <a href="https://eepublicdownloads.entsoe.eu/clean-documents/Transparency/MoP_Ref2_DDD_v3r4.pdf#page=86" target="_blank" rel="noopener noreferrer">ENTSO-E adatdefiníció (85–86. oldal)</a> · <a href="https://www.mavir.hu/web/mavir/szabalyozasi_adatok_1" target="_blank" rel="noopener noreferrer">MAVIR tartalékok</a> · <a href="https://www.mavir.hu/web/mavir/aktualis-ver-adatok" target="_blank" rel="noopener noreferrer">MAVIR VER-adatok</a>. A MAVIR itt referencia, nem adatbemenet.',
        'Method and external reference: <a href="https://eepublicdownloads.entsoe.eu/clean-documents/Transparency/MoP_Ref2_DDD_v3r4.pdf#page=86" target="_blank" rel="noopener noreferrer">ENTSO-E data definition (pp. 85–86)</a> · <a href="https://www.mavir.hu/web/mavir/szabalyozasi_adatok_1" target="_blank" rel="noopener noreferrer">MAVIR reserves</a> · <a href="https://www.mavir.hu/web/mavir/aktualis-ver-adatok" target="_blank" rel="noopener noreferrer">MAVIR system data</a>. MAVIR is a reference, not a data input.');
      const currentDir=el("direction").value||"up";el("direction").replaceChildren(new Option(tr("Felfelé","Upward"),"up"),new Option(tr("Lefelé","Downward"),"down"));el("direction").value=currentDir;
      if(range){const current=el("month").value||range.months[0];el("month").replaceChildren(...range.months.map(m=>new Option(monthName(m),m)));el("month").value=current;el("month").disabled=false;}
    }
    function renderCoverage(){
      const hours=report.hours;
      el("coverage").innerHTML='<h4>'+tr("Milyen adatok állnak ténylegesen rendelkezésre?","What data are actually present?")+'</h4><div class="gf-reg-product-grid">'+Object.keys(PRODUCTS).map(p=>'<section class="gf-reg-product"><h5>'+(p==="afrr"?"aFRR":"mFRR")+'</h5>'+FIELDS.map(k=>{
        const q=report.quality[p][k], latest=q.last===null?tr("Nincs közölt érték","No reported value"):fmt(q.value)+" MW · "+stamp(q.last);
        return '<div class="gf-reg-quality-row '+(!q.n?"missing":"")+'"><span>'+field(k)+'</span><strong>'+q.n+'/'+hours+' '+tr("óra","h")+'</strong><div class="gf-reg-coverage-track"><i style="width:'+(100*q.n/hours)+'%"></i></div><small>'+latest+'</small></div>';
      }).join("")+'</section>').join("")+'</div>';
    }
    function renderComparison(){
      if(!report)return;
      const product=el("product").value,dir=el("direction").value,groups=compare(report,product,dir);
      const comparable=groups.some(g=>g.sufficient), scale=Math.max(1,...groups.flatMap(g=>g.sufficient?[g.offered,g.activated]:[]));
      const bar=(kind,val)=>'<div class="gf-reg-stat"><span>'+kind+'</span><strong>'+fmt(val)+' MW</strong><div class="gf-reg-stat-track"><i style="width:'+100*val/scale+'%"></i></div></div>';
      // Ha a forrás az egész időszakban nem közölt aktivált (vagy ajánlott) értéket, azt mondjuk ki, ne csak a kevés mintát.
      const none=!report.quality[product][dir].n?tr("aktivált","activated"):!report.quality[product][dir+"_offered"].n?tr("ajánlott","offered"):null;
      const why=none?tr("Ebben az időszakban nincs közölt "+none+" mennyiség, ezért nem készül összevetés; a hiány nem nulla.","No "+none+" volume was published for this period, so no comparison is made; missing is not zero."):
        tr("Nincs elegendő közös minta; válassz másik hónapot vagy irányt.","Insufficient paired sample; select another month or direction.");
      el("compare").innerHTML='<h4>'+tr("Azonos órák összevetése – nettóterhelés-változás és közölt ajánlatok","Matched hours – residual-load change and reported bids")+'</h4>'+
        '<p class="hint">'+tr("Mediánok azonos, páros órákból · ","Medians from the same paired hours · ")+(product==="afrr"?"aFRR":"mFRR")+' · '+(dir==="up"?tr("felfelé","upward"):tr("lefelé","downward"))+(comparable?' · '+tr("közös skála","common scale")+' 0–'+fmt(scale)+' MW':' · '+why)+'</p>'+
        '<div class="gf-reg-cohorts">'+groups.map(g=>'<section class="gf-reg-cohort"><h5>'+cohortShort(g.id)+'</h5><small>'+groupLabel(g.id)+'</small><p class="hint">'+g.paired+'/'+g.eligible+' '+tr("páros / rámpaóra","paired / ramp hours")+'</p>'+
        (g.sufficient?bar(tr("Ajánlott","Offered"),g.offered)+bar(tr("Aktivált","Activated"),g.activated):'<p class="gf-reg-empty">'+tr("Nincs elegendő minta.","Insufficient sample.")+'</p>')+'</section>').join("")+'</div>';
    }
    function render(){
      staticText();
      if(status!=="ready"){
        set("status",status==="loading"?tr("Órás archívum betöltése…","Loading hourly archive…"):status==="none"?tr("Nincs összevethető órás archívum.","No comparable hourly archive."):tr("A kiválasztott időszak nem tölthető be vagy a séma nem megfelelő.","Selected period unavailable or incompatible schema."));
        el("coverage").replaceChildren();el("compare").replaceChildren();return;
      }
      const after=el("month").value>="2026-10";
      set("status",tr("Rámpaórák: ","Ramp hours: ")+report.rampHours+"/"+report.expectedTransitions+" · "+(window.partial?tr("Részidőszak, közös terhelés/termelés vége: ","Partial period, common load/generation end: ")+stamp(report.end-3600)+" · ":"")+
        (after?tr("MAVIR: 2026. október 1. utáni MARI/PICASSO adatközlési időszak.","MAVIR: post-1 October 2026 MARI/PICASSO reporting period."):tr("MAVIR: 2026. október 1. előtti adatközlési időszak.","MAVIR: pre-1 October 2026 reporting period."))+
        (sourceErrors.length?" "+tr("Nem tölthető be: ","Could not load: ")+sourceErrors.join(", ")+".":"")+" "+tr("A hiány oka önmagában nem következik az időszakváltásból.","The reporting boundary alone does not establish the reason for missing data."));
      renderCoverage();renderComparison();
    }
    async function load(){
      const id=++sequence,month=el("month").value;report=null;status="loading";sourceErrors=[];render();
      const bounds=monthWindow(reader,month,range.cutoff);
      if(!bounds){status="none";render();return;}
      try{
        const cats={generation:["solar","wind"],load:["load"],bal_afrr:FIELDS,bal_mfrr:FIELDS};
        const results=await Promise.all(Object.entries(cats).map(async([cat,series])=>{
          if(!reader.avail("HU",cat))return [cat,null];
          try{return [cat,await reader.query({zone:"HU",cat,res:"h",from:bounds.from,to:bounds.to,series,stat:"avg"})];}
          catch(e){if(id===sequence)sourceErrors.push(cat);return [cat,null];}
        }));
        if(id!==sequence)return;
        report=analyze(Object.fromEntries(results),bounds.start,bounds.end);window=bounds;status="ready";
      }catch(e){if(id!==sequence)return;status="error";}
      render();
    }
    el("example").addEventListener("click",()=>{if(!range?.months.includes("2026-07"))return;el("month").value="2026-07";el("product").value="afrr";el("direction").value="down";load();});
    el("month").addEventListener("change",load);el("product").addEventListener("change",renderComparison);el("direction").addEventListener("change",renderComparison);
    root.document.addEventListener("gf-language",render);render();
    reader.init({root:demo?"demo-hist/":"hist/"}).then(()=>{range=availableMonths(reader);if(!range){status="none";render();return;}render();load();}).catch(()=>{status="error";render();});
  }
  function lazy(host){if(!host)return;if(!root.IntersectionObserver){mount(host);return;}const o=new root.IntersectionObserver(a=>{if(a.some(e=>e.isIntersecting)){o.disconnect();mount(host);}},{rootMargin:"400px"});o.observe(host);}
  const api={analyze,compare,availableMonths,monthWindow,lazy,mount,PRODUCTS,FIELDS,RAMP,MIN_N,MIN_COVERAGE};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.GFReg=api;
})(typeof window!=="undefined"?window:globalThis);

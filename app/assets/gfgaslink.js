/* Hungary: gas storage, reanalysis temperature and gas-fired electricity.
   Gas dates come from AGSI gasDayStart (gas.py). EU 2017/459 art. 3(16):
   05:00 UTC in winter, 04:00 UTC in summer = 06:00 Europe/Budapest.
   Neither midnight-aligned totals nor partial gas days are substituted. */
(function(root) {
  "use strict";
  const G = {}, H = 3600, TZ = "Europe/Budapest";
  const MIN_PAIRS = 14, MIN_COVERAGE = 0.7;
  const format = new Intl.DateTimeFormat("sv-SE", {timeZone:TZ,year:"numeric",month:"2-digit",
    day:"2-digit",hour:"2-digit",hourCycle:"h23"});
  const finite = v => typeof v === "number" && Number.isFinite(v);
  const nonnegative = v => finite(v) && v >= 0;
  const validDay = d => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    Number.isFinite(Date.parse(d+"T00:00:00Z")) && new Date(d+"T00:00:00Z").toISOString().slice(0,10) === d;
  function local(t) {
    const p = Object.fromEntries(format.formatToParts(new Date(t*1000)).map(x=>[x.type,x.value]));
    return {day:p.year+"-"+p.month+"-"+p.day,hour:Number(p.hour)};
  }
  G.addDays = (day,n) => validDay(day) && Number.isInteger(n) ?
    new Date(Date.parse(day+"T00:00:00Z")+n*86400000).toISOString().slice(0,10) : null;
  G.gasStart = day => {
    if (!validDay(day)) return null;
    const utc = Date.parse(day+"T00:00:00Z")/1000;
    for (const h of [4,5]) {
      const t=utc+h*H, p=local(t);
      if (p.day===day && p.hour===6) return t;
    }
    return null;
  };
  G.lastComplete = lastHour => {
    if (!Number.isInteger(lastHour) || lastHour%H!==0 || !Number.isFinite(new Date((lastHour+H)*1000).getTime())) return null;
    const p=local(lastHour+H), gasDay=p.hour<6?G.addDays(p.day,-1):p.day;
    return G.addDays(gasDay,-1);
  };
  function dayList(from,to) {
    if (!validDay(from) || !validDay(to) || from>to) return [];
    const n=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
    return n<=366?Array.from({length:n},(_,i)=>G.addDays(from,i)):[];
  }
  // The hourly partition schema has an explicitly defined unit and time grid.
  // Duplicate epochs are ambiguous (even when their values agree).
  function hourlyMap(parts,id,kind) {
    const m=new Map();
    for(const p of parts||[]) {
      const values=p?.series?.[id];
      const unit=kind==="generation"?p?.unit:p?.units?.[id];
      if (!p || p.step!==H || !Number.isInteger(p.t0) || p.t0%H!==0 ||
          !Number.isInteger(p.n) || p.n<=0 || p.n>8784 || !Array.isArray(values) ||
          values.length!==p.n || unit!==(kind==="generation"?"MW":"°C") ||
          (kind==="generation"&&(p.zone!=="HU"||p.cat!=="generation"))) continue;
      for(let i=0;i<p.n;i++) {
        const t=p.t0+i*H, v=values[i];
        m.set(t,m.has(t)||!finite(v)?null:v); // signed reported net generation is retained
      }
    }
    return m;
  }
  function gasMap(doc) {
    const m=new Map(), a=doc?.agsi, s=a?.series?.HU;
    if(!Array.isArray(a?.dates)||!s) return m;
    a.dates.forEach((day,i)=>{
      if(!validDay(day)) return;
      const w=s.wdr?.[i], j=s.inj?.[i];
      const inventory=s.gis?.[i];
      m.set(day,m.has(day)?null:{
        withdrawal:nonnegative(w)&&nonnegative(j)?w-j:null,
        inventory:nonnegative(inventory)?inventory:null
      });
    });
    return m;
  }
  function mean(xs) { return xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null; }
  G.pearson = (rows,x,y) => {
    if(rows.length<2||rows.some(r=>!finite(r[x])||!finite(r[y]))) return null;
    const a=mean(rows.map(r=>r[x])),b=mean(rows.map(r=>r[y]));
    let xx=0,yy=0,xy=0;
    for(const r of rows) {const dx=r[x]-a,dy=r[y]-b;xx+=dx*dx;yy+=dy*dy;xy+=dx*dy;}
    if(!(xx>0&&yy>0)) return null;
    const out=xy/Math.sqrt(xx*yy);
    return finite(out)?Math.max(-1,Math.min(1,out)):null;
  };
  // Descriptive temperature bins on the identical, complete-day cohort.
  // Disclose all counts; suppress medians where fewer than five days exist.
  function median(xs) {
    const a=xs.slice().sort((x,y)=>x-y), n=a.length;
    return n?(a[Math.floor((n-1)/2)]+a[Math.floor(n/2)])/2:null;
  }
  G.tempBins = rows => {
    const edges=[-Infinity,0,5,10,15,20,Infinity];
    return edges.slice(0,-1).map((lo,i)=>{
      const hi=edges[i+1], group=rows.filter(r=>r.temp>=lo&&r.temp<hi);
      return {lo,hi,n:group.length,withdrawal:group.length>=5?median(group.map(r=>r.withdrawal)):null,
        generation:group.length>=5?median(group.map(r=>r.generation)):null};
    });
  };
  G.build = (gas,genParts,wxParts,from,to) => {
    const days=dayList(from,to), gm=gasMap(gas), em=hourlyMap(genParts,"gas","generation"),
      wm=hourlyMap(wxParts,"temp","weather");
    const rows=days.map(day=>{
      const start=G.gasStart(day), end=G.gasStart(G.addDays(day,1));
      let nGen=0,nTemp=0,e=0,temp=0;
      const hours=(end-start)/H;
      if(start!==null&&end!==null) for(let t=start;t<end;t+=H) {
        const g=em.get(t),w=wm.get(t);
        if(finite(g)){nGen++;e+=g;}
        if(finite(w)){nTemp++;temp+=w;}
      }
      return {day,hours,nGen,nTemp,
        withdrawal:gm.get(day)?.withdrawal??null,inventory:gm.get(day)?.inventory??null,
        generation:hours>0&&nGen===hours?e/1000:null,
        temp:hours>0&&nTemp===hours?temp/hours:null};
    });
    const common=rows.filter(r=>[r.withdrawal,r.generation,r.temp].every(finite));
    const coverage={withdrawal:rows.filter(r=>finite(r.withdrawal)).length,
      inventory:rows.filter(r=>finite(r.inventory)).length,
      generation:rows.filter(r=>finite(r.generation)).length,temp:rows.filter(r=>finite(r.temp)).length,
      common:common.length,days:rows.length};
    const eligible=common.length>=MIN_PAIRS && common.length/rows.length>=MIN_COVERAGE;
    return {rows,common,coverage,eligible,bins:eligible?G.tempBins(common):[],stats:eligible?{
      withdrawalMean:mean(common.map(r=>r.withdrawal)),generationMean:mean(common.map(r=>r.generation)),
      tempMean:mean(common.map(r=>r.temp)),
      tempWithdrawal:G.pearson(common,"temp","withdrawal"),
      tempGeneration:G.pearson(common,"temp","generation"),
      generationWithdrawal:G.pearson(common,"generation","withdrawal")
    }:null};
  };

  // Read only already-published yearly partitions announced by their manifests.
  // No data collection, no shared GFHist state mutation, no monthly fallback.
  G.load = async function(gas,demo,days,get) {
    if(![30,90,365].includes(days)||!!gas?.demo!==demo) throw Error("mode");
    const hr=demo?"demo-hist/":"hist/",wr=demo?"demo-wx/":"wx/";
    const [hm,wm]=await Promise.all([get(hr+"manifest.json"),get(wr+"manifest.json")]);
    if(!!hm?.demo!==demo||!!wm?.demo!==demo) throw Error("mode");
    const gen=hm?.zones?.HU?.cats?.generation;
    if(!Array.isArray(gen?.years)||!gen.series?.includes("gas")||!Array.isArray(wm?.years)) throw Error("archive");
    const ag=gas?.agsi;
    const gasDates=Array.isArray(ag?.dates)?ag.dates.filter(validDay).sort():[];
    const lastListed=gasDates[gasDates.length-1];
    const gasLast=validDay(ag?.hu_last_day)&&lastListed?([ag.hu_last_day,lastListed].sort()[0]):lastListed;
    const endDays=[gasLast,G.lastComplete(gen.last),G.lastComplete(wm.last)];
    if(endDays.some(d=>!validDay(d))) throw Error("archive");
    const to=endDays.sort()[0], from=G.addDays(to,1-days);
    const years=[];
    const next=G.addDays(to,1);
    for(let y=+from.slice(0,4); y<=+next.slice(0,4);y++) years.push(y);
    let missing=0;
    async function read(root,man,year,rel) {
      // Only a listed file in a published archive is eligible.
      const hash=man.files?.[rel];
      if(!hash) {missing++;return null;}
      try {const p=await get(root+rel+"?v="+encodeURIComponent(hash));if(p?.year!==year || (!demo && p.demo===true)){missing++;return null;}return p;}
      catch(_){missing++;return null;}
    }
    const [gp,wp]=await Promise.all([
      Promise.all(years.map(y=>gen.years.includes(y)?read(hr,hm,y,"h/HU/"+y+"/generation.json"):null)),
      Promise.all(years.map(y=>wm.years.includes(y)?read(wr,wm,y,"h/"+y+".json"):null))
    ]);
    return {...G.build(gas,gp,wp,from,to),from,to,gasLast,genLast:G.lastComplete(gen.last),
      wxLast:G.lastComplete(wm.last),missing,demo,
      wxPlaces:Array.isArray(wm.places)?wm.places.length:null,wxMinPlaces:Number.isInteger(wm.min_places)?wm.min_places:null,wxLicense:typeof wm.license==="string"?wm.license:null};
  };

  const tr=(hu,en)=>root.GFI18n?.language==="en"?en:hu;
  const fmt=(v,d=1)=>finite(v)?new Intl.NumberFormat(tr("hu-HU","en-GB"),{
    maximumFractionDigits:d,minimumFractionDigits:d}).format(v):"–";

  G.mount = function(host,gas,demo) {
    let result=null, state="idle", request=0, days=90, pair="tempWithdrawal";
    const cache=new Map();
    function node(parent,tag,value,cls) {
      const el=document.createElement(tag);if(value!=null)el.textContent=value;
      if(cls)el.className=cls;parent.append(el);return el;
    }
    const header=node(host,"h3");
    const controls=node(host,"div",null,"gaslink-controls");
    const label=node(controls,"label"), sel=node(controls,"select");
    sel.id="gzLinkDays";label.htmlFor=sel.id;
    [30,90,365].forEach(n=>{const o=node(sel,"option");o.value=n;});
    sel.value=days;
    const button=node(controls,"button");button.type="button";button.className="chip";
    const status=node(host,"p",null,"hint");status.setAttribute("role","status");
    const body=node(host,"div");
    function clear() {
      body.querySelectorAll(".chart").forEach(c=>root.GFChart.destroy(c));
      body.replaceChildren();
    }
    function labels() {
      header.textContent=tr("Magyarország: tárolói kivétel, időjárás és gázerőművek","Hungary: gas storage, weather and gas-fired generation");
      label.textContent=tr("Időszak","Period");
      [...sel.options].forEach(o=>o.textContent=o.value+tr(" gáznap"," gas days"));
      button.textContent=state==="loading"?tr("Betöltés…","Loading…"):tr("Elemzés betöltése","Load analysis");
      button.disabled=state==="loading";sel.disabled=state==="loading";
      status.textContent=state==="idle"?tr("A meglévő adattárakból számolt, azonos gáznapra igazított elemzés.","Analysis from existing archives, aligned to the same gas day."):
        state==="loading"?tr("Történeti adatok betöltése…","Loading archived data…"):
        state==="error"?tr("Nincs megfelelő közös történeti adattár. Próbáld később.","No compatible common historical archive. Try again later."):"";
    }
    function draw() {
      clear();labels();if(state!=="ready"||!result)return;
      const r=result,c=r.coverage;
      status.textContent=r.from+" – "+r.to+" · "+c.common+"/"+c.days+tr(" teljes közös gáznap"," complete common gas days")+(demo?" · DEMO":"");
      node(body,"p",tr("Forrás: GIE AGSI+; ENTSO-E nettó gázerőművi villamosenergia-termelés; Open-Meteo/ERA5 újraelemzés (magyarországi pontok átlaga, becslés). A gáznap budapesti idő szerint 06:00-tól 06:00-ig tart, óraátállításkor 23 vagy 25 órás.",
        "Sources: GIE AGSI+; ENTSO-E net gas-fired electricity generation; Open-Meteo/ERA5 reanalysis (mean of Hungarian locations, estimate). Gas days run 06:00–06:00 Budapest time and have 23 or 25 hours at DST changes."),"now-detail-note");
      if(r.wxPlaces&&r.wxMinPlaces) node(body,"p",tr("Időjárás: ", "Weather: ")+r.wxPlaces+
        tr(" pontból legalább ", " locations, at least ")+r.wxMinPlaces+tr(" érvényes pont óránként a forrás szerint."," valid locations per hour according to source metadata."),"now-detail-note");
      if(r.wxLicense) node(body,"small",tr("Időjárási forrás licence: ","Weather source licence: ")+tr(r.wxLicense,r.wxLicense.replace("nem kereskedelmi használat","non-commercial use")));
      node(body,"p",tr("Utolsó közölt gáznap a források szerint: AGSI+ ","Last reported gas day by source: AGSI+ ")+r.gasLast+" · ENTSO-E "+r.genLast+" · ERA5 "+r.wxLast+(r.missing?tr(" · Nem olvasható partíciók: "," · Unavailable partitions: ")+r.missing:""),"now-detail-note");
      const grid=node(body,"div",null,"gaslink-grid");
      const defs=[
        ["inventory",tr("Tárolt földgáz (közölt készlet)","Gas in storage (reported inventory)"),"TWh","#8170B0"],
        ["withdrawal",tr("Nettó tárolói kivétel","Net storage withdrawal"),"GWh", "#CE9069"],
        ["temp",tr("Átlaghőmérséklet (becsült)","Mean temperature (estimated)"),"°C","#4989C3"],
        ["generation",tr("Gázerőművi villamos energia","Gas-fired electricity"),"GWh","#168779"]
      ];
      for(const [id,title,unit,color] of defs) {
        const pane=node(grid,"div");
        node(pane,"h4",title);
        node(pane,"p",c[id]+"/"+c.days+tr(" teljes nap"," complete days"),"hint");
        if(!c[id]){node(pane,"p",tr("Nincs adat","No data"));continue;}
        const ch=node(pane,"div");ch.id="gzLink-"+id;
        root.GFChart.line(ch,{title,unit,labels:r.rows.map(x=>x.day.slice(5)),longLabel:i=>r.rows[i].day+" · "+r.rows[i].hours+" h",
          series:[{id,label:title,color,values:r.rows.map(x=>x[id])}],height:200,zero:id==="withdrawal",
          exportLabel:r.from+" – "+r.to+(demo?" · DEMO":"")});
      }
      node(body,"p",tr("A készlet állapotjelző (TWh); a nettó kivétel a gáznapon kitárolt mínusz betárolt mennyiség. A tárolói GWh a földgáz energiája, a termelési GWh villamos energia; a két mennyiség nem azonos, és nem ad tüzelőanyag-hatásfokot.",
        "Inventory is a state quantity (TWh); net withdrawal is gas withdrawn minus gas injected during the gas day. Storage GWh represents gas energy; generation GWh represents electricity. They are not equivalent and do not establish fuel efficiency."),"now-detail-note");
      if(!r.stats){
        node(body,"p",tr("Az összefüggés számításához legalább 14 teljes közös nap és 70% lefedettség kell. Hiányzó és részleges órasorokat nem pótolunk.",
          "Correlation requires at least 14 complete common days and 70% coverage. Missing or partial hourly series are not filled."),"hint");
        return;
      }
      node(body,"h4",tr("Együttjárás a teljes közös gáznapokon","Association on complete common gas days"));
      const stats=node(body,"dl",null,"gaslink-stats");
      const temp = [tr("Hőmérséklet", "Temperature"), "°C"];
      const withdrawal = [tr("Nettó tárolói kivétel", "Net storage withdrawal"), "GWh"];
      const generation = [tr("Gázerőművi villamos energia", "Gas-fired electricity"), "GWh"];
      const pairs = [
        ["tempWithdrawal", "temp", "withdrawal", temp, withdrawal],
        ["tempGeneration", "temp", "generation", temp, generation],
        ["generationWithdrawal", "generation", "withdrawal", generation, withdrawal]
      ];
      const pairLabel = node(body, "label", tr("Szórásdiagram tengelyei", "Scatter plot axes"));
      pairLabel.htmlFor = "gzLinkPair";
      const picker = node(body, "select");
      picker.id = pairLabel.htmlFor;
      const scatter = node(body, "div");
      scatter.id = "gzLinkScatter";
      for (const [key, , , x, y] of pairs) {
        const name = x[0] + " / " + y[0], row = node(stats, "div");
        node(row, "dt", name);
        node(row, "dd", finite(r.stats[key]) ? "r = " + fmt(r.stats[key], 2) : tr("Nem számítható", "Not computable"));
        node(picker, "option", name).value = key;
      }
      picker.value = pair;
      function drawPair() {
        const [, x, y, xAxis, yAxis] = pairs.find(p => p[0] === pair);
        root.GFChart.scatter(scatter, {
          points: r.common.map(d => ({x:d[x], y:d[y], day:d.day})),
          xLabel:xAxis[0], xUnit:xAxis[1], yLabel:yAxis[0], yUnit:yAxis[1],
          title:yAxis[0], pointLabel:p=>p.day, trend:false
        });
      }
      picker.addEventListener("change", () => { pair = picker.value; drawPair(); });
      drawPair();
      const exportButton = node(body, "button", tr("Közös gáznapok letöltése (CSV)", "Download common gas days (CSV)"), "chip");
      exportButton.type = "button";
      exportButton.onclick = () => root.GFChart.csv("europhase-gas-" + r.from + "-" + r.to + (demo ? "-DEMO" : "") + ".csv",
        [tr("Gáznap", "Gas day"), tr("Órák", "Hours"), ...[temp, withdrawal, generation].map(a=>a[0]+" ("+a[1]+")")],
        r.common.map(d => [d.day, d.hours, d.temp, d.withdrawal, d.generation]), {dec: tr(",", ".")});
      node(body,"h4",tr("Napi energiamennyiségek hőmérsékleti sávonként","Daily energy by temperature band"));
      const tbl=node(body,"div",null,"tbl gaslink-table"), table=node(tbl,"table");
      const head=node(node(table,"thead"),"tr");
      for(const name of [tr("Hőmérséklet (°C)","Temperature (°C)"),tr("Nap","Days"),
        tr("Nettó kivétel (GWh)","Net withdrawal (GWh)"),tr("Gázerőművi villamos energia (GWh)","Gas-fired electricity (GWh)")]){
        const th=node(head,"th",name);th.scope="col";
      }
      const tbody=node(table,"tbody");
      for(const b of r.bins){
        const row=node(tbody,"tr");
        const band=!finite(b.lo)?"< "+b.hi:!finite(b.hi)?"≥ "+b.lo:b.lo+" – < "+b.hi;
        const th=node(row,"th",band);th.scope="row";
        for(const v of [b.n,fmt(b.withdrawal),fmt(b.generation)])node(row,"td",String(v));
      }
      node(body,"small",tr("Mediánok az azonos teljes gáznapokon. Sávonként legalább 5 nap szükséges; a kevesebb mint 5 napos sávnál nincs érték.",
        "Medians on the identical complete gas days. Each band requires at least five days; bands with fewer than five days show no value."));
      node(body,"p",tr("Pearson-féle korreláció, azonos teljes napokon. Az évszak, a fűtési és ipari igény, az import és más tényezők is befolyásolják; az együttjárás önmagában nem bizonyít ok-okozati kapcsolatot vagy gázerőművi gázfogyasztást.",
        "Pearson correlation on identical complete days. Season, heating and industrial demand, imports and other factors influence the figures; association alone proves neither causation nor power plant gas consumption."),"now-detail-note");
    }
    button.addEventListener("click",async()=>{
      days=Number(sel.value);const token=++request;state="loading";result=null;draw();
      try{
        if(!cache.has(days))cache.set(days,await G.load(gas,demo,days,url=>root.GF.getJson(url,{static:url.includes("?v=")})));
        if(token!==request||!host.isConnected)return;
        result=cache.get(days);state="ready";draw();
      }catch(_){if(token===request&&host.isConnected){state="error";draw();}}
    });
    sel.addEventListener("change",()=>{request++;state="idle";result=null;draw();});
    function language(){if(!host.isConnected){document.removeEventListener("gf-language",language);return;}draw();}
    document.addEventListener("gf-language",language);labels();
  };
  root.GFGasLink=G;
  if(typeof module!=="undefined"&&module.exports)module.exports=G;
})(typeof window!=="undefined"?window:globalThis);

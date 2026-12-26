/* Every replay frame is keyed by UTC hour. Missing series remain unavailable. */
(function () {
  "use strict";
  const categories = ["load", "generation", "flow_physical", "price_da"];
  const tr = (hu, en) => window.GFI18n?.language === "en" ? en : hu;

  async function frames(reader, day, last) {
    const results = await Promise.all(categories.map(cat => reader.hasHourly("HU", cat)
      ? reader.query({zone:"HU", cat, res:"h", from:day, to:day}).catch(() => null) : null));
    const indexes = results.map(result => new Map(result?.keys.map((t, i) => [t, i])));
    if (!results.some(result => result?.keys.length)) return [];
    const rows = [];
    const end = reader.midnight(reader.addDays(day, 1));
    for (let t = reader.midnight(day); t < end && t <= last; t += 3600) {
      function value(group, key) {
        const v = results[group]?.series[key]?.[indexes[group].get(t)];
        return Number.isFinite(v) ? v : null;
      }
      const generation = GFSystem.TECH.map(([key]) => value(1, key));
      const borders = GFSystem.BORDERS.map(([code, name]) => ({code, name, net:value(2, code)}));
      const genComplete = generation.every(Number.isFinite);
      const netComplete = borders.every(b => b.net !== null);
      rows.push({replay:true, ts:new Date(t * 1000).toISOString(), borders, genComplete, netComplete,
        load:value(0, "load"), price:value(3, "price"),
        genTotal:genComplete ? generation.reduce((a,b) => a+b, 0) : null,
        net:netComplete ? borders.reduce((a,b) => a+b.net, 0) : null});
    }
    return rows;
  }

  function mount(box, snapshot, live, change, signal) {
    const panel = document.createElement("section");
    panel.className = "map-replay";
    panel.innerHTML = '<header><h3></h3><button type="button" class="switch"></button></header><div class="timeline" hidden><input type="date"><button type="button" class="play"></button><input type="range" min="0" step="1"></div><time></time><dl></dl><p></p>';
    (box.querySelector(".map-side") || box).append(panel);
    const get = selector => panel.querySelector(selector);
    const date = get('[type="date"]'), range = get('[type="range"]'), play = get(".play");
    const reader = GFHist.createReader();
    let ready, last, archive = false, rows = [], index = 0, pending = false, timer, version = 0;
    const liveFrame = live && {...live, price:GFDay.hourlyPrice(snapshot.D, [live.ts])[0]};
    const labels = [["Termelés","Generation"],["Fogyasztás","Demand"],["Nettó import","Net imports"],["Másnapi ár","Day-ahead price"]];
    for (let i = 0; i < labels.length; i++) {
      const pair = document.createElement("div");
      pair.innerHTML = "<dt></dt><dd></dd>";
      get("dl").append(pair);
    }
    function stop() { clearInterval(timer); timer = null; }
    function draw() {
      const frame = archive ? rows[index] : liveFrame;
      const locale = window.GFI18n?.locale() || "hu-HU";
      const format = (v, unit) => Number.isFinite(v) ? new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(v) + " " + unit : tr("Nincs adat","No data");
      get("h3").textContent = tr("Órás rendszermérleg","Hourly system balance");
      get(".switch").textContent = archive ? tr("Vissza a pillanatképhez","Back to snapshot") : tr("Archív visszajátszás","Archive replay");
      get(".timeline").hidden = !archive;
      get("dl").hidden = !archive; // live: the same four values are already in the headline cards above
      date.setAttribute("aria-label",tr("Archív nap","Archive date"));
      range.setAttribute("aria-label",tr("Kiválasztott óra","Selected hour"));
      range.disabled = play.disabled = pending || rows.length < 2;
      play.textContent = timer ? tr("Szünet","Pause") : tr("Lejátszás","Play");
      const stamp = frame ? new Intl.DateTimeFormat(locale,{timeZone:"Europe/Budapest",year:"numeric",month:"short",day:"numeric",hour:"2-digit",minute:"2-digit",timeZoneName:"shortOffset"}).format(new Date(frame.ts)) : "";
      get("time").textContent = stamp || (pending ? tr("Betöltés…","Loading…") : tr("Nincs órás adat","No hourly data"));
      range.setAttribute("aria-valuetext",stamp);
      const net = frame?.netComplete || frame?.netOnly ? frame.net : null;
      const gen = frame?.genComplete ? frame.genTotal : null;
      const values = [gen,frame?.load,net,frame?.price];
      [...get("dl").children].forEach((el,i) => {
        el.firstChild.textContent = tr(...labels[i]);
        el.lastChild.textContent = format(values[i],i === 3 ? "€/MWh" : "MW");
      });
      const missing = frame?.borders.filter(b => b.net == null).map(b => b.code) || [];
      let note = "";
      if (frame?.load > 0 && net != null) {
        note = tr("A nettó import a fogyasztás arányában","Net imports as a share of demand") + " " + format(net/frame.load*100,"%") + ". ";
        if (gen != null) note += tr("Fogyasztás − termelés − nettó import","Demand − generation − net imports") + " = " + format(frame.load-gen-net,"MW") + ". ";
      }
      if (missing.length) note += tr("Hiányzó határadatok","Missing border readings") + " · " + missing.join(", ");
      get("p").textContent = note;
    }
    function select(i) {
      index = i; range.value = i;
      change(rows[i] || {replay:true,borders:[]}); draw();
    }
    async function readDay() {
      const id = ++version;
      stop(); pending = true; rows = []; select(0);
      try {
        ready ||= reader.init({root:snapshot.demo ? "demo-hist/" : "hist/"});
        await ready;
        if (signal.aborted || id !== version) return;
        const bounds = categories.filter(c => reader.hasHourly("HU",c)).map(c => reader.avail("HU",c));
        if (!bounds.length) { ready = null; return; }
        last = Math.min(Math.floor(snapshot.nowMs/1000),Math.max(...bounds.map(a => a.last)));
        date.min = reader.day(Math.min(...bounds.map(a => a.first))); date.max = reader.day(last);
        if (!date.value) date.value = reader.day(Math.min(last,reader.avail("HU","load")?.last ?? last));
        const result = date.validity.valid ? await frames(reader,date.value,last) : [];
        if (signal.aborted || id !== version) return;
        rows = result;
        range.max = Math.max(0,rows.length-1);
        select(0);
      } finally { if (!signal.aborted && id === version) { pending = false; draw(); } }
    }
    get(".switch").onclick = () => {
      archive = !archive;
      if (archive) readDay();
      else { version++; stop(); pending = false; change(null); draw(); }
    };
    date.onchange = readDay;
    range.oninput = () => { stop(); select(Number(range.value)); };
    play.onclick = () => {
      if (timer) stop();
      else {
        if (index === rows.length-1) select(0);
        timer = setInterval(() => { if (index+1 < rows.length) select(index+1); if (index === rows.length-1) { stop(); draw(); } },1200);
      }
      draw();
    };
    document.addEventListener("visibilitychange",() => { if (document.hidden) {stop(); draw();} },{signal});
    document.addEventListener("gf-language",draw,{signal});
    signal.addEventListener("abort",stop,{once:true});
    draw();
  }
  window.GFMapReplay = {mount,frames};
})();

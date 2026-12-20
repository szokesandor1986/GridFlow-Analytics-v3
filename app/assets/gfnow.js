/* GridFlow Analytics – kezdőképernyő (GFNow): kulcsszámok, vezénylőtábla-térkép határáramlásokkal és erőművekkel, csendes figyelő sor.
   Az adatok a GFSystem.model-ből (tesztelt: fogyasztás, termelés, határok, frekvencia) és a GFAlert.detect-ből jönnek; semmit nem találunk ki:
   ahol nincs adat, „nincs adat” áll, nem nulla. A tiszta részek (priceNow, flowGeometry, watchModel) Node-ban tesztelhetők (tests/test_gfnow.js). */
(function (root) {
  "use strict";
  var N = {};
  function tr(hu, en) { return root.GFI18n?.language === "en" ? en : hu; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  // A számformátum a nyelvet követi (magyar: tizedesvessző; angol: tizedespont). A formázókat nyelvenként egyszer hozzuk létre.
  var NFC = {};
  function nfmt(lo, hi) { var loc = tr("hu-HU", "en-GB"), k = loc + lo + hi; return NFC[k] || (NFC[k] = new Intl.NumberFormat(loc, { minimumFractionDigits: lo, maximumFractionDigits: hi })); }
  function f0(v) { return num(v) ? nfmt(0, 0).format(Math.round(v)) : "–"; }
  function f3(v) { return num(v) ? nfmt(3, 3).format(v) : "–"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var hm = new Intl.DateTimeFormat("hu-HU", { timeZone: "Europe/Budapest", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  var dateFormatters = {};
  var dhm = { format: function (date) {
    var locale = tr("hu-HU", "en-GB");
    var fmt = dateFormatters[locale] || (dateFormatters[locale] = new Intl.DateTimeFormat(locale, { timeZone: "Europe/Budapest", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
    return fmt.format(date);
  } };

  // Delivery cadence changes at the local-day boundary where quarter-hour slots begin.
  // Never reuse an earlier quote across a missing delivery slot.
  N.priceNow = function (D, nowMs, zone) {
    zone = zone || "HU";
    var P = D?.prices, T = P?.ts;
    if (!Number.isFinite(nowMs) || !Array.isArray(T) || !Array.isArray(P.zones?.[zone])) return null;
    const H = 3600e3, Q = H / 4;
    const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Budapest" });
    const firstQuarter = T.find(s => Number.isFinite(Date.parse(s)) && Date.parse(s) % H !== 0 && Date.parse(s) % Q === 0);
    const boundary = firstQuarter ? date.format(new Date(firstQuarter)) : null;
    const step = boundary && date.format(new Date(nowMs)) >= boundary ? Q : H;
    const start = Math.floor(nowMs / step) * step;
    const i = T.findIndex(t => Date.parse(t) === start);
    if (i < 0 || !num(P.zones[zone][i]) || T.some((t, j) => j !== i && Date.parse(t) === start)) return null;
    return { v: P.zones[zone][i], ts: T[i], stepMinutes: step / 60000, end: new Date(start + step).toISOString() };
  };
  // A legutóbbi teljes óra fizikai nettó határárama (data.json); null, ha nincs teljes, nem jövőbeli óra. + import, − export.
  N.latestNet = function (D, nowMs) {
    var T = D && D.hourly_ts, V = D && D.net_import_mw;
    if (!Array.isArray(T) || !Array.isArray(V)) return null;
    for (var i = T.length - 1; i >= 0; i--) {
      if (Date.parse(T[i]) <= nowMs && num(V[i]) && D.complete && D.complete[i] === true) return { net: V[i], ts: T[i] };
    }
    return null;
  };
  // Mit írjon ki az oldal, ha az ENTSO-E a gyűjtéskor nem adott fogyasztási és termelési adatot; üres, ha minden rendben.
  N.outageNote = function (E, m, stamp, t) {
    if (!E || E.demo) return "";
    var f = E.filled, held = f && (f.load || f.generation);
    var lacking = !E.load || !Array.isArray(E.load.actual) || !E.generation;
    if (!held && !(lacking && !m)) return "";
    var head = t("Az ENTSO-E a legutóbbi gyűjtéskor (", "At the last collection (") + stamp(E.generated_utc) +
      t(") nem adta át a fogyasztási és termelési adatokat.", ") ENTSO-E did not return demand and generation data.");
    if (held && m) return head + " " + t("Az itt látható értékek korábban megőrzött mérések; a rendszerkép órája: ",
      "The values shown are previously stored measurements; the system picture is for ") + stamp(m.ts) +
      t(". A frekvencia és az ár frissebb, a saját időpontjával.", ". Frequency and price are newer and carry their own timestamps.");
    return head + " " + t("A frekvencia, a határáramlás és az ár látszik; a többi a következő sikeres gyűjtéssel tér vissza.",
      "Frequency, border flows and price are shown; the rest returns with the next successful collection.");
  };
  function deliveryLabel(price) {
    const dt = new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), {
      timeZone: "Europe/Budapest", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZoneName: "shortOffset"
    });
    return dt.format(new Date(price.ts)) + " – " + dt.format(new Date(price.end)) +
      " · " + (price.stepMinutes === 15 ? tr("15 perces ár", "15-min price") : tr("órás ár", "Hourly price"));
  }
  // Árszín-skála: 0..1 a zónák közötti min–max szerint (egyszínű, sötétedő); null, ha nincs ár.
  N.priceScale = function (vals) {
    var a = vals.filter(num); if (!a.length) return function () { return null; };
    var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a), sp = hi - lo;
    return function (v) { return num(v) ? (sp > 0 ? (v - lo) / sp : 0.5) : null; };
  };

  // Áramlási nyíl geometriája a szomszéd országhoz: belépési pont a magyar határon + kifelé mutató egységvektor. null, ha nem számolható.
  // huRings: GFMap.parsePath(GFMapData.hu); anchor: [x,y] a szomszéd címkepontja; len: a nyíl hossza nézetpontban.
  N.flowGeometry = function (huRings, anchor, len) {
    var all = []; huRings.forEach(function (r) { all = all.concat(r); });
    if (!all.length || !anchor) return null;
    var cx = 0, cy = 0; all.forEach(function (p) { cx += p[0]; cy += p[1]; }); cx /= all.length; cy /= all.length;
    var e = root.GFMap.entry(huRings, anchor[0], anchor[1], cx, cy); if (!e) return null;
    var dx = anchor[0] - e[0], dy = anchor[1] - e[1], d = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
    return { entry: e, out: [e[0] + ux * len, e[1] + uy * len], u: [ux, uy] };
  };

  // A figyelő sor modellje a GFAlert.detect kimenetéből.
  N.watchModel = function (R) {
    if (!R) return { state: "nodata", lines: [], nOk: 0, nNo: 0 };
    var nOk = R.checks.filter(function (c) { return c.state === "ok"; }).length, nNo = R.checks.filter(function (c) { return c.state === "nodata"; }).length;
    return { state: R.alerts.length ? "alert" : nOk ? "calm" : "nodata", lines: R.alerts.slice(0, 3).map(function (a) { return { title: a.title, value: a.value, unit: a.unit, when: a.when, summary: a.summary, level: a.level, kind: a.kind }; }),
      n: R.alerts.length, nOk: nOk, nNo: nNo };
  };


  // Számjegyek szépen „beúsznak”: a kijelzett érték hu-HU formátumú szövegből olvasható vissza, és ugyanazzal a tizedesszámmal fut fel.
  // Csak vizuális átmenet a már lekért értékig; a végén mindig az eredeti szöveg áll, így semmilyen közbenső szám nem „adat”.
  N.parseHu = function (t) {
    var raw = String(t == null ? "" : t).replace(/[\s\u00a0\u202f]/g, "");
    var x = root.GFI18n?.language === "en" ? raw.replace(/,/g, "") : raw.replace(",", ".");
    return /^-?\d+(\.\d+)?$/.test(x) ? { v: parseFloat(x), d: (x.split(".")[1] || "").length } : null;
  };
  N.easeOut = function (t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return 1 - Math.pow(1 - t, 3); };
  N.countUp = function (el, ms) {
    var q = el && el.firstChild && el.firstChild.nodeType === 3 ? el.firstChild : null; if (!q) return false;
    var orig = q.nodeValue, p = N.parseHu(orig); if (!p) return false;
    var mm = root.matchMedia && root.matchMedia("(prefers-reduced-motion: no-preference)"); if (!mm || !mm.matches) return false;
    if (root.document && root.document.hidden) return false;
    var fmt = nfmt(p.d, p.d), t0 = null, done = false;
    root.setTimeout(function () { done = true; q.nodeValue = orig; }, (ms || 800) + 250); // háttérlapon a rAF áll: az eredeti szöveg mindenképp visszakerül
    function step(ts) {
      if (done) return;
      if (t0 == null) t0 = ts;
      var k = (ts - t0) / (ms || 800);
      if (k >= 1) { done = true; q.nodeValue = orig; return; }
      q.nodeValue = fmt.format(p.v * N.easeOut(k));
      root.requestAnimationFrame(step);
    }
    root.requestAnimationFrame(step); return true;
  };

  // ------------------------------------------------------------------ nézet
  // Controls stay in the daily section; chart calculations are in GFDay.
  function renderBattery(host, day, opts, selectComplete, demo) {
    host.querySelectorAll(".chart").forEach(chart => chart._gfc?.ro?.disconnect());
    host.replaceChildren();
    function add(parent, tag, content, cls) {
      const el = document.createElement(tag);
      if (content != null) el.textContent = content;
      if (cls) el.className = cls;
      parent.append(el); return el;
    }
    add(host, "h3", tr("Akkumulátoros tárolás · csúcscsökkentés", "Battery storage · peak shaving"));
    add(host, "p", tr("Számítás a kiválasztott nap közölt nettó terheléséből. Szemléltető forgatókönyv.",
      "Calculated from the selected day's reported net load. Illustrative scenario.") + (demo ? " · DEMO" : ""), "now-detail-note");
    const c = root.GFDay.batteryScenario(day, opts.power, opts.power * opts.hours);
    if (!c) {
      add(host, "p", tr("A szimulációhoz teljes nap szükséges, előrejelzett vagy hiányzó órák nélkül.",
        "A complete day is required, without forecast or missing hours."));
      const b = add(host, "button", tr("Legutóbbi teljes nap kiválasztása", "Select latest complete day"));
      b.type = "button";
      b.addEventListener("click", () => { if (!selectComplete()) {
        b.disabled = true; b.textContent = tr("Nincs teljes nap", "No complete day available");
      } });
      return;
    }
    const controls = add(host, "div", null, "storage-controls");
    function control(name, values, key, unit) {
      const label = add(controls, "label", name);
      const select = add(label, "select");
      select.dataset.storage = key;
      values.forEach(v => {
        const opt = add(select, "option", v + " " + unit); opt.value = v;
      });
      select.value = opts[key];
      select.addEventListener("change", () => {
        opts[key] = Number(select.value);
        renderBattery(host, day, opts, selectComplete, demo);
        host.querySelector('[data-storage="' + key + '"]').focus({preventScroll:true});
      });
    }
    control(tr("Teljesítmény ", "Power "), [100, 200, 500, 1000], "power", "MW");
    control(tr("Tárolási idő ", "Duration "), [1, 2, 4, 8], "hours", "h");
    add(controls, "span", f0(opts.power*opts.hours) + " MWh · " + tr("90% ciklushatásfok","90% round-trip efficiency"));
    const metrics = add(host, "dl", null, "storage-metrics");
    const metric = (label, value) => {
      const cell = add(metrics, "div");
      add(cell, "dt", label); add(cell, "dd", value);
    };
    metric(tr("Nettó terhelési csúcs", "Net load peak"), f0(c.peakBefore) + " → " + f0(c.peakAfter) + " MW");
    metric(tr("Csúcs mérséklése", "Peak reduction"), f0(Math.max(0,c.peakBefore-c.peakAfter)) + " MW");
    metric(tr("Töltés / kisütés", "Charge / discharge"), f0(c.charged) + " / " + f0(c.discharged) + " MWh");
    metric(tr("Energiaveszteség", "Energy losses"), f0(Math.max(0,c.losses)) + " MWh");
    const labels = day.ts.map(t => hm.format(new Date(t)));
    const longLabel = i => dhm.format(new Date(day.ts[i])) + " / " + day.ts[i];
    const charts = add(host,"div",null,"storage-charts");
    const powerPane = add(charts,"div");
    add(powerPane,"h4",tr("Órás nettó terhelés","Hourly net load"));
    const chart = add(powerPane,"div"); chart.id = "nowStoragePower";
    const series = [
      {id:"baseline",label:tr("Nettó terhelés","Net load"),values:day.nl.values,color:"#84909d"},
      {id:"adjusted",label:tr("Tárolóval","With battery"),values:c.residual,color:"#168779"}];
    const exportLabel = day.day + tr(" · SZIMULÁCIÓ"," · SIMULATION") + (demo?" · DEMO":"");
    root.GFChart.line(chart,{exportLabel,labels,longLabel,series,unit:"MW",title:tr("Órás nettó terhelés","Hourly net load"),height:215});
    const socPane = add(charts,"div");
    add(socPane,"h4",tr("Töltöttség az óra végén","End-of-hour state of charge"));
    const soc = add(socPane,"div"); soc.id = "nowStorageSOC";
    root.GFChart.line(soc,{exportLabel,labels,longLabel,series:[
      {id:"soc",label:tr("Óra végi tárolt energia","End-of-hour stored energy"),values:c.stored,color:"#8170B0"},
      {id:"capacity",label:tr("Energiakapacitás","Energy capacity"),values:day.ts.map(()=>opts.power*opts.hours),color:"#84909d",dash:"5 4"}
    ],unit:"MWh",title:tr("Töltöttség","State of charge"),height:215,zero:true});
    add(host,"p",tr("A modell 50%-os kezdő és záró töltöttséggel dolgozik; a legkisebb megvalósítható órás csúcsot a teljes nap ismeretében keresi. A teljesítmény- és energialimiteket, valamint a 90%-os ciklushatásfokot figyelembe veszi. Hálózati korlátok, tartalékok és piaci költségek nélkül.",
      "Starts and ends at 50% state of charge; finds the lowest feasible hourly peak using full-day hindsight. Includes power and energy limits and 90% round-trip efficiency. Excludes grid limits, reserves and market costs.") + (demo?" · DEMO":""),"now-detail-note");
  }

  function renderRampComponents(host, day, demo) {
    const tr = (hu, en) => root.GFI18n?.language === "en" ? en : hu;
    const info = root.GFDay.rampComponents(day);
    const chart = host.querySelector(".ramp-bars");
    const note = host.querySelector(".ramp-basis");
    const controls = host.querySelector(".ramp-controls");
    const slider = controls.querySelector("input");
    const play = controls.querySelector("button");
    const interval = host.querySelector(".ramp-window");
    host.stopReplay?.();
    root.GFChart.destroy(chart);
    host.hidden = !info;
    if (!info) return;
    controls.hidden = !info.source;
    const locale = root.GFI18n?.locale() || "hu-HU";
    const hour = new Intl.DateTimeFormat(locale, {hour:"2-digit", minute:"2-digit", timeZone:"Europe/Budapest"});
    const context = host.querySelector("dl");
    const {from, to} = day.ramp;
    const steps = info.source ? Array.from({length:to - from}, (_, i) => root.GFDay.rampComponents(day, from + i + 1)) : [];
    const values = steps.flatMap(step => step.values);
    const lower = Math.min(0, ...values), upper = Math.max(lower < 0 ? 0 : 1, ...values);
    const reduced = root.matchMedia("(prefers-reduced-motion: reduce)");
    const playLabel = tr("Lejátszás", "Play");
    let timer;
    function stop() {
      clearInterval(timer);
      timer = undefined;
      play.textContent = playLabel;
    }
    host.stopReplay = stop;
    play.hidden = reduced.matches;
    play.textContent = playLabel;
    slider.min = from + 1;
    slider.max = to;
    if (host.dataset.day !== day.day) slider.value = to;
    host.dataset.day = day.day;
    slider.parentElement.querySelector("span").textContent = tr("Órás visszajátszás", "Hourly replay");
    note.textContent = info.source === "measured" ?
      tr("Számítás közölt órás adatokból. A nap- és széltermelés csökkenése növeli a nettó terhelést.", "Calculated from reported hourly data. Falling solar and wind generation raises net load.") :
      info.source === "forecast" ? tr("Számítás előrejelzett órás értékekből.", "Calculated from forecast hourly values.") :
      tr("Az intervallum közölt és előrejelzett értékeket vegyít.", "The interval mixes reported and forecast values.");
    function draw(end) {
      const current = steps[end - from - 1] || info;
      const windowLabel = hour.format(new Date(day.ts[from])) + "–" + hour.format(new Date(day.ts[end]));
      interval.textContent = windowLabel;
      slider.setAttribute("aria-valuetext", windowLabel);
      if (info.source) {
        const title = tr("Az esti rámpa összetevői", "Evening ramp components") + " · " + windowLabel;
        root.GFChart.bars(chart, {
          title, exportLabel: day.day + " · " + title + (demo ? " · DEMO" : ""),
          labels: [tr("Terhelés", "Load"), tr("− Nap", "− Solar"), tr("− Szél", "− Wind"), tr("Nettó", "Net")],
          series: [{id:"contribution", label:tr("Számított változás", "Calculated change"), values:current.values, color:"#168779"}],
          unit:"MW", height:220, min:lower, max:upper, tickPx:46, noLegend:true
        });
      }
      context.replaceChildren();
      for (const [label, value, unit, decimals] of [
        [tr("Gázerőművi termelés", "Gas-fired generation"), current.context.gas, "MW", 0],
        [tr("Nettó import", "Net imports"), current.context.imports, "MW", 0],
        [tr("Órás day-ahead ár", "Hourly day-ahead price"), current.context.price, "€/MWh", 2]
      ]) {
        const row = document.createElement("div");
        const term = document.createElement("dt");
        const result = document.createElement("dd");
        term.textContent = label;
        const formatted = new Intl.NumberFormat(locale, {signDisplay:"exceptZero", maximumFractionDigits:decimals});
        result.textContent = num(value) ? formatted.format(value) + " " + unit : tr("nincs adat", "no data");
        row.append(term, result);
        context.append(row);
      }
    }
    slider.oninput = () => { stop(); draw(slider.valueAsNumber); };
    play.onclick = () => {
      if (timer || reduced.matches) { stop(); return; }
      slider.value = slider.min;
      draw(slider.valueAsNumber);
      play.textContent = tr("Megállítás", "Pause");
      timer = setInterval(() => {
        if (reduced.matches || document.hidden) { stop(); return; }
        slider.stepUp();
        draw(slider.valueAsNumber);
        if (slider.valueAsNumber === to) stop();
      }, 1100);
    };
    draw(info.source ? slider.valueAsNumber : to);
    host.querySelector(".ramp-context").textContent = tr("Közölt értékek változása ugyanebben az időablakban. A nettó import növekedése pozitív.", "Change in reported values over the same interval. An increase in net imports is positive.");
  }

  function renderCapture(host, c) {
    host.replaceChildren();
    function add(parent, tag, content) {
      const el = document.createElement(tag);
      if (content) el.textContent = content;
      parent.append(el);
      return el;
    }
    add(host, "h3", tr("Mennyit ért a napenergia a másnapi piacon?", "What was solar generation worth on the day-ahead market?"));
    const coverage = c.paired + "/" + c.expected + tr(" közös óra", " paired hours");
    if (c.weighted == null) {
      add(host, "p", coverage + " · " + (c.paired < c.expected ?
        tr("Az összehasonlításhoz válassz teljes napot.", "Select a complete day to compare prices.") :
        tr("Teljes órasor és pozitív napi napenergia-termelés szükséges.", "A complete day with positive solar output is required.")));
      return;
    }
    const fmt = v => nfmt(2, 2).format(Math.abs(v) < 0.005 ? 0 : v) + " €/MWh";
    const lo = Math.min(0, c.average, c.weighted), hi = Math.max(0, c.average, c.weighted);
    const scale = v => 100 * (v - lo) / (hi - lo || 1);
    function row(name, v) {
      const r = add(host, "div");
      r.className = "capture-row";
      add(r, "span", name);
      const track = add(r, "span");
      track.setAttribute("aria-hidden", "true");
      track.style.setProperty("--zero", scale(0) + "%");
      const bar = add(track, "i");
      bar.style.left = scale(Math.min(0, v)) + "%";
      bar.style.width = Math.abs(scale(v) - scale(0)) + "%";
      add(r, "strong", fmt(v));
    }
    row(tr("Napi átlagár", "Daily mean price"), c.average);
    row(tr("Napenergiával súlyozott ár", "Solar-weighted price"), c.weighted);
    add(host, "p", tr("Eltérés a napi átlagtól ", "Difference from daily mean ") +
      (c.delta >= 0.005 ? "+" : "") + fmt(c.delta) + " · " + coverage);
    add(host, "small", tr("A magyar másnapi piac órás átlagárait a közölt órás naperőművi termeléssel súlyozzuk. A mutató a termelés időzítésének hatását becsüli.",
      "Hourly Hungarian day-ahead prices are weighted by reported hourly solar output. This estimates the effect of generation timing."));
  }

  N.mount = function (host) {
    host._nowAbort?.abort();
    const controller = host._nowAbort = new AbortController();
    const mapAnchor = host.querySelector("#integrated-map");
    host.innerHTML = '<div class="now dash">' +
      '<header class="panel dash-top"><div class="dt-title"><h1>A magyar villamosenergia-rendszer állapota</h1><p class="now-lead">A nyilvános adatok legutóbbi közölt órája: mennyit fogyasztunk, ki termel, és merre áramlik a villamos energia a határokon.</p></div>' +
      '<div class="dt-freq" id="dtFreq" aria-live="off"></div><div class="dt-time"><p class="now-when" id="nowWhen"></p></div>' +
      '<dl class="now-nums dash-kpis" id="nowNums"><div><dt>Adatok betöltése…</dt><dd class="nd">–</dd></div></dl>' +
      '<div class="dt-pano" id="dtPano"></div></header>' +
      '<div class="watch panel" id="nowWatch" data-state="pending" aria-live="polite"><h2>Figyelő</h2><p>A rendkívüli jelenségek ellenőrzése…</p></div>' +
      '<p class="data-note" id="nowDataNote" role="status" data-i18n-ignore hidden></p>' +
      '<section class="panel now-scene" id="nowMotion" data-i18n-ignore hidden></section>' +
      '<section class="panel rz-wrap" id="rzHost" aria-labelledby="rzTitle"></section>' +
      '<section id="nowPulse" class="panel now-pulse" data-i18n-ignore hidden></section>' +
      '<nav class="dash-anchors" aria-label="Ugrás ezen a fejezeten belül"><a href="#nowMotion">Egy nap mozgásban</a><a href="#nowMapBox">Térkép</a><a href="#nowNums">Mutatók</a><a href="#nowPriceClock">Olcsó órák</a><a href="#nowWatch">Figyelő</a></nav>' +
      '<div class="panel now-map dash-map" id="nowMapBox"><div class="now-ctl" role="group" aria-label="Térképrétegek"><label><input type="checkbox" id="nlFlow" checked> Határáramlások</label><label><input type="checkbox" id="nlPlants" checked> Erőművek</label><label><input type="checkbox" id="nlGrid" checked> Átviteli hálózat</label><span class="now-ctl-h">Nagyítás: +/− gomb, dupla kattintás, Ctrl + görgő; EU gomb: Európa</span></div>' +
      '<div id="nowMap"></div><ul class="dash-chips" id="nowChips" aria-label="Határáramlások országonként" hidden></ul><div id="nowGridLg"></div><ul class="gm-legend" id="nowLegend" aria-label="Jelmagyarázat"></ul><p class="gm-key" id="nowKey"></p></div>' +
      '<section id="nowPriceClock" class="panel" data-i18n-ignore hidden></section>' +
      '<details class="panel now-extra"><summary>További elemzések: rendszerállapot, összetevők, napi lefolyás</summary>' +
      '<details class="panel now-detail"><summary id="nowDetailTitle">Részletes rendszerállapot</summary><p id="nowDetailTime" class="now-detail-note"></p><dl id="nowDetail" class="now-detail-grid"></dl></details>' +
      '<section class="panel now-system-panel" aria-labelledby="nowSystemTitle"><h2 id="nowSystemTitle">A rendszer összetevői</h2><details class="now-more"><summary>Termelés és beépített teljesítmény technológiánként</summary><p class="now-detail-note" id="nowMixNote"></p><div class="now-mix" id="nowMix"></div></details></section>' +
      '<section class="panel now-daily" aria-labelledby="nowDailyTitle"><h2 id="nowDailyTitle">Napon belüli teljesítmény és ár</h2><label>Nap: <select id="nowDaySelect"></select></label><p class="now-detail-note" id="nowDayNote"></p><div id="nowGenerationSummary"></div><div id="nowDayPower"></div><div id="nowDayPrice"></div><div id="nowSolarValue"></div><h3>Energetikai összefüggések</h3><p class="now-detail-note" id="nowRamp"></p><div class="ramp-components" id="nowRampComponents" data-i18n-ignore hidden><p class="ramp-basis now-detail-note"></p><div class="ramp-controls"><label><span></span><input type="range"></label><button type="button" class="chip"></button></div><p class="ramp-window now-detail-note"></p><div class="ramp-bars"></div><p class="ramp-context now-detail-note"></p><dl></dl></div><div id="nowRelations"></div><div id="nowBattery"></div><div id="nowCorrelation"></div></section>' +
      '</details></div>';
    if (mapAnchor) host.querySelector("#nowMapBox").before(mapAnchor);
    host.querySelector(".now-extra").addEventListener("toggle", function () { root.dispatchEvent(new Event("resize")); }, { signal: controller.signal });
    root.GFPlants3.shared().then(function (S) { if (!controller.signal.aborted) build(host, S, controller.signal); });
  };

  function build(host, S, signal) {
    var D = S.D, E = S.E, F = S.F, nowMs = S.nowMs;
    var m = root.GFSystem ? root.GFSystem.model({ E: E, D: D, F: F, P: S.P, nowMs: nowMs }) : null;
    var price = N.priceNow(D, nowMs);
    if (root.GFRendszer) root.GFRendszer.mount(host.querySelector("#rzHost"), S, { signal: signal });
    if (root.GFScene) root.GFScene.mount(host.querySelector("#nowMotion"), { E: E, D: D, F: F, nowMs: nowMs, signal: signal });

    // ---- kulcsszámok
    var freq = m && m.freq ? m.freq : root.GFSystem && root.GFSystem.latestFreq ? root.GFSystem.latestFreq(F) : null;
    var flowNet = m ? null : N.latestNet(D, nowMs);
    var rows = [];
    function row(label, sub, val, unit) { rows.push('<div class="nk-price"><dt>' + esc(label) + (sub ? "<small>" + esc(sub) + "</small>" : "") + '</dt><dd' + (val == null ? ' class="nd"' : "") + ">" + (val == null ? "nincs adat" : esc(val) + "<small>" + esc(unit) + "</small>") + "</dd></div>"); }
    // 10/K: a fejlécben a napi összesítő kártyák állnak (fogyasztás, termelés, nap, szél, nettó import/export a kiválasztott napra); az aktuális órát a rajz és a Rendszerkép mutatja.
    // Az aktuális day-ahead ár kártyaként marad az utolsó helyen.
    row("Day-ahead ár (HU)", price ? "HUPX/ENTSO-E, " + hm.format(new Date(price.ts)) : "ENTSO-E", price ? nfmt(2, 2).format(price.v) : null, "€/MWh");
    var priceCard = rows.join("");
    var nowNums = host.querySelector("#nowNums");
    nowNums.innerHTML = '<div class="nk-wait"><dt>Napi adatok betöltése…</dt><dd class="nd">–</dd></div>' + priceCard;
    // Operational values must remain exact throughout rendering; no numeric count-up.
    var when = host.querySelector("#nowWhen");
    function overview() {
      const dt = new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), {
        timeZone: "Europe/Budapest", month: "short", day: "numeric", hourCycle: "h23",
        hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset"
      });
      const missing = tr("nincs adat", "unavailable");
      const stamp = iso => Number.isFinite(Date.parse(iso)) ? dt.format(new Date(iso)) : missing;
      const minutes = Math.floor((nowMs - Date.parse(m?.ts)) / 60000);
      const age = !Number.isFinite(minutes) ? "" : minutes < 0 ? tr("jövőbeli időpont", "future timestamp") :
        Math.floor(minutes / 60) + tr(" ó ", " h ") + minutes % 60 + tr(" perce", " min ago");
      const source = S.demo ? tr("DEMO · szintetikus adatok", "DEMO · synthetic data") :
        tr("Helyi adatcsomag", "Local snapshot");
      // A három időadat kompakt formában (10/J.3): az adat időszaka, a gyűjtőfutás indulása és a forráskésés a futáskor.
      // A hiányzó időadat „nincs adat”, soha nem 0. A késés = a gyűjtőfutás indulása − a közölt óra vége.
      const hm = new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), { timeZone: "Europe/Budapest", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      const durTxt = hours => {
        if (!Number.isFinite(hours)) return missing;
        const mm = Math.round(hours * 60);
        return mm < 1 ? tr("kevesebb mint 1 perc", "under 1 min") : mm < 90 ? mm + tr(" perc", " min") : (Math.round(hours * 10) / 10).toLocaleString(tr("hu-HU", "en-GB")) + tr(" óra", " h");
      };
      const dataMs = Date.parse(m?.ts), genMs = Date.parse(E?.generated_utc);
      const period = Number.isFinite(dataMs) ? stamp(m.ts) + "–" + hm.format(new Date(dataMs + 36e5)) : missing;
      const collectAge = Number.isFinite(genMs) ? Math.max(0, (nowMs - genMs) / 36e5) : null;
      const collected = !Number.isFinite(genMs) ? missing : stamp(E.generated_utc) + " · " + (collectAge < 1 / 60 ? tr("most", "now") : durTxt(collectAge) + tr(" ezelőtt", " ago"));
      const sourceLag = Number.isFinite(dataMs) && Number.isFinite(genMs) ? durTxt(Math.max(0, (genMs - dataMs - 36e5) / 36e5)) : missing;
      const timeItem = (label, value, cls) => "<div><dt>" + label + "</dt><dd" + (cls ? ' class="' + cls + '"' : "") + ">" + esc(value) + "</dd></div>";
      when.innerHTML = '<span class="tm-h">' + tr("Rendszermérleg", "System balance") + '</span> <small class="tm-src">' + source + "</small>" +
        '<dl class="time-meta tm-compact" aria-label="' + tr("Adatok időzítése", "Data timing") + '" title="' + esc(tr(
          "A forráskésés a közölt időszak vége és a gyűjtőfutás indulása közti idő. A Pages-közzététel ezután történik.",
          "Source delay is the time between the end of the reported interval and the start of the collection run. Publishing to Pages happens afterwards.")) + '">' +
        timeItem(tr("Adat időszaka", "Data period"), period, minutes > 210 || minutes < 0 ? "lag" : "") +
        timeItem(tr("Gyűjtőfutás indulása", "Collection run started"), collected, "") +
        timeItem(tr("Forráskésés a futáskor", "Source delay at run"), sourceLag, "") + "</dl>";
      // Reformat the actual numeric price, not previously formatted text, on language changes.
      const priceDd = host.querySelector("#nowNums .nk-price dd");
      if (price && priceDd && priceDd.firstChild?.nodeType === 3) priceDd.firstChild.nodeValue = nfmt(2, 2).format(price.v);
      const kpi = host.querySelector("#nowNums > div:last-child dt small");
      if (kpi) {
        const hour = price && price.stepMinutes === 15 && root.GFDay
          ? root.GFDay.hourlyPrice(D, [new Date(Math.floor(Date.parse(price.ts)/3600e3)*3600e3).toISOString()])[0] : null;
        kpi.textContent = price ? deliveryLabel(price) + (num(hour) ? " · " +
          tr("Órás átlag: ", "Hourly average: ") + nfmt(2, 2).format(hour) + " €/MWh" : "") : "ENTSO-E";
      }
      const hz = host.querySelector("#dtFreq .dt-fv");
      if (hz && freq) hz.textContent = f3(freq.hz);
      const fl = host.querySelector("#dtFreq .dt-fl");
      if (fl) fl.textContent = tr("Frekvencia · percátlag", "Frequency · minute mean") + " · " + stamp(freq?.ts) + " · " + (S.demo ? "DEMO" : tr("Helyi adatcsomag", "Local snapshot"));
      host.querySelector("#nowMixNote").textContent = m ? dhm.format(new Date(m.ts)) + tr(" (budapesti idő) • ", " (Budapest time) • ") + m.genN + tr("/8 közölt csoport. Kihasználtság = közölt termelés / közölt beépített teljesítmény; nem rendelkezésre állás.", "/8 reported groups. Utilisation = reported generation / reported installed capacity; not availability.") + (S.demo ? " • DEMO" : "") : tr("Nincs megfelelő pillanatkép.", "No suitable snapshot.");
      const note = host.querySelector("#nowDataNote");
      if (note) {
        const text = N.outageNote(E, m, stamp, tr);
        note.textContent = text;
        note.hidden = !text;
      }
      const chart = host.querySelector("#dtFreq svg");
      if (chart) chart.setAttribute("aria-label", tr("Frekvencia percenként, az 50 Hz-es referencia szaggatott vonallal",
        "Minute frequency values with a dashed 50 Hz reference line"));
    }
    document.addEventListener("gf-language", overview, { signal });
    // a nap egy pillantásra: összefoglaló, ellátási sáv, órarács, árnaptár (gfpulse.js); a panoráma a mount után kap égboltot
    Promise.resolve().then(function () { if (!signal.aborted && root.GFPulse) root.GFPulse.mount({ host: host, m: m, D: D, E: E, F: F, plants: S.P, price: price, nowMs: nowMs, signal: signal }); });

    // ---- azonos órarácsú számított műszaki mutatók
    var detail = host.querySelector("#nowDetail"), dr = [];
    function metric(label, value, unit, note) {
      dr.push('<div><dt>' + esc(label) + '</dt><dd>' + (value == null ? 'nincs adat' : esc(value) + ' <small>' + esc(unit) + '</small>') + '</dd><p>' + esc(note) + '</p></div>');
    }
    var allBorders = m && m.netKnown === 7;
    var complete = m && m.genComplete && allBorders;
    var signed = function (v) { return num(v) ? (v > 0 ? "+" : "") + f0(v) : null; };
    metric("Határonkénti nettó behozatal összege", allBorders ? f0(m.imp) : null, "MW", "Pozitív irányú nettó határáramlások összege; 7/7 határ szükséges.");
    metric("Határonkénti nettó kivitel összege", allBorders ? f0(m.exp) : null, "MW", "Negatív irányú nettó határáramlások abszolút összege; 7/7 határ szükséges.");
    metric("Nettó import / fogyasztás", allBorders && m.load > 0 ? nfmt(0,1).format(100*m.net/m.load) : null, "%", "Számított arány; negatív érték nettó exportot jelent.");
    metric("Közölt termelés / fogyasztás", m && m.genComplete && m.load > 0 ? nfmt(0,1).format(100*m.genTotal/m.load) : null, "%", "Számított arány, nem önellátottsági mutató.");
    metric("Fogyasztási előrejelzés eltérése", m && num(m.load) && num(m.loadForecast) ? signed(m.load-m.loadForecast) : null, "MW", "Tényleges fogyasztás mínusz azonos órára közölt előrejelzés.");
    metric("Közölt adatok mérlegmaradéka", complete && num(m.load) && num(m.genTotal) && num(m.net) ? signed(m.load-m.genTotal-m.net) : null, "MW", "Fogyasztás − termelés − nettó import. Nem mért rendszerszintű szabályozási eltérés.");
    detail.innerHTML = dr.join("");
    host.querySelector("#nowDetailTime").textContent = m ? "Számított mutatók • " + dhm.format(new Date(m.ts)) + " (budapesti idő) • " + m.genN + "/8 termelési csoport, " + m.netKnown + "/7 határ" + (S.demo ? " • DEMO" : "") : "A számításokhoz nincs megfelelő pillanatkép.";

    // ---- fejléc-panoráma: szemléltető rajz a pillanatkép órájának termeléséből (animált erőművek és az értékek; 10/K: visszakerült a négy mutatókártya helyett)
    if (root.GFPano) { var pn = host.querySelector("#dtPano"); root.GFPano.mount(pn, m, { when: m ? dhm.format(new Date(m.ts)) : "" }); if (root.GFQ && root.GFQ.pauseOffscreen) root.GFQ.pauseOffscreen(pn); }

    // ---- technológiai teljesítmények, azonos pillanatkép
    var mix = host.querySelector("#nowMix");
    var pct = nfmt(0, 1);

    mix.innerHTML = m ? m.gen.map(function(g) {
      var cap = num(g.installed) && g.installed > 0 ? g.installed : null;
      var ratio = cap != null && num(g.mw) ? 100*g.mw/cap : null;
      var share = m.genComplete && m.genTotal > 0 && num(g.mw) ? 100*g.mw/m.genTotal : null;
      return '<article class="now-mix-item" style="--tech:var(--s-' + esc(g.key) + ',var(--brass))"><h4>' + esc(g.label) + '</h4><dl><div><dt>Termelés</dt><dd>' + (num(g.mw) ? f0(g.mw)+' MW' : 'nincs adat') + '</dd></div><div><dt>Beépített</dt><dd>' + (cap != null ? f0(cap)+' MW' : 'nincs adat') + '</dd></div><div><dt>Kihasználtság</dt><dd>' + (ratio != null ? pct.format(ratio)+' %' : 'nincs adat') + '</dd></div><div><dt>Termelési részarány</dt><dd>' + (share != null ? pct.format(share)+' %' : 'nincs adat') + '</dd></div></dl>' + (ratio != null ? '<div class="now-mix-track" aria-hidden="true"><i style="width:' + Math.max(0,Math.min(100,ratio)) + '%"></i></div>' : '') + (ratio != null && (ratio > 100 || ratio < 0) ? '<p>Az érték kívül esik a 0–100%-os tartományon; ellenőrizendő adatlefedettség.</p>' : '') + '</article>';
    }).join("") : "<p>Termelési adatok nem érhetők el.</p>";

    // ---- napi diagramok a meglévő GFDay és GFChart motorral
    var sel = host.querySelector("#nowDaySelect"), note = host.querySelector("#nowDayNote");
    if (root.GFDay && root.GFChart && E && E.hourly_ts && E.hourly_ts.length) {
      var days = root.GFDay.days(E.hourly_ts);
      days.forEach(function(day) { var opt = document.createElement("option"); opt.value = day.day; opt.textContent = day.day; sel.appendChild(opt); });
      sel.value = root.GFDay.localDate(m ? m.ts : new Date(nowMs).toISOString());
      if (!sel.value) sel.selectedIndex = days.length-1;
      const storageOpts = {power:500,hours:2};
      function selectComplete() {
        for (const item of days.slice().reverse()) {
          const candidate = root.GFDay.build(E,D,item.day);
          if (root.GFDay.batteryScenario(candidate, storageOpts.power, storageOpts.power*storageOpts.hours)) {
            sel.value = item.day; drawDay(); return true;
          }
        }
        return false;
      }
      function drawDay() {
        var tr=function(a,b){return root.GFI18n && root.GFI18n.language==='en'?b:a;};
        var day = root.GFDay.build(E,D,sel.value);
        var labels = day.ts.map(function(t) { return hm.format(new Date(t)); });
        var longLabel = function(i) { return dhm.format(new Date(day.ts[i])) + " / " + day.ts[i]; };
        var total = day.ts.map(function(_,i) { return root.GFDay.GROUPS.every(function(k){return num(day.gen[k][i]);}) ? day.genTotal[i] : null; });
        var series = [
          {id:"load",label:tr("Fogyasztás","Load"),values:day.load.actual,color:"#64748b"},
          {id:"forecast",label:tr("Fogyasztási előrejelzés","Load forecast"),values:day.load.forecast,color:"#94a3b8",dash:"5 4"},
          {id:"gen",label:tr("Közölt termelés (8/8)","Reported generation (8/8)"),values:total,color:"#168779"},
          {id:"net",label:tr("Nettó import (+) / export (−)","Net imports (+) / exports (−)"),values:day.netImport,color:"#CE9069"}
        ];
        const capture = root.GFDay.solarCapture(day);
        const expected = capture.expected;
        renderCapture(host.querySelector("#nowSolarValue"), capture);
        renderBattery(host.querySelector("#nowBattery"), day, storageOpts, selectComplete, S.demo);
        var actualCount=day.load.actual.filter(num).length;
        note.textContent = sel.value+" • "+day.n+"/"+expected+tr(" órás időpont, "," hourly slots, ")+actualCount+tr(" közölt fogyasztási érték"," reported load values")+(day.n<expected||actualCount<expected?tr(" • Részleges nap"," • Partial day"):"")+tr(" • Órás adatok • budapesti idő • hiányzó érték: megszakított görbe • ár: órás átlag"," • Hourly data • Budapest time • missing values: gaps • price: hourly average") + (S.demo ? " • DEMO" : "");
        // 10/K: a napi összesítő kártyák a fejlécben (korábban a zárt „További elemzések” lenyílóban voltak). Csak egyedi, érvényes órás értékek összege; hiányzó ≠ nulla: a hiányzó óra nem kerül az összegbe, a kártya „nincs adat”-ot ír.
        var energy=root.GFDay.energySummary(day);
        var dayCard=function(label,q,unit){
          var val=q.mwh===null||q.mwh===undefined?null:f0(q.mwh);
          return '<div class="nk-day"><dt>'+esc(label)+'<small>'+esc(sel.value+" · "+q.n+"/"+expected+tr(" érvényes óra"," valid hours")+(q.n!==expected?tr(" · részleges"," · partial"):""))+'</small></dt><dd'+(val===null?' class="nd"':"")+'>'+(val===null?esc(tr("nincs adat","no data")):esc(val)+"<small>"+esc(unit)+"</small>")+"</dd></div>";
        };
        var mixNow=root.GFDay.generationSummary(day);
        var numsHost=host.querySelector("#nowNums");
        numsHost.querySelectorAll(".nk-day,.nk-wait").forEach(function(e){e.remove();});   // az ár kártya marad, a nyelvváltás utáni feliratát az overview() állítja
        numsHost.insertAdjacentHTML("afterbegin",[
          dayCard(tr("Napi fogyasztás","Daily consumption"),energy.load,"MWh"),
          dayCard(tr("Napi termelés (mind a 8 csoport)","Daily generation (all 8 groups)"),{mwh:mixNow.commonTotal,n:mixNow.commonHours},"MWh"),
          dayCard(tr("Napenergia","Solar energy"),energy.solar,"MWh"),
          dayCard(tr("Szélenergia","Wind energy"),energy.wind,"MWh"),
          dayCard(tr("Nettó import (órák energiája)","Net import (energy of import hours)"),energy.netImport,"MWh"),
          dayCard(tr("Nettó export (órák energiája)","Net export (energy of export hours)"),energy.netExport,"MWh"),
          dayCard(tr("Negatív árú órák","Negative-price hours"),{mwh:energy.negativePrice.valid?energy.negativePrice.n:null,n:energy.negativePrice.valid},"h")].join(""));
        var mix=root.GFDay.generationSummary(day), mh=host.querySelector("#nowGenerationSummary");
        mh.replaceChildren();
        var mt=document.createElement("h3");mt.textContent=tr("Napi termelési szerkezet","Daily generation mix");mh.append(mt);
        var mn=document.createElement("p");mn.className="now-detail-note";mn.textContent=tr("Részarányok kizárólag közös, teljes termelési órákból: ","Shares based only on common complete generation hours: ")+mix.commonHours+"/"+expected+" h"+(mix.commonTotal===null?"":" · "+f0(mix.commonTotal)+" MWh")+(S.demo?" · DEMO":"");mh.append(mn);
        var names={nuclear:tr("Atomenergia","Nuclear"),gas:tr("Földgáz","Gas"),coal:tr("Szén","Coal"),solar:tr("Napenergia","Solar"),wind:tr("Szélenergia","Wind"),bio:tr("Bioenergia","Bioenergy"),hydro:tr("Vízenergia","Hydro"),other:tr("Egyéb","Other")};
        var colors={nuclear:"#8170B0",gas:"#CE9069",coal:"#84909d",solar:"#D8B15F",wind:"#76B9CA",bio:"#168779",hydro:"#4989C3",other:"#a0a0a0"};
        var strip=document.createElement("div");strip.style.cssText="display:flex;height:14px;border-radius:4px;overflow:hidden;margin:12px 0;background:var(--grid)";
        strip.setAttribute("aria-hidden","true");mh.append(strip);
        root.GFDay.GROUPS.forEach(function(g){var q=mix.by[g];if(q.share>0){var seg=document.createElement("span");seg.style.cssText="width:"+q.share+"%;background:"+colors[g];strip.append(seg);}});
        var grid=document.createElement("div");grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:8px";mh.append(grid);
        root.GFDay.GROUPS.forEach(function(g){
          var q=mix.by[g],row=document.createElement("div");row.style.cssText="padding:8px 10px;border-inline-start:3px solid "+colors[g];
          var name=document.createElement("strong");name.textContent=names[g];
          var value=document.createElement("div");value.textContent=(q.mwh===null?"—":f0(q.mwh)+" MWh")+" · "+q.n+"/"+expected+" h";
          var share=document.createElement("small");share.textContent=tr("Közös órák részaránya: ","Share in common hours: ")+(q.share===null?"—":q.share.toLocaleString(root.GFI18n&&root.GFI18n.language==="en"?"en-GB":"hu-HU",{maximumFractionDigits:1})+"%");
          row.append(name,value,share);grid.append(row);
        });
        var extrema=document.createElement("p");extrema.className="now-detail-note";extrema.textContent=mix.peak?tr("Közölt órás fogyasztás maximuma: ","Maximum reported hourly load: ")+f0(mix.peak.mw)+" MW ("+dhm.format(new Date(mix.peak.ts))+" / "+mix.peak.ts+"); "+tr("minimuma: ","minimum: ")+f0(mix.low.mw)+" MW ("+dhm.format(new Date(mix.low.ts))+" / "+mix.low.ts+") · "+mix.loadHours+"/"+expected+" h":tr("Nincs közölt fogyasztási érték.","No reported load values.");mh.append(extrema);
        root.GFChart.line(host.querySelector("#nowDayPower"),{exportLabel:sel.value+(S.demo?" · DEMO":""),labels:labels,longLabel:longLabel,series:series,unit:"MW",title:tr("Teljesítmény","Power"),height:300,zero:true});
        root.GFChart.line(host.querySelector("#nowDayPrice"),{exportLabel:sel.value+(S.demo?" · DEMO":""),labels:labels,longLabel:longLabel,series:[{id:"price",label:tr("Day-ahead ár (HU)","Day-ahead price (HU)"),values:day.price,color:"#8170B0"}],unit:"€/MWh",title:tr("Villamosenergia-ár","Electricity price"),height:190,zero:true,dec:2});
        var actualNL = day.nl.values.map(function(v,i){return day.nl.src[i]==="measured"?v:null;});
        var forecastNL = day.nl.values.map(function(v,i){return day.nl.src[i]==="forecast"?v:null;});
        var ramp = day.ramp;
        host.querySelector("#nowRamp").textContent = ramp ? (ramp.delta>0?tr("Legnagyobb háromórás nettóterhelés-emelkedés","Largest three-hour net load increase"):tr("Nincs pozitív háromórás rámpa; legnagyobb változás","No positive three-hour ramp; largest change"))+tr(" (14–22 óra): "," (14:00–22:00): ") + f0(ramp.delta) + " MW; " + f0(ramp.avg) + " MW/h; " + labels[ramp.from] + "–" + labels[ramp.to] + (ramp.quality==="forecast"?tr(" (előrejelzést is tartalmaz)"," (includes forecasts)"):tr(" (közölt adatokból számítva)"," (calculated from reported data)")) : tr("Az esti rámpához nincs elegendő adat.","Insufficient data for the evening ramp.");
        renderRampComponents(host.querySelector("#nowRampComponents"), day, S.demo);
        root.GFChart.line(host.querySelector("#nowRelations"),{exportLabel:sel.value+(S.demo?" · DEMO":""),labels:labels,longLabel:longLabel,unit:"MW",height:280,zero:true,title:tr("Nettó terhelés és termelési válasz","Net load and generation response"),series:[
          {id:"nl",label:tr("Nettó terhelés (fogyasztás − nap − szél)","Net load (load − solar − wind)"),values:actualNL,color:"#64748b"},
          {id:"nlf",label:tr("Nettó terhelés – előrejelzett","Net load – forecast"),values:forecastNL,color:"#94a3b8",dash:"5 4"},
          {id:"gas",label:tr("Földgáztüzelésű termelés","Gas-fired generation"),values:day.gen.gas,color:"#168779"},
          {id:"solar",label:tr("Napenergia","Solar generation"),values:day.gen.solar,color:"#D8B15F"},
          {id:"wind",label:tr("Szélenergia","Wind generation"),values:day.gen.wind,color:"#76B9CA"}]});
        var pairs=day.ts.map(function(t,i){return {x:day.gen.solar[i],y:day.price[i],label:longLabel(i)};}).filter(function(p){return typeof p.x==="number"&&isFinite(p.x)&&typeof p.y==="number"&&isFinite(p.y);});
        var ch=host.querySelector("#nowCorrelation");
        if (ch.firstElementChild?.nextElementSibling) root.GFChart.destroy(ch.firstElementChild.nextElementSibling);
        ch.textContent="";
        var summary=document.createElement("p"); summary.className="now-detail-note"; summary.textContent=tr("Napenergia és órás day-ahead ár: ","Solar generation and hourly day-ahead price: ")+pairs.length+tr(" közös adatpont. "," paired observations. ")+(pairs.length<12?tr("Kevés adatpont; nem reprezentatív. ","Few observations; not representative. "):"")+tr("Együttjárás, nem oksági bizonyíték.","Association, not evidence of causation."); ch.appendChild(summary);
        if(pairs.length>=3){var plot=document.createElement("div");ch.appendChild(plot);root.GFChart.scatter(plot,{points:pairs,xLabel:tr("Napenergia","Solar generation"),xUnit:"MW",yLabel:tr("Day-ahead ár","Day-ahead price"),yUnit:"€/MWh",title:tr("Napenergia és ár","Solar generation and price"),minCorrelationPoints:12,height:240});}
      }
      sel.addEventListener("change",drawDay); document.addEventListener("gf-language",drawDay,{signal}); drawDay();
    } else { sel.disabled=true; note.textContent="A napi idősor nem érhető el."; }

    // ---- fejléc élő sora
    var hl = document.getElementById("hdrLive");
    if (hl) hl.innerHTML = (freq ? 'Frekvencia <b>' + f3(freq.hz) + " Hz</b>" : "") + (m ? '<span class="hl-t">Adat: <b>' + esc(hm.format(new Date(m.ts))) + "</b></span>" : "");

    // ---- frekvencia: nagy szám, állapotszöveg és az utolsó órák vonala (percátlagok)
    var dtf = host.querySelector("#dtFreq");
    if (dtf) {
      const series = F?.minute?.mean?.slice(-240) || [];
      const vals = series.filter(num);
      var hz = freq ? freq.hz : null, dev = hz != null ? hz - 50 : null;
      var stTxt = hz == null ? "nincs adat" : Math.abs(dev) <= 0.05 ? "normál sávban" : dev > 0 ? "a normál sáv fölött" : "a normál sáv alatt";
      var sv = "";
      if (vals.length > 3) {
        var lo = Math.min(50 - 0.1, Math.min.apply(null, vals)), hi = Math.max(50 + 0.1, Math.max.apply(null, vals)), W2 = 520, H2 = 44;
        var pts = series.map(function (v, i) {
          if (!num(v)) return "";
          return (i && num(series[i - 1]) ? "L" : "M") + (i * W2 / (series.length - 1)).toFixed(1) + "," + (H2 - 3 - (v - lo) / (hi - lo) * (H2 - 6)).toFixed(1); }).join(" ");
        var y50 = (H2 - 3 - (50 - lo) / (hi - lo) * (H2 - 6)).toFixed(1);
        var lastPt = pts.trim().split(" ").pop().slice(1);
        sv = '<svg class="dt-spark" viewBox="0 0 ' + W2 + " " + H2 + '" preserveAspectRatio="none" role="img"><line x1="0" x2="' + W2 + '" y1="' + y50 + '" y2="' + y50 + '" class="z" vector-effect="non-scaling-stroke"/><path d="' + pts + '" vector-effect="non-scaling-stroke"/><path class="sweep" d="' + pts + '" vector-effect="non-scaling-stroke"/><path class="beat" d="M' + lastPt + 'h0.01" vector-effect="non-scaling-stroke"/></svg>';
      }
      dtf.innerHTML = '<div class="dt-fh"><span class="dt-fv' + (hz == null ? " nd" : "") + '">' + (hz != null ? f3(hz) : "–") + '</span><span class="dt-fu">Hz</span><span class="dt-fs' + (hz != null && Math.abs(dev) > 0.05 ? " warn" : "") + '">' + esc(stTxt) + '</span></div>' + sv +
        '<p class="dt-fl"></p>';
    }
    overview();

    // ---- térkép
    var mapHost = host.querySelector("#nowMap");
    var map = root.GFMap.create(mapHost, { label: "Magyarország és Európa térképe határáramlásokkal, erőművekkel és az átviteli hálózattal", cities: "major", world: true });
    if (!map) return;
    var Dm = root.GFMapData;
    var named = [], networkModes = null, mp = [], flowModel = m, currentPlants = [];
    function openPlant(id){ if(root.GFSpa && GFSpa.ensure) GFSpa.ensure("eromuvek"); root.GFPlants3.requestSelect(id); var t=document.getElementById("eromuvek"); if(t)t.scrollIntoView({behavior:"smooth",block:"start"}); }
    function nameLabels(show) { Array.prototype.forEach.call(map.svg.querySelectorAll(".gm-cn"), function (n) { n.style.display = show || named.indexOf(n.getAttribute("data-c")) < 0 ? "" : "none"; }); }
    function drawFlows() {
      map.clear("flows"); map.clearFixed(); named = []; var cards = [], chips = [], chipBox = host.querySelector("#nowChips");
      if (!flowModel) { chipBox.hidden = true; chipBox.replaceChildren(); return; }
      flowModel.borders.forEach(function (b) {
        var c = Dm.countries[b.code]; if (!c || c.lx == null || b.net == null) return;
        var g = N.flowGeometry(map.hu, [c.lx, c.ly], 46); if (!g) return;
        var imp = b.net >= 0, mw = Math.abs(b.net), a = imp ? g.out : g.entry, z = imp ? g.entry : g.out;
        var sw = root.GFSystem.strokeWidth(mw) || 1.5, sp = root.GFMap.flowSpeed(mw);
        if (!mw) {
          map.el("circle", {cx:g.entry[0], cy:g.entry[1], r:3, fill:"var(--muted)"}, map.layers.flows);
        } else {
          var p = map.el("path", { d: "M" + a[0].toFixed(1) + "," + a[1].toFixed(1) + "L" + z[0].toFixed(1) + "," + z[1].toFixed(1), class: "gm-flow" + (imp ? "" : " gm-ex") + (sp ? "" : " gm-still"),
            "vector-effect": "non-scaling-stroke", style: "stroke-width:" + sw.toFixed(1) + "px" + (sp ? ";--d:" + sp.toFixed(2) + "s" : "") }, map.layers.flows);
          p.setAttribute("aria-hidden", "true");
          var ang = Math.atan2(z[1] - a[1], z[0] - a[0]) * 180 / Math.PI;
          var hg = map.el("g", { transform: "translate(" + z[0].toFixed(1) + "," + z[1].toFixed(1) + ") rotate(" + ang.toFixed(1) + ")" }, map.layers.flows);
          var hi = map.el("g", {}, hg); map.addFixed(hi);
          map.el("path", { d: "M0,0L-" + (6 + sw * .6).toFixed(1) + "," + (3.4 + sw * .35).toFixed(1) + "L-" + (6 + sw * .6).toFixed(1) + ",-" + (3.4 + sw * .35).toFixed(1) + "Z", class: "gm-head" + (imp ? "" : " gm-ex") }, hi);
        }
        // kiemelt kártya a nyíl külső végén (ország, irány, MW): képpontméretű, a térkép szélén belül tartva, a nagyítógombok alá nem kerülhet
        var narrow = mapHost.clientWidth < 560, cur = map.pxScale(), pad = 6;
        var nm = root.GFI18n?.t(c.name) || c.name || b.code, cw = Math.max(nm.length * 8.6 + 26, 112), ch = 62, hw = cw / 2 * cur, hh = ch / 2 * cur;
        var ux = g.u[0], uy = g.u[1], tt = Math.min(Math.abs(ux) < 1e-3 ? 1e9 : hw / Math.abs(ux), Math.abs(uy) < 1e-3 ? 1e9 : hh / Math.abs(uy));
        var cx = g.out[0] + ux * (tt + 9 * cur), cy = g.out[1] + uy * (tt + 9 * cur);
        // keskeny képernyőn a kis térképet nem takarjuk kártyákkal: az országonkénti értékek a térkép alatti sorban állnak
        if (narrow) chips.push({ nm: nm, imp: imp, mw: mw });
        else { cards.push({ cx: cx, cy: cy, hw: hw, hh: hh, cw: cw, ch: ch, nm: nm, imp: imp, mw: mw, cur: cur, pad: pad }); named.push(b.code); }
      });
      placeCards(cards);
      cards.forEach(drawCard);
      chipBox.hidden = !chips.length || !host.querySelector("#nlFlow").checked;
      chipBox.innerHTML = chips.sort(function (a, b) { return b.mw - a.mw; }).map(function (k) { return '<li class="' + (k.imp ? "ci" : "ce") + '"><span class="cn">' + esc(k.nm) + '</span><span class="cd">' + (k.mw === 0 ? tr("egyensúly","balanced") : k.imp ? "import" : "export") + '</span><span class="cv">' + f0(k.mw) + ' <small>MW</small></span></li>'; }).join("");
    }
    // a kártyák ne takarják egymást: egyszerű kölcsönös eltolás, majd a térkép szélén belülre és a nagyítógombok mellé igazítás
    function clampCard(k) {
      var cur = k.cur, pad = k.pad;
      k.cx = Math.max(pad + k.hw, Math.min(Dm.w - pad - k.hw, k.cx)); k.cy = Math.max(pad + k.hh, Math.min(Dm.h - pad - k.hh, k.cy));
      if (k.cx + k.hw > Dm.w - 50 * cur && k.cy - k.hh < 184 * cur) k.cx = Dm.w - 50 * cur - k.hw;
    }
    function placeCards(list) {
      list.forEach(clampCard);
      for (var it = 0; it < 40; it++) {
        var moved = false;
        for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
          var A = list[i], B = list[j], gap = 4 * A.cur, ox = A.hw + B.hw + gap - Math.abs(A.cx - B.cx), oy = A.hh + B.hh + gap - Math.abs(A.cy - B.cy);
          if (ox > 0 && oy > 0) {
            moved = true;
            if (oy <= ox) { var d = oy / 2 + .5; if (A.cy <= B.cy) { A.cy -= d; B.cy += d; } else { A.cy += d; B.cy -= d; } }
            else { var e = ox / 2 + .5; if (A.cx <= B.cx) { A.cx -= e; B.cx += e; } else { A.cx += e; B.cx -= e; } }
          }
        }
        list.forEach(clampCard);
        if (!moved) break;
      }
    }
    function drawCard(k) {
      var lg = map.el("g", { transform: "translate(" + k.cx.toFixed(1) + "," + k.cy.toFixed(1) + ")" }, map.layers.flows), li = map.el("g", { class: "gm-card " + (k.imp ? "gm-ci" : "gm-ce") }, lg); map.addFixed(li);
      var cw = k.cw, ch = k.ch;
      map.el("rect", { x: -cw / 2, y: -ch / 2, width: cw, height: ch, rx: 2, class: "gm-cd-bg" }, li);
      map.el("rect", { x: -cw / 2, y: -ch / 2, width: 3, height: ch, class: "gm-cd-bar" }, li);
      var t0 = map.el("text", { x: -cw / 2 + 12, y: -ch / 2 + 16, class: "gm-cd-n" }, li); t0.textContent = k.nm;
      var t1 = map.el("text", { x: -cw / 2 + 12, y: -ch / 2 + 30, class: "gm-cd-d" }, li); t1.textContent = k.mw === 0 ? tr("egyensúly","balanced") : k.imp ? "import" : "export";
      var t2 = map.el("text", { x: -cw / 2 + 12, y: ch / 2 - 9, class: "gm-cd-v" }, li); t2.textContent = f0(k.mw);
      var t3 = map.el("tspan", { dx: 4, class: "gm-cd-u" }, t2); t3.textContent = "MW";
    }
    drawFlows(); nameLabels(false);
    var rt = null; signal.addEventListener("abort", () => map.destroy(), {once:true});
    if (root.ResizeObserver) {
      const observer = new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(function () { drawFlows(); nameLabels(!host.querySelector("#nlFlow").checked); }, 160); });
      observer.observe(mapHost);
      signal.addEventListener("abort", () => { observer.disconnect(); clearTimeout(rt); }, {once:true});
    }

    // erőművek a térképen (állapottal), kattintásra az Erőművek szakasz nyílik
    if (S.P && S.P.plants) {
      var R = root.GFPlants3.states(S.P, E, nowMs), ST = R.states;
      var OM = root.GFOutage ? root.GFOutage.markers(E, S.X, nowMs, S.P.plants, root.GFPlants && root.GFPlants.matchName) : {};
      mp = S.P.plants.map(function (p) { var o = {}; for (var k in p) o[k] = p[k]; o.st = ST[p.id]; var st = ST[p.id] || {}; o.out = OM[p.id] || null;
        o.label = root.GFPlants3.mapText(o).join(". ");
        return o;
      });
      currentPlants = mp;
      map.setPlants(mp, {
        onSelect: function(id){ if(networkModes) networkModes.plant(id); else openPlant(id); },
        tipHTML: root.GFPlants3.tipHTML
      });
      document.addEventListener("gf-language", () => { root.GFPlants3.refreshLabels(map,currentPlants); drawFlows(); nameLabels(!host.querySelector("#nlFlow").checked); }, {signal});
      host.querySelector("#nowLegend").innerHTML = S.P.kinds.map(function (k) { return '<li class="pv-k-' + k.k + '" style="--kc:var(' + root.GFMap.KIND_VAR[k.k] + ')"><svg viewBox="-9 -9 18 18" aria-hidden="true"><path d="' + root.GFMap.shapePath(k.k, 6) + '" fill="var(--kc)"/></svg>' + esc(k.l) + "</li>"; }).join("");
    }
    host.querySelector("#nowKey").innerHTML = '<span class="txt">A szaggatott nyíl a fizikai határáramlás összege országonként (nem az egyes távvezetékeket mutatja): <b class="k-imp">narancs = behozatal</b>, <b class="k-exp">zöldeskék = kivitel</b>; a vastagság a MW értékkel nő, a nyíl az energia irányába mozog.</span><span>Az erőműjel kitöltése: teli, gyűrűs = termel; üres = 0 MW; halvány = nincs élő mérés. Pulzáló gyűrű: bejelentett kiesés (narancs: nem tervezett, kék: tervezett).</span>';
    // átviteli hálózat: feszültségszintenként külön szín; a nagyítás Európáig tart (EU gomb)
    var lg = host.querySelector("#nowGridLg"); lg.innerHTML = root.GFMap.gridLegendHTML(); root.GFMap.bindGridLegend(map, lg.querySelector("ul"));
    const byPlant = root.GFPlants.matchUnits(mp, E?.units || []).byPlant;
    const unitHours = new Map((E?.hourly_ts || []).map((ts,i) => [Date.parse(ts),i]));
    root.GFMapReplay.mount(host.querySelector("#nowMapBox"), S, m, function(frame) {
      flowModel = frame || m;
      const i = unitHours.get(Date.parse(frame?.ts));
      currentPlants = frame ? mp.map(p => {
        const units = byPlant[p.id] || [];
        const values = units.map(u => u.mw?.[i]).filter(Number.isFinite);
        const mw = values.length ? values.reduce((a,b) => a+b, 0) : null;
        const st = {mw, t:values.length ? frame.ts : null, units, reporting:values.length,
          partial:values.length > 0 && values.length < units.length,
          state:mw > 0 ? "producing" : mw === 0 ? "idle" : "nodata"};
        const item = {...p, st, out:null};
        item.label = root.GFPlants3.mapText(item).join(". ");
        return item;
      }) : mp;
      const focus = document.activeElement?.closest(".gm-p")?.dataset.id;
      map.tip.hide();
      map.setPlants(currentPlants, {onSelect:id => networkModes ? networkModes.plant(id) : openPlant(id), tipHTML:root.GFPlants3.tipHTML});
      drawFlows();
      nameLabels(!host.querySelector("#nlFlow").checked);
      networkModes?.update(flowModel,currentPlants);
      if (focus) map.svg.querySelector('[data-id="' + CSS.escape(focus) + '"]')?.focus({preventScroll:true});
    }, signal);
    Promise.resolve(map.setGrid(true)).then(function(){ if(signal.aborted) return; if(root.GFNetworkInspector) root.GFNetworkInspector.mount(host.querySelector("#nowMapBox"),map,signal); if(root.GFNetworkModes) networkModes=root.GFNetworkModes.mount(host.querySelector("#nowMapBox"),map,flowModel,currentPlants,openPlant,signal,S); });
    host.querySelector("#nlGrid").addEventListener("change", function (e) { map.setGrid(e.target.checked); lg.hidden = !e.target.checked; });
    host.querySelector("#nlFlow").addEventListener("change", function (e) { map.layers.flows.style.display = e.target.checked ? "" : "none"; nameLabels(!e.target.checked); var chips=host.querySelector("#nowChips"); chips.hidden=!e.target.checked || !chips.children.length; });
    host.querySelector("#nlPlants").addEventListener("change", function (e) { map.layers.plants.style.display = e.target.checked ? "" : "none"; });

    // ---- figyelő sor
    var wEl = host.querySelector("#nowWatch");
    wEl.innerHTML = '<h2>Figyelő</h2><div class="watch-summary"></div>' +
      '<details><summary>A jelzés részletei és a küszöbök</summary><div class="mod" data-notitle data-src="figyelo.html"></div></details>';
    function watch() {
      let report = null;
      try {
        if (root.GFAlert && (D || E || F || S.X))
          report = root.GFAlert.detect({D, E, F, H:S.H, X:S.X, nowMs});
      } catch (error) { console.warn("GFAlert", error); }
      const w = N.watchModel(report);
      wEl.dataset.state = w.state;   // alert | calm | nodata: az oldal tetején lévő jelzés kerete ebből színeződik
      const html = [];
      if (w.state === "nodata") {
        html.push(tr("Nincs elegendő friss adat az ellenőrzéshez. A rendszer állapota nem ítélhető meg.",
          "Insufficient recent data for the checks. System conditions are unknown."));
      } else if (w.state === "calm") {
        html.push('<span class="w-mark" aria-hidden="true"></span>' +
          tr("Az ellenőrzött mutatóknál nincs jelzés.", "No alerts among the indicators checked."));
      } else {
        for (const l of w.lines) {
          const value = num(l.value) ? new Intl.NumberFormat(root.GFI18n?.locale() || "hu-HU",
            {maximumFractionDigits:l.unit === "Hz" ? 3 : 2}).format(l.value) + " " + l.unit : "";
          html.push('<span class="w-mark w-a" aria-hidden="true"></span><b>' + esc(l.title) + "</b>: " +
            esc(value) + ", " + esc(l.when) + ". " + esc(l.summary));
        }
        if (w.n > w.lines.length) html.push(tr("További jelzések: ", "Additional alerts: ") + (w.n - w.lines.length));
      }
      if (report) html.push(tr("Rendben: ", "Within thresholds: ") + w.nOk +
        tr(" · Friss adat nélkül: ", " · No recent data: ") + w.nNo);
      wEl.querySelector(".watch-summary").innerHTML = html.map(t => "<p>" + t + "</p>").join("");
    }
    document.addEventListener("gf-language", watch, {signal});
    watch();
    if (root.GFSpa && GFSpa.lazy) GFSpa.lazy(wEl);
  }

  // A határonkénti fizikai nettó áram a legutóbbi teljes órára (data.json): { ts, byCode: { AT: nettó MW, ... } }, + import, − export.
  // Csak ott ad értéket, ahol a határ import- és exportsora is megvan (hiányzó adat nem nulla); null, ha nincs teljes, nem jövőbeli óra.
  N.borderNetAt = function (D, nowMs) {
    var T = D && D.hourly_ts, B = D && D.borders;
    if (!Array.isArray(T) || !Array.isArray(B)) return null;
    for (var i = T.length - 1; i >= 0; i--) {
      if (!(Date.parse(T[i]) <= nowMs && D.complete && D.complete[i] === true)) continue;
      var by = {};
      B.forEach(function (b) { var im = b.import_mw && b.import_mw[i], ex = b.export_mw && b.export_mw[i]; if (num(im) && num(ex)) by[b.code] = im - ex; });
      return { ts: T[i], byCode: by };
    }
    return null;
  };
  // Egy zóna árának eltérése a referenciától (€/MWh) és az ebből adódó színezés: { d, side: "hi" | "lo" | "eq", t: 0..1 }.
  // A skála abszolút (±120 €/MWh felett telít), nem a zónák min–max értéke: azonos árnál semleges, nem „a legolcsóbb és a legdrágább egyszerre”.
  N.priceTint = function (v, ref) {
    if (!num(v) || !num(ref)) return null;
    var d = v - ref;
    if (Math.abs(d) < 0.5) return { d: 0, side: "eq", t: 0 };
    return { d: d, side: d > 0 ? "hi" : "lo", t: Math.sqrt(Math.min(1, Math.abs(d) / 120)) };
  };

  // Day-ahead ár Magyarországon és a szomszédos zónákban: térkép (közép-európai kivágás, a szomszédok teljes körvonalával) és mellette a rangsor.
  // A szín a magyar árhoz mért eltérés; azonos ár (összekapcsolt piac, nincs szűk keresztmetszet) semleges. Az ukrán ár hrivnyában érkezik, kimarad.
  var PR_NAMES = { HU: ["Magyarország", "Hungary"], AT: ["Ausztria", "Austria"], SK: ["Szlovákia", "Slovakia"], RO: ["Románia", "Romania"], RS: ["Szerbia", "Serbia"], HR: ["Horvátország", "Croatia"], SI: ["Szlovénia", "Slovenia"] };
  N.PRICE_ZONES = ["HU", "AT", "SK", "RO", "RS", "HR", "SI"];
  N.mountPrices = function (host) {
    host.innerHTML = '<p class="hint">' + tr("Az árak betöltése…", "Loading prices…") + "</p>";
    if (!host._prLang) { host._prLang = true; document.addEventListener("gf-language", function () { if (host.isConnected) N.mountPrices(host); }); }
    root.GFPlants3.shared().then(function (S) {
      var D = S.D, nowMs = S.nowMs, zones = N.PRICE_ZONES, nm = function (z) { return tr(PR_NAMES[z][0], PR_NAMES[z][1]); };
      var vals = {}; zones.forEach(function (z) { vals[z] = N.priceNow(D, nowMs, z); });
      if (!zones.some(function (z) { return vals[z]; })) { host.innerHTML = '<p class="hint">' + tr("A zónaárak most nem érhetők el.", "Zone prices are not available right now.") + "</p>"; return; }
      var ref = vals.HU ? vals.HU.v : null, net = N.borderNetAt(D, nowMs);
      var sc = N.priceScale(zones.map(function (z) { return vals[z] && vals[z].v; }));
      var ranked = zones.slice().sort(function (a, b) { return (vals[b] ? vals[b].v : -1e9) - (vals[a] ? vals[a].v : -1e9); });
      var when = vals.HU || zones.map(function (z) { return vals[z]; }).find(Boolean);
      var allEq = ref != null && zones.every(function (z) { return !vals[z] || Math.abs(vals[z].v - ref) < 0.5; });
      function dLabel(z) {
        var t = N.priceTint(vals[z] && vals[z].v, ref); if (z === "HU" || !t) return "";
        return t.side === "eq" ? tr("azonos ár", "same price") : (t.d > 0 ? "+" : "−") + f0(Math.abs(t.d)) + " €/MWh";
      }
      function fLabel(z) {
        if (z === "HU" || !net || !num(net.byCode[z])) return "";
        var m = net.byCode[z]; if (Math.abs(m) < 1) return tr("nincs nettó áram", "no net flow");
        return (m > 0 ? tr("import ", "import ") : tr("export ", "export ")) + f0(Math.abs(m)) + " MW";
      }
      host.innerHTML = '<div class="pr-wrap"><div class="pr-map" id="prMap"></div><div class="pr-side"><ol class="pr-list">' +
        ranked.map(function (z) {
          var t = sc(vals[z] && vals[z].v), dl = dLabel(z), fl = fLabel(z);
          return '<li class="' + (z === "HU" ? "pr-hu" : "") + '"><span class="pn">' + esc(nm(z)) + (dl || fl ? ' <small class="pd">' + esc([dl, fl].filter(Boolean).join(" · ")) + "</small>" : "") + '</span><span class="pv">' + (vals[z] ? f0(vals[z].v) + "<small>€/MWh</small>" : tr("nincs adat", "no data")) + "</span>" +
            '<span class="pb" aria-hidden="true"><i style="width:' + (t == null ? 0 : Math.round(8 + 92 * t)) + '%"></i></span></li>';
        }).join("") + "</ol>" +
        '<p class="pr-note">' + tr("Day-ahead ár: a másnapi aukció adott szállítási időszakára kialkudott ár; ez nem a lakossági tarifa. Időszak: ", "Day-ahead price: the price cleared in the auction for the given delivery period; it is not a retail tariff. Period: ") +
        (when ? esc(deliveryLabel(when)) + tr(" (budapesti idő)", " (Budapest time)") : "–") + tr(". Forrás: ENTSO-E Transparency Platform.", ". Source: ENTSO-E Transparency Platform.") + "</p>" +
        '<p class="pr-note">' + tr("A szín a magyar árhoz mért eltérést mutatja: semleges az azonos ár, borostyán a drágább, kék az olcsóbb zóna.", "Colour shows the difference from the Hungarian price: neutral is the same price, amber is dearer, blue is cheaper.") +
        (allEq ? " " + tr("Most minden zóna ára azonos: az összekapcsolt piacon a határokon nincs szűk keresztmetszet.", "All zones have the same price now: at the coupled-market borders there is no congestion.") : "") +
        (D && D.price_excluded && D.price_excluded.UA ? " " + tr("Az ukrán ár hrivnyában (UAH) érkezik, átváltás nélkül nem hasonlítható, ezért kimarad.", "The Ukrainian price is quoted in hryvnia (UAH) and cannot be compared without conversion, so it is left out.") : "") +
        "</p>" + (S.demo ? '<p class="pr-note"><b>' + tr("DEMO adat.", "DEMO data.") + "</b></p>" : "") + "</div></div>";
      var map = root.GFMap.create(host.querySelector("#prMap"), { label: tr("Day-ahead zónaárak Magyarország és a szomszédai szerint", "Day-ahead zone prices for Hungary and its neighbours"), cities: false, counties: false, rivers: false, world: true });
      if (!map) return;
      var Dm = root.GFMapData;
      Promise.resolve(map.setEurope && map.setEurope()).then(function () {
        if (map.layers.grid) map.layers.grid.style.display = "none";   // az európai átviteli hálózat vonalai itt csak zavarnának
        var EUD = root.GFGridDataEU && root.GFGridDataEU.countries || {}, anchors = {};
        var all = []; map.hu.forEach(function (r) { all = all.concat(r); });
        var cx = 0, cy = 0; all.forEach(function (q) { cx += q[0]; cy += q[1]; }); anchors.HU = [cx / all.length, cy / all.length];
        zones.forEach(function (z) { if (z === "HU") return; var c = EUD[z] && EUD[z].lx != null ? EUD[z] : Dm.countries[z]; if (c) anchors[z] = [c.lx, c.ly]; });
        zones.forEach(function (z) {
          var tint = N.priceTint(vals[z] && vals[z].v, ref), p = map.svg.querySelector('path.gm-eu[data-c="' + z + '"]') || map.svg.querySelector('[data-c="' + z + '"]');
          if (p && tint) {
            p.style.fillOpacity = "1";
            p.style.fill = tint.side === "eq" ? "color-mix(in srgb, var(--s-price) 14%, var(--gm-nb))" :
              "color-mix(in srgb, " + (tint.side === "hi" ? "var(--s-price)" : "var(--c1)") + " " + Math.round(14 + 46 * tint.t) + "%, var(--gm-nb))";
          }
          Array.prototype.forEach.call(map.svg.querySelectorAll('.gm-eun[data-c="' + z + '"]'), function (n) { n.style.display = "none"; });
          var a = anchors[z]; if (!a) return;
          var g = map.el("g", { transform: "translate(" + a[0].toFixed(1) + "," + a[1].toFixed(1) + ")" }, map.layers.flows), gi = map.el("g", {}, g); map.addFixed(gi);
          var t1 = map.el("text", { x: 0, y: 0, class: "gm-fl-t", "text-anchor": "middle", style: "font:600 " + (z === "HU" ? 26 : 18) + "px var(--serif-gf)" }, gi);
          t1.textContent = vals[z] ? f0(vals[z].v) : "–";
          var t2 = map.el("text", { x: 0, y: z === "HU" ? 17 : 13, class: "gm-fl-s", "text-anchor": "middle" }, gi); t2.textContent = nm(z);
          var l3 = host.clientWidth < 600 ? [] : [dLabel(z), fLabel(z)].filter(Boolean);   // telefonon a Δ és a MW a listában van, a térképen összeérnének
          l3.forEach(function (txt, i) { var t3 = map.el("text", { x: 0, y: (z === "HU" ? 17 : 13) + 12 * (i + 1), class: "gm-fl-s pr-sub", "text-anchor": "middle" }, gi); t3.textContent = txt; });
        });
        // Kivágás: Magyarország és a szomszédok címkepontjai, a szélén keretezéssel. A térkép kicsinyíthető és húzható.
        var xs = [], ys = []; all.forEach(function (q) { xs.push(q[0]); ys.push(q[1]); });
        Object.keys(anchors).forEach(function (z) { xs.push(anchors[z][0]); ys.push(anchors[z][1]); });
        var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
        var padX = (x1 - x0) * 0.25 + 40, padY = (y1 - y0) * 0.25 + 40; x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
        var k = Math.min(Dm.w / (x1 - x0), Dm.h / (y1 - y0));
        map.goTo(k, (x0 + x1) / 2, (y0 + y1) / 2);
      });
    });
  };

  root.GFNow = N;
  if (typeof module !== "undefined" && module.exports) module.exports = N;
})(typeof window !== "undefined" ? window : globalThis);
/* A sémarajz csak az Erőművek fejezetben van (elég egyszer). */

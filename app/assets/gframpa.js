/* EuroPhase – a Nettó terhelés oldal (E61): mi fedezi az esti rámpát egy választott magyar napon.
   1. „nowRampComponents”: a legnagyobb háromórás emelkedés (14–22 óra) összetevői, óránként léptethetően (GFDay.rampComponents).
   2. „nowRelations”: a nettó terhelés, a gázerőművek, a nap és a szél ugyanazon a napon.
   Adat: engineer.json (ENTSO-E, órás), data.json (ár, nettó import). A hiányzó óra megszakítja a görbét, soha nem nulla. Global: GFRampa. */
(function (root) {
  "use strict";
  const R = {}, TZ = "Europe/Budapest", num = (v) => typeof v === "number" && isFinite(v);
  const tr = (hu, en) => (root.GFI18n?.language === "en" ? en : hu), loc = () => tr("hu-HU", "en-GB");
  const f0 = (v) => new Intl.NumberFormat(loc(), { maximumFractionDigits: 0 }).format(Math.round(v));

  /** A legutóbbi nap, amelynek az esti rámpája végig közölt adat; ha nincs ilyen, az utolsó nap. */
  R.latest = function (E, D, days) {
    for (const x of days.slice().reverse()) if (root.GFDay.rampComponents(root.GFDay.build(E, D, x.day))?.source === "measured") return x.day;
    return days[days.length - 1].day;
  };

  R.components = function (host, day, demo) {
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
  };

  R.draw = function (host, E, D, demo) {
    const days = root.GFDay.days(E.hourly_ts), tag = demo ? " · DEMO" : "", $ = (s) => host.querySelector(s);
    host.innerHTML = '<label class="ramp-day"><span></span><select id="rpDay"></select></label><p class="ramp-say" id="nowRamp" aria-live="polite"></p><div class="ramp-cols">' +
      '<div class="ramp-components" id="nowRampComponents" hidden><h3></h3><p class="ramp-basis now-detail-note"></p><div class="ramp-controls"><label><span></span><input type="range"></label><button type="button" class="chip"></button></div>' +
      '<p class="ramp-window now-detail-note"></p><div class="ramp-bars"></div><p class="ramp-context now-detail-note"></p><dl></dl></div><div class="ramp-rel"><h3></h3><div id="nowRelations"></div></div></div>';
    const sel = $("select"), best = R.latest(E, D, days);
    days.forEach((x) => sel.append(new Option("", x.day))); sel.value = best;
    function draw() {
      const day = root.GFDay.build(E, D, sel.value), r = day.ramp;
      const hm = new Intl.DateTimeFormat(loc(), { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), full = new Intl.DateTimeFormat(loc(), { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      const labels = day.ts.map((t) => hm.format(new Date(t))), at = (i) => labels[i];
      $(".ramp-day span").textContent = tr("Nap:", "Day:");
      [...sel.options].forEach((o) => { o.textContent = new Date(o.value + "T12:00:00Z").toLocaleDateString(loc(), { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" }) + (root.GFDay.onlyForecast(E, o.value) ? tr(" (előrejelzés)", " (forecast)") : ""); });
      $("#nowRampComponents h3").textContent = tr("Miből áll össze az emelkedés?", "What makes up the rise?");
      $(".ramp-rel h3").textContent = tr("Nettó terhelés és termelés a nap folyamán", "Net load and generation over the day");
      const ahead = r && day.nl.src.slice(r.from, r.to + 1).every((s) => s === "forecast");                                  // minden órája előrejelzés: jövő idő
      const basis = !r ? "" : ahead ? tr(" Előrejelzésből számítva.", " Calculated from forecasts.") : r.quality === "forecast" ? tr(" Előrejelzést is tartalmaz.", " Includes forecasts.") : tr(" Közölt adatokból számítva.", " Calculated from reported data.");
      $("#nowRamp").textContent = !r ? tr("Ezen a napon az esti rámpához nincs elegendő adat.", "Insufficient data for the evening ramp on this day.")
        : ahead && r.delta > 0 ? tr(`${at(r.from)} és ${at(r.to)} között várhatóan ${f0(r.delta)} MW-tal nő a nettó terhelés, óránként átlagosan ${f0(r.avg)} MW-tal. Ez a nap legnagyobb háromórás emelkedése 14 és 22 óra között.`,
          `Net load is expected to rise by ${f0(r.delta)} MW between ${at(r.from)} and ${at(r.to)}, on average ${f0(r.avg)} MW per hour. This is the largest three-hour rise of the day between 14:00 and 22:00.`) + basis
        : r.delta > 0 ? tr(`${at(r.from)} és ${at(r.to)} között ${f0(r.delta)} MW-tal nőtt a nettó terhelés, óránként átlagosan ${f0(r.avg)} MW-tal. Ez a nap legnagyobb háromórás emelkedése 14 és 22 óra között.`,
          `Net load rose by ${f0(r.delta)} MW between ${at(r.from)} and ${at(r.to)}, on average ${f0(r.avg)} MW per hour. This is the largest three-hour rise of the day between 14:00 and 22:00.`) + basis
          : tr(`Ezen a napon 14 és 22 óra között nem nőtt a nettó terhelés. A legnagyobb háromórás változás ${f0(r.delta)} MW volt (${at(r.from)}–${at(r.to)}).`,
            `Net load did not rise between 14:00 and 22:00 on this day. The largest three-hour change was ${f0(r.delta)} MW (${at(r.from)}–${at(r.to)}).`) + basis;
      R.components($("#nowRampComponents"), day, demo);
      const only = (src) => day.nl.values.map((v, i) => (day.nl.src[i] === src ? v : null));
      root.GFChart.line($("#nowRelations"), { exportLabel: sel.value + tag, labels, longLabel: (i) => full.format(new Date(day.ts[i])) + " / " + day.ts[i], unit: "MW", height: 320, zero: true, title: tr("Nettó terhelés és termelés", "Net load and generation") + tag, series: [
        { id: "nl", label: tr("Nettó terhelés (fogyasztás − nap − szél)", "Net load (load − solar − wind)"), values: only("measured"), color: "#64748b" },
        { id: "nlf", label: tr("Nettó terhelés – előrejelzett", "Net load – forecast"), values: only("forecast"), color: "#94a3b8", dash: "5 4" },
        { id: "gas", label: tr("Földgáztüzelésű termelés", "Gas-fired generation"), values: day.gen.gas, color: "#168779" },
        { id: "solar", label: tr("Napenergia", "Solar generation"), values: day.gen.solar, color: "#D8B15F" },
        { id: "wind", label: tr("Szélenergia", "Wind generation"), values: day.gen.wind, color: "#76B9CA" }] });
    }
    sel.addEventListener("change", draw); host.ownerDocument.addEventListener("gf-language", draw); draw();
  };

  R.mount = function (host) {
    const demo = new URLSearchParams(root.location.search).has("demo"), get = (f) => root.GF.getJson((demo ? "demo-" : "") + f).catch(() => null);
    return Promise.all([get("engineer.json"), get("data.json")]).then(([E, D]) => {
      if (E && E.hourly_ts && E.hourly_ts.length) { R.draw(host, E, D || {}, demo || !!E.demo); host.setAttribute("data-ready", "1"); return; }
      const say = () => { host.innerHTML = '<p class="hint">' + tr("Ez az adat most nem érhető el; a következő gyűjtés újra megpróbálja.", "This data is not available right now; the next collection run will try again.") + "</p>"; };
      say(); host.ownerDocument.addEventListener("gf-language", say); host.setAttribute("data-ready", "0");
    });
  };

  root.GFRampa = R;
  if (typeof module !== "undefined" && module.exports) module.exports = R;
})(typeof window !== "undefined" ? window : globalThis);

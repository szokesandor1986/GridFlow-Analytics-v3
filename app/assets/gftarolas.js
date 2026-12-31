/* EuroPhase – az Energiatárolás oldal (E63): a magyar csúcs csökkentése akkumulátorral, és a lélegző tározó.
   1. „Csúcscsökkentés”: egy kitalált méretű akkumulátor menetrendje egy magyar napra, a közölt nettó terhelésből (GFDay.batteryScenario; data.json, engineer.json).
      Szemléltető számítás, nem mérés. Csak teljes napra fut: előrejelzett vagy hiányzó órát nem pótol, a hiány soha nem nulla.
   2. A lélegző tározó (gftarozo.js) adatainak betöltése; a kért országot a cím is viszi (?tarozo=AT).
   Az oldal másik két ábrája: „Mennyit keresne egy akkumulátor?” (gfarak.js) és a szivattyús tározók kérdése (gfeuan.js). Global: GFTarolas. */
(function (root) {
  "use strict";
  const L = {}, POWER = [100, 200, 500, 1000], HOURS = [1, 2, 4, 8], TZ = "Europe/Budapest";
  const en = () => !!(root.GFI18n && root.GFI18n.language === "en"), t = (hu, e) => (en() ? e : hu), loc = () => (en() ? "en-GB" : "hu-HU");
  const f0 = (v) => (typeof v === "number" && isFinite(v) ? new Intl.NumberFormat(loc(), { maximumFractionDigits: 0 }).format(Math.round(v)) : "–");
  const isDemo = () => new URLSearchParams(root.location.search).has("demo"), get = (f) => root.GF.getJson((isDemo() ? "demo-" : "") + f).catch(() => null);
  const GONE = ["Ez az adat most nem érhető el; a következő gyűjtés újra megpróbálja.", "This data is not available right now; the next collection run will try again."];

  /** A legutóbbi nap, amelyre a számítás lefut: minden óra közölt, előrejelzés és hiány nélkül. Ha nincs ilyen, null. */
  L.latest = function (E, D, days, opts) {
    for (const x of days.slice().reverse()) if (root.GFDay.batteryScenario(root.GFDay.build(E, D, x.day), opts.power, opts.power * opts.hours)) return x.day;
    return null;
  };

  // ================================================================ csúcscsökkentés
  L.battery = function (host, E, D, demo) {
    const days = root.GFDay.days(E.hourly_ts), opts = { power: 500, hours: 2 }, tag = demo ? " · DEMO" : "";
    let day = L.latest(E, D, days, opts) || days[days.length - 1].day;
    const name = (d) => new Date(d + "T12:00:00Z").toLocaleDateString(loc(), { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" });
    function add(parent, tagName, content, cls) {
      const el = host.ownerDocument.createElement(tagName); if (content != null) el.textContent = content; if (cls) el.className = cls; parent.append(el); return el;
    }
    function draw(focus) {
      const M = root.GFDay.build(E, D, day), c = root.GFDay.batteryScenario(M, opts.power, opts.power * opts.hours);
      host.querySelectorAll(".chart").forEach((x) => x._gfc?.ro?.disconnect()); host.replaceChildren();
      const controls = add(host, "div", null, "storage-controls");
      const control = (label, values, key, value, pick) => {
        const s = add(add(controls, "label", label + " "), "select"); s.dataset.storage = key;
        values.forEach((v) => { add(s, "option", v[1]).value = v[0]; }); s.value = value; s.addEventListener("change", () => { pick(s.value); draw(key); });
      };
      control(t("Nap:", "Day:"), days.map((x) => [x.day, name(x.day)]), "day", day, (v) => { day = v; });
      control(t("Teljesítmény:", "Power:"), POWER.map((v) => [v, f0(v) + " MW"]), "power", opts.power, (v) => { opts.power = +v; });
      control(t("Tárolási idő:", "Duration:"), HOURS.map((v) => [v, v + " " + t("óra", v > 1 ? "hours" : "hour")]), "hours", opts.hours, (v) => { opts.hours = +v; });
      add(controls, "span", f0(opts.power * opts.hours) + " MWh · " + t("90% ciklushatásfok", "90% round-trip efficiency"));
      if (focus) host.querySelector('[data-storage="' + focus + '"]').focus({ preventScroll: true });
      if (!c) {
        const best = L.latest(E, D, days, opts);
        add(host, "p", t("Erre a napra nem számolható: ehhez teljes nap kell, előrejelzett vagy hiányzó órák nélkül.", "This day cannot be calculated: a complete day is required, without forecast or missing hours."), "storage-none");
        const b = add(host, "button", best ? t("Legutóbbi teljes nap kiválasztása", "Select latest complete day") : t("Nincs teljes nap", "No complete day available")); b.type = "button"; b.disabled = !best;
        b.addEventListener("click", () => { day = best; draw("day"); }); return;
      }
      const metrics = add(host, "dl", null, "storage-metrics"), metric = (label, value) => { const cell = add(metrics, "div"); add(cell, "dt", label); add(cell, "dd", value); };
      metric(t("Nettó terhelési csúcs", "Net load peak"), f0(c.peakBefore) + " → " + f0(c.peakAfter) + " MW");
      metric(t("Csúcs mérséklése", "Peak reduction"), f0(Math.max(0, c.peakBefore - c.peakAfter)) + " MW");
      metric(t("Töltés / kisütés", "Charge / discharge"), f0(c.charged) + " / " + f0(c.discharged) + " MWh");
      metric(t("Energiaveszteség", "Energy losses"), f0(Math.max(0, c.losses)) + " MWh");
      const hm = new Intl.DateTimeFormat(loc(), { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }), full = new Intl.DateTimeFormat(loc(), { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
      const labels = M.ts.map((x) => hm.format(new Date(x))), longLabel = (i) => full.format(new Date(M.ts[i])) + " / " + M.ts[i], exportLabel = M.day + t(" · SZIMULÁCIÓ", " · SIMULATION") + tag;
      const charts = add(host, "div", null, "storage-charts"), pane = (title, id) => { const p = add(charts, "div"); add(p, "h3", title); const x = add(p, "div"); x.id = id; return x; };
      root.GFChart.line(pane(t("Órás nettó terhelés", "Hourly net load"), "nowStoragePower"), { exportLabel, labels, longLabel, unit: "MW", title: t("Órás nettó terhelés", "Hourly net load"), height: 260, series: [
        { id: "baseline", label: t("Nettó terhelés", "Net load"), values: M.nl.values, color: "#84909d" },
        { id: "adjusted", label: t("Tárolóval", "With battery"), values: c.residual, color: "#168779" }] });
      root.GFChart.line(pane(t("Töltöttség az óra végén", "End-of-hour state of charge"), "nowStorageSOC"), { exportLabel, labels, longLabel, unit: "MWh", title: t("Töltöttség", "State of charge"), height: 260, zero: true, series: [
        { id: "soc", label: t("Óra végi tárolt energia", "End-of-hour stored energy"), values: c.stored, color: "#8170B0" },
        { id: "capacity", label: t("Energiakapacitás", "Energy capacity"), values: M.ts.map(() => opts.power * opts.hours), color: "#84909d", dash: "5 4" }] });
      add(host, "p", t("Számítás a kiválasztott nap közölt nettó terheléséből (ENTSO-E). Szemléltető forgatókönyv: a modell 50%-os kezdő és záró töltöttséggel dolgozik; a legkisebb megvalósítható órás csúcsot a teljes nap ismeretében keresi. A teljesítmény- és energialimiteket, valamint a 90%-os ciklushatásfokot figyelembe veszi. Hálózati korlátok, tartalékok és piaci költségek nélkül.",
        "Calculated from the selected day's reported net load (ENTSO-E). Illustrative scenario: it starts and ends at 50% state of charge and finds the lowest feasible hourly peak using full-day hindsight. Includes power and energy limits and 90% round-trip efficiency. Excludes grid limits, reserves and market costs.") + tag, "storage-note");
    }
    draw(); host.ownerDocument.addEventListener("gf-language", () => draw());
  };
  function gone(host) {
    const say = () => { host.innerHTML = '<p class="tc-none">' + t(GONE[0], GONE[1]) + "</p>"; }; say(); host.ownerDocument.addEventListener("gf-language", say); host.setAttribute("data-ready", "0");
  }
  L.mountBattery = function (host) {
    return Promise.all([get("data.json"), get("engineer.json")]).then((a) => {
      const E = a[1]; if (!E || !E.hourly_ts || !E.hourly_ts.length) return gone(host);
      L.battery(host, E, a[0], isDemo() || !!(a[0] && a[0].demo || E.demo)); host.setAttribute("data-ready", "1");
    });
  };

  // ================================================================ a lélegző tározó
  L.mountReservoir = function (host) {
    return Promise.all(["countries.json", "europe.json", "engineer.json", "storage.json"].map(get)).then((a) => {
      const EU = root.GFEuropa, m = EU.model(a[0], a[1], a[2]); if (a[3]) EU.addStorage(m, a[3]); if (!m.ts.length || !m.sto) return gone(host);
      const view = root.GFTarozo.mount(host, m, { zone: new URLSearchParams(root.location.search).get("tarozo"), onPick: (z) => { const u = new URL(root.location.href); u.searchParams.set("tarozo", z); root.history.replaceState(null, "", u); } });
      host.ownerDocument.addEventListener("gf-language", () => view.redraw());
    });
  };

  root.GFTarolas = L;
})(typeof window !== "undefined" ? window : globalThis);

/* GridFlow – Előretekintés és tartalékok (GFOutlook). Adat: outlook.json (az outlook.py készíti), ?demo esetén demo-outlook.json.
   Az ábrákat a közös diagramkönyvtár (GFChart) rajzolja: egérfelirat, billentyűs léptetés, jelmagyarázat, táblázatnézet.
   Adatszabályok: hiányzó adat nem nulla (a vonal megszakad, az oszlop kimarad), a kulcs nélküli modul "nincs adat"-ot kap;
   a korábbi lekérésből megmaradt modult ("held") külön jelzi. A fel/le irány két színnel és a nulla alatt/fölött helyzettel is jelölt.
   A szövegek itt, két nyelven élnek. */
(function (root) {
  "use strict";
  var O = root.GFOutlook = root.GFOutlook || {};
  var HOUR = 36e5, DAY = 864e5, TZ = "Europe/Budapest";
  var MODULES = ["generation_forecast", "load_week", "load_month", "load_year", "margin", "reserve_fcr", "reserve_afrr", "reserve_mfrr", "balancing_state"];

  /* ---------- tiszta segédek (böngésző nélkül is futnak, lásd tests/test_gfoutlook.js) ---------- */

  /* Az időpontokat egyenletes rácsra teszi; ahol nincs érték, ott null. */
  O.grid = function (rows, step) {
    if (!rows.length) return { ts: [], v: [] };
    var map = {}, times = rows.map(function (r) { var t = Date.parse(r.ts); map[t] = r.v; return t; });
    var lo = Math.min.apply(null, times), hi = Math.max.apply(null, times), ts = [], v = [];
    for (var t = lo; t <= hi; t += step) { ts.push(t); v.push(t in map && map[t] != null ? map[t] : null); }
    return { ts: ts, v: v };
  };

  /* Egy tartaléktermék utolsó közölt órája, irányonként. */
  O.latestReserve = function (product, nowMs) {
    var out = {};
    ((product && product.rows) || []).forEach(function (r) {
      var t = Date.parse(r.ts);
      if (t <= nowMs && (!out[r.dir] || t > Date.parse(out[r.dir].ts))) out[r.dir] = r;
    });
    return out;
  };

  /* A sorok teljes időtengelye (legkorábbi–legkésőbbi, egyenletes lépéssel). */
  O.axis = function (rows, step) {
    var t = rows.map(function (r) { return Date.parse(r.ts); }).filter(isFinite), out = [];
    if (!t.length) return out;
    for (var x = Math.min.apply(null, t), hi = Math.max.apply(null, t); x <= hi; x += step) out.push(x);
    return out;
  };

  /* Egy irány (vagy az összes) egy mezője a közös tengelyen; ahol nincs közölt érték, null (nem 0). */
  O.fill = function (rows, axis, field, dir) {
    var m = {};
    rows.forEach(function (r) {
      if (dir != null && r.dir !== dir) return;
      var v = r[field];
      m[Date.parse(r.ts)] = v == null || isNaN(v) ? null : +v;
    });
    return axis.map(function (t) { return t in m ? m[t] : null; });
  };

  /* Budapesti helyi idő részei. */
  var partsFmt = null;
  O.parts = function (t) {
    partsFmt = partsFmt || new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    var o = {};
    partsFmt.formatToParts(new Date(t)).forEach(function (p) { o[p.type] = p.value; });
    return { y: +o.year, m: +o.month, d: +o.day, h: +o.hour, min: +o.minute };
  };

  /* Tengelyjelölők: azok az indexek, ahol a helyi idő pontosan óra, és az óra az everyH többszöröse (0: éjfél). */
  O.tickIdx = function (ts, everyH) {
    var out = [];
    ts.forEach(function (t, i) { var p = O.parts(t); if (p.min === 0 && p.h % everyH === 0) out.push({ i: i, t: t, h: p.h }); });
    return out;
  };

  /* Hónapváltásokhoz tartozó jelölők (a hónap első időszaka). */
  O.monthTicks = function (ts) {
    var out = [], last = -1;
    ts.forEach(function (t, i) { var p = O.parts(t), k = p.y * 12 + p.m; if (k !== last) { out.push({ i: i, t: t }); last = k; } });
    return out;
  };

  /* "P7D" -> 7, "P1D" -> 1; ismeretlen felbontásnál 1. */
  O.periodDays = function (res) {
    var m = /^P(\d+)D$/.exec(res || "");
    return m ? +m[1] : 1;
  };

  /* A "most" helye az időtengelyen (tört index, szakaszonként lineáris); a tartományon kívül null. */
  O.nowIndex = function (ts, nowMs, lastStep) {
    if (!ts.length || !isFinite(nowMs) || nowMs < ts[0]) return null;
    for (var i = 0; i < ts.length; i++) {
      var next = i + 1 < ts.length ? ts[i + 1] : ts[i] + (lastStep || (i > 0 ? ts[i] - ts[i - 1] : 0));
      if (nowMs < next) return next === ts[i] ? i : i + (nowMs - ts[i]) / (next - ts[i]);
    }
    return null;
  };

  /* A tartaléktermék ábrázolható sorozatai: tengely, irányok és mennyiség/ár irányonként. Szimmetrikus termékre egyetlen sorozat. */
  O.reserveSeries = function (product) {
    var rows = (product && product.rows) || [], axis = O.axis(rows, HOUR), dirs = [];
    ["up", "down", "symmetric"].forEach(function (d) { if (rows.some(function (r) { return r.dir === d; })) dirs.push(d); });
    var out = { ts: axis, dirs: dirs, mw: {}, price: {} };
    dirs.forEach(function (d) { out.mw[d] = O.fill(rows, axis, "mw", d); out.price[d] = O.fill(rows, axis, "price", d); });
    return out;
  };

  /* Egyensúlyi állapot: negyedórás tengely; fel pozitív, le negatív (a megjelenítéshez), n = a negyedórába eső közölt pontok száma. */
  O.balancingSeries = function (rows) {
    rows = rows || [];
    var axis = O.axis(rows, HOUR / 4), up = [], down = [], n = [], by = {};
    rows.forEach(function (r) { by[Date.parse(r.ts)] = r; });
    axis.forEach(function (t) {
      var r = by[t], v = r && r.mw != null && !isNaN(r.mw) ? +r.mw : null;
      up.push(v != null && r.dir === "up" ? v : null);
      down.push(v != null && r.dir === "down" ? -v : null);
      n.push(r && r.n != null ? +r.n : null);
    });
    return { ts: axis, up: up, down: down, n: n, maxN: Math.max.apply(null, n.filter(function (x) { return x != null; }).concat([0])) };
  };

  /* Mi maradt a korábbi lekérésből ("held": modul -> az eredeti időbélyeg), és mi hiányzik teljesen. */
  O.status = function (json) {
    var data = (json && json.data) || {}, held = (json && json.held) || {};
    var heldList = Object.keys(held).filter(function (k) { return data[k]; }).map(function (k) { return { key: k, at: held[k] }; });
    var missing = MODULES.filter(function (k) { return !data[k]; });
    return { held: heldList, missing: missing };
  };

  if (!root.document) return;

  /* ---------- megjelenítés ---------- */

  function en() { return !!(root.GFI18n && root.GFI18n.language === "en"); }
  function tr(hu, e) { return en() ? e : hu; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function loc() { return tr("hu-HU", "en-GB"); }
  function fmt(v, d) { return v == null ? tr("nincs adat", "no data") : new Intl.NumberFormat(loc(), { maximumFractionDigits: d || 0 }).format(v); }
  var FORMATS = {};                  // egy grafikon ezernyi feliratot kér: a formázót nyelvenként egyszer hozzuk létre
  function formatted(key, o, t) {
    var k = loc() + "|" + key, f = FORMATS[k] || (FORMATS[k] = new Intl.DateTimeFormat(loc(), o));
    return f.format(new Date(t));
  }
  function when(t, withHour) {
    var o = { timeZone: TZ, month: "short", day: "numeric" };
    if (withHour) { o.hour = "2-digit"; o.minute = "2-digit"; o.hourCycle = "h23"; }
    return formatted(withHour ? "dh" : "d", o, t);
  }
  function hhmm(t) { return formatted("hm", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, t); }
  function monthName(t) { return formatted("m", { timeZone: TZ, month: "short" }, t); }
  function weekday(t) { return formatted("w", { timeZone: TZ, weekday: "short" }, t); }
  /* Az időszak vége (a nyári/téli időszámítás miatt déli órából számolva, hogy a nap ne csússzon). */
  function periodEnd(t, days) { return t + 12 * HOUR + (days - 1) * DAY; }

  var UP = "var(--c2)", DOWN = "var(--c1)", NEUTRAL = "var(--ink2)";
  var NAMES = [["reserve_fcr", "FCR", function () { return tr("frekvenciatartási tartalék", "frequency containment reserve"); }],
    ["reserve_afrr", "aFRR", function () { return tr("automatikus helyreállítási tartalék", "automatic restoration reserve"); }],
    ["reserve_mfrr", "mFRR", function () { return tr("kézi helyreállítási tartalék", "manual restoration reserve"); }]];
  var MODULE_LABEL = {
    generation_forecast: function () { return tr("másnapi termelési előrejelzés", "day-ahead generation forecast"); },
    load_week: function () { return tr("heti fogyasztás-előrejelzés", "week-ahead load forecast"); },
    load_month: function () { return tr("havi fogyasztás-előrejelzés", "month-ahead load forecast"); },
    load_year: function () { return tr("éves fogyasztás-előrejelzés", "year-ahead load forecast"); },
    margin: function () { return tr("éves tartaléktöbblet", "year-ahead margin"); },
    reserve_fcr: function () { return "FCR"; }, reserve_afrr: function () { return "aFRR"; }, reserve_mfrr: function () { return "mFRR"; },
    balancing_state: function () { return tr("egyensúlyi állapot", "balancing state"); }
  };
  function dirName(d) { return d === "up" ? tr("fel", "up") : d === "down" ? tr("le", "down") : tr("szimmetrikus", "symmetric"); }
  function dirColor(d) { return d === "up" ? UP : d === "down" ? DOWN : NEUTRAL; }

  /* A diagramkönyvtár a táblázatnézetet a tartó mellé fűzi: ezért minden ábra saját burkolóban van, hogy a rács ne essen szét. */
  function chartHost(id) { return '<div class="ol-cell"><div class="ol-chart" id="' + id + '"></div></div>'; }
  function nodata(title) { return '<p class="ol-nd">' + esc(title ? title + ": " : "") + tr("nincs adat", "no data") + "</p>"; }
  function line(host, o) { if (root.GFChart) root.GFChart.line(host, o); }
  function bars(host, o) { if (root.GFChart) root.GFChart.bars(host, o); }

  /* Tengelyjelölők: napi (éjféli, dátummal) és órás jelölők. */
  function timeTicks(ts, everyH) {
    return O.tickIdx(ts, everyH).map(function (k) { return { i: k.i, label: k.h === 0 ? when(k.t, false) : hhmm(k.t) }; });
  }
  function nowMark(ts, nowMs, shift, lastStep) {
    var i = O.nowIndex(ts, nowMs, lastStep);
    return i == null ? [] : [{ i: i + (shift || 0), label: tr("most", "now") }];
  }
  function stepFor(width) { return width < 520 ? 24 : 12; }

  /* ---- tartalékok: termékválasztó csempék + mennyiség (tükrözött oszlop) + ár (vonal) ---- */
  function reserveTiles(data, nowMs, state) {
    return '<div class="ol-tiles" role="group" aria-label="' + tr("Tartaléktermék", "Reserve product") + '">' + NAMES.map(function (n) {
      var p = data[n[0]], head = "<b>" + n[1] + "</b><small>" + esc(n[2]()) + "</small>";
      if (!p) return '<button type="button" disabled aria-pressed="false">' + head + '<span class="ol-nd">' + tr("nincs adat", "no data") + "</span></button>";
      var last = O.latestReserve(p, nowMs), cur = p.currency || "?", at = null;
      var body = ["up", "down", "symmetric"].filter(function (d) { return last[d]; }).map(function (d) {
        var r = last[d]; at = at == null || Date.parse(r.ts) > at ? Date.parse(r.ts) : at;
        return '<span class="ol-v"><i style="background:' + dirColor(d) + '"></i>' + esc(dirName(d)) + " <em>" + esc(fmt(r.mw)) + " MW · " + esc(fmt(r.price, 2)) + " " + esc(cur) + "</em></span>";
      }).join("");
      return '<button type="button" data-p="' + n[0] + '" aria-pressed="' + (state.product === n[0]) + '">' + head + (body || '<span class="ol-nd">' + tr("nincs közölt óra", "no published hour") + "</span>") +
        (at != null ? '<small class="ol-at">' + esc(when(at, true)) + "</small>" : "") + "</button>";
    }).join("") + "</div>";
  }

  function drawReserve(host, data, nowMs, state) {
    var p = data[state.product];
    if (!p) return;
    var S = O.reserveSeries(p), cur = p.currency || "", labels = S.ts.map(function (t) { return when(t, true); });
    var mHost = host.querySelector("#olResMw"), pHost = host.querySelector("#olResPrice");
    var step = stepFor(mHost.clientWidth || 600), ticks = timeTicks(S.ts, step), mk = nowMark(S.ts, nowMs, 0, HOUR);
    var sym = S.dirs.length === 1 && S.dirs[0] === "symmetric";
    var abs = function (v) { return fmt(Math.abs(v), 1); };
    bars(mHost, {
      title: tr("Lekötött mennyiség", "Contracted volume"), unit: "MW", dec: 0, labels: labels, ticks: ticks, stacked: true, noTotal: true, height: 230,
      series: S.dirs.map(function (d) { return { id: "res-" + d, label: dirName(d), color: dirColor(d), values: S.mw[d].map(function (v) { return v == null ? null : d === "down" ? -v : v; }) }; }),
      vfmt: abs, yfmt: function (v) { return fmt(Math.abs(v)); }, marks: nowMark(S.ts, nowMs, -0.5, HOUR)
    });
    line(pHost, {
      title: tr("Átlagár", "Mean price"), unit: cur, dec: 2, labels: labels, ticks: ticks, height: 230, marks: mk,
      series: S.dirs.map(function (d) { return { id: "price-" + d, label: dirName(d), color: dirColor(d), values: S.price[d] }; }),
      vfmt: function (v) { return fmt(v, 2); }
    });
    if (sym) mHost.setAttribute("data-sym", "1");
  }

  /* ---- fogyasztás-előrejelzés: legkisebb–legnagyobb sáv ---- */
  function loadHtml(data, state) {
    var buttons = [["week", tr("Heti", "Week-ahead")], ["month", tr("Havi", "Month-ahead")], ["year", tr("Éves", "Year-ahead")]].map(function (h) {
      return '<button type="button" data-h="' + h[0] + '" aria-pressed="' + (h[0] === state.horizon) + '">' + h[1] + "</button>";
    }).join("");
    var m = data.margin;
    return '<div class="ol-ctl" role="group" aria-label="' + tr("Előretekintés hossza", "Forecast horizon") + '">' + buttons + "</div>" +
      (data["load_" + state.horizon] ? chartHost("olLoad") + '<p class="ol-note">' + tr("A függőleges tengely nem nulláról indul. A sáv a közölt legkisebb és legnagyobb várható fogyasztás között van.", "The vertical axis does not start at zero. The band lies between the published minimum and maximum expected load.") + "</p>"
        : nodata(tr("Fogyasztás-előrejelzés", "Load forecast"))) +
      '<p class="ol-margin">' + tr("Éves tartaléktöbblet-előrejelzés", "Year-ahead forecast margin") + ": <b>" + (m ? esc(fmt(m.mw)) + " MW" : tr("nincs adat", "no data")) + "</b>" +
      (m && m.start ? ' <span class="ol-nd">(' + tr("időszak kezdete: ", "period start: ") + esc(when(Date.parse(m.start), false)) + ")</span>" : "") + "</p>";
  }

  function drawLoad(host, data, nowMs, state) {
    var rows = data["load_" + state.horizon], h = host.querySelector("#olLoad");
    if (!rows || !h) return;
    var ts = rows.map(function (r) { return Date.parse(r.start); }), days = rows.map(function (r) { return O.periodDays(r.res); });
    var labels = ts.map(function (t, i) {
      return days[i] > 1 ? when(t, false) + " – " + when(periodEnd(t, days[i]), false) : weekday(t + 12 * HOUR) + " " + when(t, false);
    });
    var max = rows.map(function (r) { return r.max == null ? null : +r.max; }), min = rows.map(function (r) { return r.min == null ? null : +r.min; });
    var ticks = state.horizon === "year" ? O.monthTicks(ts).map(function (k) { return { i: k.i, label: monthName(k.t) }; })
      : ts.map(function (t, i) { return { i: i, label: when(t, false) }; }).filter(function (k) { return ts.length < 4 || k.i < ts.length - 1; });
    var lastStep = days[days.length - 1] * DAY;
    line(h, {
      title: tr("Várható legkisebb és legnagyobb fogyasztás", "Forecast minimum and maximum load"), unit: "MW", dec: 0, labels: labels, ticks: ticks, minTickPx: 58, height: 280,
      series: [{ id: "load", label: tr("legnagyobb", "maximum"), color: "var(--s-load)", values: max },
        { id: "loadmin", label: tr("legkisebb", "minimum"), color: "var(--s-load)", dash: "5 4", values: min }],
      ranges: [{ of: "load", lo: min, hi: max, label: tr("sáv", "band") }],
      marks: nowMark(ts, nowMs, 0, lastStep), longLabel: function (i) { return labels[i]; }
    });
  }

  /* ---- másnapi termelési előrejelzés ---- */
  function drawGeneration(host, data, nowMs) {
    var g = data.generation_forecast, h = host.querySelector("#olGen");
    if (!g || !h) return;
    var grid = O.grid(g.ts.map(function (t, i) { return { ts: t, v: g.mw[i] }; }), HOUR);
    var labels = grid.ts.map(function (t) { return when(t, true); });
    line(h, {
      title: tr("Előre jelzett összes termelés", "Forecast total generation"), unit: "MW", dec: 0, labels: labels, height: 260,
      ticks: timeTicks(grid.ts, stepFor(h.clientWidth || 600)), noLegend: true,
      series: [{ id: "gen", label: tr("termelés", "generation"), values: grid.v }], marks: nowMark(grid.ts, nowMs, 0, HOUR)
    });
  }

  /* ---- a rendszer egyensúlya: fel a nulla fölött, le alatta ---- */
  function drawBalancing(host, data, nowMs) {
    var b = data.balancing_state, h = host.querySelector("#olBal");
    if (!b || !h) return;
    var S = O.balancingSeries(b.rows), labels = S.ts.map(function (t) { return when(t, true); });
    bars(h, {
      title: tr("Negyedórás átlag, az ENTSO-E irányjelölésével", "Quarter-hour mean, ENTSO-E direction labels"), unit: "MW", dec: 0, labels: labels, height: 260,
      ticks: timeTicks(S.ts, h.clientWidth && h.clientWidth < 520 ? 6 : 3), stacked: true, noTotal: true,
      series: [{ id: "bal-up", label: tr("fel", "up"), color: UP, values: S.up }, { id: "bal-down", label: tr("le", "down"), color: DOWN, values: S.down }],
      vfmt: function (v) { return fmt(Math.abs(v), 1); }, yfmt: function (v) { return fmt(Math.abs(v)); },
      longLabel: function (i) { return labels[i] + (S.n[i] != null ? " · " + tr("közölt pontok: ", "published points: ") + S.n[i] + "/" + S.maxN : ""); },
      marks: nowMark(S.ts, nowMs, -0.5, HOUR / 4)
    });
  }

  /* Az adatfájl két oldalt szolgál ki: „reserve” (kiegyenlites.html) a lekötött tartalék és a rendszer egyensúlya, „outlook” (magyar-piac.html) a két
     előrejelzés. A doboz data-part jellemzője választ; minden rész csak a saját adatainak hiányát jelzi. */
  var PARTS = {
    outlook: ["generation_forecast", "load_week", "load_month", "load_year", "margin"],
    reserve: ["reserve_fcr", "reserve_afrr", "reserve_mfrr", "balancing_state"]
  };
  function statusHtml(json, own) {
    var all = O.status(json), st = { held: all.held.filter(function (h) { return own.indexOf(h.key) >= 0; }), missing: all.missing.filter(function (k) { return own.indexOf(k) >= 0; }) }, out = "";
    if (st.held.length) {
      out += '<p class="ol-warn" role="note">' + tr("Korábbi lekérésből megőrzött adat: ", "Kept from an earlier retrieval: ") + st.held.map(function (h) {
        return esc(MODULE_LABEL[h.key]()) + " (" + esc(when(Date.parse(h.at), true)) + ")";
      }).join(", ") + ".</p>";
    }
    var gone = st.missing.filter(function (k) { return !st.held.some(function (h) { return h.key === k; }); });
    if (gone.length && gone.length < own.length) {
      out += '<p class="ol-nd">' + tr("Most nem érkezett: ", "Not received now: ") + gone.map(function (k) { return esc(MODULE_LABEL[k]()); }).join(", ") + ".</p>";
    }
    return out;
  }

  function destroyCharts(host) {
    if (!root.GFChart) return;
    host.querySelectorAll(".ol-chart").forEach(function (c) { root.GFChart.destroy(c); });
  }

  O.render = function (host, json, state) {
    destroyCharts(host);
    var data = (json && json.data) || {};
    var nowMs = json.demo ? Date.parse(json.generated_utc) : Date.now();
    if (!state.product || !data[state.product]) state.product = NAMES.filter(function (n) { return data[n[0]]; }).map(function (n) { return n[0]; })[0] || null;
    var reserve = host.getAttribute("data-part") === "reserve";
    host.innerHTML = '<header class="sub-head"><h3>' + (reserve ? tr("Lekötött tartalékok és a rendszer egyensúlya", "Contracted reserves and balancing state") : tr("Előretekintés: fogyasztás és termelés", "Outlook: demand and generation")) + '</h3><p class="sec-sub">' +
      (reserve ? tr("Mennyi tartalék áll készen, mennyibe kerül a készenlét, és merre billen a rendszer.", "How much reserve is standing by, what that costs, and which way the system is leaning.") : tr("Mire számít a rendszerirányító a következő napokban, hetekben és az évben.", "What the system operator expects over the coming days and weeks, and over the year.")) + "</p></header>" +
      '<p class="ol-stamp">' + (json.demo ? "<b>" + tr("DEMO – kitalált adat.", "DEMO – synthetic data.") + "</b> " : "") + tr("Lekérve: ", "Retrieved: ") + esc(when(Date.parse(json.generated_utc), true)) + " · " + tr("Forrás: ENTSO-E Transparency Platform", "Source: ENTSO-E Transparency Platform") + "</p>" +
      statusHtml(json, PARTS[reserve ? "reserve" : "outlook"]) + (reserve ?
      "<h4>" + tr("Lekötött kiegyenlítő tartalékok", "Contracted balancing reserves") + "</h4>" + reserveTiles(data, nowMs, state) +
      (state.product ? '<div class="ol-pair">' + chartHost("olResMw") + chartHost("olResPrice") + "</div>" +
        '<p class="ol-note">' + tr("Mennyiség: a fel irány a nulla fölött, a le irány alatta. Az ár a közölt egységár; a szimmetrikus termék egy sorozat.", "Volume: the up direction is above zero, the down direction below it. Price is the published unit price; a symmetric product is a single series.") + "</p>" : nodata(tr("Lekötött tartalék", "Contracted reserve"))) +
      "<h4>" + tr("A rendszer egyensúlya", "Balancing state") + "</h4>" + (data.balancing_state ? chartHost("olBal") + '<p class="ol-note">' + tr("Az irány az ENTSO-E jelölése szerint; a jelentését a forrás dokumentációja adja. A hiányos negyedóra az egérfeliratban látszik.", "Direction follows the ENTSO-E labels; its meaning is defined in the source documentation. An incomplete quarter-hour shows in the tooltip.") + "</p>" : nodata("")) :
      "<h4>" + tr("Fogyasztás-előrejelzés", "Load forecast") + "</h4>" + loadHtml(data, state) +
      "<h4>" + tr("Másnapi termelési előrejelzés", "Day-ahead generation forecast") + "</h4>" + (data.generation_forecast ? chartHost("olGen") : nodata("")));
    host.querySelectorAll("[data-h]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.horizon = btn.getAttribute("data-h"); O.render(host, json, state);
        host.querySelector('[data-h="' + state.horizon + '"]').focus({ preventScroll: true });
      });
    });
    host.querySelectorAll("[data-p]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.product = btn.getAttribute("data-p"); O.render(host, json, state);
        host.querySelector('[data-p="' + state.product + '"]').focus({ preventScroll: true });
      });
    });
    if (reserve) { drawReserve(host, data, nowMs, state); drawBalancing(host, data, nowMs); }
    else { drawLoad(host, data, nowMs, state); drawGeneration(host, data, nowMs); }
  };

  O.mount = function (host) {
    var demo = /[?&]demo\b/.test(root.location.search), state = { horizon: "week", product: null }, json = null;
    function draw() {
      host.hidden = false;
      if (json) O.render(host, json, state);
      else host.innerHTML = '<p class="nodata">' + tr("Ez az adat most nem érhető el.", "This data is not available right now.") + "</p>";
    }
    root.document.addEventListener("gf-language", function () { if (root.GF && root.GF.redraw) root.GF.redraw(host, draw); else draw(); });
    root.GF.getJson(demo ? "demo-outlook.json" : "outlook.json").then(function (j) { json = j; draw(); }).catch(draw);
  };
})(typeof window !== "undefined" ? window : globalThis);

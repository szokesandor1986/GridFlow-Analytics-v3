/* GridFlow – Előretekintés és tartalékok (GFOutlook). Adat: outlook.json (a v2 outlook.py készíti), ?demo esetén demo-outlook.json.
   Hiányzó adat nem nulla: a vonal megszakad, a kártya kiírja, hogy nincs adat. A szövegek itt, két nyelven élnek. */
(function (root) {
  "use strict";
  var O = root.GFOutlook = root.GFOutlook || {};
  var HOUR = 36e5;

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

  if (!root.document) return;

  function en() { return !!(root.GFI18n && root.GFI18n.language === "en"); }
  function tr(hu, e) { return en() ? e : hu; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(v, d) { return v == null ? tr("nincs adat", "no data") : new Intl.NumberFormat(tr("hu-HU", "en-GB"), { maximumFractionDigits: d || 0 }).format(v); }
  function when(t, withHour) {
    var o = { timeZone: "Europe/Budapest", month: "short", day: "numeric" };
    if (withHour) { o.hour = "2-digit"; o.minute = "2-digit"; o.hourCycle = "h23"; }
    return new Intl.DateTimeFormat(tr("hu-HU", "en-GB"), o).format(new Date(t));
  }

  /* Vonalábra hiánymegszakítással; alatta nyitható adattábla. */
  function chart(title, ts, series, unit, withHour, narrow) {
    var all = [];
    series.forEach(function (s) { s.v.forEach(function (x) { if (x != null) all.push(x); }); });
    if (!all.length) return '<p class="ol-nd">' + esc(title) + ": " + tr("nincs adat", "no data") + "</p>";
    var W = narrow ? 320 : 760, H = narrow ? 160 : 220, L = 52, B = 22, T = 8;
    var lo = Math.min(0, Math.min.apply(null, all)), hi = Math.max.apply(null, all);
    if (hi === lo) hi = lo + 1;
    var x = function (i) { return L + (ts.length < 2 ? 0 : i * (W - L - 6) / (ts.length - 1)); };
    var y = function (v) { return T + (hi - v) * (H - T - B) / (hi - lo); };
    var svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(title + " (" + unit + ")") + '">';
    [lo, (lo + hi) / 2, hi].forEach(function (v) {
      svg += '<line class="ol-g" x1="' + L + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + esc(fmt(v)) + "</text>";
    });
    [0, Math.floor((ts.length - 1) / 2), ts.length - 1].forEach(function (i, k) {
      svg += '<text x="' + x(i) + '" y="' + (H - 6) + '" text-anchor="' + ["start", "middle", "end"][k] + '">' + esc(when(ts[i], withHour)) + "</text>";
    });
    series.forEach(function (s, n) {
      var d = "", pen = false;
      s.v.forEach(function (v, i) {
        if (v == null) { pen = false; return; }
        d += (pen ? "L" : "M") + x(i).toFixed(1) + " " + y(v).toFixed(1); pen = true;
        if ((i === 0 || s.v[i - 1] == null) && (i === s.v.length - 1 || s.v[i + 1] == null)) d += "h2";
      });
      svg += '<path class="ol-l ol-s' + n + '" d="' + d + '"><title>' + esc(s.name) + "</title></path>";
    });
    svg += "</svg>";
    var key = '<p class="ol-key">' + series.map(function (s, n) { return '<span class="ol-k' + n + '">' + esc(s.name) + "</span>"; }).join("") + "<span>" + esc(unit) + "</span></p>";
    var table = '<details><summary>' + tr("Adattábla", "Data table") + '</summary><div class="ol-tab"><table><caption>' + esc(title + " (" + unit + ")") + "</caption><tr><th>" + tr("Időpont", "Time") + "</th>" +
      series.map(function (s) { return "<th>" + esc(s.name) + "</th>"; }).join("") + "</tr>" +
      ts.map(function (t, i) { return "<tr><th>" + esc(when(t, withHour)) + "</th>" + series.map(function (s) { return "<td>" + esc(fmt(s.v[i], 2)) + "</td>"; }).join("") + "</tr>"; }).join("") + "</table></div></details>";
    return "<figure><figcaption>" + esc(title) + "</figcaption>" + svg + key + table + "</figure>";
  }

  /* Két sorozat közös időtengelyen. */
  function pair(rows, step) {
    var a = O.grid(rows.map(function (r) { return { ts: r.ts, v: r.a }; }), step);
    var b = O.grid(rows.map(function (r) { return { ts: r.ts, v: r.b }; }), step);
    return { ts: a.ts, a: a.v, b: b.v };
  }
  function byDirection(rows, field) {
    var m = {};
    rows.forEach(function (r) { var o = m[r.ts] || (m[r.ts] = { ts: r.ts, a: null, b: null }); if (r.dir === "down") o.b = r[field]; else o.a = r[field]; });
    return Object.keys(m).sort().map(function (k) { return m[k]; });
  }

  function reserveHtml(data, nowMs) {
    var names = [["reserve_fcr", "FCR", tr("frekvenciatartási tartalék", "frequency containment reserve")],
      ["reserve_afrr", "aFRR", tr("automatikus helyreállítási tartalék", "automatic restoration reserve")],
      ["reserve_mfrr", "mFRR", tr("kézi helyreállítási tartalék", "manual restoration reserve")]];
    return '<div class="ol-cards">' + names.map(function (n) {
      var p = data[n[0]], head = "<h4>" + n[1] + " <small>" + esc(n[2]) + "</small></h4>";
      if (!p) return '<article>' + head + '<p class="ol-nd">' + tr("nincs adat", "no data") + "</p></article>";
      var last = O.latestReserve(p, nowMs), cur = p.currency || "?";
      var lines = Object.keys(last).sort().reverse().map(function (d) {
        var r = last[d], label = d === "up" ? tr("fel", "up") : d === "down" ? tr("le", "down") : tr("szimmetrikus", "symmetric");
        return "<div><dt>" + esc(label) + " · " + esc(when(r.ts, true)) + "</dt><dd>" + esc(fmt(r.mw)) + " MW · " + esc(fmt(r.price, 2)) + " " + esc(cur) + "</dd></div>";
      }).join("");
      var g = pair(byDirection(p.rows, "price"), HOUR);
      var both = g.b.some(function (v) { return v != null; });
      var series = [{ name: both ? tr("fel", "up") : tr("ár", "price"), v: g.a }];
      if (both) series.push({ name: tr("le", "down"), v: g.b });
      return "<article>" + head + "<dl>" + lines + "</dl>" + chart(n[1] + " " + tr("átlagár", "mean price"), g.ts, series, cur, true, true) + "</article>";
    }).join("") + "</div>";
  }

  function loadHtml(data, horizon) {
    var rows = data["load_" + horizon];
    var buttons = [["week", tr("Heti", "Week-ahead")], ["month", tr("Havi", "Month-ahead")], ["year", tr("Éves", "Year-ahead")]].map(function (h) {
      return '<button type="button" data-h="' + h[0] + '" aria-pressed="' + (h[0] === horizon) + '">' + h[1] + "</button>";
    }).join("");
    var body = rows ? chart(tr("Várható legkisebb és legnagyobb fogyasztás", "Forecast minimum and maximum load"),
      rows.map(function (r) { return Date.parse(r.start); }),
      [{ name: tr("legnagyobb", "maximum"), v: rows.map(function (r) { return r.max; }) }, { name: tr("legkisebb", "minimum"), v: rows.map(function (r) { return r.min; }) }], "MW", false)
      : '<p class="ol-nd">' + tr("nincs adat", "no data") + "</p>";
    var m = data.margin;
    return '<div class="ol-ctl" role="group" aria-label="' + tr("Előretekintés hossza", "Forecast horizon") + '">' + buttons + "</div>" + body +
      "<p>" + tr("Éves tartaléktöbblet-előrejelzés", "Year-ahead forecast margin") + ": <b>" + (m ? esc(fmt(m.mw)) + " MW" : tr("nincs adat", "no data")) + "</b></p>";
  }

  O.render = function (host, json, state) {
    var data = (json && json.data) || {}, gen = data.generation_forecast, bal = data.balancing_state;
    var nowMs = json.demo ? Date.parse(json.generated_utc) : Date.now();
    var g = gen ? O.grid(gen.ts.map(function (t, i) { return { ts: t, v: gen.mw[i] }; }), HOUR) : null;
    var b = bal ? pair(byDirection(bal.rows, "mw"), HOUR / 4) : null;
    host.innerHTML = '<header class="sub-head"><h3>' + tr("Előretekintés és tartalékok", "Outlook and reserves") + '</h3><p class="sec-sub">' +
      tr("Mire számít a rendszerirányító, és mennyibe kerül a készenlét.", "What the system operator expects, and what standing ready costs.") + "</p></header>" +
      '<p class="ol-stamp">' + (json.demo ? "<b>" + tr("DEMO – kitalált adat.", "DEMO – synthetic data.") + "</b> " : "") + tr("Lekérve: ", "Retrieved: ") + esc(when(json.generated_utc, true)) + " · " + tr("Forrás: ENTSO-E Transparency Platform", "Source: ENTSO-E Transparency Platform") + "</p>" +
      "<h4>" + tr("Lekötött kiegyenlítő tartalékok", "Contracted balancing reserves") + "</h4>" + reserveHtml(data, nowMs) +
      "<h4>" + tr("Fogyasztás-előrejelzés", "Load forecast") + "</h4>" + loadHtml(data, state.horizon) +
      "<h4>" + tr("Másnapi termelési előrejelzés", "Day-ahead generation forecast") + "</h4>" +
      (g ? chart(tr("Előre jelzett összes termelés", "Forecast total generation"), g.ts, [{ name: tr("termelés", "generation"), v: g.v }], "MW", true) : '<p class="ol-nd">' + tr("nincs adat", "no data") + "</p>") +
      "<h4>" + tr("A rendszer egyensúlya", "Balancing state") + "</h4>" +
      (b ? chart(tr("Negyedórás átlag, az ENTSO-E irányjelölésével", "Quarter-hour mean, ENTSO-E direction labels"), b.ts, [{ name: tr("fel", "up"), v: b.a }, { name: tr("le", "down"), v: b.b }], "MW", true) : '<p class="ol-nd">' + tr("nincs adat", "no data") + "</p>");
    host.querySelectorAll("[data-h]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.horizon = btn.getAttribute("data-h"); O.render(host, json, state);
        host.querySelector('[data-h="' + state.horizon + '"]').focus({ preventScroll: true });
      });
    });
  };

  O.mount = function (host) {
    var demo = /[?&]demo\b/.test(root.location.search), state = { horizon: "week" }, json = null;
    function draw() {
      if (json) O.render(host, json, state);
      else host.innerHTML = '<p class="hint">' + tr("Az előretekintés és a tartalékadatok még nem érhetők el.", "Outlook and reserve data are not available yet.") + "</p>";
    }
    root.document.addEventListener("gf-language", draw);
    root.GF.getJson(demo ? "demo-outlook.json" : "outlook.json").then(function (j) { json = j; draw(); }).catch(draw);
  };

  var host = root.document.getElementById("gfOutlook");
  if (host) O.mount(host);
})(typeof window !== "undefined" ? window : globalThis);

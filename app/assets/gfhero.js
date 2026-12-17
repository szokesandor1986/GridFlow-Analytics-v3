/* GridFlow Analytics – szakaszfejléc-ábrák (GFHero): minden szakasz tetején egy saját, valós adatból rajzolt műszaki ábra, közös vizuális nyelven
   (technológiánként állandó szín és piktogram, cső = áramlás, vastagság = teljesítmény, nyíl + előjel = irány, transzformátor-jelkép az alállomásnál,
   szaggatott vékony vonal = nincs adat, ami nem nulla). Az ábrák nem új adatot állítanak elő: a GFSystem.model(), a GFDay.hourlyPrice() és a közölt fájlok
   (gas.json, weather.json, a fájlok időbélyegei) értékeit rajzolják. A mozgás csak szemléltet, és csak a statikus CSS
   @media (prefers-reduced-motion: no-preference) blokkjában él (gfhero.css), ezért a GFMotion kapcsoló leállítja.
   A tiszta részek (zonePrice, utilisation, residualSeries, duckFacts, gasLatest, weatherAt, fileAge) Node-ban tesztelhetők (tests/test_gfhero.js). */
(function (root) {
  "use strict";
  var H = {}, NS = "http://www.w3.org/2000/svg", TZ = "Europe/Budapest";
  var EN_TECH = { nuclear: "Nuclear", gas: "Natural gas", coal: "Coal and lignite", solar: "Solar", wind: "Wind", bio: "Biomass", hydro: "Hydro", other: "Other producers" };
  var EN_BORDER = { SK: "Slovakia", UA: "Ukraine", RO: "Romania", RS: "Serbia", HR: "Croatia", SI: "Slovenia", AT: "Austria" };
  var HU_BORDER = { SK: "Szlovákia", UA: "Ukrajna", RO: "Románia", RS: "Szerbia", HR: "Horvátország", SI: "Szlovénia", AT: "Ausztria" };

  function lang() { return root.GFI18n && root.GFI18n.language === "en" ? "en" : "hu"; }
  function tr(hu, en) { return lang() === "en" ? en : hu; }
  function num(v) { return typeof v === "number" && isFinite(v); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var NFC = {};
  function fmt(v, d) {
    if (!num(v)) return tr("nincs adat", "no data");
    var loc = tr("hu-HU", "en-GB"), k = loc + (d || 0);
    var f = NFC[k] || (NFC[k] = new Intl.NumberFormat(loc, { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }));
    return f.format(v).replace(/^-/, "−");
  }
  function sgn(v, d) { return !num(v) ? tr("nincs adat", "no data") : (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), d); }
  function techName(t) { return lang() === "en" ? EN_TECH[t.key] || t.label : t.label; }
  function borderName(code, hu) { return lang() === "en" ? EN_BORDER[code] || hu || code : hu || HU_BORDER[code] || code; }
  var DF = {};
  function hhmm(ms) {
    var l = tr("hu-HU", "en-GB"), f = DF[l] || (DF[l] = new Intl.DateTimeFormat(l, { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
    return f.format(new Date(ms));
  }
  function stampOf(iso) {
    var t = Date.parse(iso); if (!isFinite(t)) return tr("nincs adat", "no data");
    var l = tr("hu-HU", "en-GB"), k = "st" + l, f = DF[k] || (DF[k] = new Intl.DateTimeFormat(l, { timeZone: TZ, year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }));
    return f.format(new Date(t));
  }

  function offsetOf(ms) {
    var p = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, timeZoneName: "shortOffset", hour: "2-digit" }).formatToParts(new Date(ms)).filter(function (x) { return x.type === "timeZoneName"; })[0];
    return p ? p.value : "";
  }
  // ------------------------------------------------------------ tiszta adatfüggvények (Node-ban tesztelhetők)
  // Órafeliratok budapesti idő szerint. Az őszi 25 órás napon ugyanaz a falióra kétszer van: ilyenkor a felirat UTC-eltolást is kap.
  H.hourLabels = function (tsArr) {
    var base = tsArr.map(function (t) { return hhmm(Date.parse(t)); }), cnt = {};
    base.forEach(function (b) { cnt[b] = (cnt[b] || 0) + 1; });
    return tsArr.map(function (t, i) { return cnt[base[i]] > 1 ? base[i] + " (" + offsetOf(Date.parse(t)) + ")" : base[i]; });
  };
  // Egy zóna óránkénti átlagára a GFDay.hourlyPrice() szabályaival (négy negyedóra kell, különben null). A 0 valódi érték.
  H.zonePrice = function (D, zone, ts) {
    var G = root.GFDay;
    if (!G || !G.hourlyPrice || !D || !D.prices || !D.prices.zones || !D.prices.zones[zone]) return null;
    var v = G.hourlyPrice({ prices: { ts: D.prices.ts, zones: { HU: D.prices.zones[zone] } } }, [ts])[0];
    return num(v) ? v : null;
  };
  // Kihasználtság a beépített teljesítményhez képest (NEM rendelkezésre állás). null, ha bármelyik hiányzik vagy a beépített ≤ 0.
  H.utilisation = function (mw, installed) { return num(mw) && num(installed) && installed > 0 ? mw / installed : null; };
  // n egymást követő óra az endIdx-ig (benne); a maradék terhelés = fogyasztás − nap − szél, csak ha mindhárom közölt (különben null, nem 0).
  H.residualSeries = function (E, endIdx, n) {
    var o = { idx: [], ts: [], load: [], sol: [], wind: [], vre: [], res: [] }, g = (E && E.generation) || {}, ld = E && E.load && E.load.actual;
    for (var i = endIdx - n + 1; i <= endIdx; i++) {
      if (i < 0 || !E || !E.hourly_ts || i >= E.hourly_ts.length) continue;
      var l = ld && num(ld[i]) ? ld[i] : null, s = g.solar && num(g.solar[i]) ? g.solar[i] : null, w = g.wind && num(g.wind[i]) ? g.wind[i] : null;
      o.idx.push(i); o.ts.push(E.hourly_ts[i]); o.load.push(l); o.sol.push(s); o.wind.push(w);
      o.vre.push(s != null && w != null ? s + w : null);
      o.res.push(l != null && s != null && w != null ? l - s - w : null);
    }
    return o;
  };
  // A maradék terhelés mélypontja és csúcsa, és az emelkedés a mélypont után (csak ha a csúcs később van).
  H.duckFacts = function (ser) {
    var lo = -1, hi = -1, i;
    for (i = 0; i < ser.res.length; i++) if (ser.res[i] != null) { if (lo < 0 || ser.res[i] < ser.res[lo]) lo = i; if (hi < 0 || ser.res[i] > ser.res[hi]) hi = i; }
    var rise = null;
    if (lo >= 0) { var top = -1; for (i = lo + 1; i < ser.res.length; i++) if (ser.res[i] != null && (top < 0 || ser.res[i] > ser.res[top])) top = i; if (top >= 0) rise = { from: lo, to: top, mw: ser.res[top] - ser.res[lo] }; }
    return { lo: lo, hi: hi, rise: rise, known: ser.res.filter(function (v) { return v != null; }).length, n: ser.res.length };
  };
  // Hány perce készült a fájl? null, ha nincs időbélyeg; negatív, ha az időbélyeg későbbi a referenciánál (demo-fájlok).
  H.fileAge = function (genUtc, nowMs) { var t = Date.parse(genUtc); return isFinite(t) && num(nowMs) ? Math.floor((nowMs - t) / 60000) : null; };
  function lastNum(a) { for (var i = (a || []).length - 1; i >= 0; i--) if (num(a[i])) return i; return -1; }
  // A gas.json legfrissebb magyar tározó-állapota és a határpontok legutóbbi napja. Összeg csak akkor teljes, ha minden pont közölt.
  H.gasLatest = function (G) {
    if (!G || !G.agsi || !G.agsi.series || !G.agsi.series.HU) return null;
    var s = G.agsi.series.HU, i = lastNum(s.full), o = { i: i, day: i >= 0 ? G.agsi.dates[i] : null };
    ["full", "gis", "wgv", "inj", "wdr"].forEach(function (k) { o[k] = i >= 0 && num(s[k] && s[k][i]) ? s[k][i] : null; });
    var f = G.flows, pts = f && f.points || [], day = -1, j;
    for (j = (f && f.days ? f.days.length : 0) - 1; j >= 0 && day < 0; j--) if (pts.some(function (p) { return num(p.gwh && p.gwh[j]); })) day = j;
    o.flowDay = day >= 0 ? f.days[day] : null; o.unit = f && f.unit || "GWh/nap";
    ["entry", "exit"].forEach(function (side) {
      var P = pts.filter(function (p) { return p.side === side; }), known = P.filter(function (p) { return day >= 0 && num(p.gwh && p.gwh[day]); });
      o[side] = { n: P.length, known: known.length, sum: known.reduce(function (a, p) { return a + p.gwh[day]; }, 0) };
    });
    return o;
  };
  // A magyar átlagos időjárás egy órára (az időbélyeg pontos egyezése kell).
  H.weatherAt = function (W, ts) {
    if (!W || !W.ts || !W.hu) return null;
    var i = W.ts.indexOf(ts); if (i < 0) return null;
    var v = function (k) { return num(W.hu[k] && W.hu[k][i]) ? W.hu[k][i] : null; };
    return { temp: v("temperature_2m"), wind: v("wind_speed_120m"), rad: v("shortwave_radiation"), cloud: v("cloud_cover") };
  };

  // ------------------------------------------------------------ rajzolás
  function el(tag, attrs, parent, txt) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (txt != null) e.textContent = txt;
    if (parent) parent.appendChild(e);
    return e;
  }
  function T(p, x, y, cls, s, anchor) { return el("text", { x: x, y: y, "class": "gh-t " + (cls || ""), "text-anchor": anchor || null }, p, s); }
  function T2(p, x, y, bigCls, big, unit, anchor) {
    var t = el("text", { x: x, y: y, "class": "gh-t", "text-anchor": anchor || null }, p);
    el("tspan", { "class": bigCls }, t, big); if (unit) el("tspan", { "class": "gh-un", dx: 5 }, t, unit); return t;
  }
  function box(p, x, y, w, h, o) { o = o || {}; return el("rect", { x: x, y: y, width: w, height: h, rx: o.rx == null ? 10 : o.rx, "class": "gh-box" + (o.gap ? " gh-gapbox" : "") + (o.cls ? " " + o.cls : "") }, p); }
  function head(h, s) {
    var x = h.x, y = h.y, a = s * 0.6, pts;
    if (h.dir === "r") pts = [[x, y], [x - s, y - a], [x - s, y + a]]; else if (h.dir === "l") pts = [[x, y], [x + s, y - a], [x + s, y + a]];
    else if (h.dir === "u") pts = [[x, y], [x - a, y + s], [x + a, y + s]]; else pts = [[x, y], [x - a, y - s], [x + a, y - s]];
    return pts.map(function (q) { return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" ");
  }
  function speedLevel(mw) { return !num(mw) || mw <= 0 ? 0 : mw < 400 ? 1 : mw < 1500 ? 2 : 3; }
  // Cső: három állapot (on: közölt > 0, zero: közölt 0, gap: nincs adat). mw = null → gap. opt.w: rögzített vastagság (nem mennyiségi kapcsolat).
  function pipe(p, d, mw, color, hd, opt) {
    opt = opt || {};
    var w = opt.w != null ? opt.w : (root.GFSystem ? root.GFSystem.strokeWidth(mw) : 3), st = opt.w != null && !opt.gap ? "on" : !num(mw) ? "gap" : w > 0 ? "on" : "zero";
    var g = el("g", { "class": "gh-pipe", "data-s": st, "data-v": String(opt.w != null ? 1 : speedLevel(mw)), "data-fixed": opt.w != null ? "1" : null }, p);
    el("path", { d: d, "class": "gh-pb", style: st === "on" ? "stroke:" + color + ";stroke-width:" + w.toFixed(1) + "px" : null }, g);
    el("path", { d: d, "class": "gh-pr", style: st === "on" ? "stroke:" + color + ";stroke-width:" + Math.max(1.6, w * 0.55).toFixed(1) + "px" : null }, g);
    if (hd && st === "on") el("polygon", { "class": "gh-ph", points: head(hd, Math.max(7, w * 0.9 + 5)), style: "fill:" + color }, g);
    return g;
  }
  function medal(p, fuel, cx, cy, r, gap, o) {
    o = o || {};
    var g = el("g", { "class": "gh-med" + (gap ? " gh-medgap" : ""), "data-gap": gap ? "1" : "0" }, p), col = o.color || "var(--s-" + fuel + ")";
    el("circle", { cx: cx, cy: cy, r: r, "class": "gh-medc", style: "stroke:" + col }, g);
    var P = root.GFPlants, d = o.d || (P && P.glyph ? P.glyph(fuel, r * 0.56) : null);
    if (d) el("path", { d: d, transform: "translate(" + cx + "," + cy + ")", "class": "gh-gl", style: "stroke:" + col }, g);
    return g;
  }
  // Hőmérő-piktogram (u = fél-méret)
  function thermo(u) { var f = function (v) { return (v * u).toFixed(2); }; return "M" + f(-0.2) + "," + f(0.28) + " V" + f(-0.7) + " A" + f(0.2) + "," + f(0.2) + " 0 0 1 " + f(0.2) + "," + f(-0.7) + " V" + f(0.28) + " A" + f(0.5) + "," + f(0.5) + " 0 1 1 " + f(-0.2) + "," + f(0.28) + " Z"; }
  // Transzformátor-jelkép (két összekapcsolt tekercs): a nagy- és középfeszültségű oldal között. Csak jelkép, mért transzformátoradat nincs mögötte.
  function trafo(p, cx, cy, r) {
    var g = el("g", { "class": "gh-trafo" }, p);
    el("circle", { cx: cx - r * 0.55, cy: cy, r: r, "class": "gh-tr" }, g); el("circle", { cx: cx + r * 0.55, cy: cy, r: r, "class": "gh-tr" }, g);
    return g;
  }
  var IMP = "var(--gh-imp)", EXP = "var(--gh-exp)";

  // ------------------------------------------------------------ szakasz-ábrák: mindegyik { ttl, sub, key, chips, rows, wide(g)→H, narrow(g, W)→H }
  function chipsBase(c) {
    var o = [];
    if (c.demo) o.push({ k: "demo", t: tr("DEMO – szintetikus adat, nem valós mérés", "DEMO – synthetic data, not a real measurement") });
    return o;
  }
  // Budapesti naptári nap (ÉÉÉÉ-HH-NN) és a rövid, olvasható dátum. Ha az ábra órája nem a mai napé, a dátum is kiíródik: a tegnapi óra ne látsszon mainak.
  var DAYF = {};
  function dayKey(ms) {
    var f = DAYF.k || (DAYF.k = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }));
    return f.format(new Date(ms));
  }
  function dayLabel(ms) {
    var l = tr("hu-HU", "en-GB"), f = DAYF[l] || (DAYF[l] = new Intl.DateTimeFormat(l, { timeZone: TZ, day: "numeric", month: "short" }));
    return f.format(new Date(ms));
  }
  H.dayKey = dayKey;
  H.dayLabel = dayLabel;
  // Az E.filled jelzi, hogy a gyűjtő hiányzó adatsorát korábban megőrzött mérés pótolta (fill_gaps.py).
  function heldData(c) { var f = c.E && c.E.filled; return !!(f && (f.load || f.generation)); }
  function hourChip(c) {
    if (!c.ts) return null;
    var ms = Date.parse(c.ts), old = isFinite(c.nowMs) && dayKey(ms) !== dayKey(c.nowMs);
    return { k: old || heldData(c) ? "warn" : "ok", t: tr("Az ábra órája: ", "Hour shown: ") + (old ? dayLabel(ms) + " " : "") + hhmm(ms) + "–" + hhmm(ms + 3600e3) + " " + tr("(budapesti idő)", "(Budapest time)") +
      (heldData(c) ? tr(" – korábban megőrzött mérés", " – previously stored measurement") : "") };
  }
  H.hourChip = function (c) { return hourChip(c); };
  function noData(c, ttl, sub) {
    return { ttl: ttl, sub: sub, key: "", chips: chipsBase(c).concat([{ k: "gap", t: tr("Ehhez az ábrához most nincs elég adat.", "There is not enough data for this picture right now.") }]), rows: [[ttl, tr("nincs adat", "no data")]],
      wide: function (g) { T(g, 0, 40, "gh-n gh-mu", tr("nincs adat (ez nem nulla)", "no data (this is not zero)")); return 60; }, narrow: function (g) { T(g, 0, 28, "gh-n gh-mu", tr("nincs adat (ez nem nulla)", "no data (this is not zero)")); return 50; } };
  }

  // ---- Erőművek: a nyolc termelési csoport, a pillanatnyi teljesítmény és a beépített teljesítmény aránya, alállomás
  function specPlants(c) {
    var ttl = tr("Az erőművek most", "The power plants now"), sub = tr("Technológiánként: mennyit termel most, és ez a beépített teljesítmény hány százaléka.", "By technology: how much it generates now, and what share of installed capacity that is.");
    var m = c.m; if (!m) return noData(c, ttl, sub);
    var inst = (c.E && c.E.installed_mw) || {}, tech = m.gen.map(function (t) { return { t: t, mw: t.mw, inst: num(inst[t.key]) ? inst[t.key] : null, u: H.utilisation(t.mw, inst[t.key]) }; });
    var rows = tech.map(function (x) {
      return [techName(x.t), x.mw == null ? tr("nincs adat", "no data") : fmt(x.mw, 0) + " MW" + (x.u != null ? ", " + fmt(x.u * 100, 0) + " % " + tr("a beépítettnek (", "of installed (") + fmt(x.inst, 0) + " MW)" : ", " + tr("beépített teljesítmény: nincs adat", "installed capacity: no data"))];
    });
    rows.push([tr("Közölt termelés összesen", "Total reported generation"), m.genN ? (m.genComplete ? "" : tr("legalább ", "at least ")) + fmt(m.genTotal, 0) + " MW" : tr("nincs adat", "no data")]);
    var chips = chipsBase(c), hc = hourChip(c); if (hc) chips.push(hc);
    chips.push({ k: m.genComplete ? "ok" : "gap", t: tr("Közölt adat: ", "Reported data: ") + m.genN + "/8 " + tr("termelési csoport", "generation groups") });
    function colour(x) { return "var(--s-" + x.t.key + ")"; }
    return { ttl: ttl, sub: sub, rows: rows, chips: chips,
      key: tr("Olvasás: a sáv a pillanatnyi teljesítmény és a beépített teljesítmény aránya. Ez kihasználtság, nem rendelkezésre állás. A cső vastagsága a teljesítménnyel nő (négyzetgyökkel), a szaggatott vékony vonal azt jelzi, hogy nincs adat, ami nem nulla. A transzformátor-jelkép az alállomást ábrázolja, mért adat nincs mögötte.",
        "How to read: the bar is current output relative to installed capacity. This is utilisation, not availability. Pipe width grows with power (as its square root); a thin dashed line means there is no data, which is not zero. The transformer symbol stands for the substation; no measured data is behind it."),
      wide: function (g) {
        var colW = 128, busY = 262;
        tech.forEach(function (x, i) {
          var cx = 64 + i * colW, gap = x.mw == null, row = el("g", { "class": "gh-row", "data-gap": gap ? "1" : "0" }, g);
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          T(row, cx, 22, "gh-n", techName(x.t), "middle");
          medal(row, x.t.key, cx, 74, 31, gap);
          T2(row, cx, 140, "gh-v3", gap ? tr("nincs adat", "no data") : fmt(x.mw, 0), gap ? "" : "MW", "middle");
          el("rect", { x: cx - 52, y: 152, width: 104, height: 9, rx: 4.5, "class": "gh-track" }, row);
          if (x.u != null) el("rect", { x: cx - 52, y: 152, width: Math.max(3, 104 * Math.min(1, x.u)), height: 9, rx: 4.5, style: "fill:" + colour(x), "class": "gh-fill" }, row);
          T(row, cx, 187, "gh-v2", x.u != null ? fmt(x.u * 100, 0) + " %" : tr("nincs adat", "no data"), "middle");
          T(row, cx, 208, "gh-sm gh-mu", tr("beépítve", "installed"), "middle"); T(row, cx, 226, "gh-sm gh-mu", x.inst != null ? fmt(x.inst, 0) + " MW" : tr("nincs adat", "no data"), "middle");
          pipe(row, "M" + cx + ",236 V" + (busY - 8), x.mw, colour(x), { x: cx, y: busY - 2, dir: "d" });
        });
        el("rect", { x: 10, y: busY, width: 990, height: 16, rx: 6, "class": "gh-bus" }, g);
        pipe(g, "M1000," + (busY + 8) + " H1056", m.genTotal, "var(--ink2)", null, { w: 5 });
        trafo(g, 1082, busY + 8, 15); pipe(g, "M1112," + (busY + 8) + " H1168", m.genTotal, "var(--ink2)", { x: 1176, y: busY + 8, dir: "r" }, { w: 5 });
        T(g, 1082, busY - 26, "gh-sm gh-mu", tr("alállomás", "substation"), "middle");
        T(g, 1196, busY + 44, "gh-n", tr("Átviteli hálózat", "Transmission grid"), "end");
        T(g, 10, busY + 44, "gh-n", tr("Közölt termelés összesen ", "Total reported generation ") + (m.genComplete ? "" : "≥ ") + fmt(m.genTotal, 0) + " MW", "start");
        return 322;
      },
      narrow: function (g, W) {
        var rh = 54, bx = W - 20;
        tech.forEach(function (x, i) {
          var y = i * rh, gap = x.mw == null, row = el("g", { "class": "gh-row", "data-gap": gap ? "1" : "0" }, g);
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          medal(row, x.t.key, 20, y + 24, 17, gap);
          T(row, 46, y + 19, "gh-n", techName(x.t));
          T2(row, W - 106, y + 20, "gh-v", gap ? tr("nincs adat", "no data") : fmt(x.mw, 0), gap ? "" : "MW", "end");
          var bw = W - 46 - 106;
          el("rect", { x: 46, y: y + 32, width: bw, height: 7, rx: 3.5, "class": "gh-track" }, row);
          if (x.u != null) el("rect", { x: 46, y: y + 32, width: Math.max(3, bw * Math.min(1, x.u)), height: 7, rx: 3.5, style: "fill:" + colour(x), "class": "gh-fill" }, row);
          T(row, W - 106, y + 40, "gh-sm", x.u != null ? fmt(x.u * 100, 0) + " %" : tr("nincs adat", "no data"), "end");
          pipe(row, "M" + (W - 98) + "," + (y + 14) + " H" + (bx - 8), x.mw, colour(x), { x: bx - 2, y: y + 14, dir: "r" });
        });
        var bh = 8 * rh - 20;
        el("rect", { x: bx, y: 0, width: 14, height: bh, rx: 6, "class": "gh-bus" }, g);
        pipe(g, "M" + (bx + 7) + "," + bh + " V" + (bh + 34), m.genTotal, "var(--ink2)", null, { w: 5 });
        trafo(g, bx + 7, bh + 50, 11); g.lastChild.setAttribute("transform", "rotate(90 " + (bx + 7) + " " + (bh + 50) + ")");
        pipe(g, "M" + (bx + 7) + "," + (bh + 66) + " V" + (bh + 90), m.genTotal, "var(--ink2)", { x: bx + 7, y: bh + 98, dir: "d" }, { w: 5 });
        T(g, bx - 8, bh + 52, "gh-sm gh-mu", tr("alállomás", "substation"), "end");
        T(g, 0, bh + 40, "gh-n", tr("Közölt termelés összesen", "Total reported generation"));
        T(g, 0, bh + 62, "gh-v", (m.genComplete ? "" : "≥ ") + fmt(m.genTotal, 0) + " MW");
        T(g, bx - 8, bh + 98, "gh-n", tr("Átviteli hálózat", "Transmission grid"), "end");
        return bh + 112;
      } };
  }

  // ---- Energiapiac: a magyar zóna és a hét szomszéd, zónaár és fizikai nettó áramlás
  function specMarket(c) {
    var ttl = tr("Ár és áramlás a határokon", "Price and flow at the borders"), sub = tr("Magyarország és a hét szomszéd: day-ahead zónaár az óra átlagára, a cső a fizikai nettó áramlást mutatja.", "Hungary and its seven neighbours: day-ahead zone price as the hourly average; the pipe shows the physical net flow.");
    var m = c.m; if (!m) return noData(c, ttl, sub);
    var hu = H.zonePrice(c.D, "HU", c.ts);
    var nb = m.borders.map(function (b) {
      var p = H.zonePrice(c.D, b.code, c.ts);
      return { code: b.code, name: borderName(b.code, b.name), net: b.net, price: p, delta: p != null && hu != null ? p - hu : null };
    });
    var rows = [[tr("Magyarország, day-ahead ár (az óra átlaga)", "Hungary, day-ahead price (hourly average)"), hu == null ? tr("nincs adat", "no data") : fmt(hu, 2) + " €/MWh" + (hu < 0 ? " (" + tr("negatív ár", "negative price") + ")" : hu === 0 ? " (" + tr("nulla ár", "zero price") + ")" : "")]];
    nb.forEach(function (n) {
      rows.push([n.name, tr("zónaár: ", "zone price: ") + (n.price == null ? tr("nincs adat", "no data") : fmt(n.price, 2) + " €/MWh") + (n.delta != null ? ", " + tr("különbség a HU-hoz: ", "difference to HU: ") + sgn(n.delta, 2) + " €/MWh" : "") + "; " + tr("fizikai nettó áramlás: ", "physical net flow: ") + (n.net == null ? tr("nincs adat", "no data") : sgn(n.net, 0) + " MW (" + (n.net > 0 ? tr("import", "import") : n.net < 0 ? tr("export", "export") : tr("nulla", "zero")) + ")")]);
    });
    rows.push([tr("Nettó határáramlás (+ import, − export)", "Net cross-border flow (+ import, − export)"), m.net == null ? tr("nincs adat", "no data") : sgn(m.net, 0) + " MW" + (m.netComplete ? "" : " (" + m.netKnown + "/7 " + tr("határ", "borders") + ")")]);
    var chips = chipsBase(c), hc = hourChip(c); if (hc) chips.push(hc);
    var missP = nb.filter(function (n) { return n.price == null; }).map(function (n) { return n.name; });
    if (missP.length) chips.push({ k: "gap", t: tr("Nincs zónaár: ", "No zone price: ") + missP.join(", ") + " (" + tr("hiányzó ≠ nulla", "missing ≠ zero") + ")" });
    var missF = nb.filter(function (n) { return n.net == null; }).map(function (n) { return n.name; });
    if (missF.length) chips.push({ k: "gap", t: tr("Nincs áramlásadat: ", "No flow data: ") + missF.join(", ") });
    function link(g, n, x0, y0, x1, y1, headDir) {
      var d = "M" + x0 + "," + y0 + " C" + ((x0 + x1) / 2) + "," + y0 + " " + ((x0 + x1) / 2) + "," + y1 + " " + x1 + "," + y1;
      return d;
    }
    function node(g, n, x, y, w, h, cx, narrow) {
      var gap = n.price == null && n.net == null, nd = el("g", { "class": "gh-bn", "data-gap": gap ? "1" : "0", "data-dir": n.net == null ? "gap" : n.net > 0 ? "imp" : n.net < 0 ? "exp" : "zero" }, g);
      el("title", null, nd, rows[nb.indexOf(n) + 1][0] + ": " + rows[nb.indexOf(n) + 1][1]);
      box(nd, x, y, w, h, { rx: 9, gap: gap });
      T(nd, x + 12, y + 22, "gh-n", n.name);
      T(nd, x + w - 12, y + 22, "gh-v2", n.price == null ? tr("nincs adat", "no data") : fmt(n.price, 2), "end");
      T(nd, x + 12, y + h - 10, "gh-sm gh-mu", n.delta != null ? tr("különbség a HU-hoz: ", "diff. to HU: ") + sgn(n.delta, 2) : n.price == null ? tr("nincs zónaár", "no zone price") : tr("a HU ára nincs", "HU price missing"), "start");
      return nd;
    }
    return { ttl: ttl, sub: sub, rows: rows, chips: chips,
      key: tr("Olvasás: a cső vastagsága a fizikai nettó áramlással nő, a nyíl az irányt mutatja, az előjel és a szó is kiírva: + import (▲ be), − export (▼ ki). A zónaár €/MWh, az óra átlaga, csak négy negyedórából számolva. A fizikai áramlás nem kereskedelmi menetrend. Ahol nincs adat, ott „nincs adat” áll, nem nulla.",
        "How to read: pipe width grows with the physical net flow, the arrow shows the direction, and the sign and word are written out: + import (▲ in), − export (▼ out). Zone price is in €/MWh, the hourly mean, computed only from four quarter-hours. Physical flow is not a commercial schedule. Where data is missing it says “no data”, not zero."),
      wide: function (g) {
        var L = ["AT", "SI", "HR"], Rr = ["SK", "UA", "RO", "RS"], byc = {}; nb.forEach(function (n) { byc[n.code] = n; });
        var ly = [28, 130, 232], ry = [12, 96, 180, 264], hx0 = 430, hx1 = 770, hy0 = 64, hh = 192;
        var hb = el("g", { "class": "gh-hub" }, g);
        box(hb, hx0, hy0, hx1 - hx0, hh, { rx: 14, cls: "gh-hubbox" });
        T(hb, (hx0 + hx1) / 2, hy0 + 34, "gh-lab", tr("Magyarország", "Hungary"), "middle");
        T2(hb, (hx0 + hx1) / 2, hy0 + 92, "gh-big", hu == null ? tr("nincs adat", "no data") : fmt(hu, 2), hu == null ? "" : "€/MWh", "middle");
        T(hb, (hx0 + hx1) / 2, hy0 + 122, "gh-sm gh-mu", tr("day-ahead ár, az óra átlaga", "day-ahead price, hourly average"), "middle");
        T(hb, (hx0 + hx1) / 2, hy0 + 156, "gh-n", tr("Nettó ", "Net ") + (m.net == null ? tr("nincs adat", "no data") : (m.net >= 0 ? tr("import ", "import ") : tr("export ", "export ")) + sgn(m.net, 0) + " MW" + (m.netComplete ? "" : " · " + m.netKnown + "/7 " + tr("határ", "borders"))), "middle");
        if (hu != null && hu < 0) T(hb, (hx0 + hx1) / 2, hy0 + 178, "gh-sm gh-neg", tr("negatív ár", "negative price"), "middle");
        var drawSide = function (list, ys, side) {
          list.forEach(function (cd, i) {
            var n = byc[cd], x = side === "l" ? 20 : 940, w = 240, y = ys[i], h = 56, yc = y + h / 2, ty = Math.max(hy0 + 30, Math.min(hy0 + hh - 30, yc));
            var xs = side === "l" ? x + w : x, xt = side === "l" ? hx0 : hx1;
            var imp = n.net != null && n.net > 0, d = imp ? "M" + xs + "," + yc + " C" + ((xs + xt) / 2) + "," + yc + " " + ((xs + xt) / 2) + "," + ty + " " + xt + "," + ty : "M" + xt + "," + ty + " C" + ((xs + xt) / 2) + "," + ty + " " + ((xs + xt) / 2) + "," + yc + " " + xs + "," + yc;
            var hd = imp ? { x: xt + (side === "l" ? -2 : 2), y: ty, dir: side === "l" ? "r" : "l" } : { x: xs + (side === "l" ? 2 : -2), y: yc, dir: side === "l" ? "l" : "r" };
            pipe(g, d, n.net == null ? null : Math.abs(n.net), n.net != null && n.net < 0 ? EXP : IMP, hd);
            node(g, n, x, y, w, h, 0);
            var mid = (xs + xt) / 2;
            T(g, mid, (yc + ty) / 2 - 10, "gh-sm gh-flab", n.net == null ? tr("nincs adat", "no data") : n.net === 0 ? "0 MW" : sgn(n.net, 0) + " MW " + (n.net > 0 ? "▲" : "▼"), "middle");
          });
        };
        drawSide(L, ly, "l"); drawSide(Rr, ry, "r");
        return 330;
      },
      narrow: function (g, W) {
        var hb = el("g", { "class": "gh-hub" }, g);
        box(hb, 0, 0, W, 104, { rx: 12, cls: "gh-hubbox" });
        T(hb, 14, 26, "gh-lab", tr("Magyarország", "Hungary"));
        T2(hb, 14, 70, "gh-big2", hu == null ? tr("nincs adat", "no data") : fmt(hu, 2), hu == null ? "" : "€/MWh");
        T(hb, 14, 92, "gh-sm gh-mu", tr("day-ahead, az óra átlaga", "day-ahead, hourly average") + (hu != null && hu < 0 ? " · " + tr("negatív ár", "negative price") : ""));
        var bmax = Math.max(40, W - 24 - 200);
        nb.forEach(function (n, i) {
          var y = 120 + i * 78, nd = node(g, n, 0, y, W, 70, 0, true);
          T(nd, 12, y + 44, "gh-sm" + (n.net == null ? " gh-mu" : ""), n.net == null ? tr("áramlás: nincs adat", "flow: no data") : n.net === 0 ? tr("áramlás: 0 MW", "flow: 0 MW") : sgn(n.net, 0) + " MW " + (n.net > 0 ? "▲ import" : "▼ export"), "start");
          if (n.net != null && n.net !== 0) { var w = 4 + (bmax - 4) * Math.min(1, Math.sqrt(Math.abs(n.net) / 2000)); var b = el("rect", { x: W - 12 - w, y: y + 36, width: w, height: 6, rx: 3, "class": "gh-flowbar", style: "fill:" + (n.net > 0 ? IMP : EXP) }, nd); b.setAttribute("aria-hidden", "true"); }
        });
        return 120 + 7 * 78 + 4;
      } };
  }

  // ---- Elemzések: kacsagörbe az elmúlt 24 órából (fogyasztás, nap + szél, maradék terhelés), negatív árú órák jelölve
  function specAnalysis(c) {
    var ttl = tr("A maradék terhelés: az elmúlt 24 óra", "Residual load: the last 24 hours"), sub = tr("Fogyasztás mínusz a nap- és szélerőművek termelése. Ez az, amit a többi erőműnek és az importnak kell fedeznie.", "Consumption minus solar and wind generation. This is what the other plants and imports must cover.");
    if (!c.m) return noData(c, ttl, sub);
    var s = H.residualSeries(c.E, c.idx, 24), f = H.duckFacts(s);
    if (!f.known) return noData(c, ttl, sub);
    var prices = s.ts.map(function (t) { return H.zonePrice(c.D, "HU", t); }), negN = prices.filter(function (v) { return v != null && v < 0; }).length, priceN = prices.filter(function (v) { return v != null; }).length;
    var labs = H.hourLabels(s.ts), lbl = function (i) { return labs[i]; };
    var rows = [[tr("Időszak", "Period"), dayLabel(Date.parse(s.ts[0])) + " " + lbl(0) + " – " + dayLabel(Date.parse(s.ts[s.ts.length - 1])) + " " + lbl(s.ts.length - 1) + " " + tr("(budapesti idő)", "(Budapest time)") + ", " + f.known + "/" + f.n + " " + tr("óra teljes adattal", "hours with complete data")],
      [tr("Legalacsonyabb maradék terhelés", "Lowest residual load"), fmt(s.res[f.lo], 0) + " MW, " + lbl(f.lo)], [tr("Legmagasabb maradék terhelés", "Highest residual load"), fmt(s.res[f.hi], 0) + " MW, " + lbl(f.hi)]];
    if (f.rise) rows.push([tr("Emelkedés a mélypont után a csúcsig", "Rise from the low to the later peak"), sgn(f.rise.mw, 0) + " MW (" + lbl(f.rise.from) + " → " + lbl(f.rise.to) + ")"]);
    rows.push([tr("Negatív day-ahead árú órák (HU)", "Hours with a negative day-ahead price (HU)"), priceN ? negN + " / " + priceN + " " + tr("óra, amelyre van ár", "hours with a price") : tr("nincs adat", "no data")]);
    s.ts.forEach(function (t, i) { rows.push([lbl(i), tr("fogyasztás ", "consumption ") + fmt(s.load[i], 0) + " MW; " + tr("nap ", "solar ") + fmt(s.sol[i], 0) + "; " + tr("szél ", "wind ") + fmt(s.wind[i], 0) + "; " + tr("maradék ", "residual ") + fmt(s.res[i], 0) + " MW"]); });
    var chips = chipsBase(c).concat([{ k: "ok", t: tr("Számított: fogyasztás − nap − szél", "Calculated: consumption − solar − wind") }]);
    if (f.known < f.n) chips.push({ k: "gap", t: tr("Hiányos órák: ", "Incomplete hours: ") + (f.n - f.known) + " (" + tr("a vonal megszakad, nem nulla", "the line breaks, it is not zero") + ")" });
    var hi = 0; s.load.forEach(function (v) { if (v != null && v > hi) hi = v; }); var ymax = Math.max(1000, Math.ceil(hi / 1000) * 1000);
    function plot(g, x0, y0, w, h, narrow) {
      var X = function (i) { return x0 + (s.ts.length > 1 ? i * w / (s.ts.length - 1) : 0); }, Y = function (v) { return y0 + h - h * v / ymax; };
      for (var k = 0; k <= 4; k++) { var yy = y0 + h - h * k / 4; el("line", { x1: x0, x2: x0 + w, y1: yy, y2: yy, "class": "gh-gridl" }, g); T(g, x0 - 8, yy + 5, "gh-sm gh-mu", fmt(ymax * k / 4, 0), "end"); }
      var step = narrow ? 6 : 3; s.ts.forEach(function (t, i) { if (i % step === 0) T(g, X(i), y0 + h + 22, "gh-sm gh-mu", lbl(i), "middle"); });
      // a nap + szél sáv a fogyasztás és a maradék között (csak ott, ahol mindkettő közölt)
      var run = [];
      var flush = function () { if (run.length > 1) { var top = run.map(function (i) { return X(i).toFixed(1) + "," + Y(s.load[i]).toFixed(1); }), bot = run.slice().reverse().map(function (i) { return X(i).toFixed(1) + "," + Y(s.res[i]).toFixed(1); }); el("polygon", { points: top.concat(bot).join(" "), "class": "gh-vre" }, g); } run = []; };
      s.res.forEach(function (v, i) { if (v != null) run.push(i); else flush(); }); flush();
      var line = function (arr, cls) { var d = "", pen = false; arr.forEach(function (v, i) { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + X(i).toFixed(1) + "," + Y(v).toFixed(1); pen = true; }); if (d) el("path", { d: d, "class": cls }, g); };
      line(s.load, "gh-ld"); line(s.res, "gh-rs");
      [f.lo, f.hi].forEach(function (i, q) { var up = q === 1; el("circle", { cx: X(i), cy: Y(s.res[i]), r: 5, "class": "gh-dot" }, g); T(g, Math.min(x0 + w - 4, Math.max(x0 + 4, X(i))), Y(s.res[i]) + (up ? -12 : 24), "gh-sm gh-vv", fmt(s.res[i], 0) + " MW", "middle"); });
      prices.forEach(function (p, i) { if (p != null && p < 0) el("polygon", { points: (X(i) - 6) + "," + (y0 + h + 36) + " " + (X(i) + 6) + "," + (y0 + h + 36) + " " + X(i) + "," + (y0 + h + 48), "class": "gh-negp" }, g); });
      return y0 + h + 62;
    }
    function legend(g, x, y) {
      el("line", { x1: x, x2: x + 26, y1: y - 5, y2: y - 5, "class": "gh-ld" }, g); T(g, x + 34, y, "gh-sm", tr("fogyasztás", "consumption"));
      var x2 = x + (lang() === "en" ? 150 : 140); el("line", { x1: x2, x2: x2 + 26, y1: y - 5, y2: y - 5, "class": "gh-rs" }, g); T(g, x2 + 34, y, "gh-sm", tr("maradék terhelés", "residual load"));
      var x3 = x2 + (lang() === "en" ? 190 : 200); el("rect", { x: x3, y: y - 14, width: 26, height: 14, rx: 3, "class": "gh-vre" }, g); T(g, x3 + 34, y, "gh-sm", tr("nap + szél", "solar + wind"));
      var x4 = x3 + (lang() === "en" ? 140 : 130); el("polygon", { points: x4 + "," + (y - 12) + " " + (x4 + 12) + "," + (y - 12) + " " + (x4 + 6) + "," + y, "class": "gh-negp" }, g); T(g, x4 + 20, y, "gh-sm", tr("negatív day-ahead ár", "negative day-ahead price"));
    }
    return { ttl: ttl, sub: sub, rows: rows, chips: chips,
      key: tr("Olvasás: a vékony vonal a fogyasztás, a vastag a maradék terhelés, a kettő közötti sáv a nap- és szélerőművek együttes termelése. Ahol bármelyik érték hiányzik, a vonal megszakad. A maradék számított érték, nem mért.",
        "How to read: the thin line is consumption, the thick line is residual load, and the band between them is combined solar and wind generation. Where any value is missing the line breaks. The residual is calculated, not measured."),
      wide: function (g) {
        var tx = 0, y = 34;
        T(g, tx, y, "gh-lab", tr("Mélypont", "Low point")); T2(g, tx, y + 40, "gh-big2", fmt(s.res[f.lo], 0), "MW"); T(g, tx, y + 64, "gh-sm gh-mu", lbl(f.lo));
        T(g, tx, y + 104, "gh-lab", tr("Csúcs", "Peak")); T2(g, tx, y + 144, "gh-big2", fmt(s.res[f.hi], 0), "MW"); T(g, tx, y + 168, "gh-sm gh-mu", lbl(f.hi));
        if (f.rise) { T(g, tx, y + 208, "gh-sm", tr("emelkedés a mélypont után: ", "rise after the low: ") + sgn(f.rise.mw, 0) + " MW"); }
        T(g, tx, y + 230, "gh-sm gh-mu", priceN ? tr("negatív árú órák: ", "negative-price hours: ") + negN + "/" + priceN : tr("ár: nincs adat", "price: no data"));
        var bottom = plot(g, 420, 14, 770, 220, false); legend(g, 420, bottom + 14);
        return bottom + 26;
      },
      narrow: function (g, W) {
        T(g, 0, 20, "gh-sm", tr("mélypont ", "low ") + fmt(s.res[f.lo], 0) + " MW, " + lbl(f.lo)); T(g, 0, 42, "gh-sm", tr("csúcs ", "peak ") + fmt(s.res[f.hi], 0) + " MW, " + lbl(f.hi));
        T(g, 0, 64, "gh-sm gh-mu", priceN ? tr("negatív árú órák: ", "negative-price hours: ") + negN + "/" + priceN : tr("ár: nincs adat", "price: no data"));
        var bottom = plot(g, 52, 86, W - 62, 190, true), ly = bottom + 14;
        el("line", { x1: 0, x2: 24, y1: ly - 5, y2: ly - 5, "class": "gh-ld" }, g); T(g, 32, ly, "gh-sm", tr("fogyasztás", "consumption"));
        el("line", { x1: 0, x2: 24, y1: ly + 17, y2: ly + 17, "class": "gh-rs" }, g); T(g, 32, ly + 22, "gh-sm", tr("maradék terhelés", "residual load"));
        el("rect", { x: 0, y: ly + 30, width: 24, height: 12, rx: 3, "class": "gh-vre" }, g); T(g, 32, ly + 42, "gh-sm", tr("nap + szél", "solar + wind"));
        el("polygon", { points: "0," + (ly + 54) + " 12," + (ly + 54) + " 6," + (ly + 66), "class": "gh-negp" }, g); T(g, 32, ly + 66, "gh-sm", tr("negatív day-ahead ár", "negative day-ahead price"));
        return ly + 82;
      } };
  }

  // ---- Adattár: melyik forrásból melyik fájlba, mikor frissült, és melyik szakasz használja
  var FILES = [
    { f: "data.json", src: ["ENTSO-E Transparency Platform", "ENTSO-E Transparency Platform"], use: ["Rendszerkép, Energiapiac", "System picture, Market"], k: "D" },
    { f: "engineer.json", src: ["ENTSO-E Transparency Platform", "ENTSO-E Transparency Platform"], use: ["Rendszerkép, Erőművek, Hálózat, Elemzések", "System picture, Plants, Grid, Analyses"], k: "E" },
    { f: "frequency.json", src: ["Energy-Charts (Fraunhofer ISE)", "Energy-Charts (Fraunhofer ISE)"], use: ["Rendszerkép, Hálózat", "System picture, Grid"], k: "F" },
    { f: "hupx.json", src: ["HUPX", "HUPX"], use: ["Energiapiac, kiesések", "Market, outages"], k: "X" },
    { f: "history.json", src: ["historikus archívum", "historical archive"], use: ["Adattár, Elemzések", "Data library, Analyses"], k: "H" },
    { f: "gas.json", src: ["GIE AGSI+, ALSI, ENTSOG", "GIE AGSI+, ALSI, ENTSOG"], use: ["Földgáz", "Natural gas"], k: "G" },
    { f: "weather.json", src: ["Open-Meteo", "Open-Meteo"], use: ["Időjárás", "Weather"], k: "W" }
  ];
  function specData(c) {
    var ttl = tr("Az adatok útja", "Where the data comes from"), sub = tr("Melyik forrásból melyik fájl lesz, mikor készült, és melyik szakasz használja.", "Which source becomes which file, when it was made, and which section uses it.");
    var X = c.X || {}, src = { D: c.D, E: c.E, F: c.S && c.S.F, X: c.S && c.S.X, H: c.S && c.S.H, G: X.gas, W: X.weather };
    var items = FILES.map(function (d) {
      var j = src[d.k], age = j ? H.fileAge(j.generated_utc, c.nowMs) : null;
      return { d: d, ok: !!j, gen: j && j.generated_utc, age: age, demo: !!(j && j.demo) };
    });
    function ageText(a) {
      if (a == null) return tr("nincs időbélyeg", "no timestamp");
      if (a < 0) return tr("az időbélyeg későbbi, mint a referenciaidő (demo)", "timestamp is later than the reference time (demo)");
      var h = Math.floor(a / 60), mm = a % 60; return tr((h ? h + " ó " : "") + mm + " perce készült", "made " + (h ? h + " h " : "") + mm + " min ago");
    }
    var rows = items.map(function (x) { return [x.d.f, x.ok ? stampOf(x.gen) + " (" + ageText(x.age) + ")" + (x.demo ? " – DEMO" : "") + "; " + tr("forrás: ", "source: ") + x.d.src[lang() === "en" ? 1 : 0] + "; " + tr("használja: ", "used by: ") + x.d.use[lang() === "en" ? 1 : 0] : tr("a fájl nem érhető el", "the file is not available")]; });
    var chips = chipsBase(c), miss = items.filter(function (x) { return !x.ok; }).map(function (x) { return x.d.f; });
    chips.push({ k: miss.length ? "gap" : "ok", t: tr("Elérhető fájl: ", "Available files: ") + (items.length - miss.length) + "/" + items.length + (miss.length ? " (" + tr("hiányzik: ", "missing: ") + miss.join(", ") + ")" : "") });
    return { ttl: ttl, sub: sub, rows: rows, chips: chips,
      key: tr("Olvasás: balról jobbra a forrás, a közzétett fájl és az a szakasz, amelyik használja. A szaggatott vékony vonal azt jelzi, hogy a fájl nem érhető el. Az időbélyeg a fájl készítésének ideje, nem az adat időpontja.", "How to read: from left to right the source, the published file and the sections that use it. A thin dashed line means the file is not available. The timestamp is when the file was made, not the time the data refers to."),
      wide: function (g) {
        items.forEach(function (x, i) {
          var y = 8 + i * 44, row = el("g", { "class": "gh-row", "data-gap": x.ok ? "0" : "1" }, g);
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          box(row, 0, y, 280, 38, { rx: 8 }); T(row, 14, y + 25, "gh-n", x.d.src[lang() === "en" ? 1 : 0]);
          pipe(row, "M280," + (y + 19) + " H372", x.ok ? 1 : null, "var(--ink2)", { x: 380, y: y + 19, dir: "r" }, { w: 3, gap: !x.ok });
          box(row, 382, y, 400, 38, { rx: 8, gap: !x.ok }); T(row, 396, y + 25, "gh-n gh-mono", x.d.f);
          T(row, 770, y + 25, "gh-sm" + (x.ok ? "" : " gh-mu"), x.ok ? (x.age != null && x.age >= 0 ? ageText(x.age) : stampOf(x.gen)) + (x.demo ? " · DEMO" : "") : tr("nem érhető el", "not available"), "end");
          pipe(row, "M782," + (y + 19) + " H850", x.ok ? 1 : null, "var(--ink2)", { x: 858, y: y + 19, dir: "r" }, { w: 3, gap: !x.ok });
          T(row, 868, y + 25, "gh-sm", x.d.use[lang() === "en" ? 1 : 0]);
        });
        return 8 + items.length * 44 + 4;
      },
      narrow: function (g, W) {
        items.forEach(function (x, i) {
          var y = i * 82, row = el("g", { "class": "gh-row", "data-gap": x.ok ? "0" : "1" }, g);
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          box(row, 0, y, W, 74, { rx: 9, gap: !x.ok });
          T(row, 12, y + 21, "gh-sm gh-mu", x.d.src[lang() === "en" ? 1 : 0]);
          T(row, 12, y + 43, "gh-n gh-mono", x.d.f); T(row, W - 12, y + 43, "gh-sm", x.ok ? (x.demo ? "DEMO" : tr("elérhető", "available")) : tr("nem érhető el", "not available"), "end");
          T(row, 12, y + 64, "gh-sm", (x.ok ? (x.age != null && x.age >= 0 ? ageText(x.age) : stampOf(x.gen)) : "") + (x.ok ? " · " : "") + x.d.use[lang() === "en" ? 1 : 0]);
        });
        return items.length * 82;
      } };
  }

  // ---- Időjárás: a magyar átlagos időjárás és a mért termelés/fogyasztás egymás mellett, ugyanarra az órára
  function specWeather(c) {
    var ttl = tr("Időjárás és termelés egy órán", "Weather and generation in one hour"), sub = tr("A magyarországi átlagos időjárási érték és ugyanennek az órának a mért termelése vagy fogyasztása.", "The Hungarian average weather value and the measured generation or consumption of the same hour.");
    var m = c.m, w = c.X && c.X.weather ? H.weatherAt(c.X.weather, c.ts) : null;
    if (!m || !c.ts) return noData(c, ttl, sub);
    var g = {}; m.gen.forEach(function (t) { g[t.key] = t; });
    var inst = (c.E && c.E.installed_mw) || {};
    var pairs = [
      { id: "wind", fuel: "wind", a: w ? w.wind : null, au: "m/s", an: tr("Szél 120 m magasan", "Wind at 120 m"), b: g.wind ? g.wind.mw : null, bn: tr("Szélerőművek", "Wind plants"), u: H.utilisation(g.wind && g.wind.mw, inst.wind), d: 1 },
      { id: "sun", fuel: "solar", a: w ? w.rad : null, au: "W/m²", an: tr("Napsugárzás", "Solar irradiance"), b: g.solar ? g.solar.mw : null, bn: tr("Naperőművek", "Solar plants"), u: H.utilisation(g.solar && g.solar.mw, inst.solar), d: 0 },
      { id: "temp", fuel: "other", a: w ? w.temp : null, au: "°C", an: tr("Hőmérséklet", "Temperature"), b: m.load, bn: tr("Fogyasztás", "Consumption"), u: null, d: 1 }
    ];
    var rows = [];
    pairs.forEach(function (p) { rows.push([p.an + " → " + p.bn, (p.a == null ? tr("nincs adat", "no data") : fmt(p.a, p.d) + " " + p.au) + " → " + (p.b == null ? tr("nincs adat", "no data") : fmt(p.b, 0) + " MW" + (p.u != null ? " (" + fmt(p.u * 100, 0) + " % " + tr("a beépítettnek", "of installed") + ")" : ""))]); });
    var chips = chipsBase(c), hc = hourChip(c); if (hc) chips.push(hc);
    chips.push({ k: w ? "ok" : "gap", t: w ? tr("Időjárás: Open-Meteo modell, magyarországi átlag", "Weather: Open-Meteo model, Hungarian average") : tr("Nincs időjárási adat erre az órára (hiányzó ≠ nulla)", "No weather data for this hour (missing ≠ zero)") });
    return { ttl: ttl, sub: sub, rows: rows, chips: chips,
      key: tr("Olvasás: bal oldalon az időjárási érték (modell, nem műszeres mérés), jobb oldalon ugyanazon óra mért termelése vagy fogyasztása. A két érték egymás mellett áll; az ábra nem állít ok-okozati kapcsolatot. A szaggatott vékony vonal azt jelzi, hogy nincs adat.", "How to read: on the left the weather value (a model, not an instrument reading), on the right the measured generation or consumption of the same hour. The two values stand side by side; the picture does not claim a causal link. A thin dashed line means no data."),
      wide: function (gg) {
        pairs.forEach(function (p, i) {
          var x = i * 420, cy = 110, row = el("g", { "class": "gh-row", "data-gap": p.a == null ? "1" : "0" }, gg), isT = p.id === "temp";
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          box(row, x, 16, 150, 190, { rx: 12, gap: p.a == null }); medal(row, p.fuel, x + 75, 66, 30, p.a == null, isT ? { d: thermo(30 * 0.56 * 1.5), color: "var(--borange)" } : null);
          T(row, x + 75, 128, "gh-sm", p.an, "middle"); T2(row, x + 75, 168, "gh-v3", p.a == null ? tr("nincs adat", "no data") : fmt(p.a, p.d), p.a == null ? "" : p.au, "middle");
          pipe(row, "M" + (x + 150) + "," + cy + " H" + (x + 210), p.b == null || p.a == null ? null : 1, "var(--ink2)", null, { w: 3, gap: p.a == null || p.b == null });
          box(row, x + 210, 16, 150, 190, { rx: 12, gap: p.b == null }); medal(row, isT ? "other" : p.fuel, x + 285, 66, 30, p.b == null, isT ? { color: "var(--ink2)" } : null);
          T(row, x + 285, 128, "gh-sm", p.bn, "middle"); T2(row, x + 285, 168, "gh-v3", p.b == null ? tr("nincs adat", "no data") : fmt(p.b, 0), p.b == null ? "" : "MW", "middle");
          if (p.u != null) T(row, x + 285, 194, "gh-sm gh-mu", fmt(p.u * 100, 0) + " % " + tr("a beép.-nek", "of inst."), "middle");
        });
        return 226;
      },
      narrow: function (gg, W) {
        var cw = (W - 44) / 2;
        pairs.forEach(function (p, i) {
          var y = i * 152, row = el("g", { "class": "gh-row", "data-gap": p.a == null ? "1" : "0" }, gg);
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          box(row, 0, y, cw, 142, { rx: 10, gap: p.a == null }); medal(row, p.fuel, cw / 2, y + 34, 22, p.a == null, p.id === "temp" ? { d: thermo(22 * 0.56 * 1.5), color: "var(--borange)" } : null);
          T(row, cw / 2, y + 80, "gh-sm", p.an, "middle"); T2(row, cw / 2, y + 116, "gh-v", p.a == null ? tr("nincs adat", "no data") : fmt(p.a, p.d), p.a == null ? "" : p.au, "middle");
          pipe(row, "M" + cw + "," + (y + 71) + " H" + (cw + 44), p.b == null || p.a == null ? null : 1, "var(--ink2)", null, { w: 3, gap: p.a == null || p.b == null });
          box(row, cw + 44, y, cw, 142, { rx: 10, gap: p.b == null }); medal(row, p.id === "temp" ? "other" : p.fuel, cw + 44 + cw / 2, y + 34, 22, p.b == null, p.id === "temp" ? { color: "var(--ink2)" } : null);
          T(row, cw + 44 + cw / 2, y + 80, "gh-sm", p.bn, "middle"); T2(row, cw + 44 + cw / 2, y + 116, "gh-v", p.b == null ? tr("nincs adat", "no data") : fmt(p.b, 0), p.b == null ? "" : "MW", "middle");
          if (p.u != null) T(row, cw + 44 + cw / 2, y + 134, "gh-sm gh-mu", fmt(p.u * 100, 0) + " %", "middle");
        });
        return 3 * 152;
      } };
  }

  // ---- Földgáz: tároló → hazai vezetékrendszer → gázerőművek (villamos teljesítmény)
  function specGas(c) {
    var ttl = tr("A földgáz útja a villamos energiáig", "From natural gas to electricity"), sub = tr("A magyar tárolók töltöttsége, a határpontok napi áramlása és a gázerőművek mostani villamos teljesítménye.", "Hungarian storage fill level, daily flows at the border points and the current electrical output of gas-fired plants.");
    var G = H.gasLatest(c.X && c.X.gas), m = c.m;
    if (!G && !m) return noData(c, ttl, sub);
    var gasMw = m && m.gen.filter(function (t) { return t.key === "gas"; })[0]; gasMw = gasMw ? gasMw.mw : null;
    var rows = [[tr("Magyar tárolók töltöttsége", "Hungarian storage fill"), G && G.full != null ? fmt(G.full, 1) + " % (" + G.day + (G.gis != null && G.wgv != null ? ", " + fmt(G.gis, 1) + " / " + fmt(G.wgv, 1) + " TWh" : "") + ")" : tr("nincs adat", "no data")],
      [tr("Kitermelés a tárolóból", "Withdrawal from storage"), G && G.wdr != null ? fmt(G.wdr, 0) + " GWh/" + tr("nap", "day") : tr("nincs adat", "no data")],
      [tr("Besajtolás a tárolóba", "Injection into storage"), G && G.inj != null ? fmt(G.inj, 0) + " GWh/" + tr("nap", "day") : tr("nincs adat", "no data")]];
    ["entry", "exit"].forEach(function (s) {
      var o = G && G[s]; rows.push([s === "entry" ? tr("Belépő határpontok összesen", "Entry border points, total") : tr("Kilépő határpontok összesen", "Exit border points, total"),
        o && o.known ? (o.known < o.n ? tr("legalább ", "at least ") : "") + fmt(o.sum, 0) + " GWh/" + tr("nap", "day") + " (" + o.known + "/" + o.n + " " + tr("pont közölt", "points reported") + ", " + G.flowDay + ")" : tr("nincs adat", "no data")]);
    });
    rows.push([tr("Gázerőművek villamos teljesítménye", "Electrical output of gas-fired plants"), gasMw == null ? tr("nincs adat", "no data") : fmt(gasMw, 0) + " MW"]);
    var chips = chipsBase(c); if (G) chips.push({ k: "ok", t: tr("Tárolóadat napja: ", "Storage data day: ") + G.day }); else chips.push({ k: "gap", t: tr("A gázadat nem érhető el (hiányzó ≠ nulla)", "Gas data is not available (missing ≠ zero)") });
    var fill = G && G.full != null ? Math.max(0, Math.min(100, G.full)) / 100 : null;
    function tank(g, x, y, w, h) {
      var ry = 12, tg = el("g", { "class": "gh-tank", "data-gap": fill == null ? "1" : "0" }, g);
      el("title", null, tg, rows[0][0] + ": " + rows[0][1]);
      el("rect", { x: x, y: y + ry, width: w, height: h - ry, "class": "gh-tkbody" }, tg);
      if (fill != null) { var lv = (h - 2 * ry) * fill; el("rect", { x: x + 2, y: y + h - ry - lv, width: w - 4, height: lv + ry - 2, "class": "gh-tkfill" }, tg); }
      el("ellipse", { cx: x + w / 2, cy: y + ry, rx: w / 2, ry: ry, "class": "gh-tkbody gh-tktop" }, tg);
      el("path", { d: "M" + x + "," + (y + ry) + " V" + (y + h - ry) + " A" + (w / 2) + "," + ry + " 0 0 0 " + (x + w) + "," + (y + h - ry) + " V" + (y + ry), "class": "gh-tkline" }, tg);
    }
    return { ttl: ttl, sub: sub, rows: rows, chips: chips,
      key: tr("Olvasás: a tároló szintje a magyar tárolók töltöttsége. A cső vastagsága a napi áramlással nő (négyzetgyökkel). A gázerőművek mostani villamos teljesítménye látszik, a gázfelhasználásuk nincs mérve, ezért az utolsó kapcsolat nem mennyiségi. A szaggatott vékony vonal azt jelzi, hogy nincs adat.", "How to read: the tank level is the fill level of Hungarian storage. Pipe width grows with the daily flow (as its square root). The current electrical output of gas-fired plants is shown, their gas consumption is not measured, so the last link is not quantitative. A thin dashed line means no data."),
      wide: function (g) {
        tank(g, 20, 16, 150, 190);
        T(g, 95, 238, "gh-n", tr("Magyar tárolók", "Hungarian storage"), "middle");
        T2(g, 190, 70, "gh-big2", G && G.full != null ? fmt(G.full, 1) : tr("nincs adat", "no data"), G && G.full != null ? "%" : "");
        T(g, 190, 98, "gh-sm gh-mu", G && G.gis != null && G.wgv != null ? fmt(G.gis, 1) + " / " + fmt(G.wgv, 1) + " TWh" : "");
        pipe(g, "M190,150 H400", G ? G.wdr : null, IMP, { x: 408, y: 150, dir: "r" }); T(g, 190, 140, "gh-sm", G && G.wdr != null ? tr("kitermelés ", "withdrawal ") + fmt(G.wdr, 0) + " GWh/" + tr("nap", "day") : tr("kitermelés: nincs adat", "withdrawal: no data"));
        pipe(g, "M400,194 H198", G ? G.inj : null, IMP, { x: 190, y: 194, dir: "l" }); T(g, 190, 218, "gh-sm", G && G.inj != null ? tr("besajtolás ", "injection ") + fmt(G.inj, 0) + " GWh/" + tr("nap", "day") : tr("besajtolás: nincs adat", "injection: no data"));
        box(g, 410, 40, 330, 180, { rx: 14, cls: "gh-hubbox" }); T(g, 575, 74, "gh-lab", tr("Hazai vezetékrendszer", "Domestic gas network"), "middle");
        ["entry", "exit"].forEach(function (s, i) {
          var o = G && G[s], y = 118 + i * 52;
          T(g, 430, y, "gh-sm gh-mu", s === "entry" ? tr("belépő határpontok", "entry border points") : tr("kilépő határpontok", "exit border points"));
          T2(g, 430, y + 28, "gh-v", o && o.known ? (o.known < o.n ? "≥ " : "") + fmt(o.sum, 0) : tr("nincs adat", "no data"), o && o.known ? "GWh/" + tr("nap", "day") : "");
        });
        pipe(g, "M740,130 H930", null, "var(--muted)", null, { w: 3, gap: false }); T(g, 835, 118, "gh-sm gh-mu", tr("tüzelőanyag", "fuel"), "middle");
        medal(g, "gas", 1010, 100, 38, gasMw == null); T(g, 1010, 168, "gh-n", tr("Gázerőművek", "Gas-fired plants"), "middle");
        T2(g, 1010, 204, "gh-v3", gasMw == null ? tr("nincs adat", "no data") : fmt(gasMw, 0), gasMw == null ? "" : "MW", "middle"); T(g, 1010, 228, "gh-sm gh-mu", tr("villamos teljesítmény most", "electrical output now"), "middle");
        T(g, 575, 244, "gh-sm gh-mu", G && G.flowDay ? tr("határponti adat napja: ", "border data day: ") + G.flowDay : "", "middle");
        return 262;
      },
      narrow: function (g, W) {
        tank(g, 0, 0, 96, 128); T(g, 110, 22, "gh-n", tr("Magyar tárolók", "Hungarian storage")); T2(g, 110, 62, "gh-big2", G && G.full != null ? fmt(G.full, 1) : tr("nincs adat", "no data"), G && G.full != null ? "%" : "");
        T(g, 110, 86, "gh-sm gh-mu", G && G.gis != null && G.wgv != null ? fmt(G.gis, 1) + " / " + fmt(G.wgv, 1) + " TWh" : "");
        T(g, 110, 108, "gh-sm", G && G.wdr != null ? tr("kitermelés ", "withdrawal ") + fmt(G.wdr, 0) + " GWh/" + tr("nap", "day") : tr("kitermelés: nincs adat", "withdrawal: no data"));
        T(g, 110, 128, "gh-sm", G && G.inj != null ? tr("besajtolás ", "injection ") + fmt(G.inj, 0) + " GWh/" + tr("nap", "day") : tr("besajtolás: nincs adat", "injection: no data"));
        pipe(g, "M28,140 V176", G ? G.wdr : null, IMP, { x: 28, y: 184, dir: "d" });
        pipe(g, "M68,184 V148", G ? G.inj : null, IMP, { x: 68, y: 140, dir: "u" });
        box(g, 0, 188, W, 118, { rx: 12, cls: "gh-hubbox" }); T(g, 14, 214, "gh-lab", tr("Hazai vezetékrendszer", "Domestic gas network"));
        ["entry", "exit"].forEach(function (s, i) {
          var o = G && G[s]; T(g, 14, 242 + i * 30, "gh-sm", (s === "entry" ? tr("belépő: ", "entry: ") : tr("kilépő: ", "exit: ")) + (o && o.known ? (o.known < o.n ? "≥ " : "") + fmt(o.sum, 0) + " GWh/" + tr("nap", "day") : tr("nincs adat", "no data")));
        });
        pipe(g, "M48,310 V344", null, "var(--muted)", null, { w: 3 });
        medal(g, "gas", 28, 372, 20, gasMw == null); T(g, 58, 366, "gh-n", tr("Gázerőművek", "Gas-fired plants")); T2(g, 58, 392, "gh-v", gasMw == null ? tr("nincs adat", "no data") : fmt(gasMw, 0), gasMw == null ? "" : "MW");
        return 410;
      } };
  }

  // ---- Módszertan: az öt adatminőségi osztály útja a megjelenített számig
  var QD = {
    measured: { en: "MEASURED", den: "directly measured or officially published value" },
    calculated: { en: "CALCULATED", den: "value calculated from measured data with a published formula" },
    estimated: { en: "ESTIMATED", den: "estimate based on assumptions, the assumptions are stated" },
    forecast: { en: "FORECAST", den: "forecast for a period that has not happened yet" },
    missing: { en: "NO DATA", den: "there is no value, and this is not zero" }
  };
  function specMethod(c) {
    var ttl = tr("Honnan tudjuk, mennyire biztos egy szám", "How we show how certain a number is"), sub = tr("Minden számnak van adatminősége. A vonal stílusa és a szó is megmondja, mi ez.", "Every number has a data quality. The line style and the word both say what it is.");
    var Q = root.GFQ, ids = ["measured", "calculated", "estimated", "forecast", "missing"];
    if (!Q) return noData(c, ttl, sub);
    var rows = ids.map(function (id) { var d = Q.describe ? Q.describe(id) : null; return [lang() === "en" ? QD[id].en : d.label, lang() === "en" ? QD[id].den : d.desc]; });
    return { ttl: ttl, sub: sub, rows: rows, chips: [], key: tr("Olvasás: a vonal stílusa a megjelenített szám minőségét mutatja: tömör = mért, vonalkázott = számított, pontozott = becsült, szaggatott = előrejelzett, megszakított = nincs adat. A hiányzó adat nem nulla.", "How to read: the line style shows the quality of the displayed number: solid = measured, hatched = calculated, dotted = estimated, dashed = forecast, broken = no data. Missing data is not zero."),
      wide: function (g) {
        var out = { x: 760, y: 20, w: 430, h: 232 };
        ids.forEach(function (id, i) {
          var y = 8 + i * 49, d = Q.describe(id), ls = Q.lineStyle ? Q.lineStyle(id) : null, row = el("g", { "class": "gh-row", "data-q": id }, g);
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          box(row, 0, y, 680, 42, { rx: 8, gap: id === "missing" });
          T(row, 14, y + 27, "gh-n gh-q", rows[i][0]); T(row, 170, y + 27, "gh-sm", rows[i][1]);
          var d1 = "M690," + (y + 21) + " H" + (out.x - 6), st = ls ? "stroke:var(--ink2);stroke-width:" + (ls.width + 1) + ";stroke-dasharray:" + (ls.dash || "none") + ";stroke-linecap:" + ls.cap : "stroke:var(--muted);stroke-width:2;stroke-dasharray:2 7";
          el("path", { d: d1, "class": "gh-qline", style: st }, row);
          if (id !== "missing") el("polygon", { points: head({ x: out.x - 2, y: y + 21, dir: "r" }, 9), "class": "gh-qh" }, row);
        });
        box(g, out.x, out.y, out.w, out.h, { rx: 14, cls: "gh-hubbox" });
        T(g, out.x + 20, out.y + 40, "gh-lab", tr("A szám az oldalon", "The number on the page"));
        T2(g, out.x + 20, out.y + 100, "gh-big2", "1234", "MW"); T(g, out.x + 20, out.y + 126, "gh-sm gh-mu", tr("példaszám, mellette mindig a címke", "example number, always with its label"));
        T(g, out.x + 20, out.y + 164, "gh-n", tr("MÉRT · SZÁMÍTOTT · BECSÜLT", "MEASURED · CALCULATED · ESTIMATED"));
        T(g, out.x + 20, out.y + 196, "gh-n", tr("hiányzó adat: nincs adat, nem 0", "missing data: no data, not 0"));
        return 262;
      },
      narrow: function (g, W) {
        ids.forEach(function (id, i) {
          var y = i * 84, d = Q.describe(id), ls = Q.lineStyle ? Q.lineStyle(id) : null, row = el("g", { "class": "gh-row", "data-q": id }, g);
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          box(row, 0, y, W, 76, { rx: 9, gap: id === "missing" });
          T(row, 12, y + 24, "gh-n gh-q", rows[i][0]);
          var st = ls ? "stroke:var(--ink2);stroke-width:" + (ls.width + 1) + ";stroke-dasharray:" + (ls.dash || "none") + ";stroke-linecap:" + ls.cap : "stroke:var(--muted);stroke-width:2;stroke-dasharray:2 7";
          el("path", { d: "M" + (W - 110) + "," + (y + 20) + " H" + (W - 14), "class": "gh-qline", style: st }, row);
          T(row, 12, y + 50, "gh-sm", rows[i][1].length > 46 ? rows[i][1].slice(0, rows[i][1].lastIndexOf(" ", 46)) : rows[i][1]);
          if (rows[i][1].length > 46) T(row, 12, y + 68, "gh-sm", rows[i][1].slice(rows[i][1].lastIndexOf(" ", 46) + 1));
        });
        return 5 * 84;
      } };
  }

  // ------------------------------------------------------------ szakaszok, beillesztés, újrarajzolás
  var SPECS = { eromuvek: specPlants, piac: specMarket, elemzesek: specAnalysis, adattar: specData, idojaras: specWeather, gaz: specGas, modszertan: specMethod };
  H.SPECS = SPECS; H.context = function (S, X) { return context(S, X); };
  H.IDS = Object.keys(SPECS);

  function context(S, X) {
    var idx = root.GFSystem ? root.GFSystem.pickIdx(S.E, S.nowMs) : -1;
    var m = root.GFSystem && idx >= 0 ? root.GFSystem.model({ E: S.E, D: S.D, F: S.F, P: S.P, nowMs: S.nowMs, idx: idx }) : null;
    return { S: S, E: S.E, D: S.D, X: X || {}, idx: idx, m: m, ts: idx >= 0 && S.E && S.E.hourly_ts ? S.E.hourly_ts[idx] : null, demo: !!S.demo, nowMs: S.nowMs };
  }
  var extraP = null;
  function loadExtra(demo) {
    if (extraP) return extraP;
    var j = function (n) { return root.GF && root.GF.getJson ? root.GF.getJson((demo ? "demo-" : "") + n).catch(function () { return null; }) : Promise.resolve(null); };
    extraP = Promise.all([j("gas.json"), j("weather.json")]).then(function (r) {
      var g = r[0], w = r[1]; if (!demo) { if (g && g.demo) g = null; if (w && w.demo) w = null; }
      return { gas: g, weather: w };
    });
    return extraP;
  }

  H.mount = function (id, S, X) {
    var sec = document.getElementById(id), head0 = sec && sec.querySelector(".sec-head");
    if (!sec || !head0 || sec.querySelector(".gh")) return null;
    var fig = document.createElement("figure"); fig.className = "gh"; fig.id = "gh-" + id; fig.setAttribute("data-hero", id);
    head0.insertAdjacentElement("afterend", fig);
    var mode = null, io = null, ro = null, restTimer = null;
    function render() {
      var spec = SPECS[id](context(S, X)), w = fig.clientWidth || (typeof window !== "undefined" ? window.innerWidth : 1200), narrow = w < 900, W = Math.max(300, Math.min(640, w - 36));
      fig.innerHTML = '<div class="gh-top"><div class="gh-hd"><p class="gh-ttl"></p><p class="gh-sub"></p></div><ul class="gh-chips"></ul></div><div class="gh-fig"></div>' +
        '<p class="gh-key"></p><details class="gh-tab"><summary></summary><table class="gh-tbl"><tbody></tbody></table></details>';
      fig.querySelector(".gh-ttl").textContent = spec.ttl; fig.querySelector(".gh-sub").textContent = spec.sub;
      fig.querySelector(".gh-chips").innerHTML = spec.chips.map(function (c) { return '<li class="gh-chip gh-c-' + c.k + '">' + esc(c.t) + "</li>"; }).join("");
      var host = fig.querySelector(".gh-fig"), svg = el("svg", { "class": "gh-svg" + (narrow ? " gh-narrow" : ""), role: "img", preserveAspectRatio: "xMidYMin meet" }, host);
      var ti = el("title", null, svg, spec.ttl), g = el("g", null, svg);
      var h = narrow ? spec.narrow(g, W) : spec.wide(g), vw = narrow ? W : 1200;
      svg.setAttribute("viewBox", "0 0 " + vw + " " + Math.ceil(h)); svg.setAttribute("aria-label", spec.ttl + ". " + spec.rows.slice(0, 10).map(function (r) { return r[0] + ": " + r[1]; }).join("; "));
      if (narrow) svg.style.maxWidth = vw + "px";
      fig.querySelector(".gh-key").textContent = spec.key;
      fig.querySelector(".gh-tab summary").textContent = tr("Adattábla és szöveges megfelelő", "Data table and text equivalent");
      fig.querySelector("tbody").innerHTML = spec.rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + "</th><td>" + esc(r[1]) + "</td></tr>"; }).join("");
      fig.setAttribute("aria-labelledby", ""); fig.removeAttribute("aria-labelledby");
      mode = narrow ? "n" + Math.round(W) : "w";
    }
    function armRest() { clearTimeout(restTimer); restTimer = setTimeout(function () { fig.classList.add("gh-rest"); }, 45000); }
    render(); armRest();
    if (typeof IntersectionObserver !== "undefined") { io = new IntersectionObserver(function (es) { es.forEach(function (e) { fig.classList.toggle("gh-off", !e.isIntersecting); if (e.isIntersecting && !fig.classList.contains("gh-rest")) armRest(); }); }); io.observe(fig); }
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(function () { var w = fig.clientWidth; if (!w) return; var m = w < 900 ? "n" + Math.round(Math.max(300, Math.min(640, w - 36))) : "w"; if (m !== mode) render(); });
      ro.observe(fig);
    }
    var onLang = function () { render(); };
    document.addEventListener("gf-language", onLang);
    return { id: id, fig: fig, render: render, destroy: function () { document.removeEventListener("gf-language", onLang); if (io) io.disconnect(); if (ro) ro.disconnect(); clearTimeout(restTimer); fig.remove(); } };
  };

  H.mountAll = function () {
    if (!root.GFPlants3 || !root.GFPlants3.shared) return Promise.resolve([]);
    return root.GFPlants3.shared().then(function (S) {
      if (!S || !S.E) return [];
      return loadExtra(S.demo).then(function (X) { return H.IDS.map(function (id) { return H.mount(id, S, X); }).filter(Boolean); });
    }).catch(function (e) { if (root.console) console.error("[gfhero]", e); return []; });
  };

  if (typeof document !== "undefined" && typeof module === "undefined") {
    var boot = function () { H.ready = H.mountAll(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  }
  if (typeof module !== "undefined" && module.exports) module.exports = H;
  root.GFHero = H;
})(typeof window !== "undefined" ? window : globalThis);

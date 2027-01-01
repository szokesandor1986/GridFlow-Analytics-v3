/* GridFlow Analytics – szakaszfejléc-ábrák (GFHero): minden szakasz tetején egy saját, valós adatból rajzolt műszaki ábra, közös vizuális nyelven
   (technológiánként állandó szín és piktogram, cső = áramlás, vastagság = teljesítmény, nyíl + előjel = irány, transzformátor-jelkép az alállomásnál,
   szaggatott vékony vonal = nincs adat, ami nem nulla). Az ábrák nem új adatot állítanak elő: a GFSystem.model(), a GFDay.hourlyPrice() és a közölt fájlok
   (gas.json, gazmerleg.json, weather.json, a fájlok időbélyegei) értékeit rajzolják. A mozgás csak szemléltet, és csak a statikus CSS
   @media (prefers-reduced-motion: no-preference) blokkjában él (gfhero.css), ezért a GFMotion kapcsoló leállítja.
   A tiszta részek (zonePrice, utilisation, residualSeries, duckFacts, gasLatest, gasUse, weatherAt, fileAge) Node-ban tesztelhetők (tests/test_gfhero.js). */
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
  // kihasználtság arányból (0–1): a közös szabály szerint (GFCap.pct)
  function use(u) { return root.GFCap.pct(100 * u, lang() === "en"); }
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
      return [techName(x.t), x.mw == null ? tr("nincs adat", "no data") : fmt(x.mw, 0) + " MW" + (x.u != null ? ", " + use(x.u) + " " + tr("a beépítettnek (", "of installed (") + fmt(x.inst, 0) + " MW)" : ", " + tr("beépített teljesítmény: nincs adat", "installed capacity: no data"))];
    });
    rows.push([tr("Közölt termelés összesen", "Total reported generation"), m.genN ? (m.genComplete ? "" : tr("legalább ", "at least ")) + fmt(m.genTotal, 0) + " MW" : tr("nincs adat", "no data")]);
    var chips = chipsBase(c), hc = hourChip(c); if (hc) chips.push(hc);
    chips.push({ k: m.genComplete ? "ok" : "gap", t: tr("Közölt adat: ", "Reported data: ") + m.genN + "/8 " + tr("termelési csoport", "generation groups") });
    chips.push({ k: "ok", t: tr("Beépített teljesítmény: ENTSO-E 14.1.A, a legutóbbi közölt év", "Installed capacity: ENTSO-E 14.1.A, latest published year") });
    var over = tech.filter(function (x) { return x.u != null && root.GFCap.over(100 * x.u); });
    over.forEach(function (x) { chips.push({ k: "warn", t: tr("100 % fölött: ", "Above 100%: ") + techName(x.t) + ", " + fmt(x.mw, 0) + tr(" MW termelés, ", " MW generated, ") + fmt(x.inst, 0) + tr(" MW beépítve", " MW installed") }); });
    function colour(x) { return "var(--s-" + x.t.key + ")"; }
    return { ttl: ttl, sub: sub, rows: rows, chips: chips, warn: over.length ? tr(root.GFCap.OVER[0], root.GFCap.OVER[1]) : "",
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
          T(row, cx, 187, "gh-v2" + (over.indexOf(x) >= 0 ? " gh-over" : ""), x.u != null ? use(x.u) : tr("nincs adat", "no data"), "middle");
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
        var rh = 72, bx = W - 20;
        tech.forEach(function (x, i) {
          var y = i * rh, gap = x.mw == null, row = el("g", { "class": "gh-row", "data-gap": gap ? "1" : "0" }, g);
          el("title", null, row, rows[i][0] + ": " + rows[i][1]);
          medal(row, x.t.key, 20, y + 32, 17, gap);
          T(row, 46, y + 19, "gh-n", techName(x.t));
          T2(row, 46, y + 46, "gh-v", gap ? tr("nincs adat", "no data") : fmt(x.mw, 0), gap ? "" : "MW");
          var bw = W - 46 - 32 - 80;
          el("rect", { x: 46, y: y + 56, width: bw, height: 7, rx: 3.5, "class": "gh-track" }, row);
          if (x.u != null) el("rect", { x: 46, y: y + 56, width: Math.max(3, bw * Math.min(1, x.u)), height: 7, rx: 3.5, style: "fill:" + colour(x), "class": "gh-fill" }, row);
          T(row, W - 32, y + 63, "gh-sm" + (over.indexOf(x) >= 0 ? " gh-over" : ""), x.u != null ? use(x.u) : tr("nincs adat", "no data"), "end");
          pipe(row, "M" + (W - 98) + "," + (y + 38) + " H" + (bx - 8), x.mw, colour(x), { x: bx - 2, y: y + 38, dir: "r" });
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

  // (10/K.3: az „Energiapiac / Ár és áramlás a határokon” hero a tulajdonosi döntés szerint kikerült: a Piac és határok fejezet árképe és a határáramlási nézetek ugyanezt mutatják.)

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
    pairs.forEach(function (p) { rows.push([p.an + " → " + p.bn, (p.a == null ? tr("nincs adat", "no data") : fmt(p.a, p.d) + " " + p.au) + " → " + (p.b == null ? tr("nincs adat", "no data") : fmt(p.b, 0) + " MW" + (p.u != null ? " (" + use(p.u) + " " + tr("a beépítettnek", "of installed") + ")" : ""))]); });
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
          if (p.u != null) T(row, x + 285, 194, "gh-sm gh-mu", use(p.u) + " " + tr("a beép.-nek", "of inst."), "middle");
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
          if (p.u != null) T(row, cw + 44 + cw / 2, y + 134, "gh-sm gh-mu", use(p.u), "middle");
        });
        return 3 * 152;
      } };
  }

  // ---- Földgáz: fent egy teljes év (honnan jön, ki használja el), alatta a tárolók és a határpontok napi adata
  var GAS_USERS = ["households", "power", "industry", "services", "heat", "feedstock", "hydrogen", "energy", "losses", "agriculture", "transport"];
  // Az éves gázmérleg fogyasztónként (gazmerleg.json "annual"), a legfrissebb év. A hiányzó tétel null (nem 0).
  // Az "egyéb" az összes és a közölt fogyasztók különbsége, a "statisztikai eltérés" az összes és a források különbsége (mindkettő számított).
  H.gasUse = function (d) {
    var Y = d && d.annual && Array.isArray(d.annual.years) ? d.annual.years.filter(function (y) { return y && num(y.total) && y.total > 0 && y.sectors; }) : [];
    if (!Y.length) return null;
    var y = Y[Y.length - 1], S = y.sources || {}, users = [], known = 0;
    GAS_USERS.forEach(function (k) { var v = num(y.sectors[k]) ? y.sectors[k] : null; users.push({ k: k, v: v }); if (v != null) known += v; });
    if (y.total - known > 0.5) users.push({ k: "other", v: y.total - known });
    users.sort(function (a, b) { return (a.k === "other") - (b.k === "other") || (b.v == null ? -1 : b.v) - (a.v == null ? -1 : a.v); });
    var net = num(S.imports) && num(S.exports) ? S.imports - S.exports : null;
    var prod = num(S.production) ? S.production + (num(S.other) ? S.other : 0) : null;
    var draw = num(S.stock_draw) ? S.stock_draw : null;
    var sources = [{ k: "imports", v: net }, { k: "production", v: prod }], injected = draw != null && draw < 0 ? -draw : 0, diff = null;
    if (!injected) sources.push({ k: "storage", v: draw });
    if (net != null && prod != null && draw != null) {
      diff = y.total + injected - (net + prod + Math.max(0, draw));
      if (diff > 0.005 * y.total) sources.push({ k: "statdiff", v: diff });
    }
    var month = (Array.isArray(d.months) ? d.months : []).filter(function (m) { return m && num(m.power); }).pop();
    return { y: y.y, total: y.total, users: users, sources: sources, injected: injected, excess: diff != null && diff < -0.005 * y.total ? -diff : 0,
      month: month ? { t: month.t, v: month.power } : null };
  };
  var GAS_NAME = {
    households: ["Háztartások", "Households"], power: ["Erőművek", "Power plants"], industry: ["Ipar", "Industry"],
    services: ["Szolgáltatás, intézmények", "Services, public sector"], heat: ["Fűtőművek (távhő)", "District heating plants"],
    feedstock: ["Vegyipari alapanyag", "Chemical feedstock"], hydrogen: ["Hidrogéngyártás", "Hydrogen production"],
    energy: ["Energiaipar saját célra", "Energy sector own use"], losses: ["Hálózati veszteség", "Network losses"],
    agriculture: ["Mezőgazdaság", "Agriculture"], transport: ["Közlekedés", "Transport"], other: ["Egyéb, nem bontott", "Other, not itemised"],
    imports: ["Nettó behozatal", "Net imports"], production: ["Hazai termelés", "Domestic production"], storage: ["Tárolóból kivéve", "From storage"],
    statdiff: ["Statisztikai eltérés", "Statistical difference"], toStorage: ["Tárolóba betárolva", "Into storage"]
  };
  var GAS_COL = { households: "var(--c1)", services: "var(--c1)", power: "var(--borange)", heat: "var(--borange)", industry: "var(--c3)",
    feedstock: "var(--c3)", hydrogen: "var(--c3)", energy: "var(--c3)", imports: "var(--gh-imp)", production: "var(--c3)", storage: "var(--gh-imp)", toStorage: "var(--gh-imp)" };
  function gasName(k) { return GAS_NAME[k][lang() === "en" ? 1 : 0]; }
  function gasColor(k) { return GAS_COL[k] || "var(--muted)"; }
  function twh(v) { return num(v) ? fmt(v / 1000, 1) + " TWh" : tr("nincs adat", "no data"); }
  function monthLabel(t) {
    var i = +t.slice(5, 7) - 1, hu = "jan.|febr.|márc.|ápr.|máj.|jún.|júl.|aug.|szept.|okt.|nov.|dec.".split("|"), en = "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec".split("|");
    return tr(t.slice(0, 4) + ". " + hu[i], en[i] + " " + t.slice(0, 4));
  }
  // Fogyasztónkénti piktogramok (u = fél-méret); a hidrogén és az eltérés betűjel.
  function gasIcon(k, u) {
    var f = function (v) { return (v * u).toFixed(1); }, P = function (s) { return s.replace(/-?\d*\.?\d+/g, function (n) { return f(+n); }); };
    var D = {
      households: "M-1,0 L0,-.9 L1,0 M-.7,-.25 V.85 H.7 V-.25 M-.2,.85 V.25 H.2 V.85",
      power: "M-.75,.85 C-.35,.1 -.35,-.3 -.5,-.85 H.5 C.35,-.3 .35,.1 .75,.85 Z M.12,-.45 L-.2,.15 H.18 L-.12,.65",
      heat: "M-.55,-.65 V.65 M0,-.65 V.65 M.55,-.65 V.65 M-.85,-.35 H.85 M-.85,.35 H.85",
      industry: "M-.85,.8 V-.1 L-.3,.2 V-.1 L.25,.2 V-.8 H.75 V.8 Z",
      feedstock: "M-.3,-.85 H.3 M-.17,-.85 V-.2 L-.7,.8 H.7 L.17,-.2 V-.85 M-.42,.3 H.42",
      services: "M-.65,.85 V-.8 H.65 V.85 Z M-.3,-.4 H-.1 M.1,-.4 H.3 M-.3,0 H-.1 M.1,0 H.3 M-.12,.85 V.4 H.12 V.85",
      energy: "M-.7,.85 V-.3 H-.25 V.85 M.1,.85 V-.85 H.55 V.85 M-.9,.85 H.9 M-.25,0 H.1",
      losses: "M-.85,-.55 H.85 M0,-.15 C.55,.45 .4,.85 0,.85 C-.4,.85 -.55,.45 0,-.15",
      agriculture: "M0,.85 V-.75 M0,-.3 L-.45,-.7 M0,-.3 L.45,-.7 M0,.2 L-.45,-.2 M0,.2 L.45,-.2",
      transport: "M-.9,.4 V-.45 H.15 V.4 Z M.15,-.15 H.55 L.9,.15 V.4 H.15 M-.6,.6 H-.3 M.35,.6 H.65",
      other: "M-.55,0 h.01 M0,0 h.01 M.55,0 h.01",
      imports: "M-.75,0 H.35 M0,-.4 L.4,0 L0,.4 M.75,-.8 V.8",
      production: "M-.6,.85 L0,-.85 L.6,.85 M-.37,.2 H.37 M-.85,.85 H.85",
      storage: "M-.65,-.5 C-.65,-.9 .65,-.9 .65,-.5 C.65,-.1 -.65,-.1 -.65,-.5 V.55 C-.65,.95 .65,.95 .65,.55 V-.5",
      toStorage: "M-.65,-.5 C-.65,-.9 .65,-.9 .65,-.5 C.65,-.1 -.65,-.1 -.65,-.5 V.55 C-.65,.95 .65,.95 .65,.55 V-.5"
    };
    return D[k] ? P(D[k]) : null;
  }
  function gasMedal(p, k, cx, cy, r, gap) {
    var g = el("g", { "class": "gh-med" + (gap ? " gh-medgap" : ""), "data-gas": k, "data-gap": gap ? "1" : "0" }, p), col = gasColor(k), d = gasIcon(k, r * 0.6);
    el("circle", { cx: cx, cy: cy, r: r, "class": "gh-medc", style: "stroke:" + col }, g);
    if (d) el("path", { d: d, transform: "translate(" + cx + "," + cy + ")", "class": "gh-gl", style: "stroke:" + col }, g);
    else T(g, cx, cy + r * 0.3, "gh-sm", k === "hydrogen" ? "H₂" : "±", "middle");
    if (gap) return g;
    // csak szemléltető mozgás: láng az erőműveknél, füst a gyárnál
    // a hely a külső csoporton van: a CSS-animáció méretezése így a láng saját dobozához képest történik
    if (k === "power" || k === "heat") el("path", { "class": "gh-flame", d: "M0,-9 C5,-3 6,0 4,3 C2,6 -3,6 -4,2 C-5,-1 -1,-3 0,-9 Z" }, el("g", { transform: "translate(" + (cx + r * 0.78) + "," + (cy - r * 0.55) + ")" }, g));
    if (k === "industry" || k === "power") [0, 1, 2].forEach(function (i) { el("circle", { "class": "gh-puff", cx: cx + r * 0.3, cy: cy - r - 1, r: 3.2, style: "animation-delay:-" + i + "s" }, g); });
    return g;
  }
  // Gázszalag: halvány sáv (vastagság = mennyiség) és rajta a haladást szemléltető pontsorok.
  function ribbon(p, x1, y1, x2, y2, t, color) {
    var mx = (x1 + x2) / 2, g = el("g", { "class": "gh-rib" }, p);
    var d = function (o) { return "M" + x1 + "," + (y1 + o).toFixed(1) + " C" + mx + "," + (y1 + o).toFixed(1) + " " + mx + "," + (y2 + o).toFixed(1) + " " + x2 + "," + (y2 + o).toFixed(1); };
    el("path", { d: d(0), "class": "gh-rbg", style: "stroke:" + color + ";stroke-width:" + t.toFixed(1) + "px" }, g);
    var lanes = Math.max(1, Math.min(6, Math.floor(t / 14))), dot = Math.max(2.2, Math.min(5.5, t * 0.6));
    for (var i = 0; i < lanes; i++) el("path", { d: d((i - (lanes - 1) / 2) * (t / lanes)), "class": "gh-flow", style: "stroke:" + color + ";stroke-width:" + dot.toFixed(1) + "px;animation-delay:-" + ((i * 0.43) % 1.7).toFixed(2) + "s" }, g);
    return g;
  }

  function specGas(c) {
    var U = H.gasUse(c.X && c.X.gasBalance);
    var ttl = U ? tr("A földgáz útja: honnan jön, és ki használja el", "Natural gas: where it comes from and who uses it") : tr("A földgáz útja a villamos energiáig", "From natural gas to electricity");
    var sub = U ? tr("Fent egy teljes év: a gáz eredete és minden fogyasztója. Alatta a tárolók és a határpontok legfrissebb napi adata.", "Top: one full year, the origin of the gas and every consumer. Below: the latest daily data of storage and border points.")
      : tr("A magyar tárolók töltöttsége, a határpontok napi áramlása és a gázerőművek mostani villamos teljesítménye.", "Hungarian storage fill level, daily flows at the border points and the current electrical output of gas-fired plants.");
    var G = H.gasLatest(c.X && c.X.gas), m = c.m;
    if (!G && !m && !U) return noData(c, ttl, sub);
    var gasMw = m && m.gen.filter(function (t) { return t.key === "gas"; })[0]; gasMw = gasMw ? gasMw.mw : null;
    var mwText = gasMw == null ? tr("nincs adat", "no data") : fmt(gasMw, 0) + " MW";
    var rows = [];
    function pct(v) { return num(v) ? fmt(v / U.total * 100, v / U.total < 0.095 ? 1 : 0) + " %" : ""; }
    if (U) {
      rows.push([tr("Összes felhasználás, ", "Total consumption, ") + U.y, twh(U.total)]);
      U.users.forEach(function (u) { rows.push([gasName(u.k) + ", " + U.y, u.v == null ? tr("nincs adat", "no data") : twh(u.v) + " (" + pct(u.v) + ")"]); });
      U.sources.forEach(function (s) { rows.push([tr("Forrás: ", "Source: ") + gasName(s.k).toLowerCase() + ", " + U.y, twh(s.v)]); });
      if (U.injected) rows.push([gasName("toStorage") + " (" + tr("nettó", "net") + "), " + U.y, twh(U.injected)]);
      if (U.month) rows.push([tr("Erőművek és fűtőművek gázfelhasználása, ", "Gas used by power and heating plants, ") + monthLabel(U.month.t), twh(U.month.v)]);
    }
    rows.push([tr("Magyar tárolók töltöttsége", "Hungarian storage fill"), G && G.full != null ? fmt(G.full, 1) + " % (" + G.day + (G.gis != null && G.wgv != null ? ", " + fmt(G.gis, 1) + " / " + fmt(G.wgv, 1) + " TWh" : "") + ")" : tr("nincs adat", "no data")],
      [tr("Kitárolás a tárolóból", "Withdrawal from storage"),G && G.wdr != null ? fmt(G.wdr, 0) + " GWh/" + tr("nap", "day") : tr("nincs adat", "no data")],
      [tr("Besajtolás a tárolóba", "Injection into storage"), G && G.inj != null ? fmt(G.inj, 0) + " GWh/" + tr("nap", "day") : tr("nincs adat", "no data")]);
    ["entry", "exit"].forEach(function (s) {
      var o = G && G[s]; rows.push([s === "entry" ? tr("Belépő határpontok összesen", "Entry border points, total") : tr("Kilépő határpontok összesen", "Exit border points, total"),
        o && o.known ? (o.known < o.n ? tr("legalább ", "at least ") : "") + fmt(o.sum, 0) + " GWh/" + tr("nap", "day") + " (" + o.known + "/" + o.n + " " + tr("pont közölt", "points reported") + ", " + G.flowDay + ")" : tr("nincs adat", "no data")]);
    });
    rows.push([tr("Gázerőművek villamos teljesítménye", "Electrical output of gas-fired plants"), mwText]);
    var chips = chipsBase(c);
    if (U) chips.push({ k: "ok", t: tr("Fogyasztói adat: " + U.y + ". év (Eurostat, éves)", "Consumer data: " + U.y + " (Eurostat, annual)") });
    if (G) chips.push({ k: "ok", t: tr("Tárolóadat napja: ", "Storage data day: ") + G.day }); else chips.push({ k: "gap", t: tr("A gázadat nem érhető el (hiányzó ≠ nulla)", "Gas data is not available (missing ≠ zero)") });
    var fill = G && G.full != null ? Math.max(0, Math.min(100, G.full)) / 100 : null;
    // Földalatti gáztározó metszete: a felszínen kútfejek és kompresszorállomás, alatta a rétegek, a záróréteg és a porózus
    // tárolókőzet. A gázréteg mélysége a közölt töltöttséget követi. A rajz sematikus, nem méretarányos; a mozgás csak szemléltet.
    function storage(g, x, y, s) {
      var sg = el("g", { "class": "gh-store", "data-gap": fill == null ? "1" : "0", transform: "translate(" + x.toFixed(1) + "," + y.toFixed(1) + ") scale(" + s.toFixed(3) + ")" }, g);
      el("title", null, sg, tr("Magyar tárolók töltöttsége", "Hungarian storage fill") + ": " + (fill == null ? tr("nincs adat", "no data") : fmt(G.full, 1) + " %"));
      var defs = el("defs", null, sg), uid = "-" + (H._uid = (H._uid || 0) + 1);
      function grad(id, x2, y2, stops) {
        var gr = el("linearGradient", { x1: 0, y1: 0, x2: x2, y2: y2 }, defs); gr.setAttribute("id", id + uid);
        stops.forEach(function (q) { el("stop", { offset: q[0], "stop-color": q[1] }, gr); });
        return "url(#" + id + uid + ")";
      }
      function P(d, color, cls) { return el("path", { d: d, fill: color || null, "class": cls || null }, sg); }
      function R(rx, ry, w, h, color, cls) { return el("rect", { x: rx, y: ry, width: w, height: h, fill: color || null, "class": cls || null }, sg); }
      var up = G && G.wdr > 0, down = G && G.inj > 0, busy = up || down;

      // --- föld alatt: alapkőzet, agyag, homok, termőtalaj
      R(0, 112, 390, 240, grad("gh-base", 0, 1, [[0, "#5d5148"], [1, "#342d29"]]));
      P("M0,168 C70,162 140,174 200,168 S320,162 390,170 V272 C310,272 290,204 200,204 C110,204 90,272 0,272 Z", grad("gh-clay", 0, 1, [[0, "#8d7d6b"], [1, "#6c5f54"]]));
      P("M0,122 C80,116 130,130 200,124 S330,116 390,124 V170 C320,162 260,174 200,168 S70,162 0,168 Z", grad("gh-sand", 0, 1, [[0, "#c4a36c"], [1, "#9d7f50"]]));
      P("M0,112 H390 V124 C330,116 260,124 200,124 S80,116 0,122 Z", "#5a3f28");
      P("M14,142 h18 M62,154 h12 M118,139 h20 M276,150 h16 M332,139 h22 M24,192 h26 M70,214 h16 M318,196 h24 M350,226 h18 M36,240 h14 M96,186 h20 M272,184 h14", null, "gh-strata");
      // záróréteg (boltozat)
      P("M0,272 C90,272 110,204 200,204 C290,204 310,272 390,272 V292 C310,292 290,224 200,224 C110,224 90,292 0,292 Z", grad("gh-cap", 0, 1, [[0, "#4b535c"], [1, "#262b31"]]));
      P("M20,278 l14,-4 M58,262 l14,-8 M100,236 l13,-9 M146,215 l15,-4 M236,213 l15,4 M284,229 l13,9 M322,256 l14,8 M356,276 l14,4", null, "gh-hatch");
      // tárolókőzet: víz, fölötte gáz a boltozat csúcsában
      var rd = "M0,292 C90,292 110,224 200,224 C290,224 310,292 390,292 V334 C300,334 290,320 200,320 C110,320 90,334 0,334 Z";
      el("path", { d: rd }, el("clipPath", { id: "gh-res" + uid }, defs));
      var inside = el("g", { "clip-path": "url(#gh-res" + uid + ")" }, sg);
      el("rect", { x: 0, y: 222, width: 390, height: 114, fill: grad("gh-water", 0, 1, [[0, "#2f6f94"], [1, "#163a55"]]) }, inside);
      var yc = fill == null ? null : 224 + fill * 92;
      if (yc != null && fill > 0) el("rect", { x: 0, y: 222, width: 390, height: (yc - 222).toFixed(1), "class": "gh-gaszone", fill: grad("gh-gas", 0, 1, [[0, "#ffd85e"], [1, "#e8701c"]]) }, inside);
      var grains = "";
      for (var i = 1; i <= 260; i++) {
        var gx = (i * 0.754878) % 1 * 390, gy = 224 + (i * 0.569840) % 1 * 112, r = 1.8 + (i % 4) * 0.8;
        grains += "M" + (gx - r).toFixed(1) + "," + gy.toFixed(1) + " a" + r + "," + (r * 0.8).toFixed(1) + " 0 1 0 " + (2 * r).toFixed(1) + ",0 a" + r + "," + (r * 0.8).toFixed(1) + " 0 1 0 " + (-2 * r).toFixed(1) + ",0 ";
      }
      el("path", { d: grains, "class": "gh-grain" }, inside);
      if (yc != null && fill > 0) {
        var wave = "M-60," + yc.toFixed(1);
        for (var k = 0; k < 9; k++) wave += " q15,-4 30,0 t30,0";
        el("path", { d: wave, "class": "gh-level", style: "--seg:60px" }, inside);
        for (var b = 0; b < 9 && yc - 240 > 4; b++) {
          el("circle", { "class": "gh-bub", cx: 150 + (b * 37) % 101, cy: (yc - 5).toFixed(1), r: (1.6 + (b % 3) * 0.7).toFixed(1), style: "--rise:" + (yc - 240).toFixed(0) + "px;animation-delay:-" + (b * 0.43).toFixed(2) + "s;animation-duration:" + (2.6 + (b % 3) * 0.6).toFixed(1) + "s" }, inside);
        }
      }
      el("path", { d: rd, "class": "gh-resline" }, sg);
      // kutak: acél béléscső a tárolóig, benne a közölt áramlás irányába futó jelzés
      [[166, G ? G.wdr : null, "M166,246 V100"], [236, G ? G.inj : null, "M236,100 V246"]].forEach(function (w) {
        var v = w[1], st = !num(v) ? "gap" : v > 0 ? "on" : "zero", wg = el("g", { "class": "gh-pipe gh-well", "data-s": st, "data-v": String(speedLevel(v)) }, sg);
        ["gh-casing-o", "gh-casing", "gh-casing-l"].forEach(function (c, n) { el("path", { d: "M" + (w[0] - (n === 2 ? 1.8 : 0)) + ",112 V248", "class": c }, wg); });
        if (st === "on") el("path", { d: w[2], "class": "gh-pr" }, wg);
        el("path", { d: "M" + (w[0] - 9) + ",234 h5 M" + (w[0] + 4) + ",234 h5 M" + (w[0] - 9) + ",241 h5 M" + (w[0] + 4) + ",241 h5 M" + (w[0] - 9) + ",248 h5 M" + (w[0] + 4) + ",248 h5", "class": "gh-perf" }, wg);
      });

      // --- felszín: fű, fák, kútfejek, gyűjtővezeték, kompresszorállomás
      P("M0,112 H390", null, "gh-ground");
      P("M8,112 l3,-7 3,7 M96,112 l3,-6 3,6 M128,112 l3,-8 3,8 M196,112 l3,-6 3,6 M262,112 l3,-7 3,7 M380,112 l3,-7 3,7", null, "gh-tuft");
      [[36, 1], [72, 0.75]].forEach(function (t) {
        R(t[0] - 2.5, 112 - 26 * t[1], 5, 26 * t[1], "#6b4a2e");
        [[0, -40, 14], [-10, -30, 11], [10, -30, 11]].forEach(function (c) { el("circle", { cx: t[0] + c[0] * t[1], cy: 112 + c[1] * t[1], r: c[2] * t[1], "class": "gh-leaf" }, sg); });
      });
      P("M166,104 H296", null, "gh-so gh-small"); P("M166,104 H296", null, "gh-sb gh-small");
      [166, 236].forEach(function (wx) {
        R(wx - 11, 108, 22, 5, null, "gh-concrete");
        R(wx - 4.5, 86, 9, 23, "#b8432f", "gh-tree");
        R(wx - 12, 95, 24, 6, "#b8432f", "gh-tree");
        R(wx - 7, 81, 14, 6, "#7f2f22", "gh-tree");
        el("circle", { cx: wx - 14, cy: 98, r: 4.5, "class": "gh-wheel" }, sg); el("circle", { cx: wx + 14, cy: 98, r: 4.5, "class": "gh-wheel" }, sg);
      });
      // kémények, épület, tető, ablakok, ventilátor
      [342, 360].forEach(function (cx) {
        R(cx - 5, 18, 10, 40, grad("gh-stk" + cx, 1, 0, [[0, "#56666f"], [0.45, "#c3ced3"], [1, "#4a5961"]]));
        R(cx - 5.5, 20, 11, 4, "#b8432f"); R(cx - 5.5, 28, 11, 4, "#e9eef0");
        if (busy) [0, 1, 2].forEach(function (n) { el("circle", { "class": "gh-puff gh-steam", cx: cx, cy: 14, r: 5, style: "animation-delay:-" + (n + (cx === 360 ? 0.5 : 0)) + "s" }, sg); });
      });
      R(286, 108, 92, 6, null, "gh-concrete");
      R(292, 56, 80, 52, grad("gh-hall", 0, 1, [[0, "#d5dde1"], [1, "#8796a0"]]), "gh-hall");
      P("M286,58 L332,36 L378,58 Z", grad("gh-roof", 0, 1, [[0, "#5f7682"], [1, "#31454f"]]), "gh-hall");
      P("M300,57 V108 M314,57 V108 M350,57 V108 M364,57 V108", null, "gh-clad");
      [298, 356].forEach(function (wx) { R(wx, 66, 10, 12, busy ? "#ffdc7a" : "#2f404a", "gh-win"); });
      R(300, 92, 11, 16, "#31454f");
      rotor(sg, 332, 82, 17, busy ? Math.max(G.wdr || 0, G.inj || 0) : 0);
    }
    // Kompresszor: a járókerék csak közölt, nem nulla áramlásnál forog.
    function rotor(g, cx, cy, r, v) {
      var on = v != null && v > 0, rg = el("g", { "class": "gh-comp", "data-on": on ? "1" : "0" }, g);
      el("circle", { cx: cx, cy: cy, r: r, "class": "gh-compc" }, rg);
      var spin = el("g", { "class": on ? "gh-rotor" : null }, rg);
      el("circle", { cx: cx, cy: cy, r: r - 3, fill: "none" }, spin);   // a forgás középpontja a ház közepe legyen
      [0, 120, 240].forEach(function (a) {
        el("path", { d: "M0,0 C2,-" + (r * 0.35) + " " + (r * 0.55) + ",-" + (r * 0.62) + " " + (r * 0.16) + ",-" + (r - 3) + " C-" + (r * 0.16) + ",-" + (r * 0.55) + " -2,-" + (r * 0.3) + " 0,0 Z", "class": "gh-blade", transform: "translate(" + cx + "," + cy + ") rotate(" + a + ")" }, spin);
      });
      el("circle", { cx: cx, cy: cy, r: 2.4, "class": "gh-hubdot" }, rg);
    }
    // Sárga acél gázvezeték karimákkal, festett irányjelekkel és tolózárral. Három állapot, mint a többi csőnél:
    // on = közölt áramlás (futó jelzéssel), zero = közölt 0 (áll), gap = nincs adat (szaggatott vonal).
    function gasPipe(g, x1, y1, x2, y2, v, valveAt) {
      var vert = x1 === x2, st = !num(v) ? "gap" : v > 0 ? "on" : "zero";
      var W = st === "on" ? 11 + (root.GFSystem ? root.GFSystem.strokeWidth(v) : 4) * 0.7 : 13;
      var p = el("g", { "class": "gh-pipe gh-steel", "data-s": st, "data-v": String(speedLevel(v)) }, g);
      var d = "M" + x1 + "," + y1 + " L" + x2 + "," + y2;
      if (st === "gap") { el("path", { d: d, "class": "gh-pb" }, p); return p; }
      function off(o) { var dx = vert ? o : 0, dy = vert ? 0 : o; return "M" + (x1 + dx) + "," + (y1 + dy) + " L" + (x2 + dx) + "," + (y2 + dy); }
      function line(cls, path, w) { el("path", { d: path, "class": cls, style: "stroke-width:" + w.toFixed(1) + "px" }, p); }
      line("gh-so", d, W + 2.4); line("gh-sb", d, W); line("gh-sd", off(W * 0.27), W * 0.36); line("gh-sl", off(-W * 0.22), W * 0.2);
      if (st === "on") line("gh-pr gh-pulse", d, W * 0.3);
      var len = Math.abs(x2 - x1) + Math.abs(y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, n = function (q) { return q.toFixed(1); };
      (len > 200 ? [0.3, 0.62] : [0.5]).forEach(function (f) {
        var cx = x1 + ux * len * f, cy = y1 + uy * len * f, a = W * 0.32;
        el("path", { d: "M" + n(cx - ux * a - uy * a) + "," + n(cy - uy * a + ux * a) + " L" + n(cx + ux * a) + "," + n(cy + uy * a) + " L" + n(cx - ux * a + uy * a) + "," + n(cy - uy * a - ux * a), "class": "gh-sarrow" }, p);
      });
      (len > 200 ? [0.03, 0.46, 0.97] : [0.06, 0.94]).forEach(function (f) {
        var cx = x1 + ux * len * f, cy = y1 + uy * len * f, fw = vert ? W + 8 : 8, fh = vert ? 8 : W + 8;
        el("rect", { x: n(cx - fw / 2), y: n(cy - fh / 2), width: n(fw), height: n(fh), rx: 1.5, "class": "gh-flange" }, p);
        [-1, 1].forEach(function (m) { el("circle", { cx: n(cx + (vert ? m * (W / 2 + 2) : 0)), cy: n(cy + (vert ? 0 : m * (W / 2 + 2))), r: 1.6, "class": "gh-bolt" }, p); });
      });
      if (valveAt != null && !vert) {
        var top = y1 - W / 2;
        el("rect", { x: valveAt - 11, y: n(top - 2), width: 22, height: n(W + 4), rx: 4, "class": "gh-flange" }, p);
        el("path", { d: "M" + valveAt + "," + n(top - 2) + " v-9", "class": "gh-stem" }, p);
        el("ellipse", { cx: valveAt, cy: n(top - 12), rx: 10, ry: 3.6, "class": "gh-wheel" }, p);
      }
      return p;
    }
    var perDay = " GWh/" + tr("nap", "day");
    function flowSum(s) { var o = G && G[s]; return o && o.known ? (o.known < o.n ? "≥ " : "") + fmt(o.sum, 0) : null; }
    var closedDay = G && G.flowDay ? tr("utolsó lezárt gáznap: ", "last closed gas day: ") + G.flowDay : "";
    var wdrText = G && G.wdr != null ? tr("kitárolás ", "withdrawal ") + fmt(G.wdr, 0) + perDay : tr("kitárolás: nincs adat", "withdrawal: no data");
    var injText = G && G.inj != null ? tr("besajtolás ", "injection ") + fmt(G.inj, 0) + perDay : tr("besajtolás: nincs adat", "injection: no data");
    var volText = G && G.gis != null && G.wgv != null ? fmt(G.gis, 1) + " / " + fmt(G.wgv, 1) + " TWh" : "";
    // rétegfelirat a metszet mellett, mutatóvonallal
    function callout(g, lx, ly, tx, ty, text) {
      var d = "M" + (lx - 6) + "," + (ly - 5) + " L" + tx + "," + ty;
      el("path", { d: d, "class": "gh-leadbg" }, g); el("path", { d: d, "class": "gh-leader" }, g);
      el("circle", { cx: tx, cy: ty, r: 3, "class": "gh-leaddot" }, g);
      T(g, lx, ly, "gh-sm", text);
    }
    // napi rész: tározó ↔ vezetékrendszer (a határpontok összegével)
    function todayWide(g) {
      el("path", { d: "M390,112 H852", "class": "gh-ground" }, g);
      [430, 550, 670, 815].forEach(function (px) {
        el("rect", { x: px - 3, y: 62, width: 6, height: 47, "class": "gh-post" }, g);
        el("rect", { x: px - 10, y: 108, width: 20, height: 5, "class": "gh-concrete" }, g);
      });
      storage(g, 0, 0, 1);
      gasPipe(g, 372, 62, 852, 62, G ? G.wdr : null, 740);
      gasPipe(g, 852, 96, 372, 96, G ? G.inj : null, 715);
      T(g, 420, 30, "gh-sm", wdrText);
      T(g, 420, 140, "gh-sm", injText);
      callout(g, 412, 180, 374, 148, tr("talaj, homok, agyag", "soil, sand, clay"));
      callout(g, 412, 228, 264, 250, tr("gáz a porózus kőzetben", "gas in porous rock"));
      callout(g, 412, 272, 330, 264, tr("záróréteg", "cap rock"));
      callout(g, 412, 326, 362, 312, tr("víz a kőzet pórusaiban", "water in rock pores"));
      T(g, 630, 190, "gh-n", tr("Magyar tárolók", "Hungarian storage"));
      T2(g, 630, 246, "gh-big2", G && G.full != null ? fmt(G.full, 1) : tr("nincs adat", "no data"), G && G.full != null ? "%" : "");
      T(g, 630, 276, "gh-sm gh-mu", volText);
      box(g, 852, 10, 338, 290, { rx: 14, cls: "gh-hubbox" }); T(g, 1021, 44, "gh-lab", tr("Hazai vezetékrendszer", "Domestic gas network"), "middle");
      ["entry", "exit"].forEach(function (s, i) {
        var y = 110 + i * 84, v = flowSum(s);
        T(g, 874, y, "gh-sm gh-mu", s === "entry" ? tr("belépő határpontok", "entry border points") : tr("kilépő határpontok", "exit border points"));
        T2(g, 874, y + 32, "gh-v", v == null ? tr("nincs adat", "no data") : v, v == null ? "" : "GWh/" + tr("nap", "day"));
      });
      T(g, 1021, 326, "gh-sm gh-mu", closedDay, "middle");
      return 356;
    }
    function todayNarrow(g, W) {
      T(g, 0, 20, "gh-n", tr("Magyar tárolók", "Hungarian storage"));
      T2(g, 0, 62, "gh-big2", G && G.full != null ? fmt(G.full, 1) : tr("nincs adat", "no data"), G && G.full != null ? "%" : "");
      T(g, 0, 86, "gh-sm gh-mu", volText);
      var s = Math.min(1.3, W / 390), top = 96, y = top + 352 * s + 24;
      storage(g, (W - 390 * s) / 2, top, s);
      [["gh-k-gas", 0, tr("gáz", "gas")], ["gh-k-water", 72, tr("víz", "water")], ["gh-k-cap", 150, tr("záróréteg", "cap rock")]].forEach(function (k) {
        el("rect", { x: k[1], y: y - 12, width: 13, height: 13, rx: 3, "class": k[0] }, g); T(g, k[1] + 19, y, "gh-sm", k[2]);
      });
      y += 20;
      gasPipe(g, 24, y, 24, y + 84, G ? G.wdr : null);
      gasPipe(g, 66, y + 84, 66, y, G ? G.inj : null);
      T(g, 96, y + 34, "gh-sm", wdrText);
      T(g, 96, y + 62, "gh-sm", injText);
      y += 86;
      box(g, 0, y, W, 118, { rx: 12, cls: "gh-hubbox" }); T(g, 14, y + 26, "gh-lab", tr("Hazai vezetékrendszer", "Domestic gas network"));
      ["entry", "exit"].forEach(function (side, i) {
        var v = flowSum(side); T(g, 14, y + 54 + i * 30, "gh-sm", (side === "entry" ? tr("belépő: ", "entry: ") : tr("kilépő: ", "exit: ")) + (v == null ? tr("nincs adat", "no data") : v + perDay));
      });
      T(g, 0, y + 140, "gh-sm gh-mu", closedDay);
      return y + 150;
    }
    var yearHead = U ? tr("Egy év alatt: " + U.y, "Over one year: " + U.y) : "", totalText = U ? tr("összes felhasználás: ", "total consumption: ") + twh(U.total) : "";
    var rightUsers = U ? U.users.concat(U.injected ? [{ k: "toStorage", v: U.injected, out: true }] : [], U.excess ? [{ k: "statdiff", v: U.excess, out: true }] : []) : [];
    function powerNotes() {
      var n = [tr("most: ", "now: ") + mwText + tr(" villamos teljesítmény", " electrical output")];
      if (U.month) n.push(monthLabel(U.month.t) + ": " + twh(U.month.v) + tr(" (fűtőművekkel)", " (with heat plants)"));
      return n;
    }
    function yearWide(g) {
      var BAND = 300, k = BAND / U.total, TOP = 62;
      var uh = rightUsers.map(function (u) { return Math.max(u.k === "power" ? 98 : 48, (u.v || 0) * k + 8); });
      var H2 = uh.reduce(function (a, b) { return a + b; }, 0);
      var src = U.sources.filter(function (s) { return s.v == null || s.v > 0; }), sh = src.map(function (s) { return Math.max(54, (s.v || 0) * k + 14); });
      var H1 = sh.reduce(function (a, b) { return a + b; }, 0), H0 = Math.max(H1, H2);
      T(g, 0, 20, "gh-lab", yearHead); T(g, 1196, 20, "gh-n", totalText, "end");
      T(g, 0, 46, "gh-sm gh-mu", tr("Honnan jön", "Where it comes from")); T(g, 880, 46, "gh-sm gh-mu", tr("Ki használja el", "Who uses it"));
      var hubX = 446, hubW = 26, hubTop = TOP + (H0 - BAND) / 2;
      var bands = el("g", null, g), nodes = el("g", null, g);
      var y = TOP + (H0 - H1) / 2, at = hubTop;
      src.forEach(function (s, i) {
        var cy = y + sh[i] / 2, t = s.v == null ? 0 : Math.max(1.5, s.v * k), row = el("g", { "class": "gh-row", "data-gas": s.k, "data-gap": s.v == null ? "1" : "0" }, nodes);
        el("title", null, row, gasName(s.k) + ": " + twh(s.v));
        gasMedal(row, s.k, 26, cy, 19, s.v == null);
        T(row, 54, cy - 3, "gh-n", gasName(s.k)); T(row, 54, cy + 19, "gh-v2", twh(s.v));
        if (t) { ribbon(bands, 232, cy, hubX, at + t / 2, t, gasColor(s.k)); at += t; }
        y += sh[i];
      });
      y = TOP + (H0 - H2) / 2; at = hubTop;
      rightUsers.forEach(function (u, i) {
        var cy = y + uh[i] / 2, gap = u.v == null, t = gap ? 0 : Math.max(1.5, u.v * k), row = el("g", { "class": "gh-row", "data-gas": u.k, "data-gap": gap ? "1" : "0" }, nodes);
        el("title", null, row, gasName(u.k) + ": " + (gap ? tr("nincs adat", "no data") : twh(u.v)));
        if (t) { ribbon(bands, hubX + hubW, at + t / 2, 872, cy, t, gasColor(u.k)); at += t; }
        var power = u.k === "power", ty = power ? cy - 26 : cy - 3;
        gasMedal(row, u.k, 900, cy, power ? 24 : 19, gap);
        T(row, 934, ty, "gh-n", gasName(u.k));
        T2(row, 934, ty + 23, "gh-v2", gap ? tr("nincs adat", "no data") : twh(u.v), gap || u.out ? "" : pct(u.v));
        if (power) powerNotes().forEach(function (line, j) { T(row, 934, ty + 45 + j * 19, "gh-sm gh-mu", line); });
        y += uh[i];
      });
      el("rect", { x: hubX, y: hubTop - 4, width: hubW, height: BAND + 8, rx: 8, "class": "gh-bus" }, g);
      T(g, hubX + hubW / 2, hubTop - 16, "gh-flab gh-n", tr("Hazai vezetékrendszer", "Domestic gas network"), "middle");
      return TOP + H0;
    }
    function yearNarrow(g, W) {
      T(g, 0, 18, "gh-lab", yearHead); T(g, 0, 42, "gh-sm", totalText);
      var y = 72;
      function bar(row, x, yy, len, color) { if (len > 0) ribbon(row, x, yy, x + len, yy, 9, color); }
      T(g, 0, y, "gh-sm gh-mu", tr("Honnan jön", "Where it comes from")); y += 14;
      U.sources.filter(function (s) { return s.v == null || s.v > 0; }).forEach(function (s) {
        var row = el("g", { "class": "gh-row", "data-gas": s.k, "data-gap": s.v == null ? "1" : "0" }, g);
        el("title", null, row, gasName(s.k) + ": " + twh(s.v));
        gasMedal(row, s.k, 15, y + 22, 14, s.v == null);
        T(row, 38, y + 17, "gh-n", gasName(s.k)); T(row, 38, y + 37, "gh-v", twh(s.v));
        bar(row, 38, y + 50, s.v ? Math.max(6, (W - 46) * Math.min(1, s.v / U.total)) : 0, gasColor(s.k));
        y += 64;
      });
      y += 18; T(g, 0, y, "gh-sm gh-mu", tr("Ki használja el", "Who uses it")); y += 14;
      var max = rightUsers.reduce(function (a, u) { return Math.max(a, u.v || 0); }, 0);
      rightUsers.forEach(function (u) {
        var gap = u.v == null, power = u.k === "power", row = el("g", { "class": "gh-row", "data-gas": u.k, "data-gap": gap ? "1" : "0" }, g);
        el("title", null, row, gasName(u.k) + ": " + (gap ? tr("nincs adat", "no data") : twh(u.v)));
        gasMedal(row, u.k, 15, y + 22, 14, gap);
        T(row, 38, y + 17, "gh-n", gasName(u.k));
        T2(row, 38, y + 37, "gh-v", gap ? tr("nincs adat", "no data") : twh(u.v), gap || u.out ? "" : pct(u.v));
        bar(row, 38, y + 50, gap || !max ? 0 : Math.max(6, (W - 46) * u.v / max), gasColor(u.k));
        if (power) { powerNotes().forEach(function (line, j) { T(row, 38, y + 72 + j * 18, "gh-sm gh-mu", line); }); y += 42; }
        y += 64;
      });
      return y;
    }
    var entsog = G && root.GF && root.GF.entsogRef && c.X && c.X.gas && c.X.gas.flows ? root.GF.entsogRef(c.X.gas.flows.retrieved_utc) : "";
    var src = [U ? "Eurostat (nrg_cb_gas, nrg_cb_gasm)" : "", "GIE AGSI+", entsog || "ENTSOG"].filter(Boolean).join(", ");
    return { ttl: ttl, sub: sub, rows: rows, chips: chips, src: src,
      key: U ? tr("Olvasás: a szalag vastagsága a gázmennyiséggel arányos (a nagyon kis tételek a láthatóság miatt vastagabbak). A fenti rész az Eurostat éves mérlege, a lenti a napi adat: két külön időszak. Az erőműveknél a gázfelhasználás az éves mérlegből, a villamos teljesítmény a mostani mérésből való. Az egyéb és az eltérés számított maradék. A mozgó pontok csak az irányt szemléltetik, nem mért sebességet. A tározó metszete sematikus; a gázréteg a közölt töltöttséget követi. A határpontoknál csak lezárt gáznap látszik.",
          "How to read: ribbon thickness is proportional to the amount of gas (very small items are drawn thicker to stay visible). The top part is Eurostat's annual balance, the bottom is daily data: two different periods. For power plants the gas use comes from the annual balance, the electrical output is the current measurement. Other and difference are calculated remainders. The moving dots only show direction, not a measured speed. The storage cross-section is schematic; the gas layer follows the reported fill level. Border points show closed gas days only.")
        : tr("Olvasás: a metszetben a gázréteg a magyar tárolók töltöttségét követi (a rajz sematikus). A cső vastagsága a napi áramlással nő (négyzetgyökkel). A gázerőművek mostani villamos teljesítménye látszik, a gázfelhasználásuk nincs mérve, ezért az utolsó kapcsolat nem mennyiségi. A szaggatott vékony vonal azt jelzi, hogy nincs adat.", "How to read: the gas layer in the cross-section follows the fill level of Hungarian storage (schematic drawing). Pipe width grows with the daily flow (as its square root). The current electrical output of gas-fired plants is shown, their gas consumption is not measured, so the last link is not quantitative. A thin dashed line means no data."),
      wide: function (g) {
        if (U) {
          var y = yearWide(g) + 26;
          el("line", { x1: 0, y1: y, x2: 1200, y2: y, "class": "gh-gridl" }, g);
          T(g, 0, y + 30, "gh-lab", tr("A legfrissebb nap", "The latest day"));
          return y + 8 + todayWide(el("g", { transform: "translate(0," + (y + 8) + ")" }, g));
        }
        var h = todayWide(g);
        gasPipe(g, 885, 300, 885, h + 40, 1); T(g, 861, h + 6, "gh-sm gh-mu", tr("tüzelőanyag", "fuel"), "end");
        medal(g, "gas", 885, h + 72, 30, gasMw == null); T(g, 931, h + 56, "gh-n", tr("Gázerőművek", "Gas-fired plants"));
        T2(g, 931, h + 88, "gh-v", gasMw == null ? tr("nincs adat", "no data") : fmt(gasMw, 0), gasMw == null ? "" : "MW"); T(g, 931, h + 110, "gh-sm gh-mu", tr("villamos teljesítmény most", "electrical output now"));
        return h + 120;
      },
      narrow: function (g, W) {
        if (U) {
          var y = yearNarrow(g, W) + 14;
          el("line", { x1: 0, y1: y, x2: W, y2: y, "class": "gh-gridl" }, g);
          T(g, 0, y + 28, "gh-lab", tr("A legfrissebb nap", "The latest day"));
          return y + 42 + todayNarrow(el("g", { transform: "translate(0," + (y + 42) + ")" }, g), W);
        }
        var h = todayNarrow(g, W);
        gasPipe(g, 30, h, 30, h + 36, 1);
        medal(g, "gas", 30, h + 60, 22, gasMw == null); T(g, 64, h + 54, "gh-n", tr("Gázerőművek", "Gas-fired plants")); T2(g, 64, h + 80, "gh-v", gasMw == null ? tr("nincs adat", "no data") : fmt(gasMw, 0), gasMw == null ? "" : "MW");
        return h + 96;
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
  var SPECS = { eromuvek: specPlants, rampak: specAnalysis, idojaras: specWeather, gaz: specGas, modszertan: specMethod };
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
    extraP = Promise.all([j("gas.json"), j("weather.json"), j("gazmerleg.json")]).then(function (r) {
      var g = r[0], w = r[1], b = r[2]; if (!demo) { if (g && g.demo) g = null; if (w && w.demo) w = null; if (b && b.demo) b = null; }
      return { gas: g, weather: w, gasBalance: b };
    });
    return extraP;
  }

  // ------------------------------------------------------------ mentés: az ábra önálló fájlként (kép vagy animált SVG)
  var XMLNS = "http://www.w3.org/2000/svg";
  var PAINT = ["fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-dasharray", "stroke-linecap", "stroke-linejoin", "opacity",
    "font-family", "font-size", "font-weight", "font-variant-numeric", "paint-order", "text-anchor", "display", "visibility", "stop-color", "stop-opacity"];
  var MOVE = ["animation-name", "animation-duration", "animation-timing-function", "animation-delay", "animation-iteration-count", "transform-box", "transform-origin"];
  // A fájlnak nincs stíluslapja: a számított stílus elemenként bekerül; animáltnál az animáció is, a hozzá tartozó kulcskockákkal.
  function inlineStyles(src, dst, animate, names) {
    var s = src.querySelectorAll("*"), d = dst.querySelectorAll("*"), i;
    for (i = 0; i < s.length; i++) {
      var cs = root.getComputedStyle(s[i]), st = "";
      PAINT.forEach(function (p) { var v = cs.getPropertyValue(p); if (v) st += p + ":" + v + ";"; });
      ["--seg", "--rise"].forEach(function (p) { var v = s[i].style.getPropertyValue(p); if (v) st += p + ":" + v + ";"; });
      if (animate && cs.animationName && cs.animationName !== "none") {
        MOVE.forEach(function (p) { st += p + ":" + cs.getPropertyValue(p) + ";"; });
        cs.animationName.split(",").forEach(function (n) { names[n.trim()] = 1; });
      }
      d[i].setAttribute("style", st);
    }
  }
  function keyframes(names) {
    var out = "";
    function walk(rules) { Array.prototype.forEach.call(rules || [], function (r) { if (r.name && r.cssText.indexOf("@keyframes") === 0) { if (names[r.name]) out += r.cssText; } else if (r.cssRules) walk(r.cssRules); }); }
    Array.prototype.forEach.call(document.styleSheets, function (sh) { try { walk(sh.cssRules); } catch (e) { /* idegen eredetű lap nincs */ } });
    return out;
  }
  function wrapText(s, n) {
    var out = [], line = "";
    String(s).split(" ").forEach(function (w) { if (line && (line + " " + w).length > n) { out.push(line); line = w; } else line = line ? line + " " + w : w; });
    if (line) out.push(line);
    return out;
  }
  // Mindig a széles elrendezés kerül a fájlba (mobilról mentve is), címmel, adatdátumokkal, forrással.
  H.exportSvg = function (id, fig, S, X, animate) {
    var spec = SPECS[id](context(S, X)), host = document.createElement("div");
    host.className = "gh-fig"; host.setAttribute("aria-hidden", "true");
    host.style.cssText = "position:absolute;left:-99999px;top:0;width:1200px";
    fig.appendChild(host);
    try {
      var svg = el("svg", { "class": "gh-svg" }, host), g = el("g", null, svg), h = Math.ceil(spec.wide(g));
      svg.setAttribute("viewBox", "0 0 1200 " + h); svg.style.width = "1200px";
      var body = svg.cloneNode(true), names = {};
      inlineStyles(svg, body, animate, names);
      var cs = root.getComputedStyle(fig), ink = root.getComputedStyle(fig.querySelector(".gh-ttl")).color, mute = root.getComputedStyle(fig.querySelector(".gh-sub")).color;
      var bg = cs.backgroundColor, font = cs.fontFamily, W = 1240;
      var doc = document.createElementNS(XMLNS, "svg"), y = 40;
      function line(text, size, color, weight) { el("text", { x: 20, y: y, style: "font-family:" + font + ";font-size:" + size + "px;font-weight:" + (weight || 400) + ";fill:" + color }, doc, text); y += Math.round(size * 1.5); }
      var back = el("rect", { x: 0, y: 0, width: W, height: 10, fill: bg }, doc);
      line(spec.ttl, 26, ink, 650);
      wrapText(spec.sub, 150).forEach(function (t) { line(t, 15, mute); });
      wrapText(spec.chips.map(function (c) { return c.t; }).join("  ·  "), 160).forEach(function (t) { line(t, 13, mute); });
      body.setAttribute("x", 20); body.setAttribute("y", y); body.setAttribute("width", 1200); body.setAttribute("height", h); body.removeAttribute("class");
      doc.appendChild(body); y += h + 26;
      var share = root.GFShare, src = spec.src || (share && share.source ? share.source(id, lang()) : "");
      wrapText(tr("Forrás: ", "Source: ") + src, 165).forEach(function (t) { line(t, 13, mute); });
      var who = share && share.config ? share.config.site + " · " + share.config.creator : "europhase.eu";
      line("EuroPhase · " + who + " · " + tr("mentve: ", "saved: ") + dayKey(Date.now()), 13, ink, 600);
      var H2 = y - 4;
      back.setAttribute("height", H2);
      doc.setAttribute("xmlns", XMLNS); doc.setAttribute("width", W); doc.setAttribute("height", H2); doc.setAttribute("viewBox", "0 0 " + W + " " + H2);
      var css = animate ? keyframes(names) : "";
      if (css) el("style", null, doc, css);
      return { svg: new XMLSerializer().serializeToString(doc), width: W, height: H2, animated: !!css };
    } finally { host.remove(); }
  };
  function download(blob, name) {
    var u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  function save(kind, id, fig, S, X, say) {
    var base = "europhase-" + id + "-" + dayKey(Date.now());
    try {
      var out = H.exportSvg(id, fig, S, X, kind === "svg");
      if (kind === "svg") {
        download(new Blob([out.svg], { type: "image/svg+xml" }), base + ".svg");
        say(out.animated ? tr("Az animált ábra letöltődött (SVG, böngészőben nyílik).", "Animated figure downloaded (SVG, opens in a browser).")
          : tr("Az ábra letöltődött. A mozgás ki van kapcsolva, ezért a fájl állókép.", "Figure downloaded. Motion is off, so the file is a still image."));
        return;
      }
      var im = new Image();
      im.onload = function () {
        var cv = document.createElement("canvas"); cv.width = out.width * 2; cv.height = out.height * 2;
        var c = cv.getContext("2d"); c.scale(2, 2); c.drawImage(im, 0, 0, out.width, out.height);
        try {
          cv.toBlob(function (b) { if (!b) return say(tr("A kép nem készült el; az SVG mentés működik.", "The image could not be created; saving as SVG works.")); download(b, base + ".png"); say(tr("A kép letöltődött (PNG).", "Image downloaded (PNG).")); });
        } catch (e) { say(tr("A kép nem készült el; az SVG mentés működik.", "The image could not be created; saving as SVG works.")); }
      };
      im.onerror = function () { say(tr("A kép nem készült el; az SVG mentés működik.", "The image could not be created; saving as SVG works.")); };
      im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(out.svg);
    } catch (e) { if (root.console) console.warn("[gfhero] mentés", e); say(tr("A mentés nem sikerült.", "Saving failed.")); }
  }

  H.mount = function (id, S, X) {
    var sec = document.getElementById(id), head0 = sec && sec.querySelector(".sec-head");
    if (!sec || !head0 || sec.querySelector(".gh")) return null;
    var slot = sec.querySelector("[data-hero-slot]");     // ahol az ábrának kijelölt helye van, oda kerül
    var fig = document.createElement("figure"); fig.className = "gh"; fig.id = "gh-" + id; fig.setAttribute("data-hero", id);
    var after = sec.querySelector(":scope > [data-hero-after]") || head0;
    // A Módszertan ábrája („Honnan tudjuk, mennyire biztos egy szám”) alapból összecsukott; a lenyitás gombja a címe.
    var fold = null, foldSum = null;
    if (id === "modszertan") {
      fold = document.createElement("details"); fold.className = "mod-fold gh-fold"; fold.id = "gh-fold-" + id;
      foldSum = document.createElement("summary"); fold.appendChild(foldSum); fold.appendChild(fig);
      after.insertAdjacentElement("afterend", fold);
    } else if (slot) slot.appendChild(fig);
    else after.insertAdjacentElement("afterend", fig);
    H.release(sec);
    var mode = null, io = null, ro = null;
    function render() {
      var spec = SPECS[id](context(S, X)), w = fig.clientWidth || (typeof window !== "undefined" ? window.innerWidth : 1200), narrow = w < 900, W = Math.max(300, Math.min(640, w - 36));
      fig.innerHTML = '<div class="gh-top"><div class="gh-hd"><p class="gh-ttl"></p><p class="gh-sub"></p></div><ul class="gh-chips"></ul></div><p class="gh-warn" hidden></p><div class="gh-fig"></div>' +
        '<p class="gh-key"></p><div class="gh-foot"><details class="gh-tab"><summary></summary><table class="gh-tbl"><tbody></tbody></table></details>' +
        '<div class="gh-save"><button type="button" data-k="png"></button><button type="button" data-k="svg"></button><span class="gh-save-msg" role="status"></span></div></div>';
      fig.querySelector(".gh-ttl").textContent = spec.ttl; if (foldSum) foldSum.textContent = spec.ttl; fig.querySelector(".gh-sub").textContent = spec.sub;
      fig.querySelector(".gh-chips").innerHTML = spec.chips.map(function (c) { return '<li class="gh-chip gh-c-' + c.k + '">' + esc(c.t) + "</li>"; }).join("");
      var host = fig.querySelector(".gh-fig"), svg = el("svg", { "class": "gh-svg" + (narrow ? " gh-narrow" : ""), role: "img", preserveAspectRatio: "xMidYMin meet" }, host);
      var ti = el("title", null, svg, spec.ttl), g = el("g", null, svg);
      var h = narrow ? spec.narrow(g, W) : spec.wide(g), vw = narrow ? W : 1200;
      svg.setAttribute("viewBox", "0 0 " + vw + " " + Math.ceil(h)); svg.setAttribute("aria-label", spec.ttl + ". " + spec.rows.slice(0, 10).map(function (r) { return r[0] + ": " + r[1]; }).join("; "));
      if (narrow) svg.style.maxWidth = vw + "px";
      fig.querySelector(".gh-key").textContent = spec.key; if (spec.warn) { var wn = fig.querySelector(".gh-warn"); wn.textContent = spec.warn; wn.hidden = false; }
      fig.querySelector(".gh-tab summary").textContent = tr("Adattábla és szöveges megfelelő", "Data table and text equivalent");
      fig.querySelector("tbody").innerHTML = spec.rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + "</th><td>" + esc(r[1]) + "</td></tr>"; }).join("");
      var note = fig.querySelector(".gh-save-msg");
      Array.prototype.forEach.call(fig.querySelectorAll(".gh-save button"), function (b) {
        var k = b.getAttribute("data-k");
        b.textContent = k === "png" ? tr("Mentés képként (PNG)", "Save as image (PNG)") : tr("Mentés animálva (SVG)", "Save animated (SVG)");
        b.onclick = function () { save(k, id, fig, S, X, function (msg) { note.textContent = msg; }); };
      });
      fig.setAttribute("aria-labelledby", ""); fig.removeAttribute("aria-labelledby");
      mode = narrow ? "n" + Math.round(W) : "w";
    }
    render();
    if (typeof IntersectionObserver !== "undefined") { io = new IntersectionObserver(function (es) { es.forEach(function (e) { fig.classList.toggle("gh-off", !e.isIntersecting); }); }); io.observe(fig); }
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(function () { var w = fig.clientWidth; if (!w) return; var m = w < 900 ? "n" + Math.round(Math.max(300, Math.min(640, w - 36))) : "w"; if (m !== mode) render(); });
      ro.observe(fig);
    }
    var again = function () { render(); };
    var onLang = function () { if (root.GF && root.GF.redraw) root.GF.redraw(fig, again); else again(); };
    document.addEventListener("gf-language", onLang);
    return { id: id, fig: fig, render: render, destroy: function () { document.removeEventListener("gf-language", onLang); if (io) io.disconnect(); if (ro) ro.disconnect(); fig.remove(); if (fold) fold.remove(); } };
  };

  // A lapépítő által lefoglalt hely (.gh-wait) felszabadítása: az ábra megérkezésekor vagy ha nem lesz ábra.
  H.release = function (scope) { Array.prototype.forEach.call(scope.querySelectorAll(".gh-wait"), function (n) { n.remove(); }); };
  H.mountAll = function () {
    var done = function (list) { H.release(document); return list; };
    if (!root.GFPlants3 || !root.GFPlants3.shared) return Promise.resolve([]).then(done);
    return root.GFPlants3.shared().then(function (S) {
      if (!S || !S.E) return [];
      return loadExtra(S.demo).then(function (X) { return H.IDS.map(function (id) { return H.mount(id, S, X); }).filter(Boolean); });
    }).catch(function (e) { if (root.console) console.error("[gfhero]", e); return []; }).then(done);
  };

  if (typeof document !== "undefined" && typeof module === "undefined") {
    var boot = function () { H.ready = H.mountAll(); };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  }
  if (typeof module !== "undefined" && module.exports) module.exports = H;
  root.GFHero = H;
})(typeof window !== "undefined" ? window : globalThis);

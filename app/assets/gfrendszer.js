/* GridFlow Analytics – Rendszerkép (GFRendszer): a magyar villamosenergia-rendszer egyetlen, műszaki folyamatábrája óránkénti visszajátszással.
   Termelés technológiánként → átviteli hálózat → fogyasztás; a határoknál import/export; day-ahead ár, frekvencia, tárolás.
   A szám mindig a GFSystem.model()-ből jön (tesztelt: fogyasztás, termelés, határok, frekvencia), az ár a GFDay.hourlyPrice()-ból.
   Szabályok: a hiányzó érték „nincs adat”, soha nem nulla; a valódi 0 MW „0 MW”; az előjel-konvenció változatlan
   (fizikai nettó áramlás: + import, − export); az áramlás vastagsága a MW négyzetgyökével nő (GFSystem.strokeWidth), a mozgás csak szemléltet.
   A mozgás statikus CSS-ben él (prefers-reduced-motion: no-preference alatt), ezért a GFMotion kapcsoló leállítja; a nyilak, az előjel és a felirat mozgás nélkül is megmondják az irányt.
   A tiszta részek (frames, snapshot, hourLabel, speedLevel, ageText, rows, statusChips) Node-ban tesztelhetők (tests/test_gfrendszer.js). */
(function (root) {
  "use strict";
  var R = {}, NS = "http://www.w3.org/2000/svg", TZ = "Europe/Budapest";
  var EN_TECH = { nuclear: "Nuclear", gas: "Natural gas", coal: "Coal and lignite", solar: "Solar", wind: "Wind", bio: "Biomass", hydro: "Hydro", other: "Other producers" };
  var EN_BORDER = { SK: "Slovakia", UA: "Ukraine", RO: "Romania", RS: "Serbia", HR: "Croatia", SI: "Slovenia", AT: "Austria" };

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
  function borderName(b) { return lang() === "en" ? EN_BORDER[b.code] || b.name : b.name; }

  // ------------------------------------------------------------ idő
  var DF = {};
  function dtf(key, opts) { var l = tr("hu-HU", "en-GB"), k = l + key; return DF[k] || (DF[k] = new Intl.DateTimeFormat(l, Object.assign({ timeZone: TZ }, opts))); }
  function hhmm(ms) { return dtf("hm", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(ms)); }
  function offsetOf(ms) { var p = dtf("off", { timeZoneName: "shortOffset", hour: "2-digit" }).formatToParts(new Date(ms)).filter(function (x) { return x.type === "timeZoneName"; })[0]; return p ? p.value : ""; }
  // Az óra felirata budapesti idő szerint: „11:00–12:00”. Az őszi óravisszaállításkor ugyanaz a falióra kétszer van, ezért ilyenkor a UTC-eltolás is kikerül.
  R.hourLabel = function (ts, ambiguous) {
    var t = Date.parse(ts); if (!isFinite(t)) return tr("nincs adat", "no data");
    return hhmm(t) + "–" + hhmm(t + 3600e3) + (ambiguous ? " (" + offsetOf(t) + ")" : "");
  };
  R.dateLabel = function (ts) {
    var t = Date.parse(ts); if (!isFinite(t)) return "";
    return dtf("date", { year: "numeric", month: "long", day: "numeric", weekday: "long" }).format(new Date(t));
  };
  function dayKey(ms) { return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms)); }
  R.dayKey = dayKey;
  // Melyik falióra-címke fordul elő kétszer a keretek között (az őszi 25 órás nap)? A kulcs: nap + hh:mm.
  R.ambiguousSet = function (E, idxs) {
    var seen = {}, dup = {};
    idxs.forEach(function (i) { var t = Date.parse(E.hourly_ts[i]), k = dayKey(t) + " " + hhmm(t); if (seen[k]) dup[k] = true; seen[k] = true; });
    return dup;
  };
  R.isAmbiguous = function (E, i, dup) { var t = Date.parse(E.hourly_ts[i]); return !!dup[dayKey(t) + " " + hhmm(t)]; };
  // Hány perce ért véget az óra? Negatív: az óra még nem telt le.
  R.ageMinutes = function (ts, nowMs) { var t = Date.parse(ts); return isFinite(t) && num(nowMs) ? Math.floor((nowMs - (t + 3600e3)) / 60000) : null; };
  R.ageText = function (min) {
    if (min == null) return tr("a kor nem állapítható meg", "age unknown");
    if (min < 0) return tr("az óra még folyamatban van", "this hour is still in progress");
    var h = Math.floor(min / 60), m = min % 60;
    return tr("az óra " + (h ? h + " ó " : "") + m + " perce ért véget", "the hour ended " + (h ? h + " h " : "") + m + " min ago");
  };

  // ------------------------------------------------------------ adat
  // A visszajátszható órák indexei (legfeljebb n, régebbitől az újabbig). Egy óra csak akkor szerepel, ha a fogyasztás és legalább 5 termelési csoport közölt.
  R.frames = function (E, nowMs, n) { return root.GFSystem ? root.GFSystem.replayIdxs(E, nowMs, n || 48) : []; };
  // Az óra átlagos day-ahead ára (HU); null, ha nincs teljes adat. A 0 valódi érték, nem hiány.
  R.priceAt = function (D, ts) {
    var G = root.GFDay; if (!G || !G.hourlyPrice) return null;
    var v = G.hourlyPrice(D, [ts])[0];
    return num(v) ? v : null;
  };
  // Egy óra teljes képe: a modell, az ár és az állapot. A legutóbbi órát a „Most” kezeli (élő frekvenciaérték), az archív órák órás átlagot kapnak.
  R.snapshot = function (o, idx) {
    var latest = root.GFSystem.pickIdx(o.E, o.nowMs);
    var m = root.GFSystem.model({ E: o.E, D: o.D, F: o.F, P: o.P, nowMs: o.nowMs, idx: idx === latest ? undefined : idx });
    if (!m) return null;
    return { m: m, price: R.priceAt(o.D, m.ts), latest: m.idx === latest, newer: m.idx > latest, age: R.ageMinutes(m.ts, o.nowMs), demo: !!o.demo };
  };
  // A mozgás sebességszintje a teljesítményből: 0 nincs mozgás (hiányzó vagy nulla), 1 lassú, 2 közepes, 3 gyors. Csak szemléltet; a mérték a vonalvastagság.
  R.speedLevel = function (mw) { return !num(mw) || mw <= 0 ? 0 : mw < 400 ? 1 : mw < 1500 ? 2 : 3; };

  // Az ellátás-sáv szeletei: 8 technológia, nettó import, nem közölt rész. Csak a pozitív, közölt rész kap szeletet; a hiányzó nem lesz nulla szelet.
  R.supplySegments = function (m) {
    var seg = m.gen.map(function (t) { return { k: t.key, v: num(t.mw) && t.mw > 0 ? t.mw : null }; });
    seg.push({ k: "imp", v: m.net != null && m.net > 0 ? m.net : null });
    seg.push({ k: "res", v: m.residual != null && m.residual > 0 ? m.residual : null });
    var sum = seg.reduce(function (a, p) { return a + (p.v || 0); }, 0);
    seg.forEach(function (p) { p.f = p.v != null && sum > 0 ? p.v / sum : 0; });
    return seg;
  };
  // Az ellátás összetevői (három sor a sáv alatt): csak pozitív részek, a hiányzó nem kerül bele.
  R.supplyParts = function (m) {
    var parts = [
      { k: "gen", v: m.genN ? m.genTotal : null },
      { k: "imp", v: m.net != null && m.net > 0 ? m.net : null },
      { k: "res", v: m.residual != null && m.residual > 0 ? m.residual : null }
    ];
    var sum = parts.reduce(function (a, p) { return a + (p.v || 0); }, 0);
    parts.forEach(function (p) { p.f = p.v != null && sum > 0 ? p.v / sum : 0; });
    return parts;
  };

  // Szöveges megfelelő az ábrához (adattábla és képernyőolvasó): ugyanazok az értékek, mint a rajzon.
  R.rows = function (v) {
    var m = v.m, r = [];
    m.gen.forEach(function (t) {
      r.push([techName(t), t.mw == null ? tr("nincs adat", "no data") : fmt(t.mw, 0) + " MW" + (t.share != null ? " (" + fmt(t.share, 0) + " %)" : "")]);
    });
    r.push([tr("Közölt termelés összesen", "Total reported generation"), m.genN ? (m.genComplete ? "" : tr("legalább ", "at least ")) + fmt(m.genTotal, 0) + " MW" : tr("nincs adat", "no data")]);
    r.push([tr("Fogyasztás", "Consumption"), fmt(m.load, 0) + " MW" + (m.loadForecast != null ? " (" + tr("day-ahead előrejelzés ", "day-ahead forecast ") + fmt(m.loadForecast, 0) + " MW)" : "")]);
    m.borders.forEach(function (b) {
      r.push([borderName(b) + ", " + tr("fizikai nettó áramlás", "physical net flow"), b.net == null ? tr("nincs adat", "no data") : sgn(b.net, 0) + " MW (" + (b.net > 0 ? tr("import", "import") : b.net < 0 ? tr("export", "export") : tr("nincs áramlás", "no flow")) + ")"]);
    });
    r.push([tr("Nettó határáramlás (+ import, − export)", "Net cross-border flow (+ import, − export)"), m.net == null ? tr("nincs adat", "no data") : sgn(m.net, 0) + " MW" + (m.netComplete ? "" : " " + tr("(nem minden határ közölt)", "(not all borders reported)"))]);
    r.push([tr("Nem közölt rész (számított)", "Unreported remainder (calculated)"), m.residual == null ? tr("nincs adat", "no data") : sgn(m.residual, 0) + " MW"]);
    r.push([tr("Day-ahead ár (HU, az óra átlaga)", "Day-ahead price (HU, hourly average)"), v.price == null ? tr("nincs adat", "no data") : fmt(v.price, 2) + " €/MWh" + (v.price < 0 ? " (" + tr("negatív ár", "negative price") + ")" : "")]);
    r.push([tr("Hálózati frekvencia", "Grid frequency"), m.freq ? fmt(m.freq.hz, 3) + " Hz" + (m.freq.hourly ? " (" + tr("órás átlag", "hourly mean") + ")" : "") : tr("nincs adat", "no data")]);
    r.push([tr("Tárolás (névleges)", "Storage (rated)"), m.storage ? m.storage.n + " " + tr("akkumulátoros tároló, ", "battery sites, ") + fmt(m.storage.mw, 0) + " MW (" + tr("a töltés és kisütés nem mért", "charge and discharge are not measured") + ")" : tr("nincs adat", "no data")]);
    return r;
  };

  // Állapotjelzők: demo, frissesség, adathiány. Mindegyik szöveg is, nem csak szín.
  R.statusChips = function (v) {
    var m = v.m, c = [];
    if (v.demo) c.push({ k: "demo", t: tr("DEMO – szintetikus adat, nem valós mérés", "DEMO – synthetic data, not a real measurement") });
    if (v.latest) c.push({ k: v.age != null && (v.age > 210 || v.age < 0) ? "lag" : "ok", t: tr("Legutóbbi teljes óra", "Latest complete hour") + ": " + R.ageText(v.age) });
    else if (v.newer) c.push({ k: "gap", t: tr("Újabb, még hiányos óra: a közlés folyamatban lehet", "Newer, still incomplete hour: reporting may be in progress") });
    else c.push({ k: "arch", t: tr("Archív óra (visszajátszás), nem a legfrissebb", "Archive hour (replay), not the latest") });
    c.push({ k: m.genComplete && m.netComplete ? "ok" : "gap", t: tr("Közölt adat", "Reported data") + ": " + m.genN + "/8 " + tr("termelési csoport", "generation groups") + ", " + m.netKnown + "/7 " + tr("határ", "borders") });
    var miss = m.borders.filter(function (b) { return b.net == null; }).map(borderName);
    if (miss.length) c.push({ k: "gap", t: tr("Hiányzó határadat: ", "Missing border data: ") + miss.join(", ") + " (" + tr("hiányzó ≠ nulla", "missing ≠ zero") + ")" });
    return c;
  };

  // ------------------------------------------------------------ rajzolás (DOM)
  function el(tag, attrs, parent, txt) {
    var e = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (txt != null) e.textContent = txt;
    if (parent) parent.appendChild(e);
    return e;
  }
  function T(p, x, y, cls, s, anchor) { return el("text", { x: x, y: y, "class": "rz-t " + (cls || ""), "text-anchor": anchor || null }, p, s); }
  // nagy szám + egység egy <text>-ben; a visszaadott tspanok frissíthetők
  function BigNum(p, x, y, bigCls, unit, anchor) {
    var t = el("text", { x: x, y: y, "class": "rz-t", "text-anchor": anchor || null }, p);
    var a = el("tspan", { "class": bigCls }, t, "–"), b = el("tspan", { "class": "rz-un", dx: 6 }, t, unit);
    return { v: a, u: b, t: t };
  }
  function box(p, x, y, w, h, o) { o = o || {}; return el("rect", { x: x, y: y, width: w, height: h, rx: o.rx == null ? 10 : o.rx, "class": "rz-box" + (o.dashed ? " rz-dash" : "") + (o.cls ? " " + o.cls : "") }, p); }

  // áramlás-cső: alap + mozgó szaggatás + nyílhegy; három állapot: on (mért érték > 0), zero (mért 0), gap (nincs adat)
  function pipe(p, d, head, color, dExp) {
    var g = el("g", { "class": "rz-pipe", "data-s": "gap", "data-v": "0" }, p);
    var base = el("path", { d: d, "class": "rz-pb" }, g), run = el("path", { d: d, "class": "rz-pr" }, g);
    var hd = head ? el("polygon", { "class": "rz-ph" }, g) : null;
    return { g: g, set: function (mw, dir) {
      var path = dExp && dir === "exp" ? dExp : d;
      if (base.getAttribute("d") !== path) { base.setAttribute("d", path); run.setAttribute("d", path); }
      var w = root.GFSystem.strokeWidth(mw), st = !num(mw) ? "gap" : w > 0 ? "on" : "zero";
      g.setAttribute("data-s", st); g.setAttribute("data-v", String(R.speedLevel(mw)));
      base.style.strokeWidth = st === "on" ? w.toFixed(1) + "px" : ""; base.style.stroke = st === "on" ? color(dir) : "";
      run.style.strokeWidth = st === "on" ? Math.max(1.6, w * 0.55).toFixed(1) + "px" : ""; run.style.stroke = st === "on" ? color(dir) : "";
      if (hd) {
        if (st !== "on") { hd.setAttribute("points", ""); return; }
        var h = head(dir), s = Math.max(7, w * 0.9 + 5), x = h.x, y = h.y, pts;
        if (h.dir === "r") pts = [[x, y], [x - s, y - s * 0.6], [x - s, y + s * 0.6]];
        else if (h.dir === "l") pts = [[x, y], [x + s, y - s * 0.6], [x + s, y + s * 0.6]];
        else if (h.dir === "u") pts = [[x, y], [x - s * 0.6, y + s], [x + s * 0.6, y + s]];
        else pts = [[x, y], [x - s * 0.6, y - s], [x + s * 0.6, y - s]];
        hd.setAttribute("points", pts.map(function (q) { return q[0].toFixed(1) + "," + q[1].toFixed(1); }).join(" "));
        hd.style.fill = color(dir);
      }
    } };
  }
  function shapeIcon(p, key, x, y, r) {
    var d = root.GFPlants && root.GFPlants.shape ? root.GFPlants.shape(key, r) : null;
    if (d) return el("path", { d: d, transform: "translate(" + x + "," + y + ")", "class": "rz-ic", style: "fill:var(--s-" + key + ")" }, p);
    return el("circle", { cx: x, cy: y, r: r, "class": "rz-ic", style: "fill:var(--s-" + key + ")" }, p);
  }
  var IMP = function () { return "var(--rz-imp)"; }, EXP = function () { return "var(--rz-exp)"; };
  function dirColor(d) { return d === "exp" ? EXP() : IMP(); }

  // Az ábra: Wn = null → széles elrendezés (1200×660); szám → keskeny elrendezés, Wn px széles (1:1 betűméret).
  function draw(host, Wn) {
    host.textContent = "";
    var U = [], narrow = Wn != null;
    var W = narrow ? Wn : 1200, svg = el("svg", { "class": "rz-svg" + (narrow ? " rz-narrow" : ""), role: "img", preserveAspectRatio: "xMidYMin meet" }, host);
    var title = el("title", null, svg), desc = el("desc", null, svg);
    var g = el("g", null, svg), H;
    var tech = [], bord = [];

    if (!narrow) {
      H = 660;
      // --- termelés
      T(g, 0, 26, "rz-lab", tr("Termelés", "Generation"));
      var gt = BigNum(g, 0, 72, "rz-big", "MW"); var gnote = T(g, 330, 72, "rz-sm rz-mu", "", "end");
      var busX = 470, busW = 22, y0 = 98, step = 52, rowH = 44;
      for (var i = 0; i < 8; i++) {
        (function (i) {
          var y = y0 + i * step, cy = y + rowH / 2, row = el("g", { "class": "rz-row" }, g), tt = el("title", null, row);
          box(row, 0, y, 330, rowH, { rx: 8 });
          var ic = null, nm = T(row, 48, cy + 6, "rz-n", ""), vv = T(row, 288, cy + 8, "rz-v", "", "end"), un = T(row, 324, cy + 8, "rz-sm rz-mu", "MW", "end");
          var pp = pipe(g, "M330," + cy + " H" + (busX - 8), function () { return { x: busX, y: cy, dir: "r" }; }, function () { return "var(--s-" + tech[i].key + ")"; });
          tech.push({ key: ["nuclear", "gas", "coal", "solar", "wind", "bio", "hydro", "other"][i], row: row, tt: tt, nm: nm, vv: vv, un: un, pp: pp, ic: null, cy: cy });
          tech[i].ic = shapeIcon(row, tech[i].key, 24, cy, 9);
        })(i);
      }
      el("rect", { x: busX, y: 88, width: busW, height: 8 * step + 6, rx: 11, "class": "rz-bus" }, g);
      T(g, busX + busW / 2, 70, "rz-lab", tr("Átviteli hálózat", "Transmission grid"), "middle");
      // --- fogyasztás
      T(g, 720, 26, "rz-lab", tr("Fogyasztás", "Consumption"));
      var lt = BigNum(g, 720, 72, "rz-big", "MW"); var lnote = T(g, 1200, 72, "rz-sm rz-mu", "", "end");
      var cons = { x: 720, y: 98, w: 480, h: 176 };
      box(g, cons.x, cons.y, cons.w, cons.h);
      var cp = pipe(g, "M" + (busX + busW + 6) + "," + (cons.y + cons.h / 2) + " H" + (cons.x - 8), function () { return { x: cons.x, y: cons.y + cons.h / 2, dir: "r" }; }, function () { return "var(--ink2)"; });
      T(g, (busX + busW + cons.x) / 2, cons.y + cons.h / 2 - 34, "rz-sm rz-mu", tr("elosztóhálózat", "distribution grid"), "middle");
      // alállomás: transzformátor-jelkép a nagyfeszültségű átviteli és az elosztóhálózat között (csak jelkép: mért adat nincs mögötte)
      var tcx = (busX + busW + cons.x) / 2, tcy = cons.y + cons.h / 2;
      el("circle", { cx: tcx - 8, cy: tcy, r: 14, "class": "rz-tr" }, g); el("circle", { cx: tcx + 8, cy: tcy, r: 14, "class": "rz-tr" }, g);
      T(g, tcx, tcy + 38, "rz-sm rz-mu", tr("alállomás", "substation"), "middle");
      T(g, tcx, tcy + 58, "rz-sm rz-mu", tr("120 kV és alatta", "120 kV and below"), "middle"); T(g, tcx, tcy + 76, "rz-sm rz-mu", tr("mérés nem közölt", "not measured"), "middle");
      T(g, cons.x + 20, cons.y + 30, "rz-sm rz-mu", tr("Az ellátás összetevői", "What supplies the load"));
      var bars = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function () { return el("rect", { y: cons.y + 42, height: 18, rx: 3, "class": "rz-seg" }, g); });
      var sl = ["gen", "imp", "res"].map(function (k, j) {
        var yy = cons.y + 96 + j * 26;
        return { l: T(g, cons.x + 20, yy, "rz-n", ""), v: T(g, cons.x + cons.w - 20, yy, "rz-v2", "", "end"), sw: el("rect", { x: cons.x + 20, y: yy + 8, width: 0, height: 0 }, g) };
      });
      // --- ár és frekvencia
      var pc = { x: 720, y: 300, w: 232, h: 132 }, fc = { x: 968, y: 300, w: 232, h: 132 };
      box(g, pc.x, pc.y, pc.w, pc.h); box(g, fc.x, fc.y, fc.w, fc.h);
      T(g, pc.x + 18, pc.y + 28, "rz-sm rz-mu", tr("Day-ahead ár (HU)", "Day-ahead price (HU)"));
      var pn = BigNum(g, pc.x + 18, pc.y + 76, "rz-big2", "€/MWh"); var ptag = T(g, pc.x + 18, pc.y + 108, "rz-sm", "");
      T(g, fc.x + 18, fc.y + 28, "rz-sm rz-mu", tr("Hálózati frekvencia", "Grid frequency"));
      var fn = BigNum(g, fc.x + 18, fc.y + 76, "rz-big2", "Hz"); var gauge = freqGauge(g, fc.x + 18, fc.y + 100, fc.w - 36);
      // --- tárolás
      var sto = { x: 720, y: 448, w: 480, h: 66 };
      box(g, sto.x, sto.y, sto.w, sto.h, { dashed: true });
      T(g, sto.x + 18, sto.y + 28, "rz-lab", tr("Tárolás", "Storage"));
      var stv = T(g, sto.x + 18, sto.y + 52, "rz-sm", ""), stv2 = null;
      // --- határok
      var laneY = 566;
      T(g, 0, laneY - 34, "rz-lab", tr("Határkeresztező kapcsolatok", "Cross-border links"));
      T(g, 1200, laneY - 34, "rz-sm rz-mu", tr("fizikai áramlás: + import (▲ be), − export (▼ ki)", "physical flow: + import (▲ in), − export (▼ out)"), "end");
      el("line", { x1: 24, x2: 1176, y1: laneY, y2: laneY, "class": "rz-lane" }, g);
      var busBotY = 88 + 8 * step + 6, netp = pipe(g, "M" + (busX + busW / 2) + "," + (laneY - 2) + " V" + busBotY, function (d) { return d === "exp" ? { x: busX + busW / 2, y: laneY, dir: "d" } : { x: busX + busW / 2, y: busBotY, dir: "u" }; }, dirColor, "M" + (busX + busW / 2) + "," + busBotY + " V" + (laneY - 2));
      var netT = T(g, busX + busW / 2 + 22, laneY - 12, "rz-n", "");
      for (var j = 0; j < 7; j++) {
        (function (j) {
          var x = 24 + j * 167, nodeY = 596, mx = x + 75, row = el("g", { "class": "rz-bn" }, g), tt = el("title", null, row);
          box(row, x, nodeY, 150, 56, { rx: 8 });
          var nm = T(row, mx, nodeY + 21, "rz-sm", "", "middle"), vv = T(row, mx, nodeY + 46, "rz-v2", "", "middle");
          var pp = pipe(g, "M" + mx + "," + nodeY + " V" + (laneY + 2), function (d) { return d === "exp" ? { x: mx, y: nodeY, dir: "d" } : { x: mx, y: laneY, dir: "u" }; }, dirColor, "M" + mx + "," + (laneY + 2) + " V" + nodeY);
          bord.push({ row: row, tt: tt, nm: nm, vv: vv, pp: pp });
        })(j);
      }
    } else {
      // keskeny, álló elrendezés: a betűméret 1:1 px
      var pad = 12, busXn = W - 30, rowsY = 112, stepN = 40, yy;
      T(g, pad, 22, "rz-lab", tr("Termelés", "Generation"));
      var gtn = BigNum(g, pad, 64, "rz-big", "MW"); var gnoten = T(g, W - pad, 64, "rz-sm rz-mu", "", "end");
      for (var a = 0; a < 8; a++) {
        (function (a) {
          var cy = rowsY + a * stepN + 14, row = el("g", { "class": "rz-row" }, g), tt = el("title", null, row);
          var ic = shapeIcon(row, ["nuclear", "gas", "coal", "solar", "wind", "bio", "hydro", "other"][a], pad + 9, cy, 8);
          var ps = W < 340 ? W - 70 : W - 92;
          var nm = T(row, pad + 28, cy + 5, "rz-n", ""), vv = T(row, ps - 40, cy + 6, "rz-v", "", "end"), un = T(row, ps - 34, cy + 6, "rz-sm rz-mu", "MW");
          var pp = pipe(g, "M" + ps + "," + cy + " H" + (busXn - 4), function () { return { x: busXn + 2, y: cy, dir: "r" }; }, function () { return "var(--s-" + tech[a].key + ")"; });
          tech.push({ key: ["nuclear", "gas", "coal", "solar", "wind", "bio", "hydro", "other"][a], row: row, tt: tt, nm: nm, vv: vv, un: un, pp: pp, ic: ic, cy: cy });
        })(a);
      }
      var busTop = rowsY - 4, busBot = rowsY + 8 * stepN - 4;
      el("rect", { x: busXn, y: busTop, width: 18, height: busBot - busTop, rx: 9, "class": "rz-bus" }, g);
      T(g, busXn + 9, busTop - 8, "rz-sm rz-mu", tr("átviteli hálózat", "transmission grid"), "end");
      var consY = busBot + 66; yy = consY;
      var cpn = pipe(g, "M" + (busXn + 9) + "," + busBot + " V" + (consY - 6), function () { return { x: busXn + 9, y: consY - 2, dir: "d" }; }, function () { return "var(--ink2)"; });
      var tyc = busBot + 33;
      el("circle", { cx: busXn + 9, cy: tyc - 6, r: 10, "class": "rz-tr" }, g); el("circle", { cx: busXn + 9, cy: tyc + 6, r: 10, "class": "rz-tr" }, g);
      T(g, busXn - 8, tyc + 5, "rz-sm rz-mu", tr("alállomás, 120 kV és alatta", "substation, 120 kV and below"), "end");
      T(g, pad, consY + 22, "rz-lab", tr("Fogyasztás", "Consumption"));
      var ltn = BigNum(g, pad, consY + 64, "rz-big", "MW"); var lnoten = T(g, pad, consY + 86, "rz-sm rz-mu", "");
      var barY = consY + 104;
      var barsN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function () { return el("rect", { y: barY, height: 16, rx: 3, "class": "rz-seg" }, g); });
      var slN = ["gen", "imp", "res"].map(function (k, j) { var y2 = barY + 38 + j * 24; return { l: T(g, pad, y2, "rz-sm", ""), v: T(g, W - pad, y2, "rz-v2", "", "end"), sw: null }; });
      var cardY = barY + 38 + 3 * 24 + 14, cw = (W - pad * 2 - 10) / 2;
      box(g, pad, cardY, cw, 104); box(g, pad + cw + 10, cardY, cw, 104);
      T(g, pad + 12, cardY + 24, "rz-sm rz-mu", tr("Day-ahead ár", "Day-ahead price"));
      var pnn = BigNum(g, pad + 12, cardY + 64, "rz-big2", "€/MWh"); var ptagn = T(g, pad + 12, cardY + 90, "rz-sm", "");
      T(g, pad + cw + 22, cardY + 24, "rz-sm rz-mu", tr("Frekvencia", "Frequency"));
      var fnn = BigNum(g, pad + cw + 22, cardY + 64, "rz-big2", "Hz"); var gaugeN = freqGauge(g, pad + cw + 22, cardY + 80, cw - 24);
      var stoY = cardY + 104 + 12;
      box(g, pad, stoY, W - 2 * pad, 82, { dashed: true });
      T(g, pad + 12, stoY + 22, "rz-lab", tr("Tárolás", "Storage"));
      var stvn = T(g, pad + 12, stoY + 44, "rz-sm", ""), stv2n = T(g, pad + 12, stoY + 64, "rz-sm rz-mu", "");
      var bY = stoY + 82 + 40;
      T(g, pad, bY - 14, "rz-lab", tr("Határkeresztező kapcsolatok", "Cross-border links"));
      T(g, pad, bY + 6, "rz-sm rz-mu", tr("+ import (▲ be), − export (▼ ki)", "+ import (▲ in), − export (▼ out)"));
      var netTn = T(g, pad, bY + 30, "rz-n", "");
      for (var b = 0; b < 7; b++) {
        (function (b) {
          var y = bY + 44 + b * 34, row = el("g", { "class": "rz-bn" }, g), tt = el("title", null, row);
          box(row, pad, y, W - 2 * pad, 28, { rx: 6 });
          var nm = T(row, pad + 12, y + 19, "rz-n", ""), vv = T(row, W - pad - 10, y + 19, "rz-v2", "", "end");
          var bar = el("rect", { x: pad + 118, y: y + 11, height: 6, rx: 3, width: 0, "class": "rz-bbar" }, row);
          bord.push({ row: row, tt: tt, nm: nm, vv: vv, bar: bar, pp: null });
        })(b);
      }
      H = bY + 44 + 7 * 34 + 8;
      var netp2 = { set: function () {} };
      // a szélességi kötések a közös frissítőben
      gt = gtn; gnote = gnoten; lt = ltn; lnote = lnoten; cp = cpn; bars = barsN; sl = slN;
      pn = pnn; ptag = ptagn; fn = fnn; gauge = gaugeN; stv = stvn; stv2 = stv2n; netT = netTn; netp = netp2;
      cons = { x: pad, w: W - 2 * pad };
    }
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W); svg.setAttribute("height", H);

    // ---- frissítő: a számok és a csövek az aktuális órára
    function setBig(bn, s) { bn.v.textContent = s; }
    function update(v) {
      var m = v.m, hl = R.hourLabel(m.ts, v.amb);
      // termelés
      tech.forEach(function (t, i) {
        var g0 = m.gen[i], has = num(g0.mw);
        t.nm.textContent = techName(g0);
        t.vv.textContent = has ? fmt(g0.mw, 0) : tr("nincs adat", "no data");
        t.vv.setAttribute("class", "rz-t " + (has ? "rz-v" : "rz-sm rz-mu"));
        t.un.style.display = has ? "" : "none";
        t.row.setAttribute("data-gap", has ? "0" : "1");
        t.pp.set(has ? g0.mw : null);
        t.tt.textContent = techName(g0) + ": " + (has ? fmt(g0.mw, 0) + " MW" + (g0.share != null ? ", " + tr("a közölt termelés ", "") + fmt(g0.share, 0) + " %" + tr("-a", " of reported generation") : "") : tr("nincs adat (nem nulla)", "no data (not zero)"));
      });
      setBig(gt, m.genN ? (m.genComplete ? "" : "≥ ") + fmt(m.genTotal, 0) : tr("nincs adat", "no data"));
      gt.u.style.display = m.genN ? "" : "none";
      gnote.textContent = m.genN + "/8 " + tr("csoport közölt", "groups reported");
      // fogyasztás
      setBig(lt, fmt(m.load, 0));
      lnote.textContent = m.loadForecast != null ? tr("előrejelzéshez képest ", "vs forecast ") + sgn(m.load - m.loadForecast, 0) + " MW" : tr("előrejelzés: nincs adat", "forecast: no data");
      cp.set(m.load);
      // ellátás-sáv
      var segs = R.supplySegments(m), x = narrow ? 12 : cons.x + 20, wTot = narrow ? cons.w : cons.w - 40, acc = 0;
      var labels = [tr("Közölt termelés", "Reported generation"), m.net == null || m.net === 0 ? tr("Nettó határáramlás", "Net cross-border flow") : m.net > 0 ? tr("Nettó import", "Net import") : tr("Nettó export", "Net export"), tr("Nem közölt rész (számított)", "Unreported remainder (calculated)")];
      segs.forEach(function (p, j) {
        var w = Math.max(0, wTot * p.f - (p.f > 0 ? 2 : 0));
        bars[j].setAttribute("x", (x + acc).toFixed(1)); bars[j].setAttribute("width", w.toFixed(1));
        bars[j].setAttribute("class", "rz-seg" + (p.k === "imp" ? " rz-sg-imp" : p.k === "res" ? " rz-sg-res" : "") + (p.v == null ? " rz-hide" : ""));
        bars[j].style.fill = p.k === "imp" || p.k === "res" ? "" : "var(--s-" + p.k + ")";
        acc += wTot * p.f;
      });
      var vals = [m.genN ? (m.genComplete ? "" : "≥ ") + fmt(m.genTotal, 0) + " MW" : tr("nincs adat", "no data"),
        m.net == null ? tr("nincs adat", "no data") : sgn(m.net, 0) + " MW",
        m.residual == null ? tr("nincs adat", "no data") : sgn(m.residual, 0) + " MW"];
      sl.forEach(function (s, j) { s.l.textContent = labels[j]; s.v.textContent = vals[j]; });
      // ár
      var pr = v.price;
      setBig(pn, pr == null ? tr("nincs adat", "no data") : fmt(pr, 2)); pn.u.style.display = pr == null ? "none" : "";
      ptag.textContent = pr == null ? tr("nincs teljes közölt ár erre az órára", "no complete published price for this hour") : pr < 0 ? "▼ " + tr("negatív ár", "negative price") : pr === 0 ? tr("nulla ár", "zero price") : tr("az óra átlagára", "hourly average");
      ptag.setAttribute("class", "rz-t rz-sm" + (pr != null && pr < 0 ? " rz-neg" : ""));
      // frekvencia
      setBig(fn, m.freq ? fmt(m.freq.hz, 3) : tr("nincs adat", "no data")); fn.u.style.display = m.freq ? "" : "none";
      gauge.set(m.freq ? m.freq.hz : null);
      // tárolás
      var s1 = m.storage ? fmt(m.storage.mw, 0) + " MW " + tr("névleges", "rated") + " · " + m.storage.n + " " + tr("akkumulátoros tároló", "battery sites") : tr("nincs adat", "no data"), s2 = m.storage ? tr("a töltés és kisütés nem mért", "charge and discharge are not measured") : "";
      if (stv2) { stv.textContent = s1; stv2.textContent = s2; } else stv.textContent = s1 + (m.storage ? " · " + tr("töltés nem mért", "charging not measured") : "");
      // határok
      var imp0 = m.net != null && m.net > 0;
      netT.textContent = m.net == null ? tr("Nettó: nincs adat", "Net: no data") : (m.net > 0 ? tr("Nettó import ", "Net import ") : m.net < 0 ? tr("Nettó export ", "Net export ") : tr("Nettó ", "Net ")) + sgn(m.net, 0) + " MW" + (m.netComplete ? "" : " · " + m.netKnown + "/7 " + tr("határ", "borders"));
      netp.set(m.net == null ? null : Math.abs(m.net), m.net != null && m.net < 0 ? "exp" : "imp");
      var maxAbs = Math.max.apply(null, m.borders.map(function (b) { return b.net == null ? 0 : Math.abs(b.net); }).concat([1]));
      bord.forEach(function (n, i) {
        var b = m.borders[i], has = b.net != null, dir = has && b.net < 0 ? "exp" : "imp";
        n.nm.textContent = borderName(b);
        n.vv.textContent = has ? sgn(b.net, 0) + " MW " + (b.net > 0 ? "▲" : b.net < 0 ? "▼" : "") : tr("nincs adat", "no data");
        n.vv.setAttribute("class", "rz-t " + (has ? "rz-v2" : "rz-sm rz-mu"));
        n.row.setAttribute("data-gap", has ? "0" : "1"); n.row.setAttribute("data-dir", has ? (b.net > 0 ? "imp" : b.net < 0 ? "exp" : "zero") : "gap");
        if (n.pp) n.pp.set(has ? Math.abs(b.net) : null, dir);
        if (n.bar) { var bmax = Math.max(20, W - 12 - 10 - 96 - 130 - 6); n.bar.setAttribute("width", has && Math.abs(b.net) >= 1 ? (4 + (bmax - 4) * Math.min(1, Math.sqrt(Math.abs(b.net) / 2000))).toFixed(1) : 0); n.bar.style.fill = dirColor(dir); }
        n.tt.textContent = borderName(b) + ": " + (has ? sgn(b.net, 0) + " MW, " + (b.net > 0 ? tr("import (be Magyarországra)", "import (into Hungary)") : b.net < 0 ? tr("export (ki Magyarországról)", "export (out of Hungary)") : tr("nincs áramlás", "no flow")) : tr("nincs adat (nem nulla)", "no data (not zero)"));
      });
      // szöveges alternatíva
      title.textContent = tr("Rendszerkép, ", "System picture, ") + hl;
      desc.textContent = tr("Termelés ", "Generation ") + (m.genN ? (m.genComplete ? "" : tr("legalább ", "at least ")) + fmt(m.genTotal, 0) + " MW" : tr("nincs adat", "no data")) + tr(", fogyasztás ", ", consumption ") + fmt(m.load, 0) + " MW" +
        (m.net != null ? tr(", nettó határáramlás ", ", net cross-border flow ") + sgn(m.net, 0) + " MW (" + (m.net >= 0 ? "import" : "export") + ")" : tr(", nettó határáramlás: nincs adat", ", net cross-border flow: no data")) +
        (pr != null ? tr(", day-ahead ár ", ", day-ahead price ") + fmt(pr, 2) + " €/MWh" : tr(", day-ahead ár: nincs adat", ", day-ahead price: no data")) + tr(". Részletek az adattáblában.", ". Details in the data table.");
      svg.setAttribute("aria-labelledby", "");
      svg.removeAttribute("aria-labelledby");
      svg.setAttribute("aria-label", title.textContent + ". " + desc.textContent);
    }
    return { update: update, svg: svg };
  }

  function freqGauge(p, x, y, w) {
    var lo = 49.8, hi = 50.2, X = function (v) { return x + w * Math.max(0, Math.min(1, (v - lo) / (hi - lo))); };
    el("rect", { x: x, y: y, width: w, height: 8, rx: 4, "class": "rz-gtrack" }, p);
    el("rect", { x: X(49.95), y: y, width: X(50.05) - X(49.95), height: 8, "class": "rz-gband" }, p);
    el("line", { x1: X(50), x2: X(50), y1: y - 3, y2: y + 11, "class": "rz-gmid" }, p);
    var dot = el("circle", { cy: y + 4, r: 6, "class": "rz-gdot", cx: X(50) }, p);
    return { set: function (hz) { if (hz == null) { dot.setAttribute("class", "rz-gdot rz-hide"); } else { dot.setAttribute("class", "rz-gdot"); dot.setAttribute("cx", X(hz).toFixed(1)); } } };
  }

  // ------------------------------------------------------------ szakasz
  // host: üres elem; S: GFPlants3.shared() eredménye {E, D, F, P, nowMs, demo}
  R.mount = function (host, S, opts) {
    if (host.__rzOff) host.__rzOff();
    var E = S.E, idxs = R.frames(E, S.nowMs, 48);
    var base = { E: S.E, D: S.D, F: S.F, P: S.P, nowMs: S.nowMs, demo: S.demo };
    if (!idxs.length || !root.GFSystem) {
      host.innerHTML = '<h2 id="rzTitle">' + esc(tr("Rendszerkép", "System picture")) + '</h2><p class="nodata">' + esc(tr("A rendszerkép most nem készíthető el: nincs elég közölt fogyasztási és termelési adat.", "The system picture cannot be drawn now: there is not enough reported consumption and generation data.")) + "</p>";
      return null;
    }
    var pk = root.GFSystem.pickIdx(E, S.nowMs), latestPos = Math.max(0, idxs.indexOf(pk) >= 0 ? idxs.indexOf(pk) : idxs.length - 1), pos = latestPos, dup = R.ambiguousSet(E, idxs), timer = null, drawn = null, mode = null, restTimer = null, abort = new AbortController();
    var snapCache = {};
    function snap(p) { var i = idxs[p]; if (!snapCache[i]) { var s = R.snapshot(base, i); if (s) s.amb = R.isAmbiguous(E, i, dup); snapCache[i] = s; } return snapCache[i]; }

    function shell() {
      host.innerHTML =
        '<div class="rz">' +
        '<header class="rz-head"><div class="rz-ttl"><h2 id="rzTitle"></h2><p class="rz-sub" id="rzSub"></p></div>' +
        '<div class="rz-when" aria-live="polite"><span class="rz-clock" id="rzClock"></span><span class="rz-date" id="rzDate"></span></div></header>' +
        '<ul class="rz-chips" id="rzChips"></ul>' +
        '<div class="rz-bar" role="group" id="rzBar"><button type="button" class="rz-b" id="rzPrev"></button><button type="button" class="rz-b rz-play" id="rzPlay"></button><button type="button" class="rz-b" id="rzNext"></button>' +
        '<label class="rz-sl"><span id="rzSlL"></span><input type="range" id="rzRange" min="0" step="1"></label>' +
        '<button type="button" class="rz-b" id="rzNow"></button><button type="button" class="rz-b rz-mv" id="rzMove" aria-pressed="false"></button></div>' +
        '<div class="rz-fig" id="rzFig"></div>' +
        '<p class="rz-key" id="rzKey"></p>' +
        '<details class="rz-tab"><summary id="rzTabS"></summary><table class="rz-tbl"><tbody id="rzTbody"></tbody></table></details>' +
        "</div>";
      var $ = function (id) { return host.querySelector("#" + id); };
      var r = $("rzRange"); r.max = String(idxs.length - 1);
      r.addEventListener("input", function () { stop(); go(+r.value); }, { signal: abort.signal });
      $("rzPrev").addEventListener("click", function () { stop(); go(Math.max(0, pos - 1)); }, { signal: abort.signal });
      $("rzNext").addEventListener("click", function () { stop(); go(Math.min(idxs.length - 1, pos + 1)); }, { signal: abort.signal });
      $("rzNow").addEventListener("click", function () { stop(); go(latestPos); }, { signal: abort.signal });
      $("rzPlay").addEventListener("click", function () { timer ? stop() : play(); }, { signal: abort.signal });
      $("rzMove").addEventListener("click", function () { var rest = host.querySelector(".rz").classList.toggle("rz-rest"); clearTimeout(restTimer); labelsOnly(); if (!rest) armRest(); }, { signal: abort.signal });
      mode = null; drawn = null;
    }
    function labelsOnly() {
      var $ = function (id) { return host.querySelector("#" + id); }, rest = host.querySelector(".rz").classList.contains("rz-rest");
      $("rzTitle").textContent = tr("Rendszerkép", "System picture");
      $("rzSub").textContent = tr("A magyar villamosenergia-rendszer egy órája: mennyit termelünk, mennyit fogyasztunk, és merre mennek a határon át. Válaszd ki az órát, vagy játszd vissza az elmúlt napokat.", "One hour of the Hungarian electricity system: how much is generated and consumed, and which way the power crosses the borders. Pick an hour or replay the last days.");
      $("rzPrev").textContent = "◀ " + tr("Előző óra", "Previous hour"); $("rzNext").textContent = tr("Következő óra", "Next hour") + " ▶";
      $("rzPlay").textContent = timer ? "❚❚ " + tr("Szünet", "Pause") : "▶ " + tr("Visszajátszás", "Replay");
      $("rzNow").textContent = tr("Legutóbbi teljes óra", "Latest complete hour");
      $("rzSlL").textContent = tr("Óra", "Hour");
      $("rzMove").textContent = rest ? tr("Mozgás folytatása", "Resume motion") : tr("Mozgás szüneteltetése", "Pause motion");
      $("rzMove").setAttribute("aria-pressed", rest ? "true" : "false");
      $("rzTabS").textContent = tr("Adattábla és szöveges megfelelő", "Data table and text equivalent");
      $("rzKey").textContent = tr("Olvasás: a cső vastagsága a teljesítménnyel nő (nem lineárisan, hanem a négyzetgyökével), a nyíl az irányt mutatja; a szaggatott vékony vonal azt jelzi, hogy nincs adat, ami nem nulla. Fizikai nettó áramlás: + import, − export. A mozgás csak szemléltet.", "How to read: pipe width grows with power (with its square root, not linearly), the arrow shows the direction; a thin dotted line means there is no data, which is not zero. Physical net flow: + import, − export. The motion is only illustrative.");
    }
    function figure() {
      var fig = host.querySelector("#rzFig"), w = fig.clientWidth || host.clientWidth || (typeof window !== "undefined" ? window.innerWidth : 1200);
      var m = w >= 900 ? "wide" : "n" + Math.round(Math.max(300, Math.min(640, w)));
      if (m !== mode) { mode = m; drawn = draw(fig, m === "wide" ? null : Math.max(300, Math.min(640, w))); }
      return drawn;
    }
    function refresh() {
      var v = snap(pos); if (!v) return;
      labelsOnly();
      var $ = function (id) { return host.querySelector("#" + id); };
      $("rzClock").textContent = R.hourLabel(v.m.ts, v.amb);
      $("rzDate").textContent = R.dateLabel(v.m.ts);
      $("rzChips").innerHTML = R.statusChips(v).map(function (c) { return '<li class="rz-chip rz-c-' + c.k + '">' + esc(c.t) + "</li>"; }).join("");
      var r = $("rzRange"); r.value = String(pos); r.setAttribute("aria-valuetext", R.dateLabel(v.m.ts) + ", " + R.hourLabel(v.m.ts, v.amb));
      $("rzPrev").disabled = pos <= 0; $("rzNext").disabled = pos >= idxs.length - 1; $("rzNow").disabled = pos === latestPos;
      figure().update(v);
      $("rzTbody").innerHTML = R.rows(v).map(function (x) { return '<tr><th scope="row">' + esc(x[0]) + "</th><td>" + esc(x[1]) + "</td></tr>"; }).join("");
    }
    function go(p) { pos = p; refresh(); }
    function stop() { if (timer) { clearInterval(timer); timer = null; labelsOnly(); } }
    function play() {
      if (pos >= idxs.length - 1) pos = 0;
      timer = setInterval(function () {
        if (!host.isConnected) { stop(); return; }
        if (pos >= idxs.length - 1) { stop(); return; }
        go(pos + 1);
        if (pos >= idxs.length - 1) stop();
      }, 900);
      refresh();
    }
    // A cső mozgása nem végtelen: 45 mp látható idő után megáll, a gomb folytatja; képernyőn kívül magától áll.
    function armRest() { clearTimeout(restTimer); restTimer = setTimeout(function () { var rz = host.querySelector(".rz"); if (rz) { rz.classList.add("rz-rest"); labelsOnly(); } }, 45000); }

    shell(); refresh(); armRest();
    var io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver(function (es) {
      var rz = host.querySelector(".rz"); if (!rz) return;
      es.forEach(function (e) { rz.classList.toggle("rz-off", !e.isIntersecting); });
    }) : null;
    if (io) io.observe(host);
    var ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(function () { var fig = host.querySelector("#rzFig"); if (!fig) return; var w = fig.clientWidth, m = w >= 900 ? "wide" : "n" + Math.round(Math.max(300, Math.min(640, w))); if (m !== mode) refresh(); }) : null;
    if (ro) ro.observe(host);
    document.addEventListener("gf-language", function () { snapCache = {}; mode = null; refresh(); }, { signal: abort.signal });
    host.__rzOff = function () { abort.abort(); clearInterval(timer); clearTimeout(restTimer); if (io) io.disconnect(); if (ro) ro.disconnect(); };
    if (opts && opts.signal) opts.signal.addEventListener("abort", host.__rzOff, { once: true });
    return { go: go, count: idxs.length };
  };

  if (typeof module !== "undefined" && module.exports) module.exports = R;
  root.GFRendszer = R;
})(typeof window !== "undefined" ? window : globalThis);

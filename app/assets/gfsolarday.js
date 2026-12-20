/* GridFlow – „A nap útja és a napelemes termelés”: napszakos jelenet a naperőmű sémához.

   Egy helyi (budapesti) nap óránkénti képe: a nap számított állása, a sugárzás (Open-Meteo, hat magyar hely átlaga) a számított derült égbolti
   értékkel összevetve, a felhőzet és a magyarországi napelemes termelés (ENTSO-E, engineer.json).
   Szabályok:
   - hiányzó érték nem nulla: ahol egy óra adata hiányzik, az az óra üres marad, a napi összeg is hiányzik (null);
   - a napállás és a derült égbolti sugárzás SZÁMÍTOTT (NOAA-közelítés, Haurwitz-modell), nem mért; az Open-Meteo értékek modell-elemzések
     (múlt) vagy előrejelzések (jövő), nem mérőállomási adatok;
   - a sugárzás az Open-Meteo szerint az ELŐZŐ óra átlaga (az időbélyeg az óra vége), az ENTSO-E termelés az óra elejétől számít: az illesztés az
     azonos órás ablakra történik (feltevés, nincs külön ellenőrizve);
   - a háztartási méretű kiserőművek termelése a TSO-adatokban részben hiányozhat.
   Tiszta függvények (sunPos, clearSky, days, build) Node-ban tesztelhetők: tests/test_gfsolarday.js. */
(function (root) {
  "use strict";
  var S = root.GFSolarDay = root.GFSolarDay || {};
  var TZ = "Europe/Budapest", H = 3600000;
  var LAT = 47.2, LON = 19.4;            // Magyarország földrajzi közepe (a napállás számításához)
  var TILT = 35;                          // szemléltető, déli tájolású, rögzített dőlésszög (fok)
  var isNum = function (v) { return typeof v === "number" && isFinite(v); };
  var rad = Math.PI / 180;
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  var fDate = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  var fHour = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" });
  S.localDate = function (ms) { return fDate.format(new Date(ms)); };
  S.localHour = function (ms) { return parseInt(fHour.format(new Date(ms)), 10); };

  // ------------------------------------------------------------------ számítások
  // Napállás (NOAA-közelítés, ±0,5° pontosság, légköri fénytörés nélkül). Kimenet: {el: magasság fok, az: azimut fok (É=0, K=90, D=180, Ny=270)}.
  S.sunPos = function (lat, lon, ms) {
    var d = new Date(ms), y0 = Date.UTC(d.getUTCFullYear(), 0, 1);
    var doy = Math.floor((ms - y0) / 86400000) + 1, hr = d.getUTCHours() + d.getUTCMinutes() / 60 + d.getUTCSeconds() / 3600;
    var g = 2 * Math.PI / 365 * (doy - 1 + (hr - 12) / 24);
    var eqt = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    var tst = hr * 60 + eqt + 4 * lon, ha = (tst / 4 - 180) * rad, la = lat * rad;
    var cz = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha);
    var el = 90 - Math.acos(clamp(cz, -1, 1)) / rad;
    var az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(la) - Math.tan(dec) * Math.cos(la)) / rad + 180;
    return { el: el, az: (az + 360) % 360 };
  };
  // Derült égbolti globális sugárzás vízszintes felületre (Haurwitz-modell), W/m².
  S.clearSky = function (el) {
    var s = Math.sin(el * rad);
    return s <= 0 ? 0 : 1098 * s * Math.exp(-0.057 / s);
  };
  // A napsugár beesési szöge a déli tájolású, TILT fokkal dőlt panelre (fok). A közvetlen sugárzás geometriája; a szórt fény nincs benne.
  S.incidence = function (el, az, tilt) {
    var t = (tilt == null ? TILT : tilt) * rad, e = el * rad;
    var c = Math.sin(e) * Math.cos(t) + Math.cos(e) * Math.sin(t) * Math.cos((az - 180) * rad);
    return Math.acos(clamp(c, -1, 1)) / rad;
  };
  // Az idősorban előforduló helyi napok (≥ 20 óra), növekvő sorrendben. Egy óra annak a napnak része, amelyen az ablaka (az időbélyegtől számított előző óra) kezdődik.
  S.days = function (ts) {
    var m = {}, order = [];
    for (var i = 0; i < ts.length; i++) { var d = S.localDate(Date.parse(ts[i]) - H); if (!m[d]) { m[d] = 0; order.push(d); } m[d]++; }
    return order.filter(function (d) { return m[d] >= 20; }).sort();
  };

  // A modell: egy helyi nap óránkénti sorai. opts: {W (weather.json), E (engineer.json, elhagyható), day, nowMs}.
  S.build = function (o) {
    var W = o.W, G = W && W.hu, out = { day: o.day, rows: [], ghiSum: null, genSum: null, ghiMissing: 0, genMissing: 0, hasGen: false, hasFc: false };
    if (!W || !W.ts || !G) return out;
    var E = o.E, eIdx = {}, gen = null, fc = null;
    if (E && E.hourly_ts) {
      for (var j = 0; j < E.hourly_ts.length; j++) eIdx[Date.parse(E.hourly_ts[j])] = j;
      gen = E.generation && E.generation.solar; fc = E.solar_wind_forecast && E.solar_wind_forecast.solar;
    }
    for (var i = 0; i < W.ts.length; i++) {
      var ms = Date.parse(W.ts[i]);
      if (S.localDate(ms - H) !== o.day) continue;
      var start = ms - H, mid = ms - H / 2, sp = S.sunPos(LAT, LON, mid), cs = S.clearSky(sp.el);
      var ghi = isNum(G.shortwave_radiation && G.shortwave_radiation[i]) ? G.shortwave_radiation[i] : null;
      var cl = isNum(G.cloud_cover && G.cloud_cover[i]) ? G.cloud_cover[i] : null;
      var j2 = eIdx[start], g = null, f = null;
      if (j2 != null) {
        if (gen && isNum(gen[j2])) g = gen[j2];
        if (fc && isNum(fc[j2])) f = fc[j2];
      }
      out.rows.push({
        ms: ms, start: start, h: S.localHour(start), el: sp.el, az: sp.az, cs: cs, ghi: ghi, cloud: cl,
        k: ghi != null && cs >= 50 ? ghi / cs : null, gen: g, fc: f,
        past: ms <= o.nowMs
      });
    }
    var sunny = out.rows.filter(function (r) { return r.el > 0; });
    out.ghiMissing = out.rows.filter(function (r) { return r.ghi == null; }).length;
    out.genMissing = out.rows.filter(function (r) { return r.gen == null; }).length;
    out.hasGen = out.rows.some(function (r) { return r.gen != null; });
    out.hasFc = out.rows.some(function (r) { return r.fc != null; });
    if (out.rows.length >= 23 && !out.ghiMissing) out.ghiSum = out.rows.reduce(function (a, r) { return a + r.ghi; }, 0) / 1000;   // kWh/m²
    if (out.rows.length >= 23 && !out.genMissing) out.genSum = out.rows.reduce(function (a, r) { return a + r.gen; }, 0) / 1000;  // GWh
    out.sunrise = sunny.length ? sunny[0].start : null; out.sunset = sunny.length ? sunny[sunny.length - 1].ms : null;
    return out;
  };

  if (typeof module !== "undefined" && module.exports) module.exports = S;
  if (typeof document === "undefined") return;

  // ------------------------------------------------------------------ megjelenítés
  var tr = function (a, b) { return root.GFI18n && root.GFI18n.language === "en" ? b : a; };
  var NF = {};
  function nf(v, d) {
    if (!isNum(v)) return "–";
    var lang = root.GFI18n && root.GFI18n.language === "en" ? "en-GB" : "hu-HU", k = lang + d;
    NF[k] = NF[k] || new Intl.NumberFormat(lang, { minimumFractionDigits: d, maximumFractionDigits: d });
    return NF[k].format(v);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function hh(h) { return pad2(h % 24) + ":00"; }
  function dayLabel(d) {
    var dt = new Date(d + "T12:00:00Z");
    return new Intl.DateTimeFormat(root.GFI18n && root.GFI18n.language === "en" ? "en-GB" : "hu-HU", { timeZone: "UTC", year: "numeric", month: "long", day: "numeric", weekday: "long" }).format(dt);
  }
  var NS = "http://www.w3.org/2000/svg";

  // Az SVG: felül az égbolt a nap útjával, alatta két közös óraskálájú diagram (sugárzás; termelés). Nincs kettős tengely.
  var VW = 1000, SKY = { x0: 70, x1: 930, hz: 270 }, CH1 = { y0: 340, y1: 450 }, CH2 = { y0: 500, y1: 590 }, VH = 640, NARROW = false;
  function layout(narrow, wpx) {
    NARROW = narrow; VW = narrow ? clamp(Math.round(wpx), 280, 620) : 1000; SKY.x0 = narrow ? 36 : 70; SKY.x1 = narrow ? VW - 12 : 930;
    SKY.hz = narrow ? 230 : 270; CH1.y0 = narrow ? 310 : 340; CH1.y1 = narrow ? 420 : 450;
    CH2.y0 = narrow ? 480 : 500; CH2.y1 = narrow ? 570 : 590; VH = narrow ? 700 : 640;
  }
  function axX(az) { return SKY.x0 + (clamp(az, 55, 305) - 55) / 250 * (SKY.x1 - SKY.x0); }
  function skyY(el) { return SKY.hz - el * (NARROW ? 3 : 3.5); }
  function niceMax(v, step) { return Math.max(step, Math.ceil(v / step) * step); }

  function cloud(cx, cy, s, op) {
    return '<g class="sd-cloud" opacity="' + op.toFixed(2) + '"><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + 46 * s + '" ry="' + 16 * s + '"/><ellipse cx="' + (cx - 24 * s) + '" cy="' + (cy + 4 * s) + '" rx="' + 28 * s + '" ry="' + 13 * s + '"/><ellipse cx="' + (cx + 26 * s) + '" cy="' + (cy + 5 * s) + '" rx="' + 30 * s + '" ry="' + 12 * s + '"/><ellipse cx="' + (cx + 4 * s) + '" cy="' + (cy - 12 * s) + '" rx="' + 26 * s + '" ry="' + 14 * s + '"/></g>';
  }

  function figure(M, i) {
    var r = M.rows[i], n = M.rows.length, s = "";
    var up = r.el > 0, mix = clamp(r.el / 35, 0, 1) * 34;
    s += '<defs><linearGradient id="sdsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:color-mix(in srgb,var(--c1) ' + mix.toFixed(0) + '%,var(--surface))"/><stop offset="1" style="stop-color:color-mix(in srgb,var(--c1) ' + (mix * 0.35).toFixed(0) + '%,var(--surface))"/></linearGradient></defs>';
    s += '<rect x="' + SKY.x0 + '" y="20" width="' + (SKY.x1 - SKY.x0) + '" height="' + (SKY.hz - 20) + '" rx="6" fill="url(#sdsky)" stroke="var(--grid)"/>';
    s += '<line x1="' + SKY.x0 + '" y1="' + SKY.hz + '" x2="' + SKY.x1 + '" y2="' + SKY.hz + '" stroke="var(--ink2)" stroke-width="1.5"/>';
    s += '<rect x="' + SKY.x0 + '" y="' + SKY.hz + '" width="' + (SKY.x1 - SKY.x0) + '" height="22" fill="var(--neutral)" opacity=".55"/>';
    [[90, "K", "E"], [180, "D", "S"], [270, "Ny", "W"]].forEach(function (q) {
      s += '<text x="' + axX(q[0]) + '" y="' + (SKY.hz + 16) + '" text-anchor="middle" class="sd-t">' + tr(q[1], q[2]) + "</text>";
    });
    [20, 40, 60].forEach(function (e) {
      s += '<line x1="' + SKY.x0 + '" y1="' + skyY(e) + '" x2="' + SKY.x1 + '" y2="' + skyY(e) + '" stroke="var(--grid)" stroke-dasharray="2 6"/><text x="' + (SKY.x0 + 6) + '" y="' + (skyY(e) - 4) + '" class="sd-t sd-s">' + e + "°</text>";
    });
    // a nap napi útja (számított, negyedóránként)
    var d = "", t0 = M.rows[0].start, t1 = M.rows[n - 1].ms, first = true;
    for (var t = t0; t <= t1; t += H / 4) {
      var p = S.sunPos(LAT, LON, t); if (p.el < 0) continue;
      d += (first ? "M" : "L") + axX(p.az).toFixed(1) + " " + skyY(p.el).toFixed(1); first = false;
    }
    s += '<path d="' + d + '" fill="none" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="4 5"/>';
    // felhők: a felhőzet mértékével arányosan
    if (r.cloud != null) {
      var c = r.cloud / 100, spots = [[250, 110, 1.1], [470, 80, 1.3], [700, 120, 1.2], [360, 170, .9], [610, 190, 1.0], [830, 80, .9]].map(function (z) { var f = (SKY.x1 - SKY.x0) / 860; return [SKY.x0 + (z[0] - 70) * f, z[1], z[2] * (NARROW ? 0.7 : 1)]; }), k = Math.round(c * spots.length);
      for (var q = 0; q < k; q++) s += cloud(spots[q][0], spots[q][1], spots[q][2], 0.35 + 0.5 * c);
    }
    // napkorong és sugár a panelre
    var px = (SKY.x0 + SKY.x1) / 2, py = SKY.hz - 6;
    s += '<g class="sd-panel" transform="translate(' + px + ',' + py + ')"><path d="M-46 0 L46 0 L58 -30 L-34 -30 Z" fill="var(--c1)" opacity=".85" stroke="var(--ink2)"/><path d="M-26 0 L-14 -30 M-4 0 L8 -30 M18 0 L30 -30 M-40 -15 L52 -15" stroke="var(--surface)" stroke-width="1" opacity=".6"/><path d="M0 0 V10" stroke="var(--ink2)" stroke-width="3"/></g>';
    if (up) {
      var sx = axX(r.az), sy = skyY(r.el), dim = r.cloud != null ? 1 - 0.55 * r.cloud / 100 : 1;
      s += '<line class="sd-ray" x1="' + sx + '" y1="' + sy + '" x2="' + px + '" y2="' + (py - 16) + '" stroke="var(--s-solar)" stroke-width="2.5" stroke-dasharray="6 8" opacity="' + dim.toFixed(2) + '"/>';
      s += '<circle cx="' + sx + '" cy="' + sy + '" r="17" fill="var(--s-solar)" stroke="var(--surface)" stroke-width="2"/>';
    } else {
      s += '<text x="' + (SKY.x0 + SKY.x1) / 2 + '" y="120" text-anchor="middle" class="sd-t sd-big">' + tr("A nap a horizont alatt van", "The sun is below the horizon") + "</text>";
    }
    // diagramok: közös óraskála
    var bx = function (j) { return SKY.x0 + (j + 0.5) / n * (SKY.x1 - SKY.x0); }, bw = (SKY.x1 - SKY.x0) / n * 0.72;
    var gmax = 0; M.rows.forEach(function (q) { gmax = Math.max(gmax, q.cs, q.ghi || 0); });
    gmax = niceMax(gmax, 100);
    var gy = function (v) { return CH1.y1 - v / gmax * (CH1.y1 - CH1.y0); };
    s += '<text x="' + SKY.x0 + '" y="' + (CH1.y0 - 12) + '" class="sd-t sd-h">' + (NARROW ? tr("Sugárzás, vízszintes felület (W/m²)", "Irradiance, horizontal (W/m²)") : tr("Globális sugárzás vízszintes felületen (W/m²)", "Global irradiance on a horizontal surface (W/m²)")) + "</text>";
    for (var v = 0; v <= gmax; v += gmax / 2) s += '<line x1="' + SKY.x0 + '" y1="' + gy(v) + '" x2="' + SKY.x1 + '" y2="' + gy(v) + '" stroke="var(--grid)"/><text x="' + (SKY.x0 - 8) + '" y="' + (gy(v) + 4) + '" text-anchor="end" class="sd-t sd-s">' + v + "</text>";
    M.rows.forEach(function (q, j) {
      if (q.ghi != null && q.ghi > 0) s += '<rect class="sd-bar" x="' + (bx(j) - bw / 2).toFixed(1) + '" y="' + gy(q.ghi).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + (CH1.y1 - gy(q.ghi)).toFixed(1) + '" fill="var(--s-solar)" opacity="' + (q.past ? 0.9 : 0.55) + '"/>';
    });
    var cp = ""; M.rows.forEach(function (q, j) { cp += (j ? "L" : "M") + bx(j).toFixed(1) + " " + gy(q.cs).toFixed(1); });
    s += '<path d="' + cp + '" fill="none" stroke="var(--ink2)" stroke-width="1.8" stroke-dasharray="5 4"/>';
    var gm = 0; M.rows.forEach(function (q) { gm = Math.max(gm, q.gen || 0, q.fc || 0); });
    gm = niceMax(gm, 500);
    var py2 = function (v) { return CH2.y1 - v / gm * (CH2.y1 - CH2.y0); };
    s += '<text x="' + SKY.x0 + '" y="' + (CH2.y0 - 12) + '" class="sd-t sd-h">' + (NARROW ? tr("Napelemes termelés, HU (MW)", "PV generation, HU (MW)") : tr("Magyarországi napelemes termelés (MW)", "Hungarian solar PV generation (MW)")) + "</text>";
    for (var w = 0; w <= gm; w += gm / 2) s += '<line x1="' + SKY.x0 + '" y1="' + py2(w) + '" x2="' + SKY.x1 + '" y2="' + py2(w) + '" stroke="var(--grid)"/><text x="' + (SKY.x0 - 8) + '" y="' + (py2(w) + 4) + '" text-anchor="end" class="sd-t sd-s">' + w + "</text>";
    function poly(key, cls) {
      var dd = "", pen = false;
      M.rows.forEach(function (q, j) { var y = q[key]; if (y == null) { pen = false; return; } dd += (pen ? "L" : "M") + bx(j).toFixed(1) + " " + py2(y).toFixed(1); pen = true; });
      return dd ? '<path class="' + cls + '" d="' + dd + '" fill="none"/>' : "";
    }
    s += poly("fc", "sd-fc") + poly("gen", "sd-gen");
    // óra-felirat és kurzor
    M.rows.forEach(function (q, j) { if (j % 3 === 0 || n <= 12) s += '<text x="' + bx(j) + '" y="' + (CH2.y1 + 18) + '" text-anchor="middle" class="sd-t sd-s">' + q.h + "</text>"; });
    s += '<text x="' + SKY.x1 + '" y="' + (CH2.y1 + 34) + '" text-anchor="end" class="sd-t sd-s">' + tr("óra (helyi idő, az óra eleje)", "hour (local time, start of hour)") + "</text>";
    s += '<line class="sd-cur" x1="' + bx(i) + '" y1="' + (CH1.y0 - 4) + '" x2="' + bx(i) + '" y2="' + CH2.y1 + '" stroke="var(--ink)" stroke-width="2"/>';
    // jelmagyarázat
    var items = [
      ['<rect x="X" y="Y0" width="12" height="10" fill="var(--s-solar)"/>', tr("sugárzás (Open-Meteo)", "irradiance (Open-Meteo)"), 18],
      ['<line x1="X" y1="Y4" x2="X24" y2="Y4" stroke="var(--ink2)" stroke-width="1.8" stroke-dasharray="5 4"/>', tr("derült égbolt (számított)", "clear sky (calculated)"), 30],
      ['<line x1="X" y1="Y4" x2="X24" y2="Y4" class="sd-gen"/>', tr("termelés (ENTSO-E)", "generation (ENTSO-E)"), 30],
      ['<line x1="X" y1="Y4" x2="X24" y2="Y4" class="sd-fc"/>', tr("előrejelzés", "forecast"), 30]
    ];
    var xs = NARROW ? [SKY.x0, SKY.x0, SKY.x0, SKY.x0] : [SKY.x0, SKY.x0 + 190, SKY.x0 + 410, SKY.x0 + 590];
    var ys = NARROW ? [VH - 58, VH - 40, VH - 22, VH - 4] : [VH - 8, VH - 8, VH - 8, VH - 8];
    s += '<g class="sd-t sd-s">';
    items.forEach(function (it, q) {
      var x = xs[q], y = ys[q];
      s += it[0].replace(/X24/g, x + 24).replace(/X/g, x).replace(/Y0/g, y - 9).replace(/Y4/g, y - 4) + '<text x="' + (x + it[2] + (q ? 0 : 0)) + '" y="' + y + '">' + it[1] + "</text>";
    });
    s += "</g>";
    return s;
  }

  function readout(M, i) {
    var r = M.rows[i], row = function (k, v, note) { return "<div><dt>" + k + "</dt><dd>" + v + (note ? ' <span class="sd-note">' + note + "</span>" : "") + "</dd></div>"; };
    var kind = r.past ? tr("modell-elemzés", "model analysis") : tr("előrejelzés", "forecast");
    var h = "";
    h += row(tr("Időszak (helyi idő)", "Period (local time)"), hh(r.h) + "–" + hh(r.h + 1));
    h += row(tr("A nap magasága / azimutja", "Sun elevation / azimuth"), r.el > 0 ? nf(r.el, 0) + "° / " + nf(r.az, 0) + "°" : tr("horizont alatt", "below horizon"), tr("számított", "calculated"));
    if (r.el > 0) h += row(tr("Beesési szög a 35°-os déli panelre", "Incidence angle on a 35° south-facing panel"), nf(S.incidence(r.el, r.az), 0) + "°", tr("számított, szemléltető", "calculated, illustrative"));
    h += row(tr("Derült égbolti sugárzás", "Clear-sky irradiance"), nf(r.cs, 0) + " W/m²", tr("számított", "calculated"));
    h += row(tr("Globális sugárzás", "Global irradiance"), r.ghi == null ? tr("nincs adat", "no data") : nf(r.ghi, 0) + " W/m²", r.ghi == null ? "" : kind);
    h += row(tr("Felhőzet", "Cloud cover"), r.cloud == null ? tr("nincs adat", "no data") : nf(r.cloud, 0) + " %", r.cloud == null ? "" : kind);
    if (r.k != null) h += row(tr("Átjutó rész a derült éghez képest", "Share of clear-sky irradiance"), nf(r.k * 100, 0) + " %");
    h += row(tr("Napelemes termelés (Magyarország)", "Solar PV generation (Hungary)"),
      r.gen != null ? nf(r.gen, 0) + " MW" : (r.fc != null ? nf(r.fc, 0) + " MW" : tr("nincs adat", "no data")),
      r.gen != null ? tr("ENTSO-E, tény", "ENTSO-E, actual") : (r.fc != null ? tr("ENTSO-E, előrejelzés", "ENTSO-E, forecast") : ""));
    return h;
  }
  function summary(M) {
    var parts = [];
    parts.push(M.ghiSum != null ? tr("Napi összes sugárzás: ", "Daily irradiation: ") + nf(M.ghiSum, 1) + " kWh/m²" : tr("Napi összes sugárzás: hiányos adat, nem számolható", "Daily irradiation: incomplete data, not calculated"));
    parts.push(M.genSum != null ? tr("Napi napelemes termelés: ", "Daily PV generation: ") + nf(M.genSum, 1) + " GWh" : tr("Napi termelés: nincs teljes, közölt adat", "Daily generation: no complete reported data"));
    if (M.sunrise != null) parts.push(tr("Napfelkelte–napnyugta (számított): ", "Sunrise–sunset (calculated): ") + pad2(S.localHour(M.sunrise)) + ":00–" + pad2(S.localHour(M.sunset)) + ":00");
    return parts;
  }

  S.mount = function (host, opts) {
    opts = opts || {};
    var section = document.createElement("section");
    section.className = "sd";
    host.append(section);
    section.innerHTML = '<p class="hint">' + tr("A napszakos jelenet betöltése…", "Loading the daily scene…") + "</p>";
    var demo = /[?&]demo\b/.test(root.location ? root.location.search : "");
    var j = function (u) { return root.GF && root.GF.getJson ? root.GF.getJson(u).catch(function () { return null; }) : Promise.resolve(null); };
    var ctx = root.GFPlants3 && root.GFPlants3.shared ? root.GFPlants3.shared().catch(function () { return null; }) : Promise.resolve(null);
    Promise.all([j(demo ? "demo-weather.json" : "weather.json"), ctx]).then(function (r) {
      var W = r[0], C = r[1] || {}, E = C.E || null;
      if (!demo && W && W.demo) W = null;                         // demo-fájl valós módban nem jelenhet meg
      var nowMs = isNum(C.nowMs) ? C.nowMs : (demo && W && W.generated_utc ? Date.parse(W.generated_utc) : Date.now());
      if (!W || !W.ts || !W.hu) { section.innerHTML = '<p class="hint">' + tr("Az időjárási adat (weather.json) most nem érhető el, ezért a napszakos jelenet nem rajzolható.", "The weather data (weather.json) is not available now, so the daily scene cannot be drawn.") + "</p>"; return; }
      var dlist = S.days(W.ts);
      if (!dlist.length) { section.innerHTML = '<p class="hint">' + tr("Az időjárási adatban nincs teljes nap.", "The weather data has no complete day.") + "</p>"; return; }
      var today = S.localDate(nowMs), di = Math.max(0, dlist.indexOf(today)); if (dlist.indexOf(today) < 0) di = dlist.length - 1;
      var M = null, hi = 0, timer = 0;
      function pickHour() {
        var d = dlist[di], now = S.localDate(nowMs) === d;
        if (now) { for (var q = 0; q < M.rows.length; q++) if (M.rows[q].start <= nowMs && nowMs < M.rows[q].ms) return q; }
        var best = 0; M.rows.forEach(function (x, q) { if (x.cs > M.rows[best].cs) best = q; }); return best;
      }
      function stop() { if (timer) { clearInterval(timer); timer = 0; } var b = section.querySelector(".sd-play"); if (b) { b.textContent = tr("▶ Lejátszás", "▶ Play"); b.setAttribute("aria-pressed", "false"); } }
      function motionOk() { return !root.matchMedia || root.matchMedia("(prefers-reduced-motion: no-preference)").matches; }
      function update() {
        var svg = section.querySelector(".sd-svg"), nar = section.clientWidth > 0 && section.clientWidth < 640;
        layout(nar, section.clientWidth - 32); svg.setAttribute("viewBox", "0 0 " + VW + " " + VH); svg.classList.toggle("sd-narrow", nar); svg.innerHTML = figure(M, hi);
        section.querySelector(".sd-read").innerHTML = readout(M, hi);
        var rg = section.querySelector(".sd-range"); rg.value = hi; rg.setAttribute("aria-valuetext", hh(M.rows[hi].h) + "–" + hh(M.rows[hi].h + 1));
        section.querySelector(".sd-out").textContent = hh(M.rows[hi].h) + "–" + hh(M.rows[hi].h + 1);
      }
      function build() {
        stop();
        M = S.build({ W: W, E: E, day: dlist[di], nowMs: nowMs }); hi = pickHour();
        var sm = summary(M);
        section.innerHTML =
          '<h4 class="sd-title">' + tr("A nap útja és a napelemes termelés egy napon", "The sun’s path and solar PV output over a day") + "</h4>" +
          '<p class="sd-lead">' + tr("Az ábra egy napot mutat órákra bontva: hol áll a nap, mennyi sugárzás érkezik a vízszintes felületre, mennyit tartana a derült ég, és ebből mennyi villamos energiát termelnek a hazai napelemek. A felhők a derült égbolti értéket csökkentik.", "The figure shows one day by hour: where the sun is, how much irradiance reaches a horizontal surface, how much a clear sky would give, and how much electricity Hungarian PV plants actually produce. Clouds reduce the clear-sky value.") + "</p>" +
          '<div class="sd-bar" role="group" aria-label="' + esc(tr("Nap és óra kiválasztása", "Choose day and hour")) + '">' +
          '<button type="button" class="ex-btn sd-prev"' + (di === 0 ? " disabled" : "") + ' aria-label="' + esc(tr("Előző nap", "Previous day")) + '">‹</button>' +
          '<strong class="sd-day">' + esc(dayLabel(dlist[di])) + "</strong>" +
          '<button type="button" class="ex-btn sd-next"' + (di === dlist.length - 1 ? " disabled" : "") + ' aria-label="' + esc(tr("Következő nap", "Next day")) + '">›</button>' +
          '<button type="button" class="ex-btn sd-now"' + (dlist[di] === today ? "" : " hidden") + ">" + tr("Most", "Now") + "</button>" +
          '<button type="button" class="ex-btn sd-play" aria-pressed="false">' + tr("▶ Lejátszás", "▶ Play") + "</button></div>" +
          '<label class="sd-hr"><span>' + tr("Óra", "Hour") + '</span><input type="range" class="sd-range" min="0" max="' + (M.rows.length - 1) + '" step="1" value="' + hi + '"><output class="sd-out"></output></label>' +
          '<div class="sd-main"><svg class="sd-svg" viewBox="0 0 ' + VW + " " + VH + '" role="img" aria-label="' + esc(tr("Egy nap sugárzása és napelemes termelése óránként, a nap számított útjával", "Hourly irradiance and PV generation for one day, with the calculated path of the sun")) + '"></svg>' +
          '<dl class="sd-read" aria-live="polite"></dl></div>' +
          '<ul class="sd-sum">' + sm.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" +
          '<p class="sd-src">' + tr("Források: sugárzás és felhőzet: Open-Meteo.com (CC BY 4.0), hat magyar város átlaga; az idő-elemzés és az előrejelzés modelladat, nem mérőállomási érték. Termelés: ENTSO-E átláthatósági platform; a háztartási méretű kiserőművek termelése részben hiányozhat. A nap állása (NOAA-közelítés) és a derült égbolti sugárzás (Haurwitz-modell) számított érték. A 35°-os déli panel szemléltető példa. Az óránkénti sugárzás az előző óra átlaga, a termelés az óra elejétől számít: a két görbe azonos órás ablakra illesztett. Nem előrejelzés és nem egy konkrét erőmű adata.", "Sources: irradiance and cloud cover: Open-Meteo.com (CC BY 4.0), average of six Hungarian cities; the analysis and forecast are model data, not station measurements. Generation: ENTSO-E Transparency Platform; household-size plants may be partly missing. The sun position (NOAA approximation) and the clear-sky irradiance (Haurwitz model) are calculated values. The 35° south-facing panel is an illustrative example. Hourly irradiance is the mean of the preceding hour while generation counts from the start of the hour: both curves are matched to the same hourly window. Not a forecast and not the data of a specific plant.") + "</p>" +
          '<details class="sd-tab"><summary>' + tr("Adattábla", "Data table") + "</summary><div class=\"sd-tw\"><table><thead><tr><th scope=\"col\">" + tr("Óra", "Hour") + "</th><th scope=\"col\">" + tr("Sugárzás (W/m²)", "Irradiance (W/m²)") + "</th><th scope=\"col\">" + tr("Derült ég (W/m²)", "Clear sky (W/m²)") + "</th><th scope=\"col\">" + tr("Felhőzet (%)", "Cloud (%)") + "</th><th scope=\"col\">" + tr("Termelés (MW)", "Generation (MW)") + "</th></tr></thead><tbody>" +
          M.rows.map(function (q) { return "<tr><th scope=\"row\">" + hh(q.h) + "</th><td>" + nf(q.ghi, 0) + "</td><td>" + nf(q.cs, 0) + "</td><td>" + nf(q.cloud, 0) + "</td><td>" + nf(q.gen != null ? q.gen : q.fc, 0) + "</td></tr>"; }).join("") + "</tbody></table></div></details>";
        update();
        section.querySelector(".sd-range").addEventListener("input", function (e) { stop(); hi = +e.target.value; update(); });
        section.querySelector(".sd-prev").onclick = function () { di = Math.max(0, di - 1); build(); section.querySelector(".sd-prev").focus({ preventScroll: true }); };
        section.querySelector(".sd-next").onclick = function () { di = Math.min(dlist.length - 1, di + 1); build(); section.querySelector(".sd-next").focus({ preventScroll: true }); };
        section.querySelector(".sd-now").onclick = function () { stop(); hi = pickHour(); update(); };
        section.querySelector(".sd-svg").addEventListener("click", function (e) {
          var b = e.currentTarget.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * VW;
          if (x < SKY.x0 || x > SKY.x1) return;
          stop(); hi = clamp(Math.floor((x - SKY.x0) / (SKY.x1 - SKY.x0) * M.rows.length), 0, M.rows.length - 1); update();
        });
        var pb = section.querySelector(".sd-play");
        if (!motionOk()) { pb.disabled = true; pb.title = tr("A mozgás ki van kapcsolva; az óra csúszkával léptethető.", "Motion is off; step through the hours with the slider."); }
        pb.onclick = function () {
          if (timer) return stop();
          if (!motionOk()) return;
          if (hi >= M.rows.length - 1) hi = 0;
          pb.textContent = tr("❚❚ Szünet", "❚❚ Pause"); pb.setAttribute("aria-pressed", "true");
          timer = setInterval(function () {
            if (!section.isConnected || !motionOk()) return stop();
            if (hi >= M.rows.length - 1) return stop();
            hi++; update();
          }, 650);
          update();
        };
      }
      build();
      if (root.ResizeObserver) {
        var lastNar = section.clientWidth < 640;
        new root.ResizeObserver(function () { var nar = section.clientWidth > 0 && section.clientWidth < 640; if (nar !== lastNar && M) { lastNar = nar; update(); } }).observe(section);
      }
      function onLang() { if (!section.isConnected) { stop(); return document.removeEventListener("gf-language", onLang); } build(); }
      document.addEventListener("gf-language", onLang);
    });
    return section;
  };
})(typeof window !== "undefined" ? window : globalThis);

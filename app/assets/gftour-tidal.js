/* EuroPhase – vezetett jelenet: árapály-erőmű (E28b), a GFTour nyilvántartásába regisztrálva.
   A csúszka a dagály óta eltelt idő: a tenger, a medence, a kapuk és a turbina egy teljes árapályt jár végig. A fizika tiszta függvény (GFTour.tideAt); levezetés és források: docs/40.
   A La Rance közölt adataihoz igazított számítás, nem mérés. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // T: két dagály között (h); R: átlagos árapály-különbség (m); top: a legnagyobb (m); area: a medence felülete telve (km²); vol: a hasznos térfogata a legnagyobb különbségnél (millió m³);
  // n, Pu: gépek száma és teljesítménye (MW); Hr, Qr: névleges esés (m) és vízhozam (m³/s) egy gépre; Q4: vízhozam 4 m-en; Hs, He: indulás és leállás esése (m); open: vízhozam nyitott kapukkal, dH mekkora különbségnél (feltevés)
  var D = { T: 12.42, R: 8.2, top: 13.5, area: 22, vol: 184, n: 24, Pu: 10, Hr: 5.65, Qr: 275, Q4: 260, Hs: 4, He: 3, open: 9600, dH: 1.2, year: 500, ranges: [6, 8.2, 12] }, G = 9.81, RHO = 1025, DT = 60;
  var ETA = D.Pu * 1e6 / (RHO * G * D.Hr * D.Qr);                                    // a névleges pontból visszaszámolt hatásfok
  var A1 = 2 * (D.area - D.vol / D.top) / D.top, A0 = D.area - A1 * D.top;            // a medence felülete a szinttel egyenletesen nő: a közölt felület és térfogat adja
  function areaAt(z) { return (A0 + A1 * Math.max(0, Math.min(D.top, z))) * 1e6; }
  function sea(t, R) { return D.top / 2 + R / 2 * Math.cos(2 * Math.PI * t / D.T); }
  T.tideUnit = function (H) {
    var P, Q;
    if (!(H >= D.He)) return { P: 0, Q: 0 };
    if (H >= D.Hr) { P = D.Pu; Q = P * 1e6 / (ETA * RHO * G * H); } else { Q = D.Q4 + (H - 4) * (D.Qr - D.Q4) / (D.Hr - 4); P = ETA * RHO * G * Q * H / 1e6; }
    return { P: P, Q: Q };
  };
  var CACHE = {};
  // egy teljes árapály percenként, a negyedik ismétlésből (addigra beáll az állandósult menet)
  T.tideCycle = function (R) {
    R = R || D.R;
    if (CACHE[R]) return CACHE[R];
    var zb = sea(0, R), n = Math.round(D.T * 3600 / DT), rows, E, c, i, on, start, stop, peak;
    for (c = 0; c < 4; c++) {
      rows = []; E = 0; on = false; start = stop = null; peak = 0;
      for (i = 0; i < n; i++) {
        var t = i * DT / 3600, zs = sea(t, R), H = zb - zs, q = 0, p = 0, mode;
        if (H < 0) { mode = "fill"; q = -D.open * Math.min(1, Math.sqrt(-H / D.dH)); on = false; }
        else {
          if (start == null && H >= D.Hs) { on = true; start = t; }
          if (on && H < D.He) { on = false; stop = t; }
          mode = on ? "gen" : stop == null ? "hold" : "wait";
          if (on) { var u = T.tideUnit(H); q = D.n * u.Q; p = D.n * u.P; }
        }
        rows.push({ t: t, zs: zs, zb: zb, H: H, Q: q, P: p, mode: mode });
        zb -= q * DT / areaAt(zb); E += p * DT / 3600; peak = Math.max(peak, p);
      }
    }
    return (CACHE[R] = { R: R, rows: rows, E: E, start: start, stop: stop, hours: start == null ? 0 : stop - start, peak: peak });
  };
  T.tideAt = function (v, R) { var c = T.tideCycle(R), t = Math.max(0, Math.min(D.T, +v || 0)); return c.rows[Math.min(c.rows.length - 1, Math.round(t * 3600 / DT))]; };
  T.TIDE = D; T.tideArea = areaAt;

  // ---------------------------------------------------------------- rajz (balra a tenger, középen a gát metszete, jobbra a medence; 1 m vízszint = 16 képpont, a fenék y = 446)
  var BED = 446, YC = 387, RX = 497;
  function lev(z) { return 330 - 16 * z; }
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }                                              // részletfelirat: telefonon az áttekintő lépésekben nem látszik
  function mu(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function flow(d, cls) { return '<path class="air fl ' + (cls || "wat") + '" d="' + d + '"/>'; }
  function water(id, x0, x1, y) { return '<g class="tlv" data-k="' + id + '"><rect class="wtr td" x="' + x0 + '" y="' + y + '" width="' + (x1 - x0) + '" height="700"/><path class="ln tsf" d="M' + x0 + " " + y + " H" + x1 + '"/>'; }
  function boat(x, y, s) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><path class="w o" d="M-24 -6 H26 L18 7 H-17 Z"/><path class="w" d="M0 -10 V-54 L22 -12 Z"/><path class="w" d="M-4 -12 V-46 L-20 -12 Z"/></g>'; }
  function blade() { return '<path class="w bw" d="M-5 13 C-8 20 -6 29 -3 34 L3 34 C7 28 7 20 5 13 Z"/>'; }

  // ---- a kapu külön metszete a rajz alatt (1 m = 11 képpont)
  var GX = -24, GY = 604;
  function gl(z) { return GY + 218 - 11 * z; }
  function gatePanel() {
    var x = GX, s = '<defs><clipPath id="tdG"><rect x="' + (x + 8) + '" y="' + (GY + 34) + '" width="524" height="240"/></clipPath></defs><rect class="pnl" x="' + x + '" y="' + GY + '" width="540" height="314" rx="10"/>' + mu(x + 22, GY + 24, tr("a gát kapuja metszetben", "section through a gate of the dam"), "start");
    s += '<g clip-path="url(#tdG)"><g class="tlv" data-k="gs"><rect class="wtr td" x="' + x + '" y="' + gl(0) + '" width="262" height="400"/><path class="ln tsf" d="M' + x + " " + gl(0) + ' h262"/></g><g class="tlv" data-k="gb"><rect class="wtr td" x="' + (x + 282) + '" y="' + gl(0) + '" width="262" height="400"/><path class="ln tsf" d="M' + (x + 282) + " " + gl(0) + ' h262"/></g><rect class="wtr td" x="' + (x + 262) + '" y="' + (GY + 148) + '" width="20" height="104" data-k="gw"/></g>';
    s += '<path class="ground" d="M' + (x + 1) + " " + (GY + 252) + " H" + (x + 539) + " V" + (GY + 304) + " q0 9 -9 9 H" + (x + 10) + " q-9 0 -9 -9 Z" + '"/><path class="w o" d="M' + (x + 232) + " " + (GY + 58) + " H" + (x + 312) + " V" + (GY + 148) + " H" + (x + 232) + ' Z"/><path class="w o" d="M' + (x + 220) + " " + (GY + 252) + " h104 v14 h-104 Z" + '"/>';
    s += '<g class="tgt" data-k="gate"><rect class="w t" x="' + (x + 264) + '" y="' + (GY + 146) + '" width="16" height="106" rx="2"/><path class="ln thin" d="M' + (x + 272) + " " + (GY + 146) + ' v-120"/></g>';
    s += '<g data-k="gf">' + flow("M" + (x + 40) + " " + (GY + 200) + " H" + (x + 500)) + flow("M" + (x + 70) + " " + (GY + 226) + " H" + (x + 470)) + "</g>";
    return s + mu(x + 60, GY + 292, tr("tenger", "sea"), "start") + mu(x + 480, GY + 292, tr("medence", "basin"), "end") + k(x + 272, GY + 290, "", "middle", "gt");
  }

  // ---- egy teljes árapály menete: a két vízszint és a teljesítmény
  var PX = 640, PW = 430, PY = 806, PZ = 142 / 13.5, BY = 896, BH = 60;
  function px(t) { return (PX + PW * t / D.T).toFixed(1); }
  function pz(z) { return (PY - PZ * z).toFixed(1); }
  function cyclePanel() {
    var c = T.tideCycle(), s = '<rect class="pnl" x="540" y="604" width="564" height="314" rx="10"/>', a = "", b = "", p = "M" + px(0) + " " + BY, area = "", back = "";
    [0, 5, 10].forEach(function (z) { s += '<path class="ln thin gr" d="M' + PX + " " + pz(z) + " H" + (PX + PW) + '"/>' + mu(PX - 8, +pz(z) + 4, nf(z, 0) + " m", "end"); });
    c.rows.forEach(function (r, i) { if (i % 6 && i !== c.rows.length - 1) return; var x = px(r.t); a += (a ? " L" : "M") + x + " " + pz(r.zs); b += (b ? " L" : "M") + x + " " + pz(r.zb); p += " L" + x + " " + (BY - BH * r.P / 240).toFixed(1); if (r.mode === "gen") { area += (area ? " L" : "M") + x + " " + pz(r.zb); back = " L" + x + " " + pz(r.zs) + back; } });
    s += '<path class="tc-g" d="' + area + back + ' Z"/><path class="tc-s" d="' + a + '"/><path class="tc-b" d="' + b + '"/><path class="ln thin" d="M' + PX + " " + BY + " H" + (PX + PW) + '"/><path class="tc-p" d="' + p + " L" + px(D.T) + " " + BY + ' Z"/>';
    s += '<text class="tl-b" x="' + px(2.55) + '" y="' + (+pz(10.7) - 7) + '" text-anchor="middle">' + tr("medence", "basin") + '</text><text class="tl-s" x="' + px(6.2) + '" y="' + (+pz(2.6) + 20) + '" text-anchor="middle">' + tr("tenger", "sea") + "</text>" + mu(PX + PW, BY - 12, tr("teljesítmény", "power"), "end") + mu(px((c.start + c.stop) / 2), (BY - BH * c.peak / 240 - 7).toFixed(1), tr("legfeljebb ", "at most ") + nf(c.peak, 0) + " MW", "middle");
    [0, 3, 6, 9, 12].forEach(function (h) { s += mu(px(h), BY + 16, h ? nf(h, 0) + tr(" óra", " h") : tr("dagály", "high tide"), "middle"); });
    return s + '<path class="ln tc-m" data-k="cm" d="M' + PX + " 636 V" + BY + '"/><circle class="tc-ds" data-k="cs" r="6"/><circle class="tc-db" data-k="cb" r="6"/>';
  }

  // ---- a Hold és a Nap: kis, közepes és nagy árapály
  function rangePanel() {
    var x = 1128, s = '<rect class="pnl" x="' + x + '" y="604" width="564" height="314" rx="10"/>', c0 = [[x + 118, tr("félhold idején", "around half moon"), 0], [x + 426, tr("újhold vagy telihold idején", "around new or full moon"), 1]];
    c0.forEach(function (q) {
      var cx = q[0], cy = 666; s += k(cx, 626, q[1]) + '<circle class="t-sun" cx="' + (cx - 84) + '" cy="' + cy + '" r="15"/><ellipse class="t-bulge" cx="' + cx + '" cy="' + cy + '" rx="' + (q[2] ? 27 : 21) + '" ry="' + (q[2] ? 16 : 18.5) + '"/><circle class="t-earth" cx="' + cx + '" cy="' + cy + '" r="14"/>' + (q[2] ? '<circle class="t-moon" cx="' + (cx + 58) + '" cy="' + cy + '" r="6.5"/>' : '<circle class="t-moon" cx="' + cx + '" cy="' + (cy + 42) + '" r="6.5"/>');
      s += mu(cx - 84, cy + 32, tr("Nap", "Sun"), "middle") + (q[2] ? mu(cx + 58, cy + 24, tr("Hold", "Moon"), "middle") : mu(cx + 12, cy + 46, tr("Hold", "Moon"), "start"));
    });
    s += mu(x + 22, 748, tr("árapály", "tidal range"), "start") + mu(x + 210, 748, tr("energia egy dagályból (számolt)", "energy from one tide (calculated)"), "start");
    var most = T.tideCycle(D.ranges[2]).E;
    D.ranges.forEach(function (R, i) { var y = 762 + i * 50, E = T.tideCycle(R).E, w = 218 * E / most; s += k(x + 22, y + 24, nf(R, R % 1 ? 1 : 0) + " m", "start") + '<rect class="t-rg" x="' + (x + 98) + '" y="' + (y + 8) + '" width="' + (R * 7.4).toFixed(1) + '" height="20" rx="3"/><rect class="t-en" x="' + (x + 210) + '" y="' + (y + 8) + '" width="' + w.toFixed(1) + '" height="20" rx="3"/>' + k((x + 218 + w).toFixed(1), y + 24, nf(E, 0) + " MWh", "start"); });
    return s;
  }

  function svg() {
    var s = "", i;
    // víz: a tenger és a medence szintje külön mozog
    s += '<g data-p="sea">' + water("sea", -900, 372, lev(0)) + boat(70, lev(0) - 6, 1) + mu(150, lev(0) + 24, tr("tenger", "sea"), "start") + "</g></g>";
    s += '<g data-p="basin">' + water("basin", 628, 2300, lev(0)) + boat(1022, lev(0) - 5, 0.8) + mu(792, lev(0) + 24, tr("medence", "basin"), "start") + "</g></g>";
    s += '<path class="ground" d="M-900 470 L-120 452 L330 ' + BED + " H670 L1000 450 L2300 462 V1200 H-900 Z" + '"/>';
    // gáttest, benne a gépcsarnok; fölül az út
    s += '<g data-p="dam"><path class="w o" d="M360 76 H640 V' + BED + ' H360 Z"/><path class="w o" d="M340 ' + BED + ' H660 V466 H340 Z"/><rect class="w t" x="396" y="122" width="212" height="176" rx="4"/><path class="ln thin" d="M396 146 H608 M396 140 H608"/><rect class="w t" x="566" y="136" width="26" height="12" rx="2"/><path class="ln thin" d="M579 148 V186 M574 186 H584"/>' +
      '<path class="ln" d="M352 76 V66 H648 V76"/><path class="ln thin" d="M352 58 H648 M370 58 V66 M430 58 V66 M490 58 V66 M550 58 V66 M610 58 V66"/><path class="w" d="M470 62 V54 L480 50 L486 42 H506 L514 50 L524 53 V62 Z"/><circle class="w" cx="482" cy="62" r="4.5"/><circle class="w" cx="512" cy="62" r="4.5"/>' + dt(644, 38, tr("út a gáton", "road on the dam"), "end") + dt(410, 168, tr("gépcsarnok", "machine hall"), "start") + "</g>";
    // vízút a gáton át
    s += '<g data-p="duct"><path class="wtr dc" d="M640 332 L586 350 H470 L360 330 V440 L470 424 H586 L640 440 Z"/><path class="ln" d="M640 332 L586 350 H470 L360 330 M640 440 L586 424 H470 L360 440"/></g>';
    s += '<g data-k="m-gen">' + flow("M700 372 C650 372 640 360 586 358 H470 C420 356 360 352 250 352") + flow("M700 402 C650 402 640 414 586 416 H470 C420 418 360 424 250 424") + '</g><g data-k="m-fill">' + flow("M250 352 C360 352 420 356 470 358 H586 C640 360 650 372 700 372") + flow("M250 424 C360 424 420 418 470 416 H586 C640 414 650 402 700 402") + "</g>";
    // akna, bulba, generátor, járókerék
    s += '<g data-p="shaft"><path class="w" d="M570 298 H592 V364 H570 Z"/><path class="ln thin" d="M570 308 H592 M570 318 H592 M570 328 H592 M570 338 H592 M570 348 H592"/>' + dt(598, 336, tr("akna", "shaft"), "start") + "</g>";
    s += '<g data-p="bulb"><path class="w o" d="M510 364 H574 C598 366 608 376 610 ' + YC + " C608 398 598 408 574 410 H510 Z" + '"/><path class="ln thin" d="M516 364 V350 M516 410 V424 M600 372 L614 356 M600 402 L614 418"/><path class="ln m" d="M497 ' + YC + ' H592"/></g>';
    s += '<g data-p="gen" class="e"><rect class="w" x="532" y="368" width="36" height="8" rx="2"/><rect class="w" x="532" y="398" width="36" height="8" rx="2"/><rect class="w m" x="534" y="378" width="32" height="18" rx="2"/><path class="pole" data-k="pole" d="M537 383 H563 M537 391 H563"/>' + dt(524, 442, tr("generátor", "generator"), "start") + "</g>";
    s += '<g data-p="runner"><g class="rot" data-k="rot" style="--rs:2.2s">' + [0, -0.25, -0.5, -0.75].map(function (ph) { return '<g class="bs" style="--ph:' + ph + ";transform-origin:" + RX + "px " + YC + 'px"><g transform="translate(' + RX + " " + YC + ')"><g class="pi">' + blade() + "</g></g></g>"; }).join("") + '</g><path class="w m" d="M510 371 H494 Q474 376 468 ' + YC + ' Q474 398 494 403 H510 Z"/>' + dt(504, 442, tr("járókerék", "runner"), "end") + "</g>";
    // villamos út: bulba – akna – transzformátor – hálózat
    s += '<g data-p="grid" class="e"><path class="elb" d="M556 368 V354 H582 V280 H468"/><path class="el" data-k="el" d="M556 368 V354 H582 V280 H468"/><circle class="w" cx="454" cy="280" r="12"/><circle class="w" cx="438" cy="280" r="12"/>' + dt(464, 258, tr("transzformátor", "transformer"), "middle") + '<path class="elb" d="M426 280 H378 V20"/><path class="el" data-k="el" d="M426 280 H378 V20"/><path class="ln" d="M378 66 V-20 M362 -10 H394 M366 2 H390"/><path class="ln thin" d="M362 -10 Q160 22 -80 4 M394 -10 Q640 26 1100 2"/>' + mu(404, -22, tr("hálózat", "grid"), "start") + "</g>";
    // a két vízszint különbsége
    s += '<g data-p="dim"><path class="ln thin ctl" data-k="d0" d="M0 0"/><path class="ln" data-k="d1" d="M0 0"/>' + k(698, 0, "", "start", "dh") + "</g>";
    return s + '<g data-p="gate">' + gatePanel() + '</g><g data-p="cycle">' + cyclePanel() + '</g><g data-p="moon">' + rangePanel() + "</g>";
  }
  var CAM = { all: [-24, -128, 1090, 675.8], dam: [140, 98, 620, 384.4], level: [120, -30, 800, 496], bulb: [426, 306, 230, 142.6], gate: [-34, 594, 560, 347.2], cycle: [540, 594, 564, 349.7], moon: [1128, 594, 564, 349.7] };

  // ---------------------------------------------------------------- lépések
  function clock(h) { return nf(h, 1) + tr(" óra", " hours"); }
  function steps(st) {
    var p = T.tideAt(st.v), c = T.tideCycle(), lo = T.tideCycle(D.ranges[0]), hi = T.tideCycle(D.ranges[2]), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, m = function (v) { return nf(v, 1) + " m"; }, cap = D.n * D.Pu;
    var cf = D.year * 1000 / (cap * 8760), now = { fill: tr("A kapuk nyitva, a medence telik.", "The gates are open, the basin is filling."), hold: tr("A kapuk zárva, a víz bent vár.", "The gates are closed, the water waits inside."), gen: tr("A turbinák dolgoznak.", "The turbines are working."), wait: tr("A különbség kicsi, a gépek állnak.", "The difference is small, the machines stand still.") }[p.mode];
    var levels = tr("Most a tenger " + m(p.zs) + ", a medence " + m(p.zb) + " magasan áll.", "Now the sea stands at " + m(p.zs) + " and the basin at " + m(p.zb) + ".");
    return [
      { id: "all", cam: "all", on: ["sea", "basin", "dam", "duct", "bulb", "runner", "gen", "grid"], inset: "now", set: 4.5,
        kick: tr("Az egész", "The whole"), title: tr("A Hold emeli a vizet, a gát megfogja", "The Moon lifts the water, the dam catches it"),
        text: tr("<p>A tenger naponta <b>kétszer</b> megemelkedik, és kétszer visszahúzódik. A gát elzár egy öblöt vagy folyótorkolatot: ez a <b>medence</b>.</p><p>Dagálykor a medence megtelik. Apálykor a bent tartott víz a <b>turbinákon</b> át folyik vissza a tengerbe.</p>", "<p>The sea rises <b>twice</b> a day and falls back twice. The dam closes off a bay or a river estuary: this is the <b>basin</b>.</p><p>At high tide the basin fills. At low tide the water kept inside flows back to the sea through the <b>turbines</b>.</p>"),
        calc: tr(now + " A teljesítmény most <b>" + nf(p.P, 0) + " MW</b>.", now + " The power is now <b>" + nf(p.P, 0) + " MW</b>.") + small("Számolt érték a franciaországi La Rance közölt adataival: " + D.n + " gép, egyenként " + D.Pu + " MW, " + D.area + " km²-es medence. A csúszka a dagály óta eltelt idő.", "Calculated with the published data of La Rance in France: " + D.n + " machines of " + D.Pu + " MW each and a basin of " + D.area + " km². The slider is the time since high tide.") },
      { id: "fill", cam: "gate", on: ["gate"], set: 10.5,
        kick: tr("Dagály", "Rising tide"), title: tr("Nyitott kapukon ömlik be a tenger", "The sea pours in through open gates"),
        text: tr("<p>Amikor a tenger magasabban áll, mint a medence, felhúzzák a <b>kapukat</b>. A víz magától folyik be, szivattyú nem kell hozzá.</p><p>A turbinák ilyenkor üresen engedik át a vizet, így a medence gyorsabban telik.</p>", "<p>When the sea stands higher than the basin, the <b>gates</b> are raised. The water flows in by itself, no pump is needed.</p><p>The turbines let the water through without load, so the basin fills faster.</p>"),
        calc: (p.mode === "fill" ? tr("Most másodpercenként <b>" + nf(-p.Q, 0) + " m³</b> víz ömlik be.", "Now <b>" + nf(-p.Q, 0) + " m³</b> of water pour in every second.") : levels) + small("A La Rance közölt legnagyobb értéke nyitott gátnál " + nf(D.open, 0) + " m³/s; a többi számolt. A víz a kisebb különbségnél lassabban folyik.", "The published maximum of La Rance with the dam open is " + nf(D.open, 0) + " m³/s; the rest is calculated. With a smaller difference the water flows more slowly.") },
      { id: "hold", cam: "level", on: ["sea", "basin", "dam", "dim"], inset: "now", set: 2.2,
        kick: tr("Várakozás", "Waiting"), title: tr("Zárt kapuk mögött bent marad a víz", "Behind closed gates the water stays in"),
        text: tr("<p>A dagály tetőzésekor leengedik a kapukat. A tenger lassan süllyedni kezd, a medence szintje <b>marad</b>.</p><p>A gépek addig várnak, amíg a két szint között elég nagy <b>különbség</b> lesz: ez hajtja majd a vizet.</p>", "<p>At the top of the tide the gates are lowered. The sea slowly begins to fall, the level of the basin <b>stays</b>.</p><p>The machines wait until the <b>difference</b> between the two levels is large enough: this will drive the water.</p>"),
        calc: tr("A különbség most <b>" + m(Math.max(0, p.H)) + "</b>; a gépek " + D.Hs + " méternél indulnak.", "The difference is now <b>" + m(Math.max(0, p.H)) + "</b>; the machines start at " + D.Hs + " metres.") + small("Az indulási küszöb a La Rance üzemeltetőjének adata. " + levels, "The starting threshold is given by the operator of La Rance. " + levels) },
      { id: "gen", cam: "dam", on: ["sea", "basin", "dam", "duct", "bulb", "runner", "shaft", "gen", "dim"], inset: "now", set: 4.5,
        kick: tr("Apály", "Falling tide"), title: tr("A víz a gáton át fut vissza a tengerbe", "The water runs back to the sea through the dam"),
        text: tr("<p>A gát aljában széles <b>vízút</b> vezet át. A medence vize ezen át a tenger felé tódul, és útközben megforgatja a járókereket.</p><p>Néhány méter esés kevés, ezért sok víz kell hozzá: a gépek <b>nagyok és lassúak</b>.</p>", "<p>A wide <b>water passage</b> leads through the foot of the dam. The water of the basin rushes through it towards the sea and turns the runner on its way.</p><p>A few metres of head is little, so a lot of water is needed: the machines are <b>large and slow</b>.</p>"),
        calc: tr("Most " + m(Math.max(0, p.H)) + " a különbség, " + nf(Math.max(0, p.Q), 0) + " m³ víz folyik ki másodpercenként: <b>" + nf(p.P, 0) + " MW</b>.", "The difference is now " + m(Math.max(0, p.H)) + ", " + nf(Math.max(0, p.Q), 0) + " m³ of water flow out every second: <b>" + nf(p.P, 0) + " MW</b>.") + small("P = η · ρ · g · Q · H, tengervízzel (ρ = 1025 kg/m³); η = " + nf(ETA, 2) + ", a gép közölt névleges adataiból (" + D.Pu + " MW, " + nf(D.Hr, 2) + " m, " + D.Qr + " m³/s).", "P = η · ρ · g · Q · H with sea water (ρ = 1025 kg/m³); η = " + nf(ETA, 2) + " from the published ratings of the machine (" + D.Pu + " MW, " + nf(D.Hr, 2) + " m, " + D.Qr + " m³/s).") },
      { id: "bulb", cam: "bulb", on: ["bulb", "runner", "gen", "shaft", "duct"], el: true, set: 4.5,
        kick: tr("A gép", "The machine"), title: tr("A generátor a víz alatt, egy acélkörtében ül", "The generator sits under water in a steel bulb"),
        text: tr("<p>A generátort vízhatlan acélburok veszi körül: ez a <b>bulba</b>. A víz körülötte áramlik, így szinte egyenes úton éri el a járókereket.</p><p>A szerelők egy <b>aknán</b> másznak le hozzá a gépcsarnokból. A La Rance-hoz kifejlesztett gépet ma sok folyami erőmű használja.</p>", "<p>The generator is enclosed in a watertight steel shell: the <b>bulb</b>. The water flows around it and reaches the runner on an almost straight path.</p><p>Mechanics climb down to it through a <b>shaft</b> from the machine hall. The machine developed for La Rance is used in many river plants today.</p>"),
        calc: (p.P <= 0 ? tr("Most mind a " + D.n + " gép áll: nem folyik át rajtuk víz.", "All " + D.n + " machines are standing still now: no water flows through them.") : tr("Egy gépre most <b>" + nf(p.P / D.n, 1) + " MW</b> és " + nf(Math.max(0, p.Q) / D.n, 0) + " m³/s jut.", "One machine now gives <b>" + nf(p.P / D.n, 1) + " MW</b> from " + nf(Math.max(0, p.Q) / D.n, 0) + " m³/s.")) + small("Közölt adat: " + D.n + " egyforma gép, egyenként " + D.Pu + " MW.", "Published: " + D.n + " identical machines of " + D.Pu + " MW each.") },
      { id: "both", cam: "dam", on: ["sea", "basin", "dam", "duct", "bulb", "runner", "dim"], inset: "now", set: 12.3,
        kick: tr("Kétirányú gép", "A two-way machine"), title: tr("Szivattyúzni is tud: kevés munkáért sok vizet ad vissza", "It can also pump: a little work brings back a lot"),
        text: tr("<p>A lapátok elfordíthatók, ezért a gép <b>mindkét irányban</b> dolgozhat, beáramló víznél is.</p><p>Dagály végén gyakran <b>szivattyúznak</b>: ilyenkor alig kell emelni a vizet, órákkal később viszont több métert esik.</p>", "<p>The blades can be turned, so the machine can work <b>in both directions</b>, with incoming water too.</p><p>At the end of the rising tide they often <b>pump</b>: the water has to be lifted only a little, but hours later it falls several metres.</p>"),
        calc: tr("Fél métert emelve és 5 méterről visszaengedve egy köbméter víz <b>tízszer</b> annyi energiát ad le, mint amennyibe az emelése kerül.", "Lifted by half a metre and released from 5 metres, a cubic metre of water gives back <b>ten times</b> the energy needed to lift it.") + small("Veszteségek nélkül számolva, példaértékekkel. A csúszka számítása szivattyúzás nélküli, egyirányú üzemre vonatkozik.", "Calculated without losses, with example values. The slider calculation is for one-way operation without pumping.") },
      { id: "cycle", cam: "cycle", on: ["cycle"], set: 4.5,
        kick: tr("Egy árapály menete", "One tide from start to end"), title: tr("Néhány óra termelés, azután várni kell", "A few hours of generation, then a wait"),
        text: tr("<p>A sárga sáv a két vízszint különbsége termelés közben. Amikor elfogy, a gépek leállnak, és a következő dagályt várják.</p><p>Két dagály között " + nf(D.T, 1) + " óra telik el, ezért a termelés mindennap nagyjából <b>50 perccel később</b> kezdődik.</p>", "<p>The yellow band is the difference between the two levels during generation. When it runs out, the machines stop and wait for the next tide.</p><p>There are " + nf(D.T, 1) + " hours between two high tides, so generation starts about <b>50 minutes later</b> each day.</p>"),
        calc: tr("Átlagos árapálynál <b>" + clock(c.hours) + "</b> termelés jut egy dagályra, ez <b>" + nf(c.E, 0) + " MWh</b>. " + levels, "At an average tide there are <b>" + clock(c.hours) + "</b> of generation per tide, which gives <b>" + nf(c.E, 0) + " MWh</b>. " + levels) + small("Számolt érték egyirányú üzemre, " + nf(D.R, 1) + " m-es átlagos árapály-különbséggel.", "Calculated for one-way operation with the average tidal range of " + nf(D.R, 1) + " m.") },
      { id: "moon", cam: "moon", on: ["moon"], set: 4.5,
        kick: tr("A Hold és a Nap", "The Moon and the Sun"), title: tr("Kétszer akkora árapály, csaknem négyszer annyi energia", "Twice the tide, almost four times the energy"),
        text: tr("<p>Újhold és telihold idején a Hold és a Nap <b>együtt</b> húzza a vizet: nagy az árapály. Félholdkor egymás ellen dolgoznak, és kicsi.</p><p>Nagy árapálynál több víz jön be, és magasabbról is esik. Ezért nő ilyen gyorsan az energia.</p>", "<p>At new and full moon the Moon and the Sun pull the water <b>together</b>: the tide is large. At half moon they work against each other and it is small.</p><p>A large tide brings in more water, and the water falls from higher too. This is why the energy grows so fast.</p>"),
        calc: tr(nf(D.ranges[0], 0) + " m-es különbségnél <b>" + nf(lo.E, 0) + " MWh</b>, " + nf(D.ranges[2], 0) + " m-esnél <b>" + nf(hi.E, 0) + " MWh</b> egy dagályból.", "<b>" + nf(lo.E, 0) + " MWh</b> from one tide with a range of " + nf(D.ranges[0], 0) + " m, <b>" + nf(hi.E, 0) + " MWh</b> with " + nf(D.ranges[2], 0) + " m.") + small("Számolt értékek. A La Rance-nál a legnagyobb közölt különbség " + nf(D.top, 1) + " m.", "Calculated values. The largest published range at La Rance is " + nf(D.top, 1) + " m.") },
      { id: "why", cam: "all", on: ["sea", "basin", "dam", "duct", "bulb", "runner", "gen", "grid"], set: 7.5,
        kick: tr("Miért ritka?", "Why is it rare?"), title: tr("Évekre előre kiszámítható, mégis alig van belőle", "Predictable for years ahead, yet there are hardly any"),
        text: tr("<p>Nem függ az időjárástól: az árapály <b>évekre előre</b> kiszámítható. De csak ott éri meg, ahol nagy az árapály, és egy öböl könnyen elzárható.</p><p>A gát a torkolat <b>élővilágát</b> is megváltoztatja: más a sótartalom, a vízmozgás és az iszap lerakódása.</p>", "<p>It does not depend on the weather: the tide can be calculated <b>years ahead</b>. But it only pays where the tide is large and a bay is easy to close off.</p><p>The dam also changes the <b>life of the estuary</b>: the salinity, the movement of the water and the settling of mud.</p>"),
        calc: tr("Évente nagyjából <b>" + nf(D.year, 0) + " GWh</b>: átlagosan a " + nf(cap, 0) + " MW <b>" + nf(100 * cf, 0) + " %-a</b>.", "About <b>" + nf(D.year, 0) + " GWh</b> a year: on average <b>" + nf(100 * cf, 0) + "%</b> of the " + nf(cap, 0) + " MW.") + small("Közölt éves termelés (La Rance), az arány ebből számolva. Európában ez az egyetlen ekkora árapály-erőmű.", "Published annual output (La Rance), the share calculated from it. It is the only tidal plant of this size in Europe.") }
    ];
  }
  function nowInset(st) {
    var c = T.tideCycle(), p = T.tideAt(st.v), X = function (t) { return (4 + 242 * t / D.T).toFixed(1); }, Y = function (z) { return (84 - 6 * z).toFixed(1); }, a = "", b = "", F = ' font-size="10.5" font-family="inherit"';
    c.rows.forEach(function (r, i) { if (i % 15) return; a += (a ? " L" : "M") + X(r.t) + " " + Y(r.zs); b += (b ? " L" : "M") + X(r.t) + " " + Y(r.zb); });
    return "<h4>" + tr("A tenger és a medence szintje", "Level of the sea and the basin") + '</h4><svg viewBox="0 0 250 104"><path d="' + a + '" fill="none" stroke="#5aa8ff" stroke-width="2"/><path d="' + b + '" fill="none" stroke="#4fd1c5" stroke-width="2"/><path d="M' + X(p.t) + ' 8 V84" stroke="#7a918b"/><circle cx="' + X(p.t) + '" cy="' + Y(p.zs) + '" r="4" fill="#5aa8ff"/><circle cx="' + X(p.t) + '" cy="' + Y(p.zb) + '" r="4" fill="#4fd1c5"/><text x="4" y="98" fill="#5aa8ff"' + F + ">" + tr("tenger ", "sea ") + nf(p.zs, 1) + ' m</text><text x="246" y="98" text-anchor="end" fill="#4fd1c5"' + F + ">" + tr("medence ", "basin ") + nf(p.zb, 1) + " m</text></svg>";
  }

  function apply(st, c) {
    var p = T.tideAt(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, show = function (id, on) { each(id, function (e) { e.style.display = on ? "" : "none"; }); }, y0 = lev(p.zs), y1 = lev(p.zb), H = Math.abs(p.H), gen = p.mode === "gen", fill = p.mode === "fill";
    each("sea", function (e) { e.style.transform = "translateY(" + (-16 * p.zs).toFixed(1) + "px)"; }); each("basin", function (e) { e.style.transform = "translateY(" + (-16 * p.zb).toFixed(1) + "px)"; });
    each("gs", function (e) { e.style.transform = "translateY(" + (-11 * p.zs).toFixed(1) + "px)"; }); each("gb", function (e) { e.style.transform = "translateY(" + (-11 * p.zb).toFixed(1) + "px)"; });
    each("gate", function (e) { e.style.transform = "translateY(" + (fill ? -104 : 0) + "px)"; }); show("gw", fill); show("gf", fill); show("m-gen", gen); show("m-fill", fill); show("el", gen);
    each("gt", function (e) { e.textContent = fill ? tr("a kapu nyitva", "the gate is open") : tr("a kapu zárva", "the gate is closed"); });
    each("rot", function (e) { e.classList.toggle("still", !gen && !fill); e.style.setProperty("--rs", gen ? "2.2s" : "5s"); }); each("pole", function (e) { e.style.animationPlayState = gen ? "" : "paused"; });
    each("d0", function (e) { e.setAttribute("d", "M330 " + y0.toFixed(1) + " H716 M640 " + y1.toFixed(1) + " H716"); });
    each("d1", function (e) { e.setAttribute("d", H > 0.6 ? "M688 " + y0.toFixed(1) + " V" + y1.toFixed(1) + " M682 " + y0.toFixed(1) + " H694 M682 " + y1.toFixed(1) + " H694" : "M688 " + y0.toFixed(1) + " h.1"); });
    each("dh", function (e) { e.setAttribute("y", (H < 1.4 ? Math.min(y0, y1) - 12 : (y0 + y1) / 2 + 5).toFixed(1)); e.textContent = nf(H, 1) + " m"; });
    each("cm", function (e) { e.setAttribute("d", "M" + px(p.t) + " 636 V" + BY); }); each("cs", function (e) { e.setAttribute("cx", px(p.t)); e.setAttribute("cy", pz(p.zs)); }); each("cb", function (e) { e.setAttribute("cx", px(p.t)); e.setAttribute("cy", pz(p.zb)); });
  }

  T.register("tidal", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 12.4, step: 0.1, def: 4.5, hu: "Idő a dagály óta", en: "Time since high tide", fmt: function (v) { return nf(v, 1) + tr(" óra", " h"); } },
    insets: [{ id: "now", pos: "l", w: 250, dyn: true, html: nowInset }],
    aria: function () { return tr("Árapály-erőmű animált metszete a tengerrel, a gáttal, a vízbe merülő géppel és a medencével, lépésenként nagyítva", "Animated section of a tidal power plant with the sea, the dam, the submerged machine and the basin, zoomed step by step"); },
    src: function () { return tr("A La Rance (Franciaország) közölt adataival számolt, szemléltető menet; nem mérés, és nem méretarányos rajz.", "Illustrative cycle calculated with the published data of La Rance (France); not a measurement, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

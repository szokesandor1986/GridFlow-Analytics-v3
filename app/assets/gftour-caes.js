/* EuroPhase – vezetett jelenet: sűrített levegős tározó két változatban (E16), a GFTour nyilvántartásába regisztrálva.
   dia: diabatikus (a sűrítés hője elvész, kisütéskor földgázt éget); adi: adiabatikus (a sűrítés hőjét hőtároló őrzi meg, nincs tüzelés).
   A csúszka egy példanap órája: éjjel és délelőtt tölt, este kisüt; a kaverna nyomása ebből következik.
   A fizika tiszta függvény (GFTour.caesPhysics); a kiinduló adatok a huntorfi erőmű közölt értékeihez igazodnak (docs/40), de a gép példagép. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika
  // Közölt kiindulás (Huntorf): 310 000 m³ kaverna, 108 kg/s töltés, 417 kg/s kisütés, 48–66 bar, turbina: 41,3 bar és 763 K, majd 12,8 bar és 1218 K.
  // Feltevés: 0,80 kompresszor- és 0,89 turbinahatásfok, 0,985 villamos gép, 40 °C-os kavernalevegő, 25 K hőfoklépcső a hőtárolóban.
  var RA = 287, KA = 1.4, CPA = 1.005, KG = 1.333, CPG = 1.148, CPH = 1.06, PA = 1.013, TI = 288, TS = 308, TCAV = 313;
  var VOL = 310000, P0 = 48, P1 = 66, MC = 108, MT = 417, EC = 0.80, ET = 0.89, EM = 0.985, PHP = 41.3, PLP = 12.8, THP = 763, TLP = 1218, PINCH = 25, CO2 = 56.1, H0 = 1, H1 = 18;
  var M = VOL * (P1 - P0) * 1e5 / (KA * RA * TCAV), TC = M / MC / 3600, TD = M / MT / 3600;
  function rise(r, T1) { return T1 * (Math.pow(r, (KA - 1) / KA) - 1) / EC; }
  function drop(r, T1, k) { return T1 * ET * (1 - Math.pow(r, -(k - 1) / k)); }
  /** a kompresszor fajlagos munkája (kJ/kg) és fokozatonkénti kilépő hőmérséklete p bar kavernanyomásnál */
  function comp(p, stages) { var r = Math.pow(p / PA, 1 / stages), w = 0, out = [], i, d; for (i = 0; i < stages; i++) { d = rise(r, i ? TS : TI); w += CPA * d; out.push((i ? TS : TI) + d); } return { w: w, T: out }; }
  function power(p, v) { return MC * comp(p, v === "adi" ? 2 : 3).w / EM / 1e3; }
  function charge(v) { var n = 200, e = 0, i; for (i = 0; i < n; i++) e += power(P0 + (P1 - P0) * (i + 0.5) / n, v) * TC / n; return e; }
  var dia = (function () {
    var d1 = drop(PHP / PLP, THP, KG), T2 = THP - d1, d2 = drop(PLP / PA, TLP, KG), PT = MT * CPG * (d1 + d2) * EM / 1e3, QG = MT * (CPH * (THP - TCAV) + CPG * (TLP - T2)) / 1e3, IN = charge("dia");
    return { PT: PT, QG: QG, GAS: QG / PT, IN: IN, OUT: PT * TD, EL: IN / (PT * TD), CO2: QG / PT * 3.6 * CO2 / 1e3, T2: T2, TOUT: TLP - d2, PC0: power(P0, "dia"), PC1: power(P1, "dia") };
  })();
  var adi = (function () {
    var c = comp((P0 + P1) / 2, 2), A = c.T[1] - PINCH, B = c.T[0] - PINCH, r = Math.sqrt(PHP / PA), d1 = drop(r, A, KA), d2 = drop(r, B, KA), PT = MT * CPA * (d1 + d2) * EM / 1e3, IN = charge("adi");
    return { PT: PT, QG: 0, GAS: 0, IN: IN, OUT: PT * TD, EL: IN / (PT * TD), CO2: 0, T: c.T[1], A: A, B: B, TOUT: B - d2, PC0: power(P0, "adi"), PC1: power(P1, "adi"),
      QIN: MC * CPA * (c.T[0] + c.T[1] - 2 * TCAV) / 1e3 * TC, QOUT: MT * CPA * (A - TCAV + B - (A - d1)) / 1e3 * TD };
  })();
  /** h: a példanap órája (0–24). P: a villamos gép teljesítménye a hálózat felől (+ betáplál, − felvesz). */
  T.caesPhysics = function (h, variant) {
    h = clamp(+h || 0, 0, 24);
    var v = variant === "adi" ? "adi" : "dia", c = v === "adi" ? adi : dia, up = clamp((h - H0) / TC, 0, 1), down = clamp((h - H1) / TD, 0, 1), soc = up - down, p = P0 + (P1 - P0) * soc;
    var mode = h >= H0 && up < 1 ? "charge" : h >= H1 && down < 1 ? "run" : "stop", w = comp(p, v === "adi" ? 2 : 3);
    return { h: h, mode: mode, soc: soc, p: p, m: M * soc, mc: mode === "charge" ? MC : 0, mt: mode === "run" ? MT : 0, P: mode === "charge" ? -power(p, v) : mode === "run" ? c.PT : 0, gas: mode === "run" ? c.QG : 0,
      heat: mode === "charge" ? MC * (w.w - CPA * (TCAV - TI)) / 1e3 : 0, T: w.T[w.T.length - 1], left: soc * TD, rpm: mode === "stop" ? 0 : 3000 };
  };
  T.CAES = { V: VOL, P0: P0, P1: P1, MC: MC, MT: MT, M: M, TC: TC, TD: TD, H0: H0, H1: H1, COLD: TCAV - drop(PHP / PA, TCAV, KA) - 273, dia: dia, adi: adi };
  var C = T.CAES;

  // ---------------------------------------------------------------- a rajz: fent a gépsor, lent a két sókaverna
  var AX = 205;
  function row(xs, half) { return xs.map(function (x, i) { var r = half(x) - 4; return '<g class="bs" style="--ph:' + (-((i * 0.31) % 1)).toFixed(2) + ";transform-origin:" + x + "px " + AX + 'px"><path class="ln bl" d="M' + x + " " + (AX - r).toFixed(1) + " V" + (AX + r).toFixed(1) + '"/></g>'; }).join(""); }
  function body(x0, r0, x1, r1) { return "M" + x0 + " " + (AX - r0) + " L" + x1 + " " + (AX - r1) + " V" + (AX + r1) + " L" + x0 + " " + (AX + r0) + " Z"; }
  function flame(cx, cy, k) { return '<path class="flame" d="M' + cx + " " + cy + " c" + (-9 * k) + " " + (-10 * k) + " " + (-4 * k) + " " + (-20 * k) + " 0 " + (-30 * k) + " c" + (2 * k) + " " + (8 * k) + " " + (12 * k) + " " + (14 * k) + " " + (10 * k) + " " + (24 * k) + " c" + (-2 * k) + " " + (4 * k) + " " + (-6 * k) + " " + (6 * k) + " " + (-10 * k) + " " + (6 * k) + 'Z"/>'; }
  var CAV = [[360, 40, 456, 592], [560, 45, 446, 606]];
  function cave(c) { var x = c[0], r = c[1], a = c[2], b = c[3]; return "M" + x + " " + a + " C" + (x + r * 0.9) + " " + (a + 6) + " " + (x + r) + " " + (a + 40) + " " + (x + r) + " " + (a + 74) + " C" + (x + r) + " " + (b - 22) + " " + (x + r * 0.8) + " " + b + " " + x + " " + b + " C" + (x - r * 0.8) + " " + b + " " + (x - r) + " " + (b - 22) + " " + (x - r) + " " + (a + 74) + " C" + (x - r) + " " + (a + 40) + " " + (x - r * 0.9) + " " + (a + 6) + " " + x + " " + a + "Z"; }
  // a pontok a kaverna levegője: halványan a párnalevegő (mindig bent marad), fényesen a használható készlet
  function dots(c) {
    var s = "", i, n = 0, hal = function (k, b) { var q = 0, f = 1 / b; while (k) { q += f * (k % b); k = Math.floor(k / b); f /= b; } return q; };
    for (i = 1; n < 46 && i < 400; i++) { var t = 0.14 + 0.8 * hal(i, 2), u = 2 * hal(i, 3) - 1, w = Math.pow(1 - Math.pow(Math.abs(2 * t - 1), 2.6), 0.5) * 0.8; if (Math.abs(u) > w) continue; s += '<circle class="dt' + (n % 3 === 0 ? " base" : "") + '" cx="' + (c[0] + u * c[1]).toFixed(1) + '" cy="' + (c[2] + t * (c[3] - c[2])).toFixed(1) + '" r="1.9"/>'; n++; }
    return s;
  }
  function pipe(cls, d) { return '<path class="tun ap ' + cls + '" d="' + d + '"/>'; }
  function flow(cls, d) { return '<path class="air fl ' + cls + '" d="' + d + '"/>'; }
  function svg() {
    var s = "", W = function (cls, a, b) { return flow(cls, "M" + a + " V" + b); };
    // talaj, fedőkőzet, só
    s += '<path class="ground" d="M-600 330 H1700 V1100 H-600 Z"/><path class="salt" d="M-600 436 C-200 428 60 440 300 430 C560 420 800 438 1700 428 V1100 H-600 Z"/><text x="150" y="480" class="mu">' + tr("kősó", "rock salt") + "</text>";
    s += '<path class="ln thin" d="M-600 378 C-100 370 300 386 700 376 C1000 370 1300 380 1700 374"/>';
    // légbeszívás és kompresszor
    s += '<g data-p="inlet"><rect class="w t" x="96" y="108" width="62" height="30" rx="3"/><path class="ln thin" d="M106 112 V134 M116 112 V134 M126 112 V134 M136 112 V134 M146 112 V134 M127 138 V160"/>' + flow("c", "M127 90 V164") + '<text x="90" y="128" class="mu" text-anchor="end">' + tr("levegő be", "air in") + "</text></g>";
    s += '<g data-p="comp"><path class="w" d="' + body(116, 48, 206, 30) + '"/><g class="rot" data-k="rotc">' + row([128, 142, 156, 170, 184, 196], function (x) { return 48 - 0.2 * (x - 116); }) + '</g><path class="w" d="' + body(228, 26, 294, 16) + '"/><g class="rot" data-k="rotc">' + row([238, 250, 262, 274, 285], function (x) { return 26 - 0.15 * (x - 228); }) + "</g>" +
      '<text x="196" y="146" class="k" text-anchor="middle">' + tr("kompresszor", "compressor") + "</text></g>";
    // villamos gép két tengelykapcsolóval, kivezetés
    s += '<g data-p="gen" class="e"><rect class="w" x="396" y="160" width="124" height="88" rx="5"/><g class="rot" data-k="rotg"><path class="pole" d="M408 182 H508 M408 205 H508 M408 228 H508"/></g><text x="458" y="152" class="k" text-anchor="middle">' + tr("motor-generátor", "motor-generator") + "</text></g>";
    s += '<g data-p="shaft"><path class="ln m" d="M108 205 H326 M356 205 H396 M520 205 H566 M596 205 H858"/><g data-k="cl1"><rect class="w m" x="326" y="188" width="10" height="34" rx="2"/></g><rect class="w m" x="346" y="188" width="10" height="34" rx="2"/><rect class="w m" x="566" y="188" width="10" height="34" rx="2"/><g data-k="cl2"><rect class="w m" x="586" y="188" width="10" height="34" rx="2"/></g>' +
      '<text x="341" y="180" class="mu" text-anchor="middle">' + tr("kapcsoló", "clutch") + '</text><text x="581" y="180" class="mu" text-anchor="middle">' + tr("kapcsoló", "clutch") + "</text></g>";
    // turbina két fokozatban, kilépő levegő
    s += '<g data-p="turb"><path class="w" d="' + body(640, 18, 698, 32) + '"/><g class="rot" data-k="rott">' + row([650, 662, 674, 686], function (x) { return 18 + 0.24 * (x - 640); }) + '</g><path class="w" d="' + body(752, 34, 846, 58) + '"/><g class="rot" data-k="rott">' + row([764, 780, 796, 812, 830], function (x) { return 34 + 0.255 * (x - 752); }) + "</g>" +
      '<path class="ln m" d="M632 205 H858"/><text x="668" y="164" class="mu" text-anchor="middle">' + tr("nagy nyomású", "high pressure") + '</text><text x="794" y="138" class="mu" text-anchor="middle">' + tr("kis nyomású", "low pressure") + '</text><text x="736" y="116" class="k" text-anchor="middle">' + tr("turbina", "turbine") + "</text></g>";
    s += '<g data-p="stack"><path class="w t" d="M846 147 L866 128 V282 L846 263 Z"/><rect class="w o" x="884" y="64" width="34" height="266"/><path class="ln thin" d="M866 196 H884 M866 214 H884"/><text x="926" y="126" class="mu">' + tr("kilépő", "exhaust") + '</text><text x="926" y="141" class="mu">' + tr("levegő", "air") + "</text>" + '<path class="air hot fl d dia-only" d="M846 205 H901 V76"/>' + flow("d adi-only", "M846 205 H901 V76") + "</g>";
    // a levegő útja a kavernákig és vissza
    s += '<g data-p="pipe">' + pipe("dia-only", "M304 302 V360 H610 V284 H640") + pipe("adi-only", "M294 252 H610 M460 354 V360 M360 360 H560 M610 252 H648 V226") + "</g>";
    s += '<g data-p="well">' + pipe("", "M360 360 V462") + pipe("", "M560 360 V452") + '<path class="w t" d="M352 372 L368 388 V372 L352 388 Z M552 372 L568 388 V372 L552 388 Z"/><path class="ln" d="M350 414 L370 408 M350 420 L370 414 M550 414 L570 408 M550 420 L570 414"/></g>';
    s += '<g data-p="cav">' + CAV.map(function (c) { return '<path class="w o cav" d="' + cave(c) + '"/>' + dots(c); }).join("") + '<text x="360" y="612" class="mu" text-anchor="middle">140 000 m³</text><text x="560" y="626" class="mu" text-anchor="middle">170 000 m³</text><text x="460" y="530" class="k" text-anchor="middle">' + tr("sókavernák", "salt caverns") + "</text></g>";
    s += '<g data-p="dim"><path class="ln thin" d="M700 330 V446 M692 330 H708 M692 446 H708"/><path class="ln" d="M692 392 L708 386 M692 399 L708 393"/><text x="714" y="394">' + tr("650–800 m mélyen", "650–800 m deep") + "</text></g>";
    // diabatikus: hűtők, hulladékhő, szabályozószelep, két égőtér, földgáz
    s += '<g data-p="cool" class="dia-only"><path class="ln" d="M206 234 V279 M232 279 V226 M290 220 V268 M304 302 V312"/><rect class="w t" x="196" y="262" width="46" height="34" rx="4"/><rect class="w t" x="276" y="268" width="46" height="34" rx="4"/><path class="ln thin" d="M203 272 H235 M203 279 H235 M203 286 H235 M283 278 H315 M283 285 H315 M283 292 H315"/>' + flow("hot c", "M206 234 V272") + flow("c", "M232 279 V226") + flow("hot c", "M290 220 V278") + flow("c", "M304 285 V312") +
      '<path class="air hot fl c" d="M196 279 H120 M276 292 H250 V312 H120"/><text x="112" y="283" class="mu" text-anchor="end">' + tr("elvesző hő", "heat lost") + '</text><text x="262" y="258" class="mu" text-anchor="middle">' + tr("hűtők", "coolers") + "</text></g>";
    var VT = tr("szabályozószelep", "control valve") + "</text></g>";
    s += '<g data-p="valve"><g class="dia-only"><path class="w t" d="M601 314 L619 330 V314 L601 330 Z"/><text x="596" y="326" class="mu" text-anchor="end">' + VT + '<g class="adi-only"><path class="w t" d="M562 243 L580 261 V243 L562 261 Z"/><text x="571" y="279" class="mu" text-anchor="middle">' + VT + "</g>";
    s += '<g data-p="fuel" class="dia-only"><path class="ln thin" d="M1010 346 H660 V306 M732 346 V306"/><path class="air gas fl d" d="M1010 346 H732 V306"/><path class="air gas fl d" d="M732 346 H660 V306"/><text x="800" y="362" class="mu">' + tr("földgáz", "natural gas") + "</text></g>";
    s += '<g data-p="comb" class="dia-only"><path class="ln" d="M650 262 V226 M692 236 V252 H706 V284 H712 M752 284 H766 V242"/><rect class="w" x="640" y="262" width="42" height="44" rx="10"/><rect class="w" x="712" y="262" width="42" height="44" rx="10"/><g data-k="fire">' + flame(653, 300, 0.75) + flame(668, 301, 0.9) + flame(725, 300, 0.85) + flame(740, 301, 1) + "</g>" + '<path class="air hot fl d" d="M650 262 V226"/><path class="air hot fl d" d="M692 236 V252 H706 V284 H712"/><path class="air hot fl d" d="M754 284 H766 V242"/><text x="697" y="322" class="mu" text-anchor="middle">' + tr("égőterek", "combustors") + "</text></g>";
    // adiabatikus: két hőtároló torony kőágyas töltettel
    s += '<g data-p="tes" class="adi-only"><path class="ln" d="M290 220 V252 M437 252 V262 M483 252 V262 M437 340 V352 H483 V340 M694 236 V262 H766 V242"/>' + [420, 466].map(function (x) { var q = "", i, j; for (i = 0; i < 6; i++) for (j = 0; j < 3; j++) q += '<circle class="stone" cx="' + (x + 7 + j * 10 + (i % 2) * 3) + '" cy="' + (272 + i * 12) + '" r="4.6"/>'; return '<rect class="w" x="' + x + '" y="262" width="34" height="78" rx="6"/>' + q; }).join("") +
      '<text x="512" y="298" class="k">' + tr("hőtároló", "heat store") + '</text><text x="512" y="313" class="mu">' + tr("kőágy, kb. 300 °C", "rock bed, about 300 °C") + "</text>" + flow("d", "M694 236 V262 H766 V242") + "</g>";
    // áramlás: c = töltés, d = kisütés
    s += flow("c dia-only", "M304 312 V360 H360 V470") + flow("c dia-only", "M304 360 H560 V460") + flow("d dia-only", "M360 470 V360 H610 V284 H640") + flow("d dia-only", "M560 460 V360 H610");
    s += flow("hot c adi-only", "M290 220 V252 H437 V262") + flow("hot c adi-only", "M437 252 H483 V262") + flow("c adi-only", "M437 340 V352 H460 V360 H360 V470") + flow("c adi-only", "M460 360 H560 V460") + flow("d adi-only", "M360 470 V360 H460 V352 H437 V340") + flow("d adi-only", "M560 460 V360 H460 V352 H483 V340") + '<path class="air hot fl d adi-only" d="M437 262 V252 H648 V226"/>';
    // villamos kivezetés
    s += '<g data-p="trafo" class="e"><circle class="w" cx="458" cy="118" r="12"/><circle class="w" cx="458" cy="102" r="12"/><text x="478" y="114" class="mu">' + tr("transzformátor", "transformer") + '</text></g><path class="elb" d="M458 142 V130 M458 90 V76 H52"/><path class="el fe" d="M458 142 V130 M458 90 V76 H52"/>';
    s += '<g data-p="grid"><path class="w t" d="M24 330 L34 56 H38 L48 330" style="fill:none"/><path class="ln" d="M4 76 H68 M12 98 H60 M29 210 L45 160 M43 210 L27 160"/><path class="ln thin" d="M4 76 Q-60 88 -160 74"/><text x="36" y="48" class="mu" text-anchor="middle">' + tr("hálózat", "grid") + "</text></g>";
    s += '<text x="860" y="630" text-anchor="middle" class="mu">' + tr("Nem méretarányos rajz.", "Not to scale.") + "</text>";
    return s;
  }
  // minden kamera 1000 : 620 arányú
  var CAM = { all: [0, 30, 1000, 620], comp: [10, 60, 560, 347.2], heat: [40, 165, 330, 204.6], tes: [280, 150, 400, 248], cav: [140, 300, 560, 347.2], burn: [500, 160, 370, 229.4], turb: [550, 80, 420, 260.4], gen: [290, 90, 340, 210.8], grid: [-255, 10, 800, 496] };

  // ---------------------------------------------------------------- a lépések
  var two = function (n) { return (n < 10 ? "0" : "") + n; }, clock = function (h) { var m = Math.round(h * 60); return two(Math.floor(m / 60)) + ":" + two(m % 60); }, deg = function (K) { return nf(Math.round((K - 273) / 10) * 10, 0) + " °C"; };
  function state(p, a) {
    if (p.mode === "stop") return tr("Most <b>áll</b>, a kaverna nyomása " + nf(p.p, 0) + " bar.", "It is <b>standing still</b> now; the cavern pressure is " + nf(p.p, 0) + " bar.");
    if (p.mode === "charge") return tr("A motor <b>" + nf(-p.P, 0) + " MW</b>-ot vesz fel, és másodpercenként " + nf(p.mc, 0) + " kg levegőt sűrít.", "The motor takes <b>" + nf(-p.P, 0) + " MW</b> and compresses " + nf(p.mc, 0) + " kg of air per second.");
    return tr("A generátor <b>" + nf(p.P, 0) + " MW</b>-ot ad, másodpercenként " + nf(p.mt, 0) + " kg levegővel" + (a ? "." : " és <b>" + nf(p.gas, 0) + " MW</b> földgázzal."), "The generator delivers <b>" + nf(p.P, 0) + " MW</b>, using " + nf(p.mt, 0) + " kg of air per second" + (a ? "." : " and <b>" + nf(p.gas, 0) + " MW</b> of natural gas."));
  }
  function steps(st) {
    var a = st.variant === "adi", c = a ? adi : dia, p = T.caesPhysics(st.v, st.variant), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; };
    return [
      { id: "store", cam: "all", on: ["cav", "well", "dim"], set: 15, want: "stop",
        kick: tr("Kaverna", "Cavern"), title: tr("Összenyomott levegő: ez a tárolt energia", "Compressed air: this is the stored energy"),
        text: tr("<p>A kősóba vízzel üreget oldanak, ez a <b>sókaverna</b>. A só nem engedi át a levegőt, ezért nagy nyomáson is bent marad.</p><p>Amikor sok a villamos energia, levegőt sűrítenek bele. Amikor kevés, a kiáramló levegő turbinát hajt.</p>",
          "<p>Water is used to dissolve a cavity in rock salt: the <b>salt cavern</b>. Salt is airtight, so the air stays inside even at high pressure.</p><p>When there is plenty of electricity, air is compressed into it. When there is little, the air flowing out drives a turbine.</p>"),
        calc: tr("Tele kavernából kb. <b>" + nf(Math.round(C.M / 1e5) * 100, 0) + " tonna</b> levegő vehető ki, ez teljes teljesítményen <b>" + nf(C.TD, 1) + " óra</b> termelésre elég.", "A full cavern yields about <b>" + nf(Math.round(C.M / 1e5) * 100, 0) + " tonnes</b> of air, enough for <b>" + nf(C.TD, 1) + " hours</b> of generation at full power.") +
          small("310 000 m³, 66 és 48 bar között. A többi levegő párnaként bent marad, mert az tartja a só falát.", "310,000 m³, between 66 and 48 bar. The rest stays inside as a cushion, because it supports the salt walls.") },
      { id: "comp", cam: "comp", on: ["comp", "inlet", "gen", "shaft"], el: true, set: 6, want: "charge",
        kick: tr("Töltés", "Charging"), title: tr("Többlet van: a motor levegőt sűrít", "There is a surplus: the motor compresses air"),
        text: tr("<p>A villamos gép most motor. A <b>kompresszort</b> hajtja, amely a külső levegőt több fokozatban nagy nyomásra sűríti.</p><p>A töltés lassú: a kompresszor másodpercenként negyedannyi levegőt szállít, mint amennyit a turbina majd felhasznál.</p>",
          "<p>The electrical machine is now a motor. It drives the <b>compressor</b>, which brings outside air to a high pressure in several stages.</p><p>Charging is slow: per second, the compressor moves a quarter of the air the turbine will use later.</p>"),
        calc: state(p, a) + small("A felvett teljesítmény a kaverna nyomásával együtt nő: " + nf(c.PC0, 0) + " MW-ról " + nf(c.PC1, 0) + " MW-ra. A teljes töltés " + nf(TC, 1) + " óra.", "The power taken grows with the cavern pressure: from " + nf(c.PC0, 0) + " MW to " + nf(c.PC1, 0) + " MW. A full charge takes " + nf(TC, 1) + " hours.") },
      { id: "heat", cam: a ? "tes" : "heat", on: a ? ["tes", "comp", "pipe"] : ["cool", "comp"], set: 6, want: "charge",
        kick: tr("A sűrítés hője", "Heat of compression"), title: a ? tr("A hőt eltárolják, nem dobják el", "The heat is stored, not thrown away") : tr("A sűrítés hője kárba vész", "The heat of compression is lost"),
        text: a ? tr("<p>A levegő sűrítés közben felforrósodik. A <b>hőtárolós</b> (adiabatikus) változat ezt a hőt kőágyban vagy más tárolóban őrzi meg, és lehűtve engedi le a levegőt a kavernába.</p><p>Svájcban egy alagútban próbálták ki; Kínában már nagy erőművek is épültek így.</p>",
            "<p>Air heats up when it is compressed. The version with a <b>heat store</b> (adiabatic) keeps this heat in a bed of rock or another store, and lets the cooled air down into the cavern.</p><p>It was tested in a tunnel in Switzerland; in China, large plants have already been built this way.</p>")
          : tr("<p>A levegő sűrítés közben felforrósodik, de a kavernába csak lehűtve engedhető. A <b>diabatikus</b> változatban <b>hűtők</b> viszik el a hőt, és az a környezetbe kerül.</p><p>Ezt a hőt kisütéskor pótolni kell. Ezért éget majd földgázt.</p>",
            "<p>Air heats up when it is compressed, but it may only enter the cavern cooled. In the <b>diabatic</b> version, <b>coolers</b> remove the heat, and it ends up in the environment.</p><p>This heat has to be replaced when discharging. That is why the plant will burn natural gas.</p>"),
        calc: (p.mode === "charge" ? tr((a ? "Most <b>" + nf(p.heat, 0) + " MW</b> hő kerül a tárolóba, " : "Most <b>" + nf(p.heat, 0) + " MW</b> hő vész el, ") + "miközben a motor " + nf(-p.P, 0) + " MW-ot vesz fel.", (a ? "Right now <b>" + nf(p.heat, 0) + " MW</b> of heat goes into the store " : "Right now <b>" + nf(p.heat, 0) + " MW</b> of heat is lost ") + "while the motor takes " + nf(-p.P, 0) + " MW.") : tr("Most nem sűrít, ezért hő sem keletkezik.", "It is not compressing now, so no heat is produced.")) +
          small("A levegő az utolsó fokozat után kb. " + deg(p.T) + ". " + (a ? "Két fokozat, mindkettő után hőtároló." : "Három fokozat, mindegyik után hűtő."), "After the last stage the air is at about " + deg(p.T) + ". " + (a ? "Two stages, each followed by a heat store." : "Three stages, each followed by a cooler.")) },
      { id: "cav", cam: "cav", on: ["cav", "well", "dim"], inset: "day", set: 12, want: "charge",
        kick: tr("Készlet", "Level"), title: tr("A nyomás mutatja, mennyi van még", "The pressure shows how much is left"),
        text: tr("<p>A kaverna térfogata állandó, ezért a készletet a <b>nyomás</b> jelzi. Töltéskor nő, kisütéskor csökken.</p><p>A halvány pontok a párnalevegőt, a fényesek a használható készletet mutatják. Húzd a csúszkát végig a napon.</p>",
          "<p>The volume of the cavern is constant, so the <b>pressure</b> tells how much is stored. It rises when charging and falls when discharging.</p><p>The faint dots are the cushion air, the bright ones the usable stock. Drag the slider through the day.</p>"),
        calc: tr("A nyomás <b>" + nf(p.p, 1) + " bar</b>, a használható készlet <b>" + nf(100 * p.soc, 0) + "\u00a0%</b>. Ez teljes teljesítményen " + nf(p.left, 1) + " óra.", "The pressure is <b>" + nf(p.p, 1) + " bar</b>, the usable stock <b>" + nf(100 * p.soc, 0) + "%</b>. That is " + nf(p.left, 1) + " hours at full power.") +
          small("Δm = V · Δp / (γ · R · T), γ = 1,4: a gyorsan kiengedett levegő a kavernában lehűl.", "Δm = V · Δp / (γ · R · T), γ = 1.4: air released quickly cools down in the cavern.") },
      { id: "burn", cam: a ? "tes" : "burn", on: a ? ["tes", "valve", "pipe"] : ["comb", "fuel", "valve"], set: 19, want: "run",
        kick: tr("Melegítés", "Heating"), title: a ? tr("A hőtároló visszaadja a hőt", "The heat store returns the heat") : tr("Kisütéskor földgázt is éget", "It also burns natural gas when discharging"),
        text: a ? tr("<p>Kisütéskor a levegő fordított irányban megy át a hőtárolón, és felveszi a benne őrzött hőt. Forrón érkezik a turbinához, tüzelőanyag nélkül.</p><p>Melegítés nélkül nem megy: a táguló levegő erősen lehűl, és a gép eljegesedne.</p>",
            "<p>When discharging, the air passes through the heat store in the opposite direction and picks up the heat kept there. It reaches the turbine hot, without any fuel.</p><p>It cannot do without heating: expanding air cools down strongly, and the machine would ice up.</p>")
          : tr("<p>A levegő a szabályozószelepen át két <b>égőtérbe</b> kerül, ahol földgáz ég benne. A forró, nagy nyomású gáz hajtja a turbinát.</p><p>Melegítés nélkül nem megy: a táguló levegő erősen lehűl, és a gép eljegesedne.</p>",
            "<p>The air passes the control valve and enters two <b>combustors</b>, where natural gas burns in it. The hot, high-pressure gas drives the turbine.</p><p>It cannot do without heating: expanding air cools down strongly, and the machine would ice up.</p>"),
        calc: state(p, a) + small("Melegítés nélkül a levegő kb. " + nf(Math.round(C.COLD / 10) * 10, 0).replace("-", "−") + " °C-ra hűlne a turbinában.", "Without heating, the air would cool to about " + nf(Math.round(C.COLD / 10) * 10, 0).replace("-", "−") + " °C in the turbine.") },
      { id: "turb", cam: "turb", on: ["turb", "stack", "shaft"], set: 19, want: "run",
        kick: tr("Turbina", "Turbine"), title: a ? tr("Ugyanannyi levegő, fele teljesítmény", "The same air, half the power") : tr("Két fokozatban tágul, közben újra felmelegszik", "It expands in two stages, reheated in between"),
        text: a ? tr("<p>A levegő két fokozatban tágul, és forgatja a tengelyt. Mivel nem ég benne földgáz, kevésbé forró, ezért ugyanannyi levegőből nagyjából <b>feleannyi</b> teljesítmény lesz.</p><p>Cserébe minden, ami kijön, abból a villamos energiából származik, amelyet korábban eltettek.</p>",
            "<p>The air expands in two stages and turns the shaft. As no gas burns in it, it is less hot, so the same amount of air gives roughly <b>half</b> the power.</p><p>In return, everything that comes out originates from the electricity stored earlier.</p>")
          : tr("<p>A levegő előbb a kisebb, <b>nagy nyomású</b>, aztán a nagyobb, <b>kis nyomású</b> turbinán tágul. A kettő között a második égőtér újra felmelegíti.</p><p>Egy szokásos gázturbina a teljesítménye nagy részét a saját kompresszorára költi. Itt a levegő már össze van sűrítve, ezért szinte minden a generátorra jut.</p>",
            "<p>The air first expands in the smaller <b>high-pressure</b> turbine, then in the larger <b>low-pressure</b> one. Between the two, the second combustor heats it again.</p><p>An ordinary gas turbine spends much of its power on its own compressor. Here the air is already compressed, so almost all of it reaches the generator.</p>"),
        calc: state(p, a) + small(a ? "Belépés " + nf(PHP, 0) + " bar, " + deg(adi.A) + "; kilépés " + deg(adi.TOUT) + "." : "Belépés " + nf(PHP, 0) + " bar, " + deg(THP) + ", majd " + nf(PLP, 0) + " bar, " + deg(TLP) + "; kilépés " + deg(dia.TOUT) + ".", a ? "Inlet " + nf(PHP, 0) + " bar, " + deg(adi.A) + "; outlet " + deg(adi.TOUT) + "." : "Inlet " + nf(PHP, 0) + " bar, " + deg(THP) + ", then " + nf(PLP, 0) + " bar, " + deg(TLP) + "; outlet " + deg(dia.TOUT) + ".") },
      { id: "gen", cam: "gen", on: ["gen", "shaft", "trafo"], el: true, set: 19, want: "run",
        kick: tr("Motor-generátor", "Motor-generator"), title: tr("Egy villamos gép, két tengelykapcsoló", "One electrical machine, two clutches"),
        text: tr("<p>Töltéskor a bal oldali kapcsoló zár, és a gép a kompresszort hajtja. Kisütéskor a jobb oldali zár, és a turbina hajtja a gépet. A két gépsor egyszerre nem dolgozik.</p><p>Ha mindkét kapcsoló nyitva van, a gép a hálózattal együtt foroghat, és a <b>feszültséget</b> segíti tartani.</p>",
          "<p>When charging, the left clutch closes and the machine drives the compressor. When discharging, the right one closes and the turbine drives the machine. The two trains never work at the same time.</p><p>With both clutches open, the machine can turn with the grid and help to hold the <b>voltage</b>.</p>"),
        calc: (p.mode === "charge" ? tr("Most <b>motor</b>: a kompresszor kapcsolója zárt.", "It is now a <b>motor</b>: the compressor clutch is closed.") : p.mode === "run" ? tr("Most <b>generátor</b>: a turbina kapcsolója zárt.", "It is now a <b>generator</b>: the turbine clutch is closed.") : tr("Most <b>áll</b>, mindkét kapcsoló nyitva.", "It is <b>standing still</b> now, both clutches open.")) + small("Fordulatszám üzem közben 3000 1/min (egy póluspár, 50 Hz).", "Speed in operation 3000 rpm (one pole pair, 50 Hz).") },
      { id: "grid", cam: "grid", on: ["grid", "trafo", "gen"], el: true, inset: "day", set: 19, want: "run",
        kick: tr("Hálózat", "Grid"), title: tr("Lassan tölt, gyorsan ad", "Slow to charge, quick to deliver"),
        text: tr("<p>Órákon át keveset vesz fel, aztán néhány órán át sokat ad. Ez jól illik a napi menethez: délelőtt és délben sok a naperőművi termelés, este nagy az igény.</p><p>Rendes indítással kb. tíz perc alatt teljes teljesítményen van.</p>",
          "<p>It takes little for many hours, then delivers a lot for a few. This suits the day: plenty of solar power in the morning and at noon, high demand in the evening.</p><p>With a normal start it reaches full power in about ten minutes.</p>"),
        calc: tr("<b>" + nf(TC, 1) + " óra</b> töltés, <b>" + nf(TD, 1) + " óra</b> kisütés. ", "<b>" + nf(TC, 1) + " hours</b> of charging, <b>" + nf(TD, 1) + " hours</b> of discharging. ") + state(p, a) + small("A példanap szemléltető menetrend, nem mért üzem.", "The example day is an illustrative schedule, not measured operation.") },
      { id: "round", cam: "all", on: a ? ["cav", "tes", "comp", "turb", "gen"] : ["cav", "comb", "fuel", "comp", "turb", "gen"], inset: "energy", set: 19, want: "run",
        kick: tr("Mérleg", "Balance"), title: a ? tr("Csak villamos energiát vesz fel", "It takes only electricity") : tr("Kétféle energiát vesz fel, ezt külön kell számolni", "It takes two kinds of energy, to be counted separately"),
        text: a ? tr("<p>Itt a visszaadott és a felvett villamos energia aránya értelmes szám: ez a <b>körhatásfok</b>. A szivattyús tározóéval is összevethető, és valamivel kisebb nála.</p><p>A veszteség nagy része a hő: a kőágy nem adja vissza az egészet, a levegő pedig melegen távozik.</p>",
            "<p>Here the ratio of the electricity returned to the electricity taken is a meaningful number: the <b>round-trip efficiency</b>. It can be compared with that of pumped storage, and it is somewhat lower.</p><p>Most of the loss is heat: the rock bed does not return all of it, and the air leaves warm.</p>")
          : tr("<p>Több villamos energiát ad vissza, mint amennyit felvett, de csak azért, mert közben <b>földgázt</b> is éget. Ezért nem írunk egyetlen hatásfokot, és nem vetjük össze a szivattyús tározóval.</p><p>Ugyanez a gáz egy új kombinált ciklusú erőműben egymaga kb. " + nf(dia.GAS * 0.59, 1) + " kWh-t adna.</p>",
            "<p>It returns more electricity than it took, but only because it also burns <b>natural gas</b>. That is why we give no single efficiency and do not compare it with pumped storage.</p><p>In a new combined-cycle plant, this gas alone would give about " + nf(dia.GAS * 0.59, 1) + " kWh.</p>"),
        calc: a ? tr("Körhatásfok: <b>" + nf(100 / adi.EL, 0) + "\u00a0%</b>. 1 kWh visszaadásához <b>" + nf(adi.EL, 2) + " kWh</b> villamos energiát vesz fel, földgáz nélkül.", "Round-trip efficiency: <b>" + nf(100 / adi.EL, 0) + "%</b>. To return 1 kWh it takes <b>" + nf(adi.EL, 2) + " kWh</b> of electricity, without natural gas.") +
            small("A svájci kísérletből 63–74 %-ot becsültek. A példa segédüzem nélkül számol.", "The Swiss pilot led to an estimate of 63–74%. The example does not include auxiliary power.")
          : tr("1 kWh visszaadásához <b>" + nf(dia.EL, 2) + " kWh</b> villamos energia <b>és " + nf(dia.GAS, 2) + " kWh</b> földgáz kell. A gáz elégetése <b>" + nf(1e3 * dia.CO2, 0) + " g</b> szén-dioxid.", "To return 1 kWh it needs <b>" + nf(dia.EL, 2) + " kWh</b> of electricity <b>and " + nf(dia.GAS, 2) + " kWh</b> of natural gas. Burning the gas emits <b>" + nf(1e3 * dia.CO2, 0) + " g</b> of carbon dioxide.") +
            small("56,1 kg CO₂/GJ. A példa segédüzem nélkül számol; az eredeti huntorfi erőműre 0,83 + 1,56 kWh-t közölnek.", "56.1 kg CO₂/GJ. The example does not include auxiliary power; for the original Huntorf plant, 0.83 + 1.56 kWh is published.") }
    ];
  }

  // a példanap: fent a teljesítmény, alatta a nyomás (két külön kis ábra), a függőleges vonal a csúszka
  function dayInset(st) {
    var p = T.caesPhysics(st.v, st.variant), c = st.variant === "adi" ? adi : dia, x = function (h) { return 30 + 206 * h / 24; }, y = function (v) { return 44 - 30 * v / 321; }, q = function (v) { return 108 - 28 * (v - P0) / (P1 - P0); }, s = "", F = ' font-size="10" font-family="inherit"';
    s += '<rect x="' + x(H0).toFixed(1) + '" y="44" width="' + (x(H0 + TC) - x(H0)).toFixed(1) + '" height="' + (y(-60) - 44).toFixed(1) + '" fill="#8ab4ff"/><rect x="' + x(H1).toFixed(1) + '" y="' + y(c.PT).toFixed(1) + '" width="' + (x(H1 + TD) - x(H1)).toFixed(1) + '" height="' + (44 - y(c.PT)).toFixed(1) + '" fill="#f2b84b"/><path d="M30 44 H236" stroke="#6f8680"/>';
    s += '<text x="' + x(H0 + TC / 2).toFixed(1) + '" y="62" text-anchor="middle" fill="#a3b6b1"' + F + ">" + tr("tölt", "charging") + '</text><text x="' + (x(H1) - 4).toFixed(1) + '" y="24" text-anchor="end" fill="#a3b6b1"' + F + ">" + tr("kisüt", "discharging") + "</text>";
    s += '<path d="M' + [[0, P0], [H0, P0], [H0 + TC, P1], [H1, P1], [H1 + TD, P0], [24, P0]].map(function (a) { return x(a[0]).toFixed(1) + " " + q(a[1]).toFixed(1); }).join(" L") + '" fill="none" stroke="#7fc4e6" stroke-width="2"/><text x="26" y="' + (q(P1) + 4) + '" text-anchor="end" fill="#6f8680"' + F + ">" + P1 + '</text><text x="26" y="' + (q(P0) + 3) + '" text-anchor="end" fill="#6f8680"' + F + ">" + P0 + "</text>";
    s += '<path d="M' + x(st.v).toFixed(1) + ' 10 V112" stroke="#e9f1ee" stroke-width="1.2" stroke-dasharray="3 3"/><circle cx="' + x(st.v).toFixed(1) + '" cy="' + q(p.p).toFixed(1) + '" r="4.5" fill="#7fc4e6" stroke="#090f14" stroke-width="2"/>';
    s += [0, 6, 12, 18, 24].map(function (h) { return '<text x="' + x(h).toFixed(1) + '" y="125" text-anchor="' + (h === 24 ? "end" : "middle") + '" fill="#6f8680"' + F + ">" + h + "</text>"; }).join("");
    return "<h4>" + tr("Példanap: teljesítmény és nyomás (bar)", "Example day: power and pressure (bar)") + '</h4><svg viewBox="0 0 250 130">' + s + "</svg>";
  }
  function energyInset(st) {
    var a = st.variant === "adi", c = a ? adi : dia, w = function (v) { return 226 * v / 2.4; }, bar = function (x, y, v, col) { return '<rect x="' + (12 + w(x)).toFixed(1) + '" y="' + y + '" width="' + (w(v) - 2).toFixed(1) + '" height="14" rx="3" fill="' + col + '"/>'; }, tx = function (x, y, t) { return '<text x="' + (12 + w(x)).toFixed(1) + '" y="' + y + '" fill="#a3b6b1" font-size="10.5" font-family="inherit">' + t + "</text>"; };
    return "<h4>" + tr("Mi kell 1 kWh visszaadásához?", "What does it take to return 1 kWh?") + '</h4><svg viewBox="0 0 250 84">' + tx(0, 14, tr("villamos ", "electricity ") + nf(c.EL, 2)) + bar(0, 18, c.EL, "#8ab4ff") + (a ? "" : tx(c.EL + 0.06, 14, tr("földgáz ", "natural gas ") + nf(c.GAS, 2)) + bar(c.EL, 18, c.GAS, "#7fd6a5")) + tx(0, 52, tr("visszaadott: 1 kWh", "returned: 1 kWh")) + bar(0, 56, 1, "#f2b84b") + "</svg>";
  }

  // az üzemállapot adja az áramlást, a forgást, a kapcsolók állását és a készletet
  function apply(st, c) {
    var p = T.caesPhysics(st.v, st.variant), svg = c.svg, each = function (q, f) { [].forEach.call(svg.querySelectorAll(q), f); };
    svg.setAttribute("data-mode", p.mode); svg.style.setProperty("--rs", "1.3s"); svg.style.setProperty("--ad", p.mode === "charge" ? "2.4s" : "1.1s"); svg.style.setProperty("--hot", (0.12 + 0.88 * p.soc).toFixed(2));
    each(".fl.c", function (e) { e.classList.toggle("off", p.mode !== "charge"); }); each(".fl.d", function (e) { e.classList.toggle("off", p.mode !== "run"); });
    each(".fe", function (e) { e.classList.toggle("off", p.mode === "stop"); e.classList.toggle("back", p.mode === "charge"); });
    each('[data-k="rotc"]', function (e) { e.classList.toggle("still", p.mode !== "charge"); }); each('[data-k="rott"]', function (e) { e.classList.toggle("still", p.mode !== "run"); }); each('[data-k="rotg"]', function (e) { e.classList.toggle("still", p.mode === "stop"); });
    each(".pole", function (e) { e.classList.toggle("off", p.mode === "stop"); }); each('[data-k="fire"]', function (e) { e.style.display = p.mode === "run" ? "" : "none"; });
    each('[data-k="cl1"]', function (e) { e.setAttribute("transform", p.mode === "charge" ? "translate(9 0)" : "translate(0 0)"); }); each('[data-k="cl2"]', function (e) { e.setAttribute("transform", p.mode === "run" ? "translate(-9 0)" : "translate(0 0)"); });
    each(".cav", function (e, i) { var d = [].slice.call(e.parentNode.querySelectorAll(".dt:not(.base)")), n = Math.round(d.length * p.soc); if (!i) d.map(function (x, k) { return [x, (k * 37) % d.length]; }).forEach(function (q) { q[0].classList.toggle("no", q[1] >= n); }); });
  }

  T.register("caes", {
    camBase: 880, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "dia", hu: "Földgázzal", en: "With natural gas" }, { id: "adi", hu: "Hőtárolóval", en: "With heat store" }], variantsLabel: { hu: "Változat", en: "Version" },
    param: { min: 0, max: 24, step: 0.25, def: 19, hu: "Példanap", en: "Example day", fmt: function (v) { var m = T.caesPhysics(v).mode; return clock(v) + " · " + (m === "charge" ? tr("tölt", "charging") : m === "run" ? tr("kisüt", "discharging") : tr("áll", "idle")); } },
    insets: [{ id: "day", pos: "l", w: 262, dyn: true, html: dayInset }, { id: "energy", pos: "l", w: 262, dyn: true, html: energyInset }],
    aria: function () { return tr("Sűrített levegős tározó metszetének animált rajza, lépésenként nagyítva", "Animated section drawing of a compressed-air storage plant, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép a huntorfi erőmű közölt adataiból (310 000 m³ sókaverna, 48–66 bar, 108 és 417 kg/s légáram) és szokásos géphatásfokokból; nem egy konkrét erőmű mérése.", "Illustrative example machine based on published data of the Huntorf plant (310,000 m³ salt caverns, 48–66 bar, air flow 108 and 417 kg/s) and usual machine efficiencies; not measurements of a specific plant."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

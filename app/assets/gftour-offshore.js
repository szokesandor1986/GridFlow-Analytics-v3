/* EuroPhase – vezetett jelenet: tengeri szélerőmű rögzített és úszó alapon (E17), a GFTour nyilvántartásába regisztrálva.
   fix: cölöpalap (monopile) 30 m-es vízben; flo: félig merülő úszótest három lánccal 200 m-es vízben. A gép mindkettőn ugyanaz.
   A csúszka a szél; ebből következik a teljesítmény, a tolóerő, az úszó gép dőlése és a kábelek árama.
   A fizika tiszta függvény (GFTour.offshorePhysics) a nyilvános IEA 15 MW-os referencia-turbina közölt táblázatával (docs/40). Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika
  // Közölt táblázat (IEA-15-240-RWT, Rotor Performance): szél m/s, villamos teljesítmény MW, tolóerő MN, fordulat 1/min
  var TAB = [[3, 0.043, 0.202, 5], [3.55, 0.292, 0.276, 5], [4.068, 0.607, 0.361, 5], [4.554, 0.98, 0.454, 5], [5.006, 1.401, 0.551, 5], [5.424, 1.858, 0.648, 5], [5.807, 2.338, 0.743, 5], [6.153, 2.825, 0.834, 5], [6.462, 3.304, 0.918, 5], [6.733, 3.761, 0.995, 5], [6.965, 4.18, 1.063, 5], [7.313, 4.841, 1.166, 5.21], [7.541, 5.309, 1.24, 5.37], [7.97, 6.267, 1.385, 5.68], [8.422, 7.395, 1.547, 6], [8.706, 8.168, 1.653, 6.2], [9.027, 9.106, 1.777, 6.43], [9.386, 10.234, 1.921, 6.68], [9.78, 11.579, 2.086, 6.97], [10.21, 13.173, 2.273, 7.27], [10.659, 15, 2.457, 7.52], [10.673, 15, 2.381, 7.52], [11.17, 15, 1.958, 7.52], [11.699, 15, 1.77, 7.52], [12.259, 15, 1.632, 7.52], [12.848, 15, 1.52, 7.52], [14.109, 15, 1.342, 7.52], [15.471, 15, 1.204, 7.52], [16.921, 15, 1.094, 7.52], [19.231, 15, 0.965, 7.52], [21.661, 15, 0.868, 7.52], [25, 15, 0.774, 7.52]];
  // a lapátok kiforgatásakor együtt járó tolóerő- és teljesítménytényező, ugyanebből a táblázatból
  var CPT = [[0.4615, 0.3343], [0.56, 0.3841], [0.746, 0.4403], [0.7783, 0.4417]];
  var RHO = 1.225, D = 241.35, A = Math.PI * D * D / 4, PN = 15, NN = 7.5176, VIN = 3, VOUT = 25, VR = 10.66, CAP = 0.8 * 2.4572;
  // úszó: a dőléssel szembeni merevség (N·m/rad), az erőkar az agytól a láncok bekötéséig, és a szél felé kinyúló gépház ellensúlya (N·m); levezetés: docs/40
  var KT = 2.557e9, ARM = 164, BACK = 64.6e6, TPER = 2 * Math.PI / 0.213;
  var U1 = 66e3, U2 = 220e3, NPARK = 20, CK = 0.18e-6, LK = 60, W50 = 2 * Math.PI * 50;
  function look(tab, x, c) { var i = 1; while (i < tab.length - 1 && tab[i][0] < x) i++; var a = tab[i - 1], b = tab[i], f = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return a[c] + f * (b[c] - a[c]); }
  // a szélből kivehető teljesítmény, MW: P = ½·ρ·A·v³·cp
  T.windPower = function (d, v, cp) { return 0.5 * RHO * Math.PI * d * d / 4 * v * v * v * cp / 1e6; };
  T.offshorePhysics = function (v, variant) {
    v = Math.max(0, +v); var off = v < VIN || v >= VOUT, q = 0.5 * RHO * A * v * v, P = off ? 0 : look(TAB, v, 1), Th = off ? 0 : look(TAB, v, 2), rpm = off ? 0 : look(TAB, v, 3), flo = variant === "flo";
    if (flo && Th > CAP) { P = Math.min(PN, look(CPT, CAP * 1e6 / q, 1) * q * v / 1e6); Th = CAP; }
    var i = P * 1e6 / Math.sqrt(3);
    return { off: off, avail: T.windPower(D, v, 1), P: P, Th: Th, rpm: rpm, tip: Math.PI * D * rpm / 60, tilt: flo && !off ? Math.max(0, (Th * 1e6 * ARM - BACK) / KT) * 180 / Math.PI : 0, M: Th * 180, I66: i / U1, I220: NPARK * i / U2 };
  };
  var C = T.OFFSHORE = { A: A, K: KT, TPER: TPER, KREV: PN * 1e3 / NN / 60, IC: W50 * CK * U2 / Math.sqrt(3) * LK, QC: W50 * CK * U2 * U2 * LK / 1e6, FLH: 4400, NPARK: NPARK };

  // ---------------------------------------------------------------- rajz (a szél balról jön; vízszint y = 352)
  var SEA = 352, X0 = 250, HX = 222, HY = 150;
  function blade() { return '<path class="w bw" d="M-8 -16 C-7 -50 -5 -110 -1 -150 C0 -170 0 -186 0 -196 C1 -186 1 -170 2 -150 C5 -110 8 -50 9 -16 Z"/>'; }
  function rotor(x, y, s) { return '<g class="rot" data-k="rot">' + [0, -0.3333, -0.6667].map(function (ph) { return '<g class="bs" style="--ph:' + ph + ";transform-origin:" + x + "px " + y + 'px"><g transform="translate(' + x + " " + y + ") scale(" + s + ')">' + blade() + "</g></g>"; }).join("") + "</g>"; }
  function el(d, cls) { return '<path class="elb ' + (cls || "") + '" d="' + d + '"/><path class="el ' + (cls || "") + '" d="' + d + '"/>'; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function k(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '">' + t + "</text>"; }
  function trafo(x, y, r) { return '<circle class="w" cx="' + x + '" cy="' + (y - r * 0.6) + '" r="' + r + '"/><circle class="w" cx="' + x + '" cy="' + (y + r * 0.6) + '" r="' + r + '"/>'; }
  function coil(x, y, r) { var d = "M" + x + " " + y, i; for (i = 0; i < 4; i++) d += " a" + r + " " + r + " 0 0 1 0 " + 2 * r; return '<path class="ln" d="' + d + '"/>'; }
  // a dőlő úszótest egy pontja a képernyőn (forgatás a vízszint és a torony tengelyének metszéspontja körül)
  function at(x, y, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [(X0 + (x - X0) * c - (y - SEA) * s).toFixed(1), (SEA + (x - X0) * s + (y - SEA) * c).toFixed(1)]; }
  var CH = { a: function (g) { return "M" + at(182, 390, g).join(" ") + " C150 470 90 532 20 540 H-70"; }, b: function (g) { return "M" + at(318, 390, g).join(" ") + " C350 470 405 532 455 540 H505"; }, c: function (g) { return "M" + at(302, 404, g).join(" ") + " C312 470 330 524 356 540 H384"; } };
  function dyn(g) { return "M" + at(X0, 404, g).join(" ") + " C250 462 262 498 292 492 C320 486 326 462 350 464 C382 467 372 550 420 550 H520 C566 550 572 452 612 452 H676 V318"; }
  var FIXC = "M256 324 V452 H676 V318", EXP = "M704 318 V452 H784 L872 350 H905 V316";

  function svg() {
    var s = "", y, i, wave = "M-680 " + SEA;
    for (i = 0; i < 40; i++) wave += " q10 -4 20 0 t20 0";
    for (y = 30; y <= 330; y += 30) { var hit = y > 40 && y < 262; s += '<path class="air" d="M-80 ' + y + " H" + (hit ? 206 : 600) + '"/>' + (hit ? '<path class="air slow" d="M318 ' + y + ' H600"/>' : ""); }
    // víz, hullám, tengerfenék (a két változatban más a mélység), part
    s += '<path class="wtr sea" d="M-700 ' + SEA + ' H900 V700 H-700 Z"/><g data-p="sea"><path class="wave" d="' + wave + '"/></g>';
    s += '<path class="ground fix-only" d="M-700 440 H780 L870 336 H1800 V1300 H-700 Z"/><path class="ground flo-only" d="M-700 540 H505 C560 540 566 440 610 440 H780 L870 336 H1800 V1300 H-700 Z"/>';
    // a park távolabbi gépei
    s += '<g data-p="park">' + [430, 530].map(function (x) { return '<path class="ln" d="M' + x + ' 262 V350"/><path class="ln thin fix-only" d="M' + x + ' 350 V446"/><path class="ln flo-only" d="M' + (x - 18) + " 348 V360 H" + (x + 18) + ' V348"/><rect class="w t" x="' + (x - 6) + '" y="257" width="16" height="8" rx="2"/>' + rotor(x - 8, 261, 0.27); }).join("") + mu(404, 196, tr("a park többi gépe", "the other turbines")) + "</g>";
    // kábelek
    s += '<g data-p="array">' + el(FIXC, "fix-only") + '<path class="elb flo-only" data-k="dyn" d="' + dyn(0) + '"/><path class="el flo-only" data-k="dyn" d="' + dyn(0) + '"/>' +
      '<g class="flo-only">' + [[318, 476], [334, 466], [350, 464], [364, 468]].map(function (q) { return '<circle class="w t" cx="' + q[0] + '" cy="' + q[1] + '" r="5"/>'; }).join("") + mu(376, 462, tr("hajlékony kábel úszókkal", "flexible cable with floats")) + "</g>" + '<g class="fix-only">' + mu(560, 470, tr("66 kV-os kábel", "66 kV cable"), "middle") + '</g><g class="flo-only">' + mu(452, 570, tr("66 kV-os kábel", "66 kV cable"), "middle") + "</g></g>";
    s += '<g data-p="export">' + el(EXP) + '<path class="ln" d="M742 458 l6 -12 M750 458 l6 -12"/>' + mu(752, 476, "220 kV, 60 km", "middle") + "</g>";
    // rögzített alap: cölöp a fenékben, kőszórás, méretek
    s += '<g data-p="pile" class="fix-only"><rect class="w o" x="238" y="322" width="24" height="253"/><path class="ln thin" d="M256 326 V452"/>' + k(292, 520, tr("cölöp", "monopile"), "start") + "</g>";
    s += '<g data-p="scour" class="fix-only">' + [[214, 437, 9], [226, 433, 8], [204, 440, 7], [274, 433, 8], [288, 437, 9], [299, 440, 7]].map(function (q) { return '<ellipse class="rock" cx="' + q[0] + '" cy="' + q[1] + '" rx="' + q[2] + '" ry="5"/>'; }).join("") + mu(310, 430, tr("kőszórás", "rock layer")) + "</g>";
    s += '<g data-p="deep" class="fix-only"><path class="ln thin" d="M160 352 V440 M153 352 H167 M153 440 H167 M160 440 V575 M153 575 H167"/>' + mu(148, 400, tr("30 m víz", "30 m water"), "end") + mu(148, 512, tr("45 m a talajban", "45 m in the soil"), "end") + "</g>";
    // horgonyzás
    s += '<g data-p="moor" class="flo-only"><path class="chn" data-k="cha" d="' + CH.a(0) + '"/><path class="chn" data-k="chb" d="' + CH.b(0) + '"/><path class="chn thin" data-k="chc" d="' + CH.c(0) + '"/><path class="w t" d="M-84 534 L-66 540 L-84 548 Z M519 534 L501 540 L519 548 Z M398 534 L382 540 L398 548 Z"/>' + k(96, 486, tr("horgonylánc", "mooring chain"), "end") + "</g>";
    s += '<g data-p="deep" class="flo-only"><path class="ln thin" d="M-20 352 V540 M-27 352 H-13 M-27 540 H-13 M-28 452 l16 -6 M-28 460 l16 -6"/>' + mu(-8, 420, tr("200 m víz", "200 m water")) + "</g>";
    // a dőlő rész: úszótest, torony, gondola, rotor
    s += '<g class="lean" data-k="lean">';
    s += '<g data-p="hull" class="flo-only"><path class="ln thin" d="M193 330 H307 M206 334 L240 392 M294 334 L260 392"/><rect class="w o" x="190" y="392" width="120" height="14" rx="3"/><rect class="w o" x="180" y="324" width="26" height="82" rx="4"/><rect class="w o" x="294" y="324" width="26" height="82" rx="4"/><rect class="w o" x="240" y="324" width="20" height="70" rx="3"/>' + k(334, 384, tr("úszótest", "floating hull"), "start") + "</g>";
    s += '<g data-p="tower"><path class="w o" d="M243 164 H257 L262 324 H238 Z"/><rect class="w t" x="232" y="320" width="36" height="5" rx="1"/>' + mu(272, 250, tr("torony", "tower")) + "</g>";
    s += '<g data-p="nacelle"><rect class="w o" x="236" y="134" width="66" height="32" rx="6"/></g>';
    s += '<g data-p="gen" class="e"><rect class="w m" x="231" y="126" width="15" height="48" rx="3"/><path class="ln m" d="M222 150 H231"/>' + k(242, 119, tr("gyűrűgenerátor", "ring generator")) + "</g>";
    s += '<g data-p="conv" class="e"><rect class="w" x="252" y="141" width="17" height="18" rx="2"/><path class="ln thin" d="M255 147 q2 -3 4 0 t4 0 M255 154 H266"/>' + mu(258, 180, tr("átalakító", "converter"), "middle") + trafo(286, 150, 5) + mu(286, 179, tr("transzformátor", "transformer"), "middle") + "</g>";
    s += '<path class="el" d="M246 150 H252 M269 150 H281 M286 158 V166 H250 V322"/>';
    s += '<g data-p="blades"><ellipse class="disc" cx="' + HX + '" cy="' + HY + '" rx="6" ry="112"/>' + rotor(HX, HY, 0.57) + "</g>";
    s += '<g data-p="hub"><path class="w" d="M216 139 Q202 142 199 150 Q202 158 216 161 Z"/><rect class="w" x="214" y="137" width="17" height="26" rx="4"/></g>';
    s += "</g>";
    // tolóerő, függőleges és a dőlés szöge, nyomaték a fenéknél
    s += '<g data-p="thrust"><path class="frc" data-k="thr" d="M110 150 H196 M186 143 L196 150 L186 157"/>' + k(150, 138, tr("tolóerő", "thrust")) + "</g>";
    s += '<g data-p="ang" class="flo-only"><path class="ln thin ctl" d="M250 352 V56"/><text x="256" y="52" class="k" data-k="ang">0°</text></g>';
    s += '<g data-p="mom" class="fix-only"><path class="frc" d="M212 470 A40 40 0 1 0 288 470 M281 477 L288 470 L293 479"/>' + mu(296, 486, tr("nyomaték a talajra", "moment on the soil")) + "</g>";
    s += '<g data-p="dim"><path class="ln thin" d="M112 38 V262 M105 38 H119 M105 262 H119"/>' + mu(100, 154, "241 m", "end") + '</g><g data-p="dimh"><path class="ln thin" d="M366 150 V352 M359 150 H373 M359 352 H373"/>' + mu(378, 296, tr("150 m a víz fölött", "150 m above the water")) + "</g>";
    // tengeri alállomás
    s += '<g data-p="oss" class="e"><path class="ln" d="M660 322 L650 440 M720 322 L730 440 M658 344 L727 400 M722 344 L653 400 M653 400 H727 M658 344 H722"/><rect class="w o" x="644" y="260" width="92" height="62" rx="4"/><path class="ln" d="M676 318 V276 M656 276 H680 M704 318 V276 M700 276 H726"/>' + trafo(690, 276, 7) + coil(722, 280, 4) + '<path class="ln thin" d="M722 312 v4 m-5 0 h10"/>' + k(690, 250, tr("tengeri alállomás", "offshore substation")) + mu(638, 292, "66 kV", "end") + mu(742, 292, "220 kV") + "</g>";
    // part: fojtótekercs, transzformátor, hálózat
    s += '<g data-p="shore" class="e"><rect class="w o" x="886" y="284" width="92" height="52" rx="3"/><path class="ln" d="M905 316 V300 H950 M914 300 V304"/>' + coil(914, 304, 3.2) + trafo(957, 300, 7) + mu(904, 276, tr("fojtótekercs", "shunt reactor"), "middle") + mu(934, 352, tr("parti alállomás", "onshore substation"), "middle") + "</g>";
    s += '<path class="elb" d="M964 300 H1000 V262 H1016"/><path class="el" d="M964 300 H1000 V262 H1016"/><g data-p="grid"><path class="w t" d="M1014 336 L1024 214 H1028 L1038 336"/><path class="ln" d="M1002 238 H1050 M1008 258 H1044 M1018 300 L1036 252 M1034 300 L1016 252"/><path class="ln thin" d="M1050 238 Q1120 246 1200 234 M1002 238 Q980 242 960 236"/>' + mu(1026, 204, tr("hálózat", "grid"), "middle") + "</g>";
    s += '<text x="300" y="630" class="mu">' + tr("Nem méretarányos rajz.", "Not to scale.") + "</text>";
    return s;
  }
  var CAM = { all: [-70, 0, 1130, 700.6], rotor: [66, 26, 400, 248], nac: [186, 104, 150, 93], found: [40, 300, 480, 297.6], force: [-130, -40, 1000, 620], cable: [170, 326, 430, 266.6], cablef: [130, 306, 460, 285.2], oss: [566, 230, 260, 161.2], shore: [690, 190, 400, 248] };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var f = st.variant === "flo", p = T.offshorePhysics(st.v, st.variant), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, stop = tr("Ennél a szélnél a gép <b>áll</b>.", "At this wind speed the turbine is <b>standing still</b>.");
    var amp = p.off ? stop : tr("Egy gép árama most <b>" + nf(p.I66, 0) + " A</b>, öt sorba fűzött gépé <b>" + nf(5 * p.I66, 0) + " A</b>.", "The current of one turbine is now <b>" + nf(p.I66, 0) + " A</b>, of five in a string <b>" + nf(5 * p.I66, 0) + " A</b>.");
    return [
      { id: "wind", cam: "all", on: f ? ["blades", "hub", "nacelle", "tower", "hull", "park", "sea"] : ["blades", "hub", "nacelle", "tower", "pile", "park", "sea"], set: 10,
        kick: tr("Szél a tengeren", "Wind at sea"), title: tr("A tengeren erősebb és egyenletesebb a szél", "At sea the wind is stronger and steadier"),
        text: tr("<p>Nyílt vízen kevés akadály fékezi a szelet, ezért ugyanaz a gép többet termel, mint a szárazföldön. A parton túl nagyobb gép is elfér: a lapátokat hajó viszi, nem közút.</p><p>Az ára: az alap, a kábel és a javítás a vízen drágább és nehezebb.</p>",
          "<p>On open water few obstacles slow the wind, so the same turbine generates more than on land. Larger turbines also fit: the blades travel by ship, not by road.</p><p>The price: the foundation, the cable and the repairs are costlier and harder at sea.</p>"),
        calc: (p.off ? stop : tr("A gép most <b>" + nf(p.P, 1) + " MW</b>-ot ad, a névleges 15 MW-ból.", "The turbine now delivers <b>" + nf(p.P, 1) + " MW</b> of its rated 15 MW.")) + small("A dán katalógus egy tengeri parkra évi 4400 óra teljes terheléssel számol: ez a teljes év fele.", "The Danish catalogue assumes 4,400 full-load hours a year for an offshore farm: half of the whole year.") },
      { id: "rotor", cam: "rotor", on: ["blades", "hub", "dim"], set: 10,
        kick: tr("A rotor", "Rotor"), title: tr("Lassan forog, mégis sokat ad", "It turns slowly and still delivers a lot"),
        text: tr("<p>A rotor átmérője 241 m, a súrolt kör hat futballpályánál nagyobb. Percenként legfeljebb 7,5-szer fordul, mert a <b>lapátcsúcs</b> így is 95 m/s-mal halad.</p><p>A nagyobb kör gyengébb szélben is sok levegőt fog be.</p>",
          "<p>The rotor is 241 m across, and the circle it sweeps is larger than six football pitches. It makes at most 7.5 revolutions a minute, because the <b>blade tips</b> already move at 95 m/s.</p><p>A larger circle catches plenty of air even in a weaker wind.</p>"),
        calc: (p.off ? stop : tr("Fordulat: <b>" + nf(p.rpm, 1) + " 1/min</b>. Egy fordulat most <b>" + nf(p.P * 1e3 / p.rpm / 60, 0) + " kWh</b>.", "Speed: <b>" + nf(p.rpm, 1) + " rpm</b>. One revolution now yields <b>" + nf(p.P * 1e3 / p.rpm / 60, 0) + " kWh</b>.")) + small("A szél teljesítménye a rotorkörön " + nf(p.avail, 1) + " MW; ennek legfeljebb 44 %-a lesz villamos energia.", "The wind carries " + nf(p.avail, 1) + " MW through the rotor circle; at most 44% of it becomes electricity.") },
      { id: "nac", cam: "nac", on: ["gen", "conv", "nacelle", "hub"], set: 10,
        kick: tr("Gépház", "Nacelle"), title: tr("Hajtómű nélkül, kevesebb javítással", "No gearbox, fewer repairs"),
        text: tr("<p>Ebben a gépben nincs hajtómű: a <b>gyűrűgenerátor</b> a rotorral együtt, lassan forog. Kevesebb a mozgó alkatrész, és ez a tengeren sokat ér, mert rossz időben napokig nem lehet kimenni a géphez.</p><p>Az átalakító a változó frekvenciát 50 Hz-re alakítja, a transzformátor pedig 66 kV-ra emel. Más gyártók gépeiben van hajtómű.</p>",
          "<p>This turbine has no gearbox: the <b>ring generator</b> turns slowly together with the rotor. There are fewer moving parts, which matters at sea, where bad weather can keep crews away for days.</p><p>The converter turns the variable frequency into 50 Hz, and the transformer steps up to 66 kV. Turbines of other makers do have a gearbox.</p>"),
        calc: p.off ? stop : tr("A tengely nyomatéka kb. <b>" + nf(p.P / 0.957 / (p.rpm * Math.PI / 30), 0) + " millió N·m</b>.", "The shaft torque is about <b>" + nf(p.P / 0.957 / (p.rpm * Math.PI / 30), 0) + " million N·m</b>.") + small("M = P / ω, 95,7 %-os generátorhatásfokkal. A nagy nyomaték miatt nagy és nehéz a generátor: 369 tonna.", "M = P / ω, with a generator efficiency of 95.7%. The high torque makes the generator large and heavy: 369 tonnes.") },
      { id: "found", cam: "found", on: f ? ["hull", "tower", "deep", "sea"] : ["pile", "tower", "deep", "sea"], set: 10,
        kick: tr("Alap", "Foundation"), title: f ? tr("Mély vízben az alap úszik", "In deep water the foundation floats") : tr("Egyetlen acélcső tartja", "A single steel tube holds it"),
        text: f ? tr("<p>Az úszótest félig merül a vízbe: három külső oszlopát alul pontonok kötik össze. A nehéz <b>ballasztvíz</b> mélyre viszi a súlypontot, ezért nem borul fel.</p><p>Más megoldás a mélyre nyúló, karcsú úszó (spar). Ilyeneken áll a norvég Hywind Tampen, 260–300 m-es vízben.</p>",
            "<p>The hull sits half submerged: pontoons join its three outer columns at the bottom. Heavy <b>ballast water</b> keeps the centre of gravity low, so it does not capsize.</p><p>Another solution is a deep, slender float (a spar). Norway's Hywind Tampen stands on these, in 260–300 m of water.</p>")
          : tr("<p>A leggyakoribb alap a <b>cölöp</b> (monopile): egy vastag acélcső, amelyet a tengerfenékbe vernek. A torony ennek folytatása.</p><p>Kb. 50–60 m vízmélységig ez a megszokott megoldás. Mélyebb vízben az alap túl nagy és drága lenne: ott jön az úszó változat.</p>",
            "<p>The most common foundation is the <b>monopile</b>: a thick steel tube driven into the seabed. The tower continues it upwards.</p><p>This is the usual solution down to about 50–60 m of water. In deeper water it would become too large and expensive: that is where the floating version comes in.</p>"),
        calc: f ? tr("Az úszótest <b>20 200 m³</b> vizet szorít ki, vagyis kb. 20 700 tonnát tart.", "The hull displaces <b>20,200 m³</b> of water, so it carries about 20,700 tonnes.") + small("Közölt adat: a Maine-i Egyetem VolturnUS-S platformja, 200 m-es vízre.", "Published data: the VolturnUS-S platform of the University of Maine, for 200 m of water.")
          : tr("Átmérő <b>10 m</b>, 30 m víz, 45 m a talajban, <b>1310 tonna</b> acél.", "Diameter <b>10 m</b>, 30 m of water, 45 m in the soil, <b>1,310 tonnes</b> of steel.") + small("Közölt adat: az IEA 15 MW-os referencia-turbina cölöpje.", "Published data: the monopile of the IEA 15 MW reference turbine.") },
      { id: "force", cam: "force", on: f ? ["thrust", "ang", "dimh", "hull", "tower", "blades", "hub", "nacelle", "moor"] : ["thrust", "mom", "dimh", "pile", "tower", "blades", "hub", "nacelle"], inset: "curve", set: f ? 11 : 10.5,
        kick: f ? tr("Billegés", "Tilting") : tr("A szél ereje", "The force of the wind"), title: f ? tr("A szél megdönti, a víz visszaállítja", "The wind tilts it, the water rights it") : tr("A legnagyobb erő nem viharban éri", "The greatest force does not come in a storm"),
        text: f ? tr("<p>A tolóerő magasan hat, ezért az egész gép megdől. A szél alatti oszlop mélyebbre merül, a felhajtóereje visszabillenti.</p><p>A vezérlés a <b>csúcserőt</b> az ötödével levágja. Így kevésbé dől, de a névleges szél közelében valamivel kevesebbet termel.</p>",
            "<p>The thrust acts high up, so the whole machine tilts. The downwind column sinks deeper, and its buoyancy pushes back.</p><p>The controller cuts the <b>peak thrust</b> by a fifth. It then tilts less, but generates somewhat less near the rated wind speed.</p>")
          : tr("<p>A szél hátrafelé tolja a rotort. Ez a <b>tolóerő</b> kb. 10,7 m/s-ig nő. Erősebb szélben a lapátok elfordulnak és átengedik a szelet, ezért az erő csökken.</p><p>Az alapnak az erőt és a nagy erőkar miatti nyomatékot a talajba kell vinnie, a hullámok terhelésével együtt.</p>",
            "<p>The wind pushes the rotor backwards. This <b>thrust</b> grows up to about 10.7 m/s. In a stronger wind the blades turn and let the wind through, so the force drops.</p><p>The foundation has to carry the force, and the moment caused by the long lever arm, into the soil, together with the load of the waves.</p>"),
        calc: p.off ? stop : tr("Tolóerő: <b>" + nf(p.Th, 1) + " MN</b>, kb. " + nf(Math.round(p.Th * 1e3 / 9.81 / 10) * 10, 0) + " tonna súlya. ", "Thrust: <b>" + nf(p.Th, 1) + " MN</b>, the weight of about " + nf(Math.round(p.Th * 1e3 / 9.81 / 10) * 10, 0) + " tonnes. ") + (f ? tr("Tartós dőlés: kb. <b>" + nf(p.tilt, 1) + "°</b>.", "Steady tilt: about <b>" + nf(p.tilt, 1) + "°</b>.") + small("Számolt érték a platform közölt adataiból. Egy teljes billenése kb. " + nf(TPER, 0) + " s, jóval lassabb a hullámoknál, ezért nem lendül be velük.", "Calculated from the published data of the platform. One full swing takes about " + nf(TPER, 0) + " s, much slower than the waves, so it does not resonate with them.")
          : tr("Nyomaték a fenéknél: kb. <b>" + nf(Math.round(p.M / 10) * 10, 0) + " millió N·m</b>.", "Moment at the seabed: about <b>" + nf(Math.round(p.M / 10) * 10, 0) + " million N·m</b>.") + small("Tolóerő × 180 m; a hullámok nélkül.", "Thrust × 180 m; without the waves.")) },
      { id: "cable", cam: f ? "cablef" : "cable", on: f ? ["moor", "array", "hull"] : ["array", "scour", "pile"], el: true, set: 10,
        kick: f ? tr("Horgony és kábel", "Moorings and cable") : tr("Kábel a parkban", "Cable in the farm"), title: f ? tr("Láncok tartják, a kábel hajlik", "Chains hold it, the cable bends") : tr("A kábel a tengerfenékben fut", "The cable runs in the seabed"),
        text: f ? tr("<p>Három <b>lánc</b> köti a horgonyokhoz. Főleg a saját súlyuk tartja a helyén: ha a szél elsodorja, több lánc emelkedik fel a fenékről, és visszahúzza.</p><p>A kábel ívben lóg, úszótestek tartják. Így követi a mozgást, és nem feszül meg.</p>",
            "<p>Three <b>chains</b> tie it to its anchors. It is mainly their own weight that keeps it in place: when the wind pushes it away, more chain lifts off the seabed and pulls it back.</p><p>The cable hangs in an arc, held up by floats. It can follow the motion without being stretched.</p>")
          : tr("<p>A kábel a cölöp belsejében jut le, majd a fenékbe ásva megy a következő géphez. Több gép egy <b>sorba</b> fűzve adja le a termelését.</p><p>A cölöp körül felgyorsul az áramlás, és kimosná a homokot. Ezt <b>kőszórás</b> akadályozza meg.</p>",
            "<p>The cable goes down inside the pile and then, buried in the seabed, to the next turbine. Several turbines deliver their output along one <b>string</b>.</p><p>The current speeds up around the pile and would wash the sand away. A <b>layer of rock</b> prevents this.</p>"),
        calc: amp + (f ? small("66 kV. A láncok: 3 × 850 m, a horgony 838 m-re van a torony tengelyétől.", "66 kV. The chains: 3 × 850 m, with the anchors 838 m from the tower axis.") : small("I = P / (√3 · U), U = 66 kV, a meddő áram nélkül.", "I = P / (√3 · U), U = 66 kV, without the reactive current.")) },
      { id: "oss", cam: "oss", on: ["oss", "array", "export"], el: true, set: 10,
        kick: tr("Tengeri alállomás", "Offshore substation"), title: tr("Egy helyre gyűjti, és feljebb emeli", "It collects the power and steps it up"),
        text: tr("<p>A gépsorok kábelei egy tengeri alállomásra futnak. A transzformátor 66 kV-ról 220 kV-ra emel: ugyanahhoz a teljesítményhez <b>harmadakkora áram</b> kell, ezért kisebb a veszteség.</p>" + (f ? "<p>A rajzon az alállomás sekélyebb vízben, rögzített alapon áll.</p>" : "<p>Rácsos acéllábakon áll, amelyeket cölöpök rögzítenek.</p>"),
          "<p>The cables of the strings run to an offshore substation. The transformer steps up from 66 kV to 220 kV: the same power then needs <b>a third of the current</b>, so the losses are smaller.</p>" + (f ? "<p>In the drawing the substation stands in shallower water, on a fixed foundation.</p>" : "<p>It stands on a steel lattice fixed by piles.</p>")),
        calc: p.off ? stop : tr("Egy " + NPARK + " gépes park most <b>" + nf(NPARK * p.P, 0) + " MW</b>: 66 kV-on " + nf(NPARK * p.I66, 0) + " A, 220 kV-on <b>" + nf(p.I220, 0) + " A</b>.", "A farm of " + NPARK + " turbines now gives <b>" + nf(NPARK * p.P, 0) + " MW</b>: " + nf(NPARK * p.I66, 0) + " A at 66 kV, <b>" + nf(p.I220, 0) + " A</b> at 220 kV.") + small("Példapark, minden gépen ugyanakkora széllel; a gépek egymásra vetett árnyéka nélkül.", "An example farm with the same wind at every turbine, without the wake effect between them.") },
      { id: "shore", cam: "shore", on: ["export", "shore", "grid"], el: true, set: 10,
        kick: tr("A partig", "To the shore"), title: tr("A hosszú kábelnek saját árama van", "A long cable has a current of its own"),
        text: tr("<p>A tenger alatti kábel nagy kondenzátorként viselkedik. <b>Töltőáram</b> folyik benne akkor is, ha a park áll, és ez elveszi a helyet a hasznos áram elől. A végein <b>fojtótekercs</b> egyenlíti ki.</p><p>A hosszal együtt nő, ezért nagy távolságra egyenfeszültségű összeköttetés (HVDC) épül. A határt a tanulmányok kb. 80 és 150 km közé teszik.</p>",
          "<p>A submarine cable behaves like a large capacitor. A <b>charging current</b> flows in it even when the farm stands still, and it takes up room needed by the useful current. A <b>shunt reactor</b> at the ends compensates for it.</p><p>It grows with the length, so a direct-current link (HVDC) is built for long distances. Studies put the limit between about 80 and 150 km.</p>"),
        calc: tr("Töltőáram 60 km-en: <b>" + nf(C.IC, 0) + " A</b>. A park árama most " + nf(p.I220, 0) + " A.", "Charging current over 60 km: <b>" + nf(C.IC, 0) + " A</b>. The current of the farm is now " + nf(p.I220, 0) + " A.") + small("I = ω · C · U / √3 · l; 220 kV, 0,18 µF/km. Ez " + nf(C.QC, 0) + " Mvar meddő teljesítmény.", "I = ω · C · U / √3 · l; 220 kV, 0.18 µF/km. This is " + nf(C.QC, 0) + " Mvar of reactive power.") }
    ];
  }

  // két külön kis ábra egymás alatt: teljesítmény és tolóerő a szél függvényében; a függőleges vonal a csúszka
  function curveInset(st) {
    var p = T.offshorePhysics(st.v, st.variant), x = function (v) { return 28 + 208 * v / 30; }, y1 = function (P) { return 52 - 40 * P / 15; }, y2 = function (t) { return 118 - 40 * t / 2.5; }, F = ' font-size="10" font-family="inherit"', s = "", d1 = "", d2 = "", v;
    for (v = 3; v < 25; v += 0.25) { var q = T.offshorePhysics(v, st.variant); d1 += (d1 ? " L" : "M") + x(v).toFixed(1) + " " + y1(q.P).toFixed(1); d2 += (d2 ? " L" : "M") + x(v).toFixed(1) + " " + y2(q.Th).toFixed(1); }
    s += '<path d="M28 52 H236 M28 118 H236" stroke="#2a3d45"/><path d="' + d1 + '" fill="none" stroke="#f2b84b" stroke-width="2"/><path d="' + d2 + '" fill="none" stroke="#ff9f6b" stroke-width="2"/>';
    s += '<path d="M' + x(st.v).toFixed(1) + ' 8 V120" stroke="#e9f1ee" stroke-width="1.2" stroke-dasharray="3 3"/>' + (p.off ? "" : '<circle cx="' + x(st.v).toFixed(1) + '" cy="' + y1(p.P).toFixed(1) + '" r="4.5" fill="#f2b84b" stroke="#090f14" stroke-width="2"/><circle cx="' + x(st.v).toFixed(1) + '" cy="' + y2(p.Th).toFixed(1) + '" r="4.5" fill="#ff9f6b" stroke="#090f14" stroke-width="2"/>');
    s += [[y1(15) + 4, "15"], [55, "0"], [y2(2.5) + 4, tr("2,5", "2.5")], [121, "0"]].map(function (a) { return '<text x="24" y="' + a[0] + '" text-anchor="end" fill="#6f8680"' + F + ">" + a[1] + "</text>"; }).join("") + '<text x="236" y="26" text-anchor="end" fill="#a3b6b1"' + F + ">" + tr("teljesítmény, MW", "power, MW") + '</text><text x="236" y="84" text-anchor="end" fill="#a3b6b1"' + F + ">" + tr("tolóerő, MN", "thrust, MN") + "</text>";
    s += [0, 10, 20, 30].map(function (a) { return '<text x="' + x(a).toFixed(1) + '" y="133" text-anchor="' + (a === 30 ? "end" : "middle") + '" fill="#6f8680"' + F + ">" + a + (a === 30 ? " m/s" : "") + "</text>"; }).join("");
    return "<h4>" + tr("Teljesítmény és tolóerő a szélsebességnél", "Power and thrust by wind speed") + '</h4><svg viewBox="0 0 250 138">' + s + "</svg>";
  }

  // a szél adja a forgást, az áramlást, a tolóerő nyilát és az úszó változat dőlését; a láncok és a kábel vége együtt mozog a testtel
  function apply(st, c) {
    var p = T.offshorePhysics(st.v, st.variant), svg = c.svg, each = function (q, f) { [].forEach.call(svg.querySelectorAll(q), f); }, len = p.Th * 36;
    svg.style.setProperty("--rs", (p.rpm > 0 ? clamp(60 / p.rpm, 4, 14) : 8).toFixed(2) + "s"); svg.style.setProperty("--ad", clamp(24 / Math.max(st.v, 1.5), 0.9, 9).toFixed(2) + "s");
    each('[data-k="rot"]', function (e) { e.classList.toggle("still", p.off); }); each(".el", function (e) { e.style.display = p.P > 0 ? "" : "none"; }); each(".air", function (e) { e.classList.toggle("still", st.v < 0.5); });
    each('[data-k="lean"]', function (e) { e.style.transform = "rotate(" + p.tilt.toFixed(2) + "deg)"; }); each('[data-k="ang"]', function (e) { e.textContent = nf(p.tilt, 1) + "°"; });
    each('[data-k="cha"]', function (e) { e.setAttribute("d", CH.a(p.tilt)); }); each('[data-k="chb"]', function (e) { e.setAttribute("d", CH.b(p.tilt)); }); each('[data-k="chc"]', function (e) { e.setAttribute("d", CH.c(p.tilt)); }); each('[data-k="dyn"]', function (e) { e.setAttribute("d", dyn(p.tilt)); });
    each('[data-k="thr"]', function (e) { e.style.display = p.off ? "none" : ""; e.setAttribute("d", "M" + (196 - len - 10).toFixed(1) + " 150 H196 M186 143 L196 150 L186 157"); });
  }

  T.register("offshore", {
    camBase: 880, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "fix", hu: "Rögzített", en: "Fixed" }, { id: "flo", hu: "Úszó", en: "Floating" }], variantsLabel: { hu: "Alap", en: "Foundation" },
    param: { min: 0, max: 30, step: 0.5, def: 10, hu: "Szél", en: "Wind", fmt: function (v) { return nf(v, v % 1 ? 1 : 0) + " m/s"; } },
    insets: [{ id: "curve", pos: "l", w: 262, dyn: true, html: curveInset }],
    aria: function () { return tr("Tengeri szélerőmű animált rajza a rotortól a parti alállomásig, lépésenként nagyítva", "Animated drawing of an offshore wind turbine from the rotor to the onshore substation, zoomed step by step"); },
    src: function () { return tr("Szemléltető példa a nyilvános IEA 15 MW-os referencia-turbina és a VolturnUS-S úszóplatform közölt adataival; a park és a kábel példa. Nem egy konkrét erőmű mérése.", "Illustrative example using the published data of the public IEA 15 MW reference turbine and the VolturnUS-S floating platform; the farm and the cable are examples. Not measurements of a specific plant."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

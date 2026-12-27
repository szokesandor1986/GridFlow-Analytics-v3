/* EuroPhase – vezetett jelenet: biomassza-erőmű és biogáz (E28d), a GFTour nyilvántartásába regisztrálva.
   A csúszka a faapríték nedvessége: ettől függ, mennyi fa kell óránként. A fizika tiszta függvény (GFTour.bioPhysics); levezetés és források: docs/40.
   A pécsi faaprítékos blokk és a szarvasi biogázüzem közölt adataihoz igazított példa. Nem mérés. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // P: villamos teljesítmény (MW); kt, GWh, TJ: éves faapríték (ezer t), villamos energia és távhő; H0: a száraz fa fűtőértéke (MJ/kg); r: a víz párolgáshője (MJ/kg); w: feltételezett átlagos nedvesség (%);
  // C: a száraz fa széntartalma; Tb: a homokágy legkisebb hőmérséklete; air: füstgáz egy kg száraz fából 25 % légfelesleggel (kg); Tg: a füstgáz a kéményben (°C); truck: egy kamion rakománya (t, példaérték)
  var D = { P: 49.9, kt: 400, GWh: 330, TJ: 700, H0: 19, r: 2.443, w: 40, C: 0.5, Tb: 850, air: 8.45, Tg: 150, truck: 24, homes: 31 };
  D.hours = D.GWh * 1000 / D.P; D.F = D.kt * 1000 / D.hours;                                                            // óraszám teljes erővel, és ebből az óránkénti fa (t/h)
  function lhv(x) { return D.H0 * (1 - x) - D.r * x; }                                                                   // MJ egy kg nedves fából
  function gone(x) { return ((1 - x) * D.air * 1.1 + x * 2) * (D.Tg - 15) / 1000; }                                      // ennyi megy el a kéményen, MJ/kg
  function hot(x) { return 15 + lhv(x) * 1000 / ((1 - x) * D.air * 1.15 + x * 2.25); }                                   // a láng elvi hőmérséklete hűtés nélkül, °C
  D.k = D.P / ((D.F / 3.6) * (lhv(D.w / 100) - gone(D.w / 100)));                                                        // a gőz hőjéből ennyi lesz villamos energia, a pécsi éves adatokból
  T.bioPhysics = function (w) {
    w = Math.max(0, Math.min(75, +w || 0));
    var x = w / 100, L = lhv(x), S = gone(x), on = hot(x) >= D.Tb, need = D.P / (D.k * (L - S)) * 3.6;                    // t/h
    return { w: w, lhv: L, stack: S, steam: L - S, Tf: hot(x), on: on, m: on ? need : 0, need: need, water: on ? need * x : 0, P: on ? D.P : 0, fuel: on ? need / 3.6 * L : 0, eta: on ? D.P / (need / 3.6 * L) : 0, day: on ? need * 24 / D.truck : 0, co2: 1000 * (1 - x) * D.C * 44 / 12 / L };
  };
  T.bioLimit = (function () { var a = 0.4, b = 0.75, i, c; for (i = 0; i < 40; i++) { c = (a + b) / 2; if (hot(c) >= D.Tb) a = c; else b = c; } return 100 * a; })();
  T.BIO = D;
  // biogáz: a német FNR irányszámai (m³ biogáz tehenenként évente, kWh/m³), a motor hatásfoka feltevés; a szarvasi üzem közölt adatai
  var B = { cow: 500, e: 6, eta: 0.4, kt: 135, P: 4.17, GWh: 26 };
  B.kwh = B.cow * B.e * B.eta; B.herd = 1000 * 8760 / B.kwh; B.perT = B.GWh * 1000 / B.kt; T.BIOGAS = B;
  // Európai Unió és Magyarország, 2025 (Eurostat, TWh): szilárd biomassza, biogáz, összes termelés
  var EUR = { bio: 81.1, gas: 51.2, all: 2873.9, hu: 1.95, huGas: 0.33, huAll: 39.8 }; T.BIOEU = EUR;
  var CO = [["lig", 101], ["coal", 94.6], ["gas", 56.1]];                                                                 // IPCC 2006, kg CO₂/GJ

  // ---------------------------------------------------------------- rajz (talajszint y = 350)
  var G = 350, AX = 214;
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function mu(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }                                            // részletfelirat: telefonon az áttekintő lépésekben nem látszik
  function ib(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="ib" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  function pipe(d, cls) { return '<path class="pip ' + (cls || "") + '" d="' + d + '"/>'; }
  function flow(d, cls, id) { return '<path class="air fl ' + cls + '"' + (id ? ' data-k="' + id + '"' : "") + ' d="' + d + '"/>'; }
  function both(d, p, f, id) { return pipe(d, p) + flow(d, f, id); }
  function flame(x, y, q) { return '<path class="flame" d="M' + x + " " + y + " c" + (-9 * q) + " " + (-10 * q) + " " + (-4 * q) + " " + (-20 * q) + " 0 " + (-30 * q) + " c" + (2 * q) + " " + (8 * q) + " " + (12 * q) + " " + (14 * q) + " " + (10 * q) + " " + (24 * q) + " c" + (-1 * q) + " " + (5 * q) + " " + (-6 * q) + " " + (7 * q) + " " + (-10 * q) + " " + (6 * q) + ' Z"/>'; }
  function frac(i, a) { return (0.37 + i * a) % 1; }
  // apríték: apró, elforgatott lapkák, mindig ugyanazon a helyen
  function chips(n, at, q) { var s = "", i, p; for (i = 0; i < n; i++) { p = at(frac(i, 0.7548777), frac(i, 0.5698403)); s += '<rect class="b-ch c' + (i % 3) + '" x="' + (p[0] - 4 * q).toFixed(1) + '" y="' + (p[1] - 1.8 * q).toFixed(1) + '" width="' + (8 * q).toFixed(1) + '" height="' + (3.6 * q).toFixed(1) + '" transform="rotate(' + ((i * 47) % 180) + " " + p[0].toFixed(1) + " " + p[1].toFixed(1) + ')"/>'; } return s; }
  function turb(x, l, y0, y1) { var s = "", i, u, r; for (i = 1; i < 5; i++) { u = i / 5; r = y0 + (y1 - y0) * u; s += "M" + (x + l * u).toFixed(1) + " " + (AX - r + 3).toFixed(1) + " V" + (AX + r - 3).toFixed(1); } return '<path class="w" d="M' + x + " " + (AX - y0) + " L" + (x + l) + " " + (AX - y1) + " V" + (AX + y1) + " L" + x + " " + (AX + y0) + ' Z"/><g class="rot" data-k="rot" style="--rs:.8s"><path class="bs ln" d="' + s + '"/></g>'; }
  function lorry(x) { return '<path class="w" d="M' + (x + 100) + " 326 V286 H" + (x + 122) + " L" + (x + 132) + " 304 V326 Z" + '"/><path class="w o" d="M' + x + " 326 V276 H" + (x + 94) + ' V326 Z"/>' + chips(26, function (a, b) { return [x + 6 + 82 * a, 272 + 10 * b - 8 * Math.sin(Math.PI * a)]; }, 0.9) + [14, 34, 112].map(function (d) { return '<circle class="w" cx="' + (x + d) + '" cy="337" r="12"/>'; }).join(""); }

  function yard() {
    var s = '<g data-p="truck">' + lorry(-112) + dt(-50, 250, tr("kamion", "lorry"), "middle") + "</g>";
    s += '<g data-p="pile"><path class="b-pl" d="M44 ' + G + " Q92 252 138 236 Q190 250 236 " + G + ' Z"/>' + chips(150, function (a, b) { var x = 56 + 168 * a, h = 106 * Math.pow(Math.sin(Math.PI * (x - 44) / 192), 1.15); return [x, G - 4 - h * b]; }, 1) + mu(140, 222, tr("faapríték", "wood chips"), "middle") + "</g>";
    s += '<g data-p="belt"><path class="ln m" d="M214 338 L330 196 H348"/><path class="ln thin" d="M222 344 L336 204"/><circle class="w" cx="216" cy="340" r="7"/><circle class="w" cx="332" cy="198" r="6"/>' + flow("M218 330 L328 190 H346", "chp", "ff") + dt(282, 204, tr("szállítószalag", "conveyor belt"), "end") + "</g>";
    return s;
  }
  // tűztér homokággyal, alatta légszekrény; a füstgáz fent átfordul, és a csövek között lefelé megy
  function boiler() {
    var s = '<g data-p="bed"><path class="w o" style="stroke:none" d="M348 60 H452 V318 H348 Z"/><rect class="b-sd" x="350" y="262" width="100" height="44"/>', i;
    for (i = 0; i < 90; i++) s += '<circle class="b-gr" cx="' + (353 + 94 * frac(i, 0.7548777)).toFixed(1) + '" cy="' + (256 + 48 * frac(i, 0.5698403)).toFixed(1) + '" r="' + (1.1 + (i % 3) * 0.4).toFixed(1) + '"/>';
    s += '<g data-k="bub">' + [[364, 0, 298], [386, 0.5, 284], [408, 0.2, 300], [430, 0.75, 288], [397, 0.9, 294], [420, 0.4, 280], [374, 0.65, 278]].map(function (q) { return '<circle class="b-bb" cx="' + q[0] + '" cy="' + q[2] + '" r="5" style="animation-delay:-' + (1.6 * q[1]).toFixed(2) + 's"/>'; }).join("") + "</g>";
    s += '<path class="ln" d="M350 306 H450"/>'; for (i = 0; i < 9; i++) s += '<path class="ln" d="M' + (358 + i * 10.5) + " 306 v-6 m-3 0 h6" + '"/>';
    s += '<path class="w" d="M348 310 H452 V334 H348 Z"/>' + both("M300 322 H350", "wt", "wat", "af") + flow("M372 328 V312 M400 328 V312 M428 328 V312", "wat", "af") + dt(296, 326, tr("levegő", "air"), "end") + "</g>";
    s += '<g data-p="fire">' + flame(372, 258, 1.5) + flame(398, 256, 2) + flame(424, 258, 1.6) + flow("M400 190 V96", "exg", "gf") + "</g>";
    s += '<g data-p="boil"><path class="ln" d="M348 318 V62 Q348 50 360 50 H520 Q532 50 532 62 V262 L506 290 L480 262 V104 Q480 94 470 94 H462 Q452 94 452 104 V318"/><path class="ln thin" d="M356 72 V250 M364 72 V250 M436 104 V250 M444 104 V250"/>' + [118, 146, 174, 202, 230].map(function (y) { return '<path class="pip stp" d="M484 ' + y + " H526 M526 " + (y + 9) + ' H484"/>'; }).join("");
    s += flow("M400 96 Q400 72 440 72 H480 Q506 72 506 98 V240 H560", "exg", "gf") + '<ellipse class="w" cx="440" cy="32" rx="26" ry="13"/><path class="ln thin" d="M416 34 H464"/>' + mu(406, 38, tr("kazán", "boiler"), "end") + "</g>";
    s += '<g data-p="clean">' + pipe("M532 240 H574", "ex") + '<path class="w o" d="M574 150 H660 V252 L638 296 L617 252 L596 296 L574 252 Z"/>';
    for (i = 0; i < 8; i++) s += '<path class="ln thin" d="M' + (584 + i * 9.6).toFixed(1) + ' 166 V240"/>';
    return s + mu(617, 140, tr("porszűrő", "dust filter"), "middle") + flow("M617 262 V312", "dst", "gf") + '<path class="w" d="M598 312 H636 V340 H598 Z"/>' + dt(590, 336, tr("hamu", "ash"), "end") + "</g>" +
      '<g data-p="stk"><path class="w o" d="M700 ' + G + " L706 -74 H724 L730 " + G + ' Z"/>' + both("M660 176 H682 V322 H702", "ex", "exg", "gf") + flow("M715 316 V-70 M715 -80 C715 -92 722 -96 732 -102", "exg", "gf") + mu(738, -56, tr("kémény", "stack"), "start") + "</g>";
  }
  function machine() {
    var s = '<g data-p="stm">' + both("M464 28 H792 V188", "stp", "stm", "bf") + dt(600, 18, tr("gőz", "steam"), "middle") + '</g><g data-p="feed">' + both("M868 318 V332 H758 V-10 H440 V20", "wt", "wat", "bf") + "</g>";
    s += '<g data-p="turb"><path class="ln m" d="M776 ' + AX + ' H940"/>' + turb(782, 34, 12, 24) + turb(822, 62, 20, 42) + mu(852, 160, tr("turbina", "turbine"), "middle") + "</g>";
    s += '<g data-p="gen" class="e"><rect class="w" x="908" y="193" width="52" height="42" rx="4"/><circle class="ln" cx="934" cy="214" r="12"/><path class="ln" d="M928 214 q3 -7 6 0 t6 0"/><path class="elb" d="M960 214 H984 V120"/><path class="el" data-k="el" d="M960 214 H984 V120"/>' + k(934, 184, "", "middle", "pw") + mu(984, 110, tr("hálózat", "grid"), "middle") + "</g>";
    s += '<g data-p="cond">' + both("M868 256 V288", "stp", "stm", "bf") + '<rect class="w o" x="844" y="288" width="52" height="30" rx="6"/><path class="ln thin" d="M850 296 H890 M850 303 H890 M850 310 H890"/>' + both("M896 296 H916 M916 310 H896", "wt", "cw", "bf") + dt(902, 336, tr("hűtés", "cooling"), "middle") + "</g>";
    s += '<g data-p="heat">' + both("M826 236 V292", "stp", "stm", "bf") + '<rect class="w o" x="792" y="292" width="44" height="34" rx="5"/><path class="ln" d="M798 318 L806 300 L814 318 L822 300 L830 318"/>' + both("M808 326 V372 H966 V350", "ho", "hot", "bf") + both("M986 350 V388 H796 V326", "wt", "cw", "bf");
    [[934, 300, 34], [970, 282, 34], [1006, 306, 30]].forEach(function (h) { s += '<path class="w" d="M' + h[0] + " " + G + " V" + h[1] + " l" + h[2] / 2 + " -16 l" + h[2] / 2 + " 16 V" + G + ' Z"/><path class="win" d="M' + (h[0] + 6) + " " + (h[1] + 10) + " h7 v8 h-7 Z M" + (h[0] + h[2] - 13) + " " + (h[1] + 10) + ' h7 v8 h-7 Z"/>'; });
    return s + mu(886, 408, tr("távhő", "district heat"), "middle") + "</g>";
  }

  // ---- mennyi fa kell óránként a nedvesség függvényében
  var EX = 40, EY = 706, EW = 446, EH = 178, W0 = 10, W1 = 75, MM = 200;
  function ex(w) { return (EX + EW * (w - W0) / (W1 - W0)).toFixed(1); }
  function ey(m) { return (EY - EH * m / MM).toFixed(1); }
  function wetPanel() {
    var s = '<rect class="pnl" x="-32" y="470" width="540" height="300" rx="10"/>' + k(-8, 500, tr("ennyi faapríték kell óránként, tonna", "wood chips needed per hour, tonnes"), "start"), L = T.bioLimit, w, d = "";
    [0, 50, 100, 150, 200].forEach(function (q) { s += '<path class="ln thin gr" d="M' + EX + " " + ey(q) + " H" + (EX + EW) + '"/>' + mu(EX - 8, +ey(q) + 5, nf(q, 0), "end"); });
    s += '<rect class="b-no" x="' + ex(L) + '" y="' + (EY - EH) + '" width="' + (EX + EW - ex(L)).toFixed(1) + '" height="' + EH + '"/>';
    for (w = W0; w < L; w += 1) d += (d ? " L" : "M") + ex(w) + " " + ey(T.bioPhysics(w).need); d += " L" + ex(L - 0.01) + " " + ey(T.bioPhysics(L - 0.01).need);
    s += '<path class="b-cv" d="' + d + '"/>'; [10, 30, 50, 70].forEach(function (q) { s += mu(ex(q), EY + 20, nf(q, 0), "middle"); });
    return s + mu(EX + EW, EY + 44, tr("nedvesség, a tömeg %-a", "moisture, % of the mass"), "end") + mu(+ex(L) - 8, EY - EH + 16, tr("itt kialszik a tűz", "the fire goes out here"), "end") + '<path class="ln tc-m" data-k="wl" d="M0 0"/><circle class="b-pt" data-k="wd" r="7"/>' + ib(0, 0, "", "middle", "wt");
  }
  // ---- szén-dioxid a kéményen, egységnyi hőre
  var CX = 676, CS = 300 / 120;
  function co2Panel() {
    var s = '<rect class="pnl" x="548" y="470" width="540" height="300" rx="10"/>' + k(572, 500, tr("szén-dioxid a kéményen, kg egy GJ hőre", "carbon dioxide from the stack, kg per GJ"), "start");
    [["wood", tr("fa", "wood")], ["lig", tr("lignit", "lignite")], ["coal", tr("kőszén", "hard coal")], ["gas", tr("földgáz", "natural gas")]].forEach(function (q, i) {
      var y = 520 + i * 38, v = i ? CO[i - 1][1] : 0; s += k(CX - 12, y + 20, q[1], "end") + '<rect class="' + (i ? "wc-f" : "b-co") + '"' + (i ? "" : ' data-k="cw"') + ' x="' + CX + '" y="' + y + '" width="' + (v * CS).toFixed(1) + '" height="28" rx="3"/>' + ib(CX + v * CS + 10, y + 20, i ? nf(v, 0) : "", "start", i ? "" : "ct");
    });
    // az új erdő: négy korú fa
    s += [[640, 0.24], [742, 0.46], [850, 0.72], [968, 1]].map(function (q) { var x = q[0], h = 58 * q[1]; return '<path class="b-tk" d="M' + x + " 750 V" + (750 - h * 0.5).toFixed(1) + '"/><path class="b-tr" d="M' + (x - h * 0.36).toFixed(1) + " " + (750 - h * 0.3).toFixed(1) + " L" + x + " " + (750 - h).toFixed(1) + " L" + (x + h * 0.36).toFixed(1) + " " + (750 - h * 0.3).toFixed(1) + ' Z"/>'; }).join("");
    return s + '<path class="ln thin" d="M572 750 H1064"/><path class="ln" d="M664 738 h50 m-7 -5 l7 5 l-7 5 M770 738 h52 m-7 -5 l7 5 l-7 5 M882 738 h52 m-7 -5 l7 5 l-7 5"/>' + mu(1064, 700, tr("évtizedek", "decades"), "end");
  }
  // ---- biogáz: istálló, fermentor, gázmotor, szántóföld
  function gasPanel() {
    var x = 1128, s = '<rect class="pnl" x="' + x + '" y="470" width="540" height="300" rx="10"/><path class="ln" d="M' + (x + 14) + " 700 H" + (x + 526) + '"/>', i;
    s += '<path class="w" d="M' + (x + 26) + " 700 V636 L" + (x + 74) + " 608 L" + (x + 122) + ' 636 V700 Z"/><path class="b-cow" d="M' + (x + 50) + " 690 v-14 q0 -10 10 -10 h24 q3 -8 12 -6 l4 6 l-5 6 v18 h-5 v-12 h-28 v12 Z" + '"/>' + mu(x + 74, 596, tr("istálló", "barn"), "middle");
    s += both("M" + (x + 74) + " 700 V728 H" + (x + 176) + " V690 H" + (x + 190), "dsp", "slu") + mu(x + 108, 750, tr("trágya", "slurry"), "middle");
    s += '<path class="b-dm" d="M' + (x + 190) + " 626 Q" + (x + 256) + " 542 " + (x + 322) + ' 626 Z"/><rect class="w o" x="' + (x + 190) + '" y="626" width="132" height="74"/><rect class="b-sl" x="' + (x + 192) + '" y="638" width="128" height="61"/>' + '<path class="ln m" d="M' + (x + 256) + " 626 V676 M" + (x + 238) + " 676 h36 M" + (x + 242) + ' 656 h28"/>';
    for (i = 0; i < 9; i++) s += '<circle class="b-bg" cx="' + (x + 202 + i * 13.6).toFixed(1) + '" cy="694" r="' + (2.4 + (i % 3)) + '" style="animation-delay:-' + (2.4 * frac(i, 0.618)).toFixed(2) + 's"/>';
    s += mu(x + 256, 540, tr("fermentor, kb. 40 °C", "digester, about 40 °C"), "middle") + ib(x + 256, 616, tr("biogáz", "biogas"));
    s += both("M" + (x + 300) + " 596 H" + (x + 376) + " V644 H" + (x + 392), "gs", "gas") + '<rect class="w" x="' + (x + 392) + '" y="630" width="64" height="70" rx="5"/>' + [0, 1, 2].map(function (j) { return '<path class="ln" d="M' + (x + 402 + j * 18) + " 642 h12 v22 h-12 Z M" + (x + 408 + j * 18) + ' 664 v18"/>'; }).join("") + '<path class="ln m" d="M' + (x + 400) + " 684 H" + (x + 450) + '"/>' + mu(x + 424, 618, tr("gázmotor", "gas engine"), "middle");
    s += '<g class="e"><path class="elb" d="M' + (x + 456) + " 664 H" + (x + 492) + ' V588"/><path class="el" d="M' + (x + 456) + " 664 H" + (x + 492) + ' V588"/>' + mu(x + 524, 578, tr("hálózat", "grid"), "end") + "</g>";
    s += both("M" + (x + 310) + " 700 V728 H" + (x + 372), "dsp", "slu") + mu(x + 384, 734, tr("vissza a földre, trágyának", "back to the field as fertiliser"), "start").replace('text-anchor="start"', 'text-anchor="start" data-k="fld"');
    return s;
  }

  function svg() {
    return '<path class="ground" d="M-900 ' + G + ' H2400 V1300 H-900 Z"/>' + yard() + boiler() + machine() + '<g transform="translate(0 150)"><g data-p="wet">' + wetPanel() + '</g><g data-p="cotwo">' + co2Panel() + '</g><g data-p="gas">' + gasPanel() + "</g></g>";
  }
  var CAM = { all: [-136, -150, 1230, 762.6], yard: [-130, 118, 480, 297.6], bed: [270, 158, 330, 204.6], turb: [622, 40, 480, 297.6], heat: [736, 186, 392, 243], wet: [-46, 595, 568, 352.2], co: [534, 595, 568, 352.2], gas: [1114, 595, 568, 352.2] };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var p = T.bioPhysics(st.v), ref = T.bioPhysics(D.w), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, t = function (v, n) { return nf(v, n || 0) + tr(" tonna", " tonnes"); }, pc = function (v) { return nf(v, 0) + tr("\u00a0%", "%"); }, MWs = nf(D.P, 1) + " MW";
    var off = tr("Ilyen nedves fával a tűz kialszik, és a gép áll.", "With wood this wet the fire goes out and the machine stands still.");
    return [
      { id: "all", cam: "all", on: ["truck", "pile", "belt", "bed", "fire", "boil", "clean", "stk", "stm", "feed", "turb", "gen", "cond", "heat"], inset: "kilo", set: D.w,
        kick: tr("Az egész", "The whole"), title: tr("Fából gőz, gőzből villamos energia és távhő", "From wood to steam, from steam to electricity and heat"),
        text: tr("<p>A <b>biomassza</b> növényi eredetű tüzelő: faapríték, szalma, napraforgóhéj. A kazánban elég, a hője <b>gőzt</b> fejleszt.</p><p>A gőz turbinát hajt, és közben egy várost is fűthet. Így működik a <b>pécsi</b> erőmű, amely korábban szenet égetett.</p>", "<p><b>Biomass</b> is fuel from plants: wood chips, straw, sunflower husks. It burns in the boiler and its heat makes <b>steam</b>.</p><p>The steam drives a turbine and can also heat a city. This is how the plant in <b>Pécs</b>, Hungary, works; it used to burn coal.</p>"),
        calc: (p.on ? tr("<b>" + MWs + "</b> teljesítményhez óránként <b>" + t(p.m) + "</b> faapríték kell.", "<b>" + MWs + "</b> of power need <b>" + t(p.m) + "</b> of wood chips per hour.") : off) + small("Számolt érték a pécsi faaprítékos blokk közölt adataiból: évente nagyjából " + D.kt + " ezer tonna fa és " + D.GWh + " GWh. A csúszka a fa nedvessége.", "Calculated from published data of the wood chip unit in Pécs: about " + D.kt + ",000 tonnes of wood and " + D.GWh + " GWh a year. The slider is the moisture of the wood.") },
      { id: "yard", cam: "yard", on: ["truck", "pile", "belt"], inset: "kilo", set: D.w,
        kick: tr("A fatelep", "The wood yard"), title: tr("Éjjel-nappal jönnek a kamionok", "Lorries arrive day and night"),
        text: tr("<p>A fában jóval kevesebb energia van, mint ugyanennyi földgázban vagy jó szénben. Ezért <b>rengeteg</b> kell belőle.</p><p>Főleg olyan fát égetnek, amiből bútor vagy deszka nem lesz: ágat, fűrészipari maradékot. A <b>közeli</b> erdőkből éri meg hozni.</p>", "<p>Wood holds much less energy than the same mass of natural gas or good coal. So a <b>huge</b> amount is needed.</p><p>Mostly wood that cannot become furniture or planks is burned: branches and leftovers of sawmills. It pays to bring it from <b>nearby</b> forests.</p>"),
        calc: (p.on ? tr("Teljes erővel naponta <b>" + nf(p.day, 0) + " kamion</b> fa kell.", "At full power <b>" + nf(p.day, 0) + " lorries</b> of wood are needed per day.") : off) + small("Számolva, kamiononként " + D.truck + " tonnával (példaérték).", "Calculated with " + D.truck + " tonnes per lorry (example value).") },
      { id: "wet", cam: "wet", on: ["wet"], set: 55,
        kick: tr("A nedvesség", "Moisture"), title: tr("A nedves fa a saját vizét is fűti", "Wet wood also has to heat its own water"),
        text: tr("<p>A frissen vágott fa tömegének <b>a fele víz</b>. Előbb ezt kell elforralni, és ez a hő a kéményen át elvész.</p><p>Ezért szárítják a fát a szabadban. Told el a csúszkát: a nedves fából egyre több kell, a túl nedves pedig már nem ég el.</p>", "<p><b>Half the mass</b> of freshly cut wood is water. This has to be boiled off first, and that heat is lost through the stack.</p><p>This is why wood is left to dry outdoors. Move the slider: more and more wet wood is needed, and wood that is too wet will not burn.</p>"),
        calc: (p.on ? tr(pc(p.w) + " nedvességnél óránként <b>" + t(p.m) + "</b> fa kell, és ebből <b>" + t(p.water) + "</b> víz.", "At " + pc(p.w) + " moisture <b>" + t(p.m) + "</b> of wood are needed per hour, <b>" + t(p.water) + "</b> of it water.") : off) + small("Számolva: a száraz fa " + nf(D.H0, 0) + " MJ/kg, egy kg víz elpárologtatása 2,44 MJ. A határ (" + pc(T.bioLimit) + ") ott van, ahol a láng már nem éri el a " + D.Tb + " °C-ot.", "Calculated: dry wood gives " + nf(D.H0, 0) + " MJ/kg, evaporating one kg of water takes 2.44 MJ. The limit (" + pc(T.bioLimit) + ") is where the flame no longer reaches " + D.Tb + " °C.") },
      { id: "bed", cam: "bed", on: ["bed", "fire", "boil"], set: D.w,
        kick: tr("A homokágy", "The sand bed"), title: tr("Forró homok táncol a levegőben, abban ég a fa", "Hot sand dances in the air, and the wood burns in it"),
        text: tr("<p>A tűztér alján <b>homok</b> van. Alulról annyi levegőt fújnak bele, hogy a szemek lebegnek, és az egész úgy bugyog, mint a forró víz.</p><p>Ez a <b>fluidágy</b>. A sok forró homok azonnal megszárítja és meggyújtja a nedves aprítékot is, és mindenhol egyformán meleg.</p>", "<p>There is <b>sand</b> at the bottom of the furnace. So much air is blown in from below that the grains float and the whole bed bubbles like boiling water.</p><p>This is a <b>fluidised bed</b>. The mass of hot sand dries and lights even wet chips at once, and it is equally hot everywhere.</p>"),
        calc: tr("A homok <b>800–950 °C</b>-os. Ennél forróbb nem lehet, mert a fa hamujától összeragadna.", "The sand is at <b>800–950 °C</b>. It must not get hotter, because the ash of the wood would glue it together.") + small("Szakirodalmi tartomány buborékoló fluidágyra. A pécsi faaprítékos kazán is fluidágyas.", "Range from the literature for bubbling beds. The wood chip boiler in Pécs also has a fluidised bed.") },
      { id: "turb", cam: "turb", on: ["stm", "feed", "turb", "gen", "cond"], set: D.w,
        kick: tr("Turbina és generátor", "Turbine and generator"), title: tr("Innen ugyanolyan, mint egy szénerőmű", "From here on it is just like a coal plant"),
        text: tr("<p>A gőz megforgatja a <b>turbinát</b>, a turbina a <b>generátort</b>. A végén a gőz lehűl, vízzé válik, és visszamegy a kazánba.</p><p>Ezért lehet egy régi szénerőművet átalakítani: a kazán változik, a gép maradhat.</p>", "<p>The steam turns the <b>turbine</b>, and the turbine turns the <b>generator</b>. At the end the steam cools, becomes water and returns to the boiler.</p><p>This is why an old coal plant can be converted: the boiler changes, the machine can stay.</p>"),
        calc: (p.on ? tr(nf(p.fuel, 0) + " MW hőt adó tűzből <b>" + MWs + "</b> villamos teljesítmény lesz: <b>" + pc(100 * p.eta) + "</b>.", "A fire of " + nf(p.fuel, 0) + " MW gives <b>" + MWs + "</b> of electric power: <b>" + pc(100 * p.eta) + "</b>.") : off) + small("A pécsi blokk éves adataiból számolva, " + D.w + " % átlagos nedvességgel (feltevés). A lengyel Połaniec nagy, új blokkja 36,5 %-ot közöl.", "Calculated from the annual data of the unit in Pécs with " + D.w + "% average moisture (assumption). The large new unit at Połaniec, Poland, states 36.5%.") },
      { id: "heat", cam: "heat", on: ["heat", "turb", "gen", "cond"], set: D.w,
        kick: tr("Távhő", "District heat"), title: tr("Pécsen egy egész város fűt vele", "In Pécs a whole city heats with it"),
        text: tr("<p>A gőz egy részét félúton kiveszik a turbinából: ez melegíti a távfűtés vizét.</p><p>Pécsen <b>2013</b> óta egy második, <b>szalmatüzelésű</b> kazán is dolgozik. A kettővel a város távfűtését földgáz nélkül, növényi tüzelőből is el tudják látni.</p>", "<p>Part of the steam is taken out of the turbine halfway: it warms the water of the district heating.</p><p>Since <b>2013</b> a second boiler has also worked in Pécs; it burns <b>straw</b>. With the two of them the district heating of the city can be supplied from plants, without natural gas.</p>"),
        calc: tr("Több mint <b>" + D.homes + " ezer</b> lakás és 450 középület kap innen hőt.", "More than <b>" + D.homes + ",000</b> homes and 450 public buildings get heat from here.") + small("Közölt adat (Pannonpower, 2013). A faaprítékos blokk nagyjából " + D.TJ + " TJ hőt ad el évente, ez " + nf(D.TJ / 3.6, 0) + " GWh.", "Published (Pannonpower, 2013). The wood chip unit sells about " + D.TJ + " TJ of heat a year, which is " + nf(D.TJ / 3.6, 0) + " GWh.") },
      { id: "co", cam: "co", on: ["cotwo"], set: D.w,
        kick: tr("Tiszta-e?", "Is it clean?"), title: tr("A kémény füstöl, a kérdés az, nő-e új erdő", "The stack does smoke; the question is whether a new forest grows"),
        text: tr("<p>Égéskor a fából is <b>szén-dioxid</b> lesz, egységnyi hőre nagyjából annyi, mint a szénből. Csakhogy a fa ezt korábban a <b>levegőből</b> vette fel.</p><p>A mérleg akkor jön ki, ha a kivágott fa helyén új nő. Ez <b>évtizedekig</b> tart, ezért nem mindegy, miből készül az apríték.</p>", "<p>Burning wood also gives <b>carbon dioxide</b>, about as much per unit of heat as coal. But the tree took it from the <b>air</b> earlier.</p><p>The balance works out if a new tree grows in place of the one that was cut. This takes <b>decades</b>, so it matters what the chips are made of.</p>"),
        calc: (p.on ? tr("Egy GJ hőre <b>" + nf(p.co2, 0) + " kg</b> szén-dioxid jut " + pc(p.w) + " nedves fánál, lignitnél " + nf(CO[0][1], 0) + " kg.", "<b>" + nf(p.co2, 0) + " kg</b> of carbon dioxide per GJ of heat from wood with " + pc(p.w) + " moisture, " + nf(CO[0][1], 0) + " kg from lignite.") : off) + small("A fa értéke számolt (a száraz fa fele szén), a többi nemzetközi irányszám (IPCC, 2006).", "The value for wood is calculated (half of dry wood is carbon), the others are international default values (IPCC, 2006).") },
      { id: "gas", cam: "gas", on: ["gas"], set: D.w,
        kick: tr("Biogáz", "Biogas"), title: tr("Trágyából gáz: baktériumok végzik a munkát", "Gas from slurry: bacteria do the work"),
        text: tr("<p>A trágyát, a silót és az élelmiszer-hulladékot egy zárt, langyos tartályba teszik: ez a <b>fermentor</b>. Levegő nélkül a baktériumok <b>metánt</b> termelnek belőle.</p><p>A gáz motort hajt. A kierjedt maradék jó trágya, visszakerül a szántóföldre. Az egyik legnagyobb hazai üzem <b>Szarvason</b> van.</p>", "<p>Slurry, silage and food waste go into a closed, warm tank: the <b>digester</b>. Without air, bacteria make <b>methane</b> from them.</p><p>The gas drives an engine. What is left is a good fertiliser and returns to the field. One of the largest such plants in Hungary is in <b>Szarvas</b>.</p>"),
        calc: tr("Egy tehén egy évi trágyájából nagyjából <b>" + nf(B.kwh, 0) + " kWh</b> villamos energia lesz. Szarvason évi " + B.kt + " ezer tonna alapanyagból " + B.GWh + " GWh.", "One year of slurry from one cow gives about <b>" + nf(B.kwh, 0) + " kWh</b> of electricity. Szarvas makes " + B.GWh + " GWh from " + B.kt + ",000 tonnes of material a year.") + small("Tehén: " + B.cow + " m³ biogáz évente, " + B.e + " kWh/m³ (német FNR-irányszámok), " + pc(100 * B.eta) + "-os motorral (feltevés). Szarvas: az üzemeltető közölt adata.", "Cow: " + B.cow + " m³ of biogas a year, " + B.e + " kWh/m³ (German FNR figures), engine of " + pc(100 * B.eta) + " (assumption). Szarvas: published by the operator.") },
      { id: "why", cam: "all", on: ["truck", "pile", "belt", "bed", "fire", "boil", "clean", "stk", "stm", "feed", "turb", "gen", "cond", "heat"], set: D.w,
        kick: tr("Mire jó?", "What is it good for?"), title: tr("Szélcsendben, sötétben is termel, de a fa nem végtelen", "It works without wind or sun, but wood is not endless"),
        text: tr("<p>A biomassza <b>tárolható</b>: akkor ég, amikor kell. Ezért jól kiegészíti a szelet és a napot.</p><p>Fából és szántóföldből viszont csak annyi van, amennyi évente <b>megterem</b>, és az erdőre, az élelmiszerre is szükség van.</p>", "<p>Biomass can be <b>stored</b>: it burns when it is needed. So it complements wind and sun well.</p><p>But there is only as much wood and farmland as <b>grows</b> each year, and forests and food are needed too.</p>"),
        calc: tr("Az Európai Unió villamos energiájának <b>" + nf(100 * (EUR.bio + EUR.gas) / EUR.all, 1) + " %</b>-a készült biomasszából és biogázból, Magyarországon <b>" + nf(100 * (EUR.hu + EUR.huGas) / EUR.huAll, 1) + " %</b>.", "<b>" + nf(100 * (EUR.bio + EUR.gas) / EUR.all, 1) + "%</b> of the electricity of the European Union came from biomass and biogas, and <b>" + nf(100 * (EUR.hu + EUR.huGas) / EUR.huAll, 1) + "%</b> in Hungary.") + small("Eurostat, 2025: az unióban " + nf(EUR.bio, 0) + " TWh szilárd biomasszából és " + nf(EUR.gas, 0) + " TWh biogázból, hulladék nélkül.", "Eurostat, 2025: " + nf(EUR.bio, 0) + " TWh from solid biomass and " + nf(EUR.gas, 0) + " TWh from biogas in the EU, without waste.") }
    ];
  }
  // egy kilogramm apríték: mennyi benne a víz, és hova lesz a hője
  function kilo(st) {
    var p = T.bioPhysics(st.v), x = p.w / 100, F = ' font-size="10.5" font-family="inherit"', W = 206, e = Math.max(0, p.steam) / D.H0 * W, tx = function (a, y, s, c) { return '<text x="' + a + '" y="' + y + '" fill="' + (c || "#a3b6b1") + '"' + F + ">" + s + "</text>"; };
    return "<h4>" + tr("Egy kilogramm faapríték", "One kilogram of wood chips") + '</h4><svg viewBox="0 0 210 84"><rect x="0" y="16" width="' + (W * x).toFixed(1) + '" height="16" rx="3" fill="#3f8fe8"/><rect x="' + (W * x + 2).toFixed(1) + '" y="16" width="' + (W * (1 - x) - 2).toFixed(1) + '" height="16" rx="3" fill="#b08a55"/>' +
      tx(0, 11, tr("víz ", "water ") + nf(1000 * x, 0) + " g", "#8cbcf5") + '<g text-anchor="end">' + tx(W, 11, tr("fa ", "wood ") + nf(1000 * (1 - x), 0) + " g", "#e2c193") + "</g>" +
      '<rect x="0" y="60" width="' + W + '" height="16" rx="3" fill="#26323a"/><rect x="0" y="60" width="' + e.toFixed(1) + '" height="16" rx="3" fill="#d2593a"/>' + tx(0, 54, p.on ? tr("a gőznek jut: ", "goes to the steam: ") + nf(p.steam, 1) + " MJ" : tr("nem ég el", "does not burn"), "#ffb59c") + "</svg>";
  }

  function apply(st, c) {
    var p = T.bioPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, txt = function (id, t) { each(id, function (e) { e.textContent = t; }); }, show = function (id, on) { each(id, function (e) { e.style.display = on ? "" : "none"; }); };
    each("rot", function (e) { e.classList.toggle("still", !p.on); }); ["el", "bf", "gf", "ff", "bub", "af"].forEach(function (id) { show(id, p.on); });
    el.style.setProperty("--fl", p.on ? Math.max(0.35, Math.min(1, (p.Tf - 700) / 900)).toFixed(2) : "0");
    txt("pw", p.on ? nf(p.P, 1) + " MW" : tr("áll", "stopped"));
    var x = +ex(Math.max(W0, p.w)), y = +ey(p.on ? p.need : 0); each("wl", function (e) { e.setAttribute("d", "M" + x + " " + EY + " V" + y); }); each("wd", function (e) { e.setAttribute("cx", x); e.setAttribute("cy", y); e.style.display = p.on ? "" : "none"; });
    each("wt", function (e) { e.setAttribute("x", Math.max(EX + 34, x)); e.setAttribute("y", y - 16); e.textContent = p.on ? nf(p.m, 0) + " t" : ""; });
    each("cw", function (e) { e.setAttribute("width", (p.on ? p.co2 * CS : 0).toFixed(1)); }); each("ct", function (e) { e.setAttribute("x", (CX + (p.on ? p.co2 * CS : 0) + 10).toFixed(1)); e.textContent = p.on ? nf(p.co2, 0) : tr("nem ég el", "does not burn"); });
  }

  T.register("bio", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: W0, max: W1, step: 5, def: D.w, hu: "A fa nedvessége", en: "Moisture of the wood", fmt: function (v) { return nf(v, 0) + tr("\u00a0%", "%"); } },
    insets: [{ id: "kilo", pos: "l", w: 226, dyn: true, html: kilo }],
    aria: function () { return tr("Biomassza-erőmű animált rajza a fateleppel, a homokágyas kazánnal, a turbinával és a távhővel, külön ábrán egy biogázüzemmel, lépésenként nagyítva", "Animated drawing of a biomass power plant with its wood yard, sand bed boiler, turbine and district heating, and a biogas plant in a separate figure, zoomed step by step"); },
    src: function () { return tr("A pécsi biomassza-blokk és a szarvasi biogázüzem közölt adataiból számolt, szemléltető példa; nem mérés, és nem méretarányos rajz.", "Illustrative example calculated from published data of the biomass unit in Pécs and the biogas plant in Szarvas (Hungary); not a measurement, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

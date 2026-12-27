/* EuroPhase – vezetett jelenet: folyékonylevegős tároló (LAES, E28j), a GFTour nyilvántartásába regisztrálva.
   A csúszka egy példanap órája: hajnaltól délutánig tölt, este hat órán át kisüt.
   A fizika tiszta függvény (GFTour.laesPhysics); levezetés, források és feltevések: docs/40. A méret az épülő carringtoni tárolóé; a rajz szemléltető. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika
  // Közölt: P teljesítmény, MW, E energia, MWh (Carrington); vol: ennyiszer kisebb a folyadék térfogata; cold: hőmérséklete, °C; lo–hi: oda-vissza hatásfok nagy tárolónál, %; pilot: a kis kísérleti berendezésé, %; phs, h2: a katalógus szivattyús tározójának és hidrogénláncának értéke, %
  // Feltevés: eta oda-vissza hatásfok a példagépnél, PC töltőteljesítmény, MW; kisütés: p bar, n fokozat, th °C belépő levegő, et turbina-, ep szivattyú-, em generátorhatásfok; H0, H1: a töltés és a kisütés kezdete; rho: a környezeti levegő sűrűsége, kg/m³
  var D = { P: 50, E: 300, vol: 700, cold: -196, lo: 50, hi: 60, pilot: 25, phs: 75, h2: 35, eta: 0.55, PC: 50, p: 70, n: 4, th: 190, et: 0.88, ep: 0.75, em: 0.97, H0: 4, H1: 17, rho: 1.2, cp: 1.005 };
  D.IN = D.E / D.eta; D.TC = D.IN / D.PC; D.TD = D.E / D.P;
  D.w = D.n * D.cp * (D.th + 273) * D.et * (1 - Math.pow(D.p / 1.013, -0.2857 / D.n)) - (D.p - 1) * 100 / (D.rho * D.vol) / D.ep;   // kJ/kg: a négy fokozat munkája a szivattyúé nélkül
  D.m = D.E * 3600 / (D.w * D.em);                                                     // tonna folyékony levegő
  D.V = D.m * 1000 / (D.rho * D.vol); D.dia = Math.pow(4 * D.V / Math.PI, 1 / 3);      // m³, és egy ugyanolyan széles, mint magas tartály mérete, m
  T.LAES = D;
  T.laesPhysics = function (h) {
    h = clamp(+h || 0, 0, 24);
    var up = clamp((h - D.H0) / D.TC, 0, 1), down = clamp((h - D.H1) / D.TD, 0, 1), soc = up - down, mode = h >= D.H0 && up < 1 ? "charge" : h >= D.H1 && down < 1 ? "run" : "stop";
    return { h: h, mode: mode, soc: soc, e: D.E * soc, m: D.m * soc, V: D.V * soc, P: mode === "charge" ? -D.PC : mode === "run" ? D.P : 0, flow: mode === "charge" ? D.m * 1000 / D.TC / 3600 : mode === "run" ? D.m * 1000 / D.TD / 3600 : 0, left: soc * D.TD };
  };

  // ---------------------------------------------------------------- rajz: balra a cseppfolyósító, középen a tartály, jobbra a turbina, fölötte a két hőtároló
  var G = 420, AY = 320;
  function k(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '">' + t + "</text>"; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function dt(x, y, t, a) { return '<g class="dt">' + mu(x, y, t, a) + "</g>"; }
  function part(id, s) { return '<g data-p="' + id + '">' + s + "</g>"; }
  function rect(x, y, w, h, c, r) { return '<rect class="' + (c || "w") + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '"' + (r ? ' rx="' + r + '"' : "") + "/>"; }
  function flow(d, c, on) { return '<path class="ln thin" d="' + d + '"/><path class="air fl ' + c + '" data-k="' + on + '" d="' + d + '"/>'; }
  function wire(d, on) { return '<path class="elb" d="' + d + '"/><path class="el" data-k="' + on + '" d="' + d + '"/>'; }
  function blades(xs, r, on) { return '<g class="rot" data-k="' + on + '">' + xs.map(function (x, i) { var q = r(x); return '<g class="bs" style="--ph:' + (-((i * 0.31 + 0.2) % 1)).toFixed(2) + ";transform-origin:" + x + "px " + AY + 'px"><path class="ln bl" d="M' + x + " " + (AY - q).toFixed(1) + " V" + (AY + q).toFixed(1) + '"/></g>'; }).join("") + "</g>"; }
  function pebbles(x, y, w, h, c) { for (var s = "", i = 0, j; i < Math.floor(w / 15); i++) for (j = 0; j < Math.floor(h / 13); j++) s += '<circle class="' + c + '" cx="' + (x + 9 + i * 15 + (j % 2) * 5) + '" cy="' + (y + 9 + j * 13) + '" r="5"/>'; return s; }
  function plant() {
    var s = part("cable", wire("M1010 318 V446 H206 V352", "cl")), z, i;
    s += part("intake", '<path class="w" d="M20 ' + G + " V344 H76 V" + G + ' Z"/><path class="ln thin" d="M26 356 H70 M26 368 H70 M26 380 H70 M26 392 H70"/>' + flow("M-30 330 H48 V344", "stm", "ch") + flow("M76 " + (AY + 60) + " H100 V" + AY + " H116", "stm", "ch") + mu(48, 316, tr("levegő be", "air in"), "middle"));
    s += part("comp", '<path class="w" d="M116 ' + (AY - 40) + " V" + (AY + 40) + " L176 " + (AY + 20) + " V" + (AY - 20) + ' Z"/>' + blades([128, 142, 156, 169], function (x) { return 36 - (x - 116) / 3; }, "rch") + '<path class="ln m" d="M116 ' + AY + ' H186"/>' + rect(186, AY - 26, 46, 52, "w", 4) + '<path class="ln" d="M194 ' + (AY - 12) + " H224 M194 " + AY + " H224 M194 " + (AY + 12) + ' H224"/>' + mu(150, 384, tr("kompresszor", "compressor"), "middle") + dt(210, 286, tr("motor", "motor"), "middle"));
    for (z = "M302 156", i = 0; i < 8; i++) z += " H" + (i % 2 ? 302 : 338) + " v18";
    s += part("cold", flow("M176 304 V268 H282 V140 H320 V152", "stm", "ch") + rect(284, 130, 72, 280, "w", 5) + '<path class="ln thin" d="' + z + '"/>' + rect(298, 340, 44, 56, "w", 4) + '<rect class="l-liq" x="300" y="368" width="40" height="26" rx="3"/>' + flow("M320 320 V366", "wat", "ch") + mu(320, 118, tr("cseppfolyósító", "liquefier"), "middle"));
    s += part("tank", flow("M342 384 H430", "wat", "ch") + '<path class="w o" d="M430 ' + G + " V226 Q510 176 590 226 V" + G + ' Z"/><path class="l-in" d="M442 412 V236 Q510 194 578 236 V412 Z"/><rect class="l-liq" data-k="lvl" x="444" y="240" width="132" height="170"/><path class="ln thin" d="M442 412 V236 Q510 194 578 236 V412 Z"/>' + mu(510, 438, tr("tartály", "tank"), "middle"));
    s += part("vap", flow("M590 396 H650 V384", "wat", "run") + '<circle class="w" cx="620" cy="396" r="13"/><path class="ln m" d="M612 404 L620 384 L628 404 Z"/>' + rect(632, 210, 46, 174, "w", 4) + '<path class="ln thin" d="M642 372 V224 M655 372 V224 M668 372 V224"/>' + flow("M655 372 V200 H740 V290", "stm", "run") + dt(690, 372, tr("elpárologtató", "evaporator"), "start") + dt(620, 432, tr("szivattyú", "pump"), "middle"));
    s += part("hot", rect(440, 0, 140, 58, "w", 5) + pebbles(446, 4, 126, 50, "l-ph") + flow("M150 288 V28 H440", "hot", "ch") + flow("M580 28 H790 V276", "hot", "run") + mu(510, -12, tr("melegtároló", "heat store"), "middle"));
    s += part("cst", rect(440, 100, 140, 58, "w", 5) + pebbles(446, 104, 126, 50, "l-pc") + flow("M644 224 V128 H580", "wat", "run") + flow("M440 128 H372 V230 H346", "wat", "ch") + mu(510, 88, tr("hidegtároló", "cold store"), "middle"));
    s += part("turb", '<path class="w" d="M740 ' + (AY - 20) + " V" + (AY + 20) + " L856 " + (AY + 50) + " V" + (AY - 50) + ' Z"/>' + blades([758, 780, 802, 824, 844], function (x) { return 18 + (x - 740) * 0.24; }, "rrun") + '<path class="ln m" d="M740 ' + AY + ' H880"/>' + flow("M850 372 V402 H900 V" + (G - 14) + " H1500", "stm", "run") + mu(800, 402, tr("turbina", "turbine"), "middle"));
    s += part("gen", rect(880, AY - 36, 72, 72, "w", 4) + '<g class="rot" data-k="rgen"><path class="pole" d="M890 ' + (AY - 18) + " H942 M890 " + AY + " H942 M890 " + (AY + 18) + ' H942"/></g>');
    s += part("grid", wire("M952 " + AY + " H996", "gr") + '<circle class="w" cx="1010" cy="' + (AY - 9) + '" r="13"/><circle class="w" cx="1010" cy="' + (AY + 9) + '" r="13"/>' + wire("M1023 " + AY + " H1036 V176 H1500", "net") + '<path class="ln" d="M1068 ' + G + " L1080 160 L1092 " + G + " M1060 176 H1100 M1066 196 H1094 M1072 340 L1086 250 M1088 340 L1074 250" + '"/>') + part("gen", mu(882, 272, tr("generátor", "generator"), "start"));
    return s;
  }
  function pnl(x) { return '<rect class="pnl" x="' + x + '" y="640" width="540" height="334" rx="10"/>'; }
  // ---- 700 köbméter levegő és ugyanez folyadékként: a kockák éle méretarányos
  function volPanel() {
    var x = -26, a = 214, b = a / Math.pow(D.vol, 1 / 3), y0 = 908, cube = function (cx, s, c) { var d = s * 0.28; return '<path class="' + c + '" d="M' + cx + " " + y0 + " V" + (y0 - s).toFixed(1) + " H" + (cx + s).toFixed(1) + " V" + y0 + ' Z"/><path class="' + c + '" d="M' + cx + " " + (y0 - s).toFixed(1) + " l" + d.toFixed(1) + " " + (-d * 0.6).toFixed(1) + " h" + s.toFixed(1) + " l" + (-d).toFixed(1) + " " + (d * 0.6).toFixed(1) + ' Z"/><path class="' + c + '" d="M' + (cx + s).toFixed(1) + " " + y0 + " v" + (-s).toFixed(1) + " l" + d.toFixed(1) + " " + (-d * 0.6).toFixed(1) + " v" + s.toFixed(1) + ' Z"/>'; };
    return pnl(x) + cube(x + 40, a, "l-air") + cube(x + 414, b, "l-liqc") + '<path class="ln thin" d="M' + (x + 30) + " " + y0 + " H" + (x + 510) + '"/>' + k(x + 147, 806, nf(D.vol, 0) + " m³", "middle") + mu(x + 147, 938, tr("levegő", "air"), "middle") + k(x + 430, 864, "1 m³", "middle") + mu(x + 430, 938, tr("folyékony levegő", "liquid air"), "middle");
  }
  // ---- a hideg és a meleg körforgása: két hőtároló a töltés és a kisütés között
  function loopPanel() {
    var x = 560, box = function (bx, by, w, h, c, t, s) { return rect(x + bx, by, w, h, c, 8) + k(x + bx + w / 2, by + h / 2 + (s ? -4 : 5), t, "middle") + (s ? mu(x + bx + w / 2, by + h / 2 + 18, s, "middle") : ""); }, ar = function (d, c) { return '<path class="l-ar ' + c + '" d="' + d + '"/>'; }, X = function (v) { return x + v; };
    return pnl(x) + box(24, 756, 130, 90, "w", tr("töltés", "charging"), tr("sűrít, hűt", "compress, cool")) + box(386, 756, 130, 90, "w", tr("kisütés", "discharging"), tr("melegít, tágít", "warm, expand")) + box(200, 670, 140, 62, "l-bh", tr("meleg", "heat")) + box(200, 870, 140, 62, "l-bc", tr("hideg", "cold")) +
      ar("M" + X(90) + " 752 V701 H" + X(192), "h") + ar("M" + X(344) + " 701 H" + X(450) + " V748", "h") + ar("M" + X(450) + " 850 V901 H" + X(348), "c") + ar("M" + X(196) + " 901 H" + X(90) + " V854", "c") + ar("M" + X(158) + " 801 H" + X(378), "l") + mu(X(270), 790, tr("folyékony levegő", "liquid air"), "middle");
  }
  // ---- oda-vissza hatásfok más tárolókhoz képest
  function effPanel() {
    var x = 1146, L = x + 40, w = 460, row = function (y, t, a, b, c, v) { return mu(L, y, t, "start") + rect(L, y + 9, w, 24, "ag-bk", 4) + '<rect class="' + c + '" x="' + L + '" y="' + (y + 9) + '" width="' + (w * a / 100).toFixed(1) + '" height="24" rx="4"/>' + (b > a ? '<rect class="' + c + ' l-half" x="' + (L + w * a / 100).toFixed(1) + '" y="' + (y + 9) + '" width="' + (w * (b - a) / 100).toFixed(1) + '" height="24"/>' : "") + k(x + 500, y, v + tr(" %", "%"), "end"); };
    return pnl(x) + row(684, tr("szivattyús tározó", "pumped storage"), D.phs, 0, "l-b0", D.phs) + row(752, tr("folyékony levegő, nagy", "liquid air, large"), D.lo, D.hi, "l-b1", D.lo + "–" + D.hi) + row(820, tr("hidrogénlánc", "hydrogen chain"), D.h2, 0, "l-b0", D.h2) + row(888, tr("folyékony levegő, kísérleti", "liquid air, pilot"), D.pilot, 0, "l-b1", D.pilot) + mu(x + 270, 956, tr("a felvett energia ennyi része jön vissza", "share of the energy that comes back"), "middle");
  }

  function svg() { return '<path class="ground" d="M-900 ' + G + ' H2600 V1500 H-900 Z"/>' + plant() + part("vol", volPanel()) + part("loop", loopPanel()) + part("eff", effPanel()); }
  function pc(x) { return [x - 18, 628, 576, 357.1]; }
  var CAM = { all: [-40, -110, 1170, 725.4], liq: [-30, 94, 580, 359.6], tank: [300, 140, 500, 310], stores: [120, -46, 740, 458.8], tur: [570, 140, 560, 347.2], vol: pc(-26), loop: pc(560), eff: pc(1146) };

  // ---------------------------------------------------------------- lépések
  function clock(v) { var h = Math.floor(v), m = Math.round((v - h) * 60); return (h === 24 ? 24 : h) + ":" + (m < 10 ? "0" : "") + m; }
  function steps(st) {
    var p = T.laesPhysics(st.v), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; }, W = ["cable", "intake", "comp", "cold", "tank", "vap", "hot", "cst", "turb", "gen", "grid"], MW = function (v) { return "<b>" + nf(v, 0) + " MW</b>"; }, r2 = function (v, s) { return nf(Math.round(v / s) * s, 0); };
    var now = p.mode === "charge" ? tr("Most <b>tölt</b>: " + MW(D.PC) + "-ot vesz fel a hálózatból.", "It is <b>charging</b> now: it takes " + MW(D.PC) + " from the grid.") : p.mode === "run" ? tr("Most <b>kisüt</b>: " + MW(D.P) + "-ot ad, és még kb. " + nf(p.left, 1) + " óráig bírja.", "It is <b>discharging</b> now: it gives " + MW(D.P) + " and can go on for about " + nf(p.left, 1) + " hours.") : tr("Most <b>áll</b>; a tartályban " + nf(p.e, 0) + " MWh van.", "It <b>stands still</b> now; there are " + nf(p.e, 0) + " MWh in the tank.");
    var ex = small("A méret az épülő angliai Carringtoné: " + D.P + " MW, " + D.E + " MWh. A napirend példa.", "The size is that of Carrington, being built in England: " + D.P + " MW, " + D.E + " MWh. The daily schedule is an example.");
    return [
      { id: "all", cam: "all", on: W, inset: "day", set: 10,
        kick: tr("Az egész", "The whole"), title: tr("Villamos energia folyékony levegőben", "Electricity stored in liquid air"),
        text: tr("<p>Ha sok a villamos energia, a telep <b>folyékonnyá hűti a levegőt</b>, és egy nagy termoszba tölti. Ha kevés, fölmelegíti: a kitáguló levegő turbinát hajt.</p><p>Nem kell hozzá hegy vagy barlang. A levegő ingyen van, és nem ég.</p>", "<p>When there is plenty of electricity, the plant <b>cools air until it is liquid</b> and fills it into a large thermos flask. When there is little, it warms it up: the expanding air drives a turbine.</p><p>It needs no mountain and no cavern. Air is free, and it does not burn.</p>"), calc: now + ex },
      { id: "liq", cam: "liq", on: ["intake", "comp", "cold", "cable"], set: 10,
        kick: tr("Töltés", "Charging"), title: tr("Mínusz 196 fokig hűtik", "Cooled to minus 196 degrees"),
        text: tr("<p>A levegőt megszűrik, kiszárítják és összenyomják. Közben fölforrósodik; ezt a hőt elvezetik.</p><p>A hideg, sűrű levegő ezután hirtelen kitágul, és még jobban lehűl. <b>" + "−" + nf(-D.cold, 0) + " °C</b> körül cseppfolyós lesz, akár a víz.</p>", "<p>The air is filtered, dried and compressed. It gets hot, and this heat is led away.</p><p>The cold, dense air then expands suddenly and cools even more. At about <b>" + "−" + nf(-D.cold, 0) + " °C</b> it turns into a liquid, like water.</p>"),
        calc: (p.mode === "charge" ? tr("Másodpercenként kb. <b>" + nf(p.flow, 0) + " kg</b> folyékony levegő készül.", "About <b>" + nf(p.flow, 0) + " kg</b> of liquid air is made every second.") : tr("A cseppfolyósító most <b>nem dolgozik</b>.", "The liquefier is <b>not working</b> now.")) + small("Számolva a tárolt mennyiségből és kb. " + nf(D.TC, 0) + " órás töltésből; a töltés hossza feltevés.", "Calculated from the stored amount and about " + nf(D.TC, 0) + " hours of charging; the length is an assumption.") },
      { id: "vol", cam: "vol", on: ["vol"], set: 14,
        kick: tr("Térfogat", "Volume"), title: tr("Hétszázszor kisebb helyen elfér", "It fits into a space 700 times smaller"),
        text: tr("<p>Folyadékként a levegő <b>" + nf(D.vol, 0) + "-ad akkora</b> helyet foglal. Ezért elég hozzá egy tartály, és nem kell föld alatti üreg, mint a sűrített levegőhöz.</p><p>Amikor újra gáz lesz, ugyanennyiszer nagyobbra tágulna. Ez az erő hajtja a turbinát.</p>", "<p>As a liquid, air takes up <b>1/" + nf(D.vol, 0) + "</b> of the space. So a tank is enough, and no underground cavern is needed, as it is for compressed air.</p><p>When it becomes a gas again, it would expand by the same factor. This force drives the turbine.</p>"),
        calc: tr("<b>1 m³</b> folyadék kb. <b>" + nf(D.vol, 0) + " m³</b> levegőből lesz.", "<b>1 m³</b> of liquid is made from about <b>" + nf(D.vol, 0) + " m³</b> of air.") + small("A gyártó, a Highview Power közölt adata. A két kocka méretarányos.", "Published by the manufacturer, Highview Power. The two cubes are to scale.") },
      { id: "tank", cam: "tank", on: ["tank", "cold", "vap"], set: 15,
        kick: tr("Tárolás", "Storage"), title: tr("Egy óriási termosz", "A giant thermos flask"),
        text: tr("<p>A folyadék vastagon szigetelt, <b>kettős falú tartályban</b> áll, alig nagyobb nyomáson, mint a szabad levegő. Ilyenben tartják a cseppfolyós földgázt és az ipari oxigént is.</p><p>Kevés hő mindig bejut, ezért naponta egy kicsi elpárolog belőle.</p>", "<p>The liquid stands in a thickly insulated tank with <b>double walls</b>, at a pressure barely above that of the open air. Liquefied natural gas and industrial oxygen are kept the same way.</p><p>A little heat always gets in, so a small amount evaporates every day.</p>"),
        calc: tr(nf(D.E, 0) + " MWh-hoz kb. <b>" + r2(D.m, 100) + " tonna</b> kell: egy <b>" + nf(D.dia, 0) + " méter</b> széles és ugyanilyen magas tartály.", nf(D.E, 0) + " MWh need about <b>" + r2(D.m, 100) + " tonnes</b>: a tank <b>" + nf(D.dia, 0) + " metres</b> wide and just as high.") + small("Számolva; feltevés: " + D.p + " bar, " + D.n + " turbinafokozat, " + D.th + " °C-os levegő.", "Calculated; assumption: " + D.p + " bar, " + D.n + " turbine stages, air at " + D.th + " °C.") },
      { id: "tur", cam: "tur", on: ["vap", "turb", "gen", "grid", "cst", "hot"], inset: "day", set: 19,
        kick: tr("Kisütés", "Discharging"), title: tr("Fölforr, kitágul, forgat", "It boils, expands and turns"),
        text: tr("<p>Egy szivattyú nagy nyomásra viszi a folyadékot, aztán <b>elpárologtatják</b> és tovább melegítik. A nagy nyomású levegő kitágul a turbinában, és forgatja a generátort.</p><p>Semmi sem ég el. A végén <b>tiszta levegő</b> távozik.</p>", "<p>A pump brings the liquid to high pressure, then it is <b>evaporated</b> and warmed further. The high-pressure air expands in the turbine and turns the generator.</p><p>Nothing is burned. What comes out in the end is <b>clean air</b>.</p>"), calc: now + (p.mode === "run" ? small("Ehhez másodpercenként kb. " + nf(p.flow, 0) + " kg levegő tágul ki; számolt érték.", "For this, about " + nf(p.flow, 0) + " kg of air expand every second; a calculated value.") : ex) },
      { id: "stores", cam: "stores", on: ["hot", "cst", "comp", "cold", "vap", "turb"], set: 19,
        kick: tr("Hő és hideg", "Heat and cold"), title: tr("A hideget is el kell tenni", "The cold has to be kept too"),
        text: tr("<p>Töltéskor sok <b>meleg</b> keletkezik, kisütéskor sok <b>hideg</b>. Mindkettőt külön tárolóban őrzik meg.</p><p>Az eltett meleg fölhevíti a turbinába menő levegőt. Az eltett hideg a következő töltésnél segít hűteni, így kevesebb energia kell hozzá.</p>", "<p>Charging makes a lot of <b>heat</b>, discharging a lot of <b>cold</b>. Both are kept in stores of their own.</p><p>The stored heat warms the air going into the turbine. The stored cold helps with cooling at the next charge, so less energy is needed.</p>"),
        calc: tr("A két tároló a hatásfokot <b>közel megduplázza</b>.", "The two stores <b>nearly double</b> the efficiency.") + small("Az első kísérleti berendezésről szóló tanulmány szerint (Morgan és mások, Applied Energy).", "According to the study of the first pilot plant (Morgan et al., Applied Energy).") },
      { id: "loop", cam: "loop", on: ["loop"], set: 19,
        kick: tr("Körforgás", "The cycle"), title: tr("Semmi se vesszen kárba", "Nothing should go to waste"),
        text: tr("<p>A folyékony levegő balról jobbra megy, de vele együtt jár körbe a <b>meleg</b> és a <b>hideg</b> is.</p><p>Ha a telep egy gyár vagy erőmű mellett áll, annak <b>hulladék hőjét</b> is fölhasználhatja, és még több energiát ad vissza.</p>", "<p>The liquid air moves from left to right, but the <b>heat</b> and the <b>cold</b> go round with it.</p><p>If the plant stands next to a factory or a power plant, it can also use their <b>waste heat</b> and give back even more energy.</p>"),
        calc: tr("A meleg a kisütést segíti, a hideg a <b>következő töltést</b>.", "The heat helps the discharge, the cold helps the <b>next charge</b>.") + small("Elvi rajz.", "Schematic.") },
      { id: "eff", cam: "eff", on: ["eff"], set: 19,
        kick: tr("Mennyi jön vissza?", "How much comes back?"), title: tr("Nagyban a fele jön vissza", "At large scale, half comes back"),
        text: tr("<p>Egy nagy telep a felvett energia <b>" + D.lo + "–" + D.hi + " %-át</b> adhatja vissza. Ez kevesebb, mint a szivattyús tározóé, de több, mint a hidrogénláncé.</p><p>Akkor éri meg, ha sok órányi energiát kell eltenni, és nincs a közelben hegy.</p>", "<p>A large plant can give back <b>" + D.lo + "–" + D.hi + "%</b> of the energy it takes. This is less than pumped storage but more than the hydrogen chain.</p><p>It pays off when many hours of energy have to be stored and there is no mountain nearby.</p>"),
        calc: tr("A példanapon <b>" + nf(D.IN, 0) + " MWh</b> megy be, és <b>" + nf(D.E, 0) + " MWh</b> jön ki.", "On the example day <b>" + nf(D.IN, 0) + " MWh</b> go in and <b>" + nf(D.E, 0) + " MWh</b> come out.") + small("A nagy telep értéke tudományos becslés, " + nf(100 * D.eta, 0) + " %-kal számolva; mért adat még csak kis berendezésről van.", "The value for a large plant is a scientific estimate, calculated with " + nf(100 * D.eta, 0) + "%; measurements exist only for small plants.") },
      { id: "why", cam: "all", on: W, inset: "day", set: 19,
        kick: tr("Hol tart ma?", "Where does it stand?"), title: tr("Az első nagy telep még épül", "The first large plant is still being built"),
        text: tr("<p>Angliában 2018-ban készült el egy <b>5 MW-os</b> bemutató telep. Az első nagy, a Manchester melletti <b>Carrington</b> még épül; a tulajdonos 2027-re várja.</p><p>A generátora akkor is foroghat, ha éppen nem ad energiát. Ilyenkor a <b>hálózat frekvenciáját és feszültségét</b> támasztja.</p>", "<p>A demonstration plant of <b>5 MW</b> was completed in England in 2018. The first large one, <b>Carrington</b> near Manchester, is still being built; the owner expects it in 2027.</p><p>Its generator can turn even when it gives no energy. It then supports the <b>frequency and voltage of the grid</b>.</p>"), calc: now + ex }
    ];
  }
  function dayInset(st) {
    var p = T.laesPhysics(st.v), F = ' font-size="10.5" font-family="inherit"', x = function (h) { return 5 + 200 * h / 24; }, y = function (v) { return 40 - 22 * v / D.P; }, s = "", mode = p.mode === "charge" ? tr("tölt", "charging") : p.mode === "run" ? tr("kisüt", "discharging") : tr("áll", "idle");
    s += '<rect x="' + x(D.H0).toFixed(1) + '" y="40" width="' + (x(D.TC) - x(0)).toFixed(1) + '" height="22" fill="#8ab4ff"/><rect x="' + x(D.H1).toFixed(1) + '" y="18" width="' + (x(D.TD) - x(0)).toFixed(1) + '" height="22" fill="#f2b84b"/><path d="M5 40 H205" stroke="#6f8680"/>';
    s += '<path d="M' + x(st.v).toFixed(1) + ' 10 V68" stroke="#e9f1ee" stroke-width="1.4" stroke-dasharray="3 3"/><circle cx="' + x(st.v).toFixed(1) + '" cy="' + y(p.P).toFixed(1) + '" r="4" fill="#e9f1ee"/>' + [0, 12, 24].map(function (h) { return '<text x="' + x(h).toFixed(1) + '" y="80" text-anchor="' + (h === 24 ? "end" : h ? "middle" : "start") + '" fill="#6f8680"' + F + ">" + h + "</text>"; }).join("");
    return "<h4>" + clock(st.v) + " · " + mode + '</h4><svg viewBox="0 0 210 112">' + s + '<text x="0" y="98" fill="#a3b6b1"' + F + ">" + tr("a tartályban: ", "in the tank: ") + nf(p.e, 0) + ' MWh</text><rect x="3" y="102" width="200" height="8" rx="3" fill="#26323a"/><rect x="3" y="102" width="' + (200 * p.soc).toFixed(1) + '" height="8" rx="3" fill="#7fc4e6"/></svg>';
  }

  function apply(st, c) {
    var p = T.laesPhysics(st.v), el = c.svg, each = function (id, f) { [].forEach.call(el.querySelectorAll('[data-k="' + id + '"]'), f); }, ch = p.mode === "charge", run = p.mode === "run", vis = function (on) { return function (e) { e.style.display = on ? "" : "none"; }; }, spin = function (on) { return function (e) { e.classList.toggle("still", !on); }; };
    el.setAttribute("data-mode", p.mode); each("ch", vis(ch)); each("run", vis(run)); each("cl", vis(ch)); each("gr", vis(run)); each("net", vis(ch || run)); each("rch", spin(ch)); each("rrun", spin(run)); each("rgen", spin(run));
    each("net", function (e) { e.classList.toggle("l-rev", ch); });
    each("lvl", function (e) { var h = 4 + 166 * p.soc; e.setAttribute("y", (410 - h).toFixed(1)); e.setAttribute("height", h.toFixed(1)); });
  }

  T.register("laes", {
    camBase: 920, cam: CAM, svg: svg, steps: steps, apply: apply,
    param: { min: 0, max: 24, step: 0.5, def: 19, hu: "Példanap", en: "Example day", fmt: function (v) { var m = T.laesPhysics(v).mode; return clock(v) + " · " + (m === "charge" ? tr("tölt", "charging") : m === "run" ? tr("kisüt", "discharging") : tr("áll", "idle")); } },
    insets: [{ id: "day", pos: "l", w: 226, dyn: true, html: dayInset }],
    aria: function () { return tr("Folyékonylevegős tároló animált metszete: cseppfolyósító, szigetelt tartály, meleg- és hidegtároló, turbina, lépésenként nagyítva", "Animated section of a liquid air storage plant: liquefier, insulated tank, heat and cold stores and turbine, zoomed step by step"); },
    src: function () { return tr("Szemléltető metszet; nem egy konkrét telep rajza, és nem méretarányos.", "Illustrative section; not the drawing of a specific plant, and not to scale."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

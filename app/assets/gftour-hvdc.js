/* EuroPhase – vezetett jelenet: egyenáramú (HVDC) átalakító és tenger alatti kábel (E18), a GFTour nyilvántartásába regisztrálva.
   vsc: modulokból épített, kapcsolható átalakító (IGBT); lcc: tirisztoros, a hálózat által kommutált átalakító. A kábel mindkettőnél ugyanaz.
   A csúszka az átvitt teljesítmény, előjellel: 0 alatt visszafelé folyik. Megfordításkor a vsc-nél az áram, az lcc-nél a feszültség vált előjelet.
   A fizika tiszta függvény (GFTour.hvdcPhysics); a példa adatai és a közelítések: docs/40. Magyar és angol. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr;

  // ---------------------------------------------------------------- fizika
  // példa-összeköttetés: 1400 MW, ±525 kV, 600 km; vezető: réz, 1600 mm², 0,0113 Ω/km 20 °C-on, 40 °C-on számolva
  var PN = 1400, U = 525, L = 600, R20 = 0.0113, RKM = R20 * (1 + 0.00393 * 20), W50 = 2 * Math.PI * 50;
  // egy átalakítóállomás vesztesége a névleges teljesítmény arányában: üresjárási + árammal arányos + négyzetes rész; teljes terhelésen 1,0 %, illetve 0,75 %
  var LOSS = { vsc: [0.002, 0.003, 0.005], lcc: [0.0015, 0.002, 0.004] }, MIN = 0.1, QLCC = 0.6;
  // összehasonlító váltakozó áramú kábel: 400 kV, 0,2 µF/km, 1200 A, egyik végéről táplálva
  var AC = { U: 400, C: 0.2, I: 1200 }; AC.km = W50 * AC.C * 1e-6 * AC.U * 1e3 / Math.sqrt(3); AC.L = AC.I / AC.km;
  function cl(k, p) { var a = LOSS[k]; return PN * (a[0] + a[1] * p + a[2] * p * p); }
  T.hvdcPhysics = function (v, variant) {
    var k = variant === "lcc" ? "lcc" : "vsc", p = Math.min(1, Math.abs(+v) / 100), off = p < 1e-9 || (k === "lcc" && p < MIN - 1e-9), dir = off ? 0 : v < 0 ? -1 : 1;
    if (off) return { off: true, dir: 0, P: 0, I: 0, c1: 0, cab: 0, c2: 0, out: 0, loss: 0, eta: null, pol: 1, cur: 0, Q: 0, Iac: 0 };
    var P = p * PN, c1 = cl(k, p), dc = P - c1, I = dc * 1e3 / (2 * U), cab = 2 * I * I * RKM * L / 1e6, c2 = cl(k, (dc - cab) / PN), out = dc - cab - c2;
    return { off: false, dir: dir, P: P, I: I, c1: c1, cab: cab, c2: c2, out: out, loss: P - out, eta: out / P, pol: k === "lcc" && dir < 0 ? -1 : 1, cur: k === "lcc" ? 1 : dir, Q: k === "lcc" ? QLCC * P : 0, Iac: P * 1e3 / (Math.sqrt(3) * 400) };
  };
  // mekkora rész marad a hasznos áramnak egy l km hosszú váltakozó áramú kábelben a töltőáram mellett
  T.hvdcAcRoom = function (l) { var x = l / AC.L; return x >= 1 ? 0 : Math.sqrt(1 - x * x); };
  // a váltakozó oldal hullámalakja: vsc – 2N+1 lépcsős feszültség; lcc – a tizenkét ütemű híd hálózati árama (csúcsértékre osztva)
  T.hvdcWave = function (k, deg, N) {
    var a = ((deg % 360) + 360) % 360, s = Math.sin(a * Math.PI / 180), h = a % 180;
    if (k !== "lcc") { N = N || 8; return Math.round(N * s) / N; }
    var y = h > 30 && h < 150 ? 1 : 0, d = (h > 60 && h < 120 ? 2 : 1) / Math.sqrt(3); if (h < 1e-9) d = 0;
    return (a < 180 ? 1 : -1) * (y + d) / (1 + 2 / Math.sqrt(3));
  };
  var C = T.HVDC = { PN: PN, U: U, L: L, RKM: RKM, MIN: MIN, AC: AC, QLCC: QLCC };

  // ---------------------------------------------------------------- rajz (a két állomás egymás tükörképe az x = 600 tengelyre; talajszint y = 330)
  var G = 330;
  function el(d, cls, k) { return '<path class="elb ' + (cls || "") + '" d="' + d + '"/><path class="el ' + (cls || "") + '"' + (k ? ' data-k="' + k + '"' : "") + ' d="' + d + '"/>'; }
  function mu(x, y, t, a) { return '<text x="' + x + '" y="' + y + '" class="mu"' + (a ? ' text-anchor="' + a + '"' : "") + ">" + t + "</text>"; }
  function k(x, y, t, a, id) { return '<text x="' + x + '" y="' + y + '" class="k" text-anchor="' + (a || "middle") + '"' + (id ? ' data-k="' + id + '"' : "") + ">" + t + "</text>"; }
  // IGBT ellenpárhuzamos diódával (x, y: a felső kivezetés; 46 magas)
  function igbt(x, y) { return '<path class="ln" d="M' + x + " " + y + " v12 l-12 7 v14 l12 7 v6 M" + (x - 17) + " " + (y + 16) + " v20 M" + (x - 17) + " " + (y + 26) + " h-10 M" + x + " " + (y + 6) + " h16 v10 M" + (x + 16) + " " + (y + 27) + " v13 h-16 M" + (x + 9) + " " + (y + 16) + ' h14"/><path class="w t" d="M' + (x - 4) + " " + (y + 41) + " l-8 -1 l5 -7 Z M" + (x + 9) + " " + (y + 27) + " h14 l-7 -11 Z" + '"/>'; }
  // tirisztor (x, y: a felső kivezetés; 44 magas), az áram lefelé folyik
  function thyr(x, y) { return '<path class="ln" d="M' + x + " " + y + " v12 M" + (x - 13) + " " + (y + 31) + " h26 M" + x + " " + (y + 31) + " v13 M" + (x + 4) + " " + (y + 31) + ' l12 9 h10"/><path class="w o" d="M' + (x - 13) + " " + (y + 12) + " h26 l-13 19 Z" + '"/>'; }
  function wave(kind, x0, x1, y0, amp) {
    var d = "", i, prev = null, n = 720, sx = (x1 - x0) / n;
    for (i = 0; i <= n; i++) { var v = T.hvdcWave(kind, i, 6), x = (x0 + i * sx).toFixed(1), y = (y0 - amp * v).toFixed(1); if (prev === null) d = "M" + x + " " + y; else if (y !== prev) d += " H" + x + " V" + y; prev = y; }
    return d + " H" + x1;
  }
  function sine(x0, x1, y0, amp) { var d = "", i; for (i = 0; i <= 720; i += 8) d += (d ? " L" : "M") + (x0 + i * (x1 - x0) / 720).toFixed(1) + " " + (y0 - amp * Math.sin(i * Math.PI / 180)).toFixed(1); return d; }

  // egy állomás a bal oldalon; a jobb oldali ennek tükörképe, a feliratok külön készülnek
  function station(s) {
    var o = "", i, j;
    o += '<g data-p="grid' + s + '"><path class="w t" d="M28 ' + G + " L40 206 H44 L56 " + G + '"/><path class="ln" d="M14 232 H70 M20 254 H64 M33 296 L52 246 M50 296 L32 246"/><path class="ln thin" d="M14 232 Q-60 244 -150 226 M20 254 Q-60 266 -150 248"/></g>';
    o += '<g data-p="filt' + s + '" class="lcc-only"><path class="bus-ln ln" d="M92 262 H152"/><path class="ln" d="M122 262 V254"/>' + [100, 122, 144].map(function (x) { return '<path class="ln" d="M' + x + " 262 v12 m-7 0 h14 m-14 5 h14 m-7 0 v8 a5 5 0 0 1 0 10 a5 5 0 0 1 0 10 v" + (G - 307) + '"/>'; }).join("") + "</g>";
    o += '<g data-p="traf' + s + '"><rect class="w o" x="164" y="268" width="44" height="' + (G - 268) + '" rx="4"/><circle class="w" cx="180" cy="292" r="12"/><circle class="w" cx="193" cy="292" r="12"/><path class="ln" d="M180 268 V254 M172 268 V256"/></g>';
    o += '<g data-p="hall' + s + '"><path class="w o" d="M224 ' + G + ' V196 L310 178 L396 196 V' + G + ' Z"/><path class="cut" d="M234 ' + (G - 6) + ' V206 H386 V' + (G - 6) + ' Z"/>';
    for (j = 0; j < 3; j++) { var x = 244 + j * 48; o += '<path class="ln thin" d="M' + (x + 8) + " 206 V222 M" + (x + 28) + ' 206 V222"/>'; for (i = 0; i < 6; i++) o += '<rect class="w vlv" x="' + x + '" y="' + (222 + i * 14) + '" width="36" height="10" rx="2"/>'; }
    return o + "</g>";
  }
  var DCP = { top: "M396 250 H416 V350 C450 360 470 402 500 448 C520 480 545 492 575 492 H625 C655 492 680 480 700 448 C730 402 750 360 784 350 V250 H804", bot: "M396 284 H408 V362 C440 372 460 414 490 460 C512 494 540 506 572 506 H628 C660 506 688 494 710 460 C740 414 760 372 792 362 V284 H804" };

  function svg() {
    var s = "", i, w = "M440 352", ring = function (r, n, q) { var o = ""; for (var j = 0; j < n; j++) o += '<circle class="cu" cx="' + (600 + r * Math.cos(2 * Math.PI * j / n)).toFixed(1) + '" cy="' + (660 + r * Math.sin(2 * Math.PI * j / n)).toFixed(1) + '" r="' + q + '"/>'; return o; };
    for (i = 0; i < 8; i++) w += " q10 -4 20 0 t20 0";
    s += '<path class="wtr sea hv-sea" d="M470 352 H730 V480 H470 Z"/>';
    s += '<path class="ground" d="M-900 ' + G + " H438 C466 336 474 350 492 380 C520 440 540 472 578 476 H622 C660 472 680 440 708 380 C726 350 734 336 762 " + G + ' H2100 V1400 H-900 Z"/>';
    s += '<g data-p="sea"><path class="wave hv-w" d="' + w + '"/><path class="w o" d="M560 338 H642 L632 354 H570 Z"/><path class="w t" d="M572 338 V324 H590 V338 M618 338 a9 9 0 0 1 18 0"/>' + mu(600, 392, tr("kábelfektető hajó", "cable-laying ship"), "middle") + "</g>";
    // kábel: felső ág a +, alsó ág a – sarok (lcc-nél megfordításkor felcserélődik)
    s += '<g data-p="cable" class="e">' + el(DCP.top, "dc", "dct") + el(DCP.bot, "dc", "dcb") + '<path class="ln thin" d="M590 484 l8 30 M602 484 l8 30"/>' + "</g>";
    s += '<g data-p="len">' + k(600, 540, tr("600 km", "600 km")) + "</g>";
    // váltakozó áramú oldal
    s += '<g data-p="ac" class="e">' + el("M42 232 H86 V254 H180 V280 M193 292 H234", "", "acl") + "</g>";
    s += '<g data-p="acb" class="e">' + el("M966 292 H1007 M1020 280 V254 H1114 V232 H1158", "", "acr") + "</g>";
    s += station("") + '<g transform="translate(1200 0) scale(-1 1)">' + station("b") + "</g>";
    s += '<g data-p="pol" class="e">' + k(424, 240, "+525 kV", "start", "pt") + k(424, 302, "−525 kV", "start", "pb") + (k(776, 240, "+525 kV", "end", "pt") + k(776, 302, "−525 kV", "end", "pb")).replace(/class="k"/g, 'class="k far"') + "</g>";
    s += '<g data-p="grid">' + mu(42, 196, tr("„A” hálózat, 400 kV", "grid A, 400 kV"), "middle") + '</g><g data-p="gridb">' + mu(1158, 196, tr("„B” hálózat, 400 kV", "grid B, 400 kV"), "middle") + "</g>";
    s += '<g data-p="traf">' + mu(186, 352, tr("transzformátor", "transformer"), "middle") + '</g><g data-p="trafb">' + mu(1014, 352, tr("transzformátor", "transformer"), "middle") + "</g>";
    s += '<g data-p="filt" class="lcc-only">' + mu(104, 376, tr("szűrők, kondenzátorok", "filters, capacitors"), "middle") + '</g>';
    s += '<g data-p="hall">' + k(310, 168, tr("átalakítócsarnok", "converter hall")) + '</g><g data-p="hallb">' + k(890, 168, tr("átalakítócsarnok", "converter hall")) + "</g>";
    // az energia iránya
    s += '<g data-p="dir"><path class="frc" data-k="arr" d="M500 206 H700 M686 197 L700 206 L686 215"/>' + k(600, 190, "", "middle", "mw") + "</g>";
    // ---- alsó sor: három nagyított részlet
    s += '<g data-p="lead"><path class="ln thin" d="M262 306 L196 556 M600 508 V556 M1007 330 L1010 556"/></g>';
    s += '<g data-p="mod"><rect class="pnl" x="20" y="556" width="350" height="214" rx="10"/>';
    s += '<g class="vsc-only">' + k(195, 580, tr("egy modul a sok közül", "one of many modules")) + igbt(160, 602) + igbt(160, 688) + '<path class="ln" d="M160 648 V688 M160 602 H270 V662 M160 734 H270 V674 M252 662 H288 M252 674 H288 M90 668 H160 M90 734 H160"/><path class="el dc hv-in" d="M90 668 H160 V602 H270 V734 H90"/><path class="el dc hv-by" d="M90 668 H160 V734 H90"/>' +
      mu(296, 672, tr("kondenzátor", "capacitor")) + mu(118, 632, "IGBT", "end") + mu(118, 718, "IGBT", "end") + '<text x="230" y="757" class="k hv-in" text-anchor="middle">' + tr("bekapcsolva: feszültséget ad", "inserted: adds its voltage") + '</text><text x="230" y="757" class="k hv-by" text-anchor="middle">' + tr("áthidalva: nem ad", "bypassed: adds nothing") + "</text></g>";
    s += '<g class="lcc-only">' + k(195, 580, tr("tirisztorok sorba kötve", "thyristors in series")) + thyr(130, 596) + thyr(130, 640) + thyr(130, 684) + '<path class="el dc" d="M130 596 V742"/><path class="ln thin ctl" d="M156 636 H206 M156 680 H206 V636 M156 724 H206 V680"/>' + mu(214, 640, tr("gyújtójel: bekapcsol", "gate pulse: turns on")) + k(195, 761, tr("a hálózat feszültsége kapcsolja ki", "the grid voltage turns them off")) + "</g></g>";
    s += '<g data-p="cab"><rect class="pnl" x="410" y="556" width="380" height="214" rx="10"/><circle class="c-srv" cx="600" cy="660" r="96"/>' + ring(86, 40, 6).replace(/class="cu"/g, 'class="c-arm"') + '<circle class="c-pe" cx="600" cy="660" r="78"/><circle class="c-pb" cx="600" cy="660" r="71"/><circle class="c-ins" cx="600" cy="660" r="64"/><circle class="c-scr" cx="600" cy="660" r="36"/><circle class="cu" cx="600" cy="660" r="6.4"/>' + ring(12.8, 6, 6.4) + ring(25.6, 12, 6.4) +
      '<path class="ln thin" d="M600 660 L508 584 H496 M640 690 L704 736 H712 M552 706 L508 736 H496 M677 622 L704 584 H712"/>' + mu(492, 588, tr("rézvezető", "copper"), "end") + mu(492, 604, "1600 mm²", "end") + mu(716, 740, tr("szigetelés", "insulation")) + mu(492, 740, tr("ólomköpeny", "lead sheath"), "end") + mu(716, 588, tr("acélpáncél", "steel armour")) + "</g>";
    s += '<g data-p="wav"><rect class="pnl" x="830" y="556" width="350" height="214" rx="10"/><path class="ln thin" d="M850 672 H1160 M850 602 V742"/><path class="hv-sin" d="' + sine(850, 1160, 672, 62) + '"/><path class="hv-st vsc-only" d="' + wave("vsc", 850, 1160, 672, 62) + '"/><path class="hv-st lcc-only" d="' + wave("lcc", 850, 1160, 672, 62) + '"/><g class="vsc-only">' + k(1005, 580, tr("feszültség lépcsőkből", "voltage built from steps")) + '</g><g class="lcc-only">' + k(1005, 580, tr("lépcsős áram a hálózat felől", "stepped current from the grid")) + "</g>" + mu(1005, 762, tr("40 ms, két periódus", "40 ms, two cycles"), "middle") + "</g>";
    s += '<text x="600" y="792" class="mu" text-anchor="middle">' + tr("Nem méretarányos rajz.", "Not to scale.") + "</text>";
    return s;
  }
  var CAM = { all: [-45, 10, 1290, 799.8], sea: [240, 60, 720, 446.4], ac: [-10, 134, 440, 272.8], mod: [6, 545, 380, 235.6], wav: [815, 545, 380, 235.6], cab: [394, 541, 412, 255.4], end: [700, 66, 530, 328.6] };

  // ---------------------------------------------------------------- lépések
  function steps(st) {
    var c = st.variant === "lcc", p = T.hvdcPhysics(st.v, st.variant), small = function (hu, en) { return "<small>" + tr(hu, en) + "</small>"; };
    var idle = c ? tr("Az átalakító most <b>áll</b>: a példában a névleges teljesítmény 10 %-a alatt nem működik.", "The converter is now <b>blocked</b>: in this example it does not run below 10% of its rated power.") : tr("Most <b>nem visz</b> teljesítményt.", "It is now carrying <b>no power</b>.");
    return [
      { id: "why", cam: "sea", on: ["sea", "cable", "len", "pol", "dir"], inset: "reach", set: 100,
        kick: tr("Miért egyenáram?", "Why direct current?"), title: tr("A hosszú kábel elfogyasztaná a váltakozó áramot", "A long cable would use up the alternating current"),
        text: tr("<p>A tenger alatti kábel úgy viselkedik, mint egy hosszú kondenzátor. Váltakozó feszültségen másodpercenként százszor fel kell tölteni és ki kell sütni, és ez az áram a hasznos elől veszi el a helyet.</p><p>Egyenfeszültségen csak bekapcsoláskor kell feltölteni. Ezért lehet a kábel <b>több száz kilométeres</b>.</p>",
          "<p>A submarine cable behaves like one long capacitor. With alternating voltage it has to be charged and discharged a hundred times a second, and that current takes up the room of the useful one.</p><p>With direct voltage it is charged only once, at switch-on. This is why the cable can be <b>hundreds of kilometres</b> long.</p>"),
        calc: tr("Egy 400 kV-os váltakozó áramú kábelt kb. <b>" + nf(AC.L, 0) + " km</b> után teljesen kitölt a saját töltőárama. Ez a példa <b>" + L + " km</b> hosszú.", "A 400 kV AC cable is completely filled by its own charging current after about <b>" + nf(AC.L, 0) + " km</b>. This example is <b>" + L + " km</b> long.") + small("Számolt érték: 0,2 µF/km, 1200 A, egyik végéről táplálva, " + nf(AC.km, 1) + " A töltőáram kilométerenként.", "Calculated: 0.2 µF/km, 1,200 A, fed from one end, " + nf(AC.km, 1) + " A of charging current per kilometre.") },
      { id: "ac", cam: "ac", on: ["grid", "ac", "traf", "hall"].concat(c ? ["filt"] : []), el: true, set: 100,
        kick: tr("Indulás a hálózatból", "Leaving the grid"), title: tr("Transzformátor, aztán az átalakító", "The transformer, then the converter"),
        text: tr("<p>A hálózat 400 kV-os, háromfázisú váltakozó feszültségét a <b>transzformátor</b> az átalakítónak megfelelő szintre állítja, és el is választja a két rendszert egymástól.</p><p>Az átalakító egy zárt csarnokban áll. A nagyfeszültségű tornyokat a mennyezetre függesztik vagy szigetelőlábakra állítják.</p>",
          "<p>The <b>transformer</b> adjusts the three-phase 400 kV of the grid to the level the converter needs, and it also separates the two systems.</p><p>The converter stands in a closed hall. Its high-voltage towers hang from the ceiling or stand on insulating legs.</p>"),
        calc: (p.off ? idle : tr("Most <b>" + nf(p.P, 0) + " MW</b>: a 400 kV-os oldalon <b>" + nf(p.Iac, 0) + " A</b> fázisonként, az egyenáramú oldalon <b>" + nf(p.I, 0) + " A</b>.", "Now <b>" + nf(p.P, 0) + " MW</b>: <b>" + nf(p.Iac, 0) + " A</b> per phase on the 400 kV side, <b>" + nf(p.I, 0) + " A</b> on the DC side.")) + small("I = P / (√3 · U), illetve I = P / (2 · 525 kV).", "I = P / (√3 · U) and I = P / (2 · 525 kV).") },
      { id: "mod", cam: "mod", on: ["mod"], el: true, set: 100,
        kick: tr("A kapcsolóelem", "The switch"), title: c ? tr("A tirisztort csak bekapcsolni lehet", "A thyristor can only be turned on") : tr("Kis modulok, külön-külön kapcsolva", "Small modules, each switched on its own"),
        text: c ? tr("<p>A <b>tirisztor</b> félvezető kapcsoló: egy rövid jel bekapcsolja, de kikapcsolni nem tudja. Akkor zár, amikor a hálózat feszültsége megfordul, és az áram átterelődik a következő ágra.</p><p>Viszonylag olcsó, strapabíró és kicsi a vesztesége, de <b>erős hálózat</b> kell hozzá mindkét végén. Ha ott leesik a feszültség, az áram nem vált át időben.</p>",
            "<p>A <b>thyristor</b> is a semiconductor switch: a short pulse turns it on, but nothing in it can turn it off. It closes when the grid voltage reverses and the current moves over to the next arm.</p><p>It is fairly inexpensive and robust and its losses are low, but it needs a <b>strong grid</b> at both ends. If the voltage drops there, the current fails to change over in time.</p>")
          : tr("<p>Az átalakító minden ágában sok egyforma <b>modul</b> van sorba kötve. Mindegyikben egy feltöltött kondenzátor és két tranzisztoros kapcsoló (IGBT) van.</p><p>A vezérlés a modult vagy beiktatja, és akkor a feszültsége hozzáadódik a többihez, vagy áthidalja. Az IGBT-t <b>ki is lehet kapcsolni</b>, ezért gyenge hálózaton is működik.</p>",
            "<p>In each arm of the converter many identical <b>modules</b> are connected in series. Each holds a charged capacitor and two transistor switches (IGBTs).</p><p>The control either inserts the module, so that its voltage adds to the others, or bypasses it. An IGBT <b>can also be turned off</b>, so this converter works on a weak grid too.</p>"),
        calc: c ? tr("Tizenkét ág vált egymás után, mindig a soron következő: <b>12 áramlökés</b> periódusonként.", "Twelve arms take turns in a fixed order: <b>12 current pulses</b> per cycle.") + small("Tizenkét ütemű híd: két hatütemű híd, 30°-kal eltolt transzformátorral.", "Twelve-pulse bridge: two six-pulse bridges with transformers shifted by 30°.")
          : tr("Egy ágban <b>néhány tíz, akár több száz</b> modul van. Ha egy elromlik, áthidalják, és a többi viszi tovább.", "One arm has <b>tens or even hundreds</b> of modules. If one fails it is bypassed and the others carry on.") + small("Moduláris, többszintű átalakító (MMC). A modulok száma a feszültségtől függ.", "Modular multilevel converter (MMC). The number of modules depends on the voltage.") },
      { id: "wav", cam: "wav", on: ["wav"], el: true, set: 100,
        kick: tr("A hullám", "The wave"), title: c ? tr("Lépcsős áram, ezért szűrni kell", "The current comes in steps, so it needs filters") : tr("Szinusz sok apró lépcsőből", "A sine wave from many small steps"),
        text: c ? tr("<p>A tirisztoros híd nem sima szinuszos áramot vesz fel, hanem lépcsőset. A halvány görbe az alapharmonikus, vagyis a hasznos rész.</p><p>A maradék <b>felharmonikus</b>: főleg a 11. és a 13., vagyis 550 és 650 Hz. Ezeket az állomás udvarán álló szűrők nyelik el.</p>",
            "<p>The thyristor bridge does not draw a smooth sine current but a stepped one. The faint curve is the fundamental, the useful part.</p><p>The rest are <b>harmonics</b>: mainly the 11th and the 13th, that is 550 and 650 Hz. Filters in the station yard absorb them.</p>")
          : tr("<p>Ahogy a vezérlés egyre több modult iktat be, a feszültség lépcsőnként nő, majd ugyanígy csökken. Így áll össze a <b>szinusz</b>.</p><p>A rajzon kevés a lépcső, hogy látszódjanak. A valóságban annyi van, hogy a hullám szinte sima, és alig kell szűrő.</p>",
            "<p>As the control inserts more and more modules, the voltage rises step by step and then falls the same way. This is how the <b>sine wave</b> is put together.</p><p>The drawing has few steps so that you can see them. In reality there are so many that the wave is almost smooth and hardly needs a filter.</p>"),
        calc: c ? tr("Felfelé és lefelé <b>három-három szint</b> van: ennyire durva lépcső marad tizenkét ágból.", "There are <b>three levels</b> up and three down: twelve arms leave steps this coarse.") + small("A tizenkét ütemű híd elvi árama, végtelen simítótekerccsel és átfedés nélkül.", "Ideal current of a twelve-pulse bridge, with an infinite smoothing reactor and no overlap.")
          : tr("A rajzon <b>13 szint</b> van; több száz modullal a lépcső a feszültség <b>1 %-a</b> alatt marad.", "The drawing has <b>13 levels</b>; with hundreds of modules a step stays below <b>1%</b> of the voltage.") + small("Elvi hullámalak, 50 Hz.", "Ideal waveform, 50 Hz.") },
      { id: "q", cam: "ac", on: c ? ["filt", "traf", "ac", "grid"] : ["hall", "traf", "ac", "grid"], el: true, set: 100,
        kick: tr("Meddő teljesítmény", "Reactive power"), title: c ? tr("Sok meddőt kér a hálózattól", "It asks the grid for plenty of reactive power") : tr("A feszültséget is tudja támogatni", "It can support the voltage as well"),
        text: c ? tr("<p>A tirisztoros átalakító árama késik a feszültséghez képest, ezért <b>meddő teljesítményt</b> fogyaszt, irányítástól függetlenül mindkét végén.</p><p>Ezt a szűrőkkel együtt telepített <b>kondenzátorok</b> adják. Emiatt nagy az állomás udvara.</p>",
            "<p>The current of a thyristor converter lags behind the voltage, so it consumes <b>reactive power</b> at both ends, whichever way the energy flows.</p><p>It is supplied by <b>capacitors</b> installed together with the filters. This is why the station needs a large yard.</p>")
          : tr("<p>Ez az átalakító a hatásos és a <b>meddő teljesítményt</b> külön tudja állítani. Így a hálózat feszültségét akkor is tartja, amikor alig visz energiát.</p><p>Saját maga is elő tud állítani feszültséget, ezért egy leállt hálózatot is <b>újra tud indítani</b> a másik oldalról.</p>",
            "<p>This converter can set active and <b>reactive power</b> separately. It can hold the voltage of the grid even when it carries hardly any energy.</p><p>It can also create a voltage of its own, so it can <b>restart a dead grid</b> with energy from the other side.</p>"),
        calc: p.off ? idle : c ? tr("Meddőigény most: kb. <b>" + nf(p.Q, 0) + " Mvar</b> egy végén, " + nf(p.P, 0) + " MW mellett.", "Reactive power needed now: about <b>" + nf(p.Q, 0) + " Mvar</b> at one end, at " + nf(p.P, 0) + " MW.") + small("Közelítés: a hatásos teljesítmény 60 %-a.", "Approximation: 60% of the active power.")
          : tr("Kondenzátortelep nem kell hozzá: a meddő teljesítményt az átalakító <b>maga szabályozza</b>.", "It needs no capacitor banks: the converter <b>controls</b> its reactive power itself.") + small("A hatásos és a meddő teljesítményen együtt osztozik a kapcsolók áramhatára.", "Active and reactive power share the current limit of the switches.") },
      { id: "cab", cam: "cab", on: ["cab"], el: true, set: 100,
        kick: tr("A kábel", "The cable"), title: tr("Karvastagságú, és alig melegszik", "As thick as an arm, and it barely warms up"),
        text: tr("<p>Belül <b>rézvezető</b>, körülötte vastag szigetelés: olajjal átitatott papír vagy műanyag. Az <b>ólomköpeny</b> tartja távol a vizet, az acélhuzalok pedig a fektetéskor fellépő húzóerőt viselik.</p><p>Két ilyen kábel fut egymás mellett: az egyik +525, a másik −525 kV-on. Egyenáramnál csak a vezető ellenállása okoz veszteséget.</p>",
          "<p>Inside is a <b>copper conductor</b> surrounded by thick insulation: oil-impregnated paper or plastic. The <b>lead sheath</b> keeps the water out, and the steel wires take the pull during laying.</p><p>Two such cables run side by side, one at +525 kV and one at −525 kV. With direct current, only the resistance of the conductor causes a loss.</p>"),
        calc: p.off ? idle : tr("Áram: <b>" + nf(p.I, 0) + " A</b>. Veszteség a két kábelben " + L + " km-en: <b>" + nf(p.cab, 1) + " MW</b>, vagyis " + nf(100 * p.cab / p.P, 1) + " %.", "Current: <b>" + nf(p.I, 0) + " A</b>. Loss in the two cables over " + L + " km: <b>" + nf(p.cab, 1) + " MW</b>, or " + nf(100 * p.cab / p.P, 1) + "%.") + small("P = 2 · I² · R · l; 1600 mm² réz, 40 °C-on " + nf(RKM, 4) + " Ω/km. Fele akkora teljesítménynél negyedakkora.", "P = 2 · I² · R · l; 1600 mm² copper, " + nf(RKM, 4) + " Ω/km at 40 °C. At half the power it is a quarter.") },
      { id: "end", cam: "end", on: ["hallb", "trafb", "filtb", "acb", "gridb", "pol", "cable"], inset: "loss", el: true, set: 100,
        kick: tr("A másik vég", "The other end"), title: tr("Vissza váltakozó árammá", "Back to alternating current"),
        text: tr("<p>A túloldalon ugyanilyen átalakító áll, és a másik hálózat ütemére állít elő váltakozó áramot. A két hálózatnak <b>nem kell együtt járnia</b>: így kapcsolódik össze például a brit és a kontinentális rendszer.</p><p>Az átvitt teljesítményt pontosan be lehet állítani, nem a hálózat dönti el, mennyi folyik át rajta.</p>",
          "<p>On the other side stands the same kind of converter, producing alternating current in step with the other grid. The two grids <b>need not run in step</b>: this is how, for example, the British and the continental systems are connected.</p><p>The transmitted power can be set exactly; it is not the grid that decides how much flows through.</p>"),
        calc: p.off ? idle : tr("Elindul <b>" + nf(p.P, 0) + " MW</b>, megérkezik <b>" + nf(p.out, 0) + " MW</b>: " + nf(100 * p.eta, 1) + " %.", "<b>" + nf(p.P, 0) + " MW</b> leaves, <b>" + nf(p.out, 0) + " MW</b> arrives: " + nf(100 * p.eta, 1) + "%.") + small("Számolt példa: állomásonként " + (c ? "0,75" : "1") + " % veszteség teljes terhelésen, plusz a kábel.", "Calculated example: a loss of " + (c ? "0.75" : "1") + "% per station at full load, plus the cable.") },
      { id: "rev", cam: "all", on: ["dir", "pol", "cable", "ac", "acb", "hall", "hallb", "traf", "trafb", "filt", "filtb", "grid", "gridb"], el: true, set: -100,
        kick: tr("Megfordítás", "Reversal"), title: c ? tr("Visszafelé a feszültség vált előjelet", "To go back, the voltage changes sign") : tr("Visszafelé az áram fordul meg", "To go back, the current reverses"),
        text: c ? tr("<p>A tirisztoron csak egy irányban folyhat áram. Ha visszafelé kell vinni az energiát, a <b>feszültség</b> előjelét fordítják meg: a pluszos kábelből mínuszos lesz.</p><p>Ez megterheli a műanyag szigetelést, és a gyakori váltogatás nem előnyös. Egy bizonyos teljesítmény alatt pedig le kell állni.</p>",
            "<p>Current can pass through a thyristor in one direction only. To send the energy back, the sign of the <b>voltage</b> is reversed: the positive cable becomes the negative one.</p><p>This stresses plastic insulation, and frequent switching back and forth is not favourable. Below a certain power the link has to stop.</p>")
          : tr("<p>A kábelek feszültsége ugyanaz marad, csak az <b>áram iránya</b> fordul meg. Ez folyamatosan megy, nullán át is, megállás nélkül.</p><p>Ezért illik jól a gyorsan változó szél- és naptermeléshez, és ezért lehet több állomást is ugyanarra a vezetékre kötni.</p>",
            "<p>The voltage of the cables stays the same and only the <b>direction of the current</b> reverses. This happens continuously, even through zero, without a stop.</p><p>This is why it suits fast-changing wind and solar generation, and why several stations can share the same line.</p>"),
        calc: p.off ? idle : tr("Most <b>" + (p.dir > 0 ? "A → B" : "B → A") + "</b>: " + nf(p.P, 0) + " MW indul, " + nf(p.out, 0) + " MW érkezik. A felső kábel <b>" + (p.pol > 0 ? "+" : "−") + "525 kV</b>, az árama " + (p.cur > 0 ? "jobbra" : "balra") + " folyik.", "Now <b>" + (p.dir > 0 ? "A → B" : "B → A") + "</b>: " + nf(p.P, 0) + " MW leaves, " + nf(p.out, 0) + " MW arrives. The upper cable is at <b>" + (p.pol > 0 ? "+" : "−") + "525 kV</b> and its current flows to the " + (p.cur > 0 ? "right" : "left") + ".") + small("Húzd a csúszkát a nullán át.", "Drag the slider through zero.") }
    ];
  }

  // ---------------------------------------------------------------- kis ábrák
  var F = ' font-size="10" font-family="inherit"';
  function reachInset() {
    var x = function (l) { return 30 + 200 * l / 600; }, y = function (r) { return 92 - 70 * r; }, d = "", l;
    for (l = 0; l <= AC.L; l += 1) d += (d ? " L" : "M") + x(l).toFixed(1) + " " + y(T.hvdcAcRoom(l)).toFixed(1); d += " L" + x(AC.L).toFixed(1) + " " + y(0);
    return "<h4>" + tr("Mennyi hely marad a hasznos áramnak?", "How much room is left for useful current?") + '</h4><svg viewBox="0 0 250 122"><path d="M30 92 H234 M30 22 V92" stroke="#2a3d45"/><path d="M30 ' + y(1) + " H" + x(600) + '" stroke="#ff9f6b" stroke-width="2.4"/><path d="' + d + '" fill="none" stroke="#f2b84b" stroke-width="2.4"/>' +
      '<text x="232" y="38" text-anchor="end" fill="#a3b6b1"' + F + ">" + tr("egyenáram", "direct current") + '</text><text x="68" y="66" fill="#a3b6b1"' + F + ">" + tr("váltakozó áram, 400 kV", "alternating current, 400 kV") + "</text>" +
      [[26, y(1) + 4, "100 %"], [26, 95, "0"]].map(function (a) { return '<text x="' + a[0] + '" y="' + a[1] + '" text-anchor="end" fill="#6f8680" font-size="9" font-family="inherit">' + tr(a[2], a[2].replace(" ", "")) + "</text>"; }).join("") +
      [0, 200, 400, 600].map(function (a) { return '<text x="' + x(a) + '" y="107" text-anchor="' + (a === 600 ? "end" : "middle") + '" fill="#6f8680"' + F + ">" + a + (a === 600 ? " km" : "") + "</text>"; }).join("") + "</svg>";
  }
  function lossInset(st) {
    var p = T.hvdcPhysics(st.v, st.variant), rows = [[tr("1. átalakító", "converter 1"), p.c1], [tr("kábel", "cable"), p.cab], [tr("2. átalakító", "converter 2"), p.c2]];
    return "<h4>" + tr("Hová tűnik a teljesítmény?", "Where does the power go?") + '</h4><svg viewBox="0 0 250 84">' + rows.map(function (r, i) { var y = 6 + i * 26; return '<text x="0" y="' + (y + 13) + '" fill="#a3b6b1"' + F + ">" + r[0] + '</text><rect x="74" y="' + y + '" width="' + (120 * r[1] / 28).toFixed(1) + '" height="17" rx="3" fill="#ff9f6b"/><text x="' + (80 + 120 * r[1] / 28).toFixed(1) + '" y="' + (y + 13) + '" fill="#e9f1ee"' + F + ">" + nf(r[1], 1) + " MW</text>"; }).join("") + "</svg>";
  }

  function apply(st, c) {
    var p = T.hvdcPhysics(st.v, st.variant), svg = c.svg, each = function (q, f) { [].forEach.call(svg.querySelectorAll('[data-k="' + q + '"]'), f); }, sp = p.off ? 0 : 0.7 + 1.6 * (1 - p.P / PN);
    svg.style.setProperty("--hv", (sp || 1).toFixed(2) + "s");
    [["acl", p.dir], ["acr", p.dir], ["dct", p.cur], ["dcb", -p.cur]].forEach(function (q) { each(q[0], function (e) { e.style.display = p.off ? "none" : ""; e.classList.toggle("rev", q[1] < 0); }); });
    each("pt", function (e) { e.textContent = p.pol > 0 ? "+525 kV" : "−525 kV"; }); each("pb", function (e) { e.textContent = p.pol > 0 ? "−525 kV" : "+525 kV"; });
    each("arr", function (e) { e.style.display = p.off ? "none" : ""; e.setAttribute("d", p.dir < 0 ? "M700 206 H500 M514 197 L500 206 L514 215" : "M500 206 H700 M686 197 L700 206 L686 215"); });
    each("mw", function (e) { e.textContent = p.off ? tr("nincs átvitel", "no transfer") : nf(p.P, 0) + " MW"; });
  }

  T.register("hvdc", {
    camBase: 880, cam: CAM, svg: svg, steps: steps, apply: apply,
    variants: [{ id: "vsc", hu: "Modulos (VSC)", en: "Modular (VSC)" }, { id: "lcc", hu: "Tirisztoros (LCC)", en: "Thyristor (LCC)" }], variantsLabel: { hu: "Átalakító", en: "Converter" },
    param: { min: -100, max: 100, step: 5, def: 100, hu: "Átvitel", en: "Transfer", fmt: function (v) { return (v < 0 ? "−" : "") + nf(Math.abs(v) * PN / 100, 0) + " MW"; } },
    insets: [{ id: "reach", pos: "l", w: 262, html: reachInset }, { id: "loss", pos: "l", w: 262, dyn: true, html: lossInset }],
    aria: function () { return tr("Egyenáramú tenger alatti összeköttetés animált rajza a két átalakítóállomással, lépésenként nagyítva", "Animated drawing of a submarine direct-current link with its two converter stations, zoomed step by step"); },
    src: function () { return tr("Szemléltető példa: 1400 MW, ±525 kV, 600 km, a NordLink közölt adataihoz közel. A veszteségek számolt értékek, nem mérés.", "Illustrative example: 1,400 MW, ±525 kV, 600 km, close to the published data of NordLink. The losses are calculated, not measured."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

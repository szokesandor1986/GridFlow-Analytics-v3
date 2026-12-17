/* GridFlow – vezetett jelenet: kombinált ciklusú gázturbinás erőmű (egy blokk, külön tengelyen a gáz- és a gőzturbina), a GFTour nyilvántartásába regisztrálva.
   Guided scene: combined-cycle gas turbine (CCGT) power plant (one block, separate shafts for the gas and steam turbine), registered in the GFTour scene registry. HU/EN.
   A számolás tiszta függvény (GFTour.ccgtPhysics); a rajz és az értékek szemléltetők, nem egy konkrét erőmű adatai. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika (példagép: 420 MW = 280 MW gázturbina + 140 MW gőzturbina)
  // A terhelés a névleges teljesítmény %-ában. A hatásfok a generátorkapcson mért, bruttó érték, az alsó fűtőértékre vonatkoztatva.
  var P0 = 420, SHARE_GT = 2 / 3, ETA0 = 0.58, ETA_GT0 = 0.39, LMIN = 40, AIR0 = 650, HGAS = 34, QW = 7, RHO = 1000, CW = 4186, UG = 15.75, UN = 400, COSF = 0.9;
  var K_STACK = 0.08, K_LOSS = 0.025, K_GTLOSS = 0.015;
  T.ccgtPhysics = function (Lpct) {
    Lpct = clamp(+Lpct, 0, 100);
    var L = Lpct / 100, off = Lpct < LMIN, d = Math.pow(1 - L, 1.5);
    var P = off ? 0 : P0 * L, eta = off ? 0 : ETA0 * (1 - 0.22 * d), etaGT = off ? 0 : ETA_GT0 * (1 - 0.30 * d);
    var F = off ? 0 : P / eta, Pgt = P * SHARE_GT, Pst = P - Pgt;
    var Qstack = K_STACK * F, Qloss = K_LOSS * F, Qcond = off ? 0 : F - P - Qstack - Qloss;
    var Qexh = off ? 0 : F - Pgt - K_GTLOSS * F, Qrec = off ? 0 : Qexh - Qstack;
    return {
      L: L, Lpct: Lpct, off: off, P: P, Pgt: Pgt, Pst: Pst, eta: eta, etaGT: etaGT, F: F,
      Qstack: Qstack, Qloss: Qloss, Qcond: Qcond, Qexh: Qexh, Qrec: Qrec,
      air: off ? 0 : AIR0 * (0.5 + 0.5 * L), gas: off ? 0 : F / HGAS * 3600,           // légáram kg/s; földgáz normál m³/h
      Wcomp: Pgt, Wturb: 2 * Pgt,                                                        // a kompresszor a turbinamunka felét viszi el (közelítés)
      dT: Qcond * 1e6 / (RHO * CW * QW),                                                 // a hűtővíz felmelegedése, K
      rpm: off ? 0 : 3000, f: off ? 0 : 50,
      iBus: P * 1e6 / (Math.sqrt(3) * UG * 1e3 * COSF), iNet: P * 1e6 / (Math.sqrt(3) * UN * 1e3 * COSF), Pmin: P0 * LMIN / 100
    };
  };

  // ---------------------------------------------------------------- a rajz (viewBox 1000 × 620; a gázsziget fent, a gőzsziget lent, a hűtőtorony jobbra)
  var SY = 250;                                                                          // a gázturbina tengelyének magassága
  function bladeRow(xs, hh, off) {
    return xs.map(function (x, i) {
      var r = hh(x) - off, ph = -((i * 0.31) % 1);
      return '<g class="bs" style="--ph:' + ph.toFixed(2) + ";transform-origin:" + x + "px " + SY + 'px"><path class="ln bl" d="M' + x + " " + (SY - r).toFixed(1) + " V" + (SY + r).toFixed(1) + '"/></g>';
    }).join("");
  }
  function bladeRowST(xs, hh, off, cy) {
    return xs.map(function (x, i) {
      var r = hh(x) - off, ph = -((i * 0.37 + 0.2) % 1);
      return '<g class="bs" style="--ph:' + ph.toFixed(2) + ";transform-origin:" + x + "px " + cy + 'px"><path class="ln bl" d="M' + x + " " + (cy - r).toFixed(1) + " V" + (cy + r).toFixed(1) + '"/></g>';
    }).join("");
  }
  function flame(cx, cy, k) {
    return '<path class="flame" d="M' + cx + " " + cy + " c" + (-9 * k) + " " + (-10 * k) + " " + (-4 * k) + " " + (-20 * k) + " 0 " + (-30 * k) + " c" + (2 * k) + " " + (8 * k) + " " + (12 * k) + " " + (14 * k) + " " + (10 * k) + " " + (24 * k) + " c" + (-2 * k) + " " + (4 * k) + " " + (-6 * k) + " " + (6 * k) + " " + (-10 * k) + " " + (6 * k) + 'Z"/>';
  }
  function ccgtSvg() {
    var s = "", i;
    s += '<rect class="ground" x="-400" y="586" width="1800" height="400"/><path class="ln thin" d="M-400 586 H1400"/>';
    // ---- gázturbina-generátor (a hideg végen), generátorsín
    s += '<g data-p="gtgen" class="e"><rect class="w" x="70" y="206" width="76" height="88" rx="4"/><g class="rot"><path class="pole" d="M80 232 H136 M80 250 H136 M80 268 H136"/></g>' +
      '<text x="108" y="196" class="mu" text-anchor="middle">' + tr("generátor", "generator") + '</text></g>';
    // ---- levegő: szűrő
    s += '<g data-p="inlet"><rect class="w t" x="168" y="120" width="80" height="30" rx="3"/><path class="ln thin" d="M180 124 V146 M192 124 V146 M204 124 V146 M216 124 V146 M228 124 V146 M240 124 V146"/>' +
      '<path class="ln thin" d="M208 152 V214"/><path class="air" d="M208 152 V214"/><text x="256" y="140" class="mu">' + tr("levegőszűrő", "air filter") + '</text></g>';
    // ---- kompresszor
    s += '<g data-p="comp"><path class="w" d="M156 206 L300 228 V272 L156 294 Z"/><g class="rot">' +
      bladeRow([176, 196, 216, 236, 256, 276], function (x) { return 44 - 0.1528 * (x - 156); }, 5) + '</g>' +
      '<text x="228" y="314" class="mu" text-anchor="middle">' + tr("kompresszor", "compressor") + '</text></g>';
    // ---- égőtér és tüzelőgáz
    s += '<g data-p="comb"><rect class="w" x="306" y="222" width="60" height="56" rx="14"/>' + flame(322, 270, 0.7) + flame(336, 272, 1) + flame(350, 270, 0.7) +
      '<text x="336" y="302" class="mu" text-anchor="middle">' + tr("égőtér", "combustor") + '</text></g>';
    s += '<g data-p="fuel"><path class="ln thin" d="M336 118 V222"/><path class="air gas" d="M336 118 V222"/><path class="w t" d="M328 160 L344 176 V160 L328 176 Z"/>' +
      '<text x="346" y="112" class="mu">' + tr("földgáz", "natural gas") + '</text><text x="352" y="172" class="mu">' + tr("gázszelep", "gas valve") + '</text></g>';
    // ---- gázturbina
    s += '<g data-p="turb"><path class="w" d="M372 228 V272 L486 296 V204 Z"/><g class="rot">' +
      bladeRow([392, 412, 432, 452, 472], function (x) { return 22 + 0.2105 * (x - 372); }, 4) + '</g>' +
      '<text x="430" y="324" class="mu" text-anchor="middle">' + tr("gázturbina", "gas turbine") + '</text></g>';
    // ---- kipufogó-diffúzor
    s += '<g data-p="exh"><path class="w t" d="M486 204 L510 170 V330 L486 296 Z"/></g>';
    // ---- kémény (a kazán előtt rajzolva, hogy a füstgázút a kéményben is látsszon), majd a hőhasznosító kazán: túlhevítő, elpárologtató, gazdaságosító, gőzdob
    s += '<g data-p="stack"><rect class="w o" x="770" y="70" width="36" height="266"/><text x="788" y="60" class="mu" text-anchor="middle">' + tr("kémény", "stack") + '</text></g>';
    var tubes = function (xs, y0, y1) { return '<path class="ln thin" d="' + xs.map(function (x) { return "M" + x + " " + y0 + " V" + y1; }).join(" ") + '"/>'; };
    s += '<g data-p="hrsg"><rect class="w o" x="510" y="164" width="260" height="172" rx="3"/>' +
      '<rect class="w t" x="520" y="186" width="50" height="124" rx="2"/>' + tubes([530, 540, 550, 560], 192, 304) +
      '<rect class="w t" x="584" y="186" width="80" height="124" rx="2"/>' + tubes([596, 610, 624, 638, 652], 192, 304) +
      '<rect class="w t" x="678" y="186" width="72" height="124" rx="2"/>' + tubes([690, 704, 718, 732], 192, 304) +
      '<rect class="w m" x="590" y="124" width="84" height="24" rx="12"/><text x="632" y="140" class="mu" text-anchor="middle">' + tr("gőzdob", "steam drum") + '</text>' +
      '<path class="ln thin" d="M620 148 V186"/><path class="air wat" d="M620 148 V186"/>' +
      '<path class="ln thin" d="M590 136 H530 V186"/><path class="air stm slow" d="M590 136 H530 V186"/>' +
      '<path class="ln thin" d="M714 186 V106 H666 V124"/><path class="air wat" d="M714 186 V106 H666 V124"/>' +
      '<path class="air hot" d="M470 250 H788 V84"/>' +
      '<text x="545" y="324" class="mu xs" text-anchor="middle">' + tr("túlhevítő", "superheater") + '</text><text x="624" y="324" class="mu xs" text-anchor="middle">' + tr("elpárologtató", "evaporator") + '</text><text x="714" y="324" class="mu xs" text-anchor="middle">' + tr("gazdaságosító", "economiser") + '</text>' +
      '<text x="630" y="354" class="mu" text-anchor="middle">' + tr("hőhasznosító kazán (HRSG)", "heat recovery steam generator (HRSG)") + '</text></g>';
    // ---- a gázturbina tengelye (a kompresszor, az égőtér és a turbina fölött)
    s += '<g data-p="gshaft"><path class="ln m" d="M146 250 H486"/></g>';
    // ---- gőz: a túlhevítőtől a gőzturbináig
    s += '<g data-p="steam"><path class="ln thin" d="M530 310 V404 H458 V452"/><path class="air stm" d="M530 310 V404 H458 V452"/><text x="538" y="384" class="mu">' + tr("főgőz", "main steam") + '</text></g>';
    // ---- gőzturbina és generátora
    s += '<g data-p="stgen" class="e"><rect class="w" x="236" y="436" width="70" height="68" rx="4"/><g class="rot"><path class="pole" d="M246 452 H296 M246 470 H296 M246 488 H296"/></g>' +
      '<text x="271" y="520" class="mu" text-anchor="middle">' + tr("generátor", "generator") + '</text></g>';
    s += '<g data-p="st"><path class="w" d="M344 432 L462 456 V484 L344 508 Z"/><g class="rot">' +
      bladeRowST([372, 396, 420, 444], function (x) { return 38 - 0.2034 * (x - 344); }, 4, 470) + '</g>' +
      '<path class="ln m" d="M306 470 H462"/><text x="470" y="500" class="mu">' + tr("gőzturbina", "steam turbine") + '</text></g>';
    // ---- kondenzátor és tápvíz
    s += '<g data-p="cond"><path class="w t" d="M344 508 L440 488 V526 H344 Z"/><path class="ln thin" d="M392 500 V528"/><path class="air stm" d="M392 500 V528"/>' +
      '<rect class="w" x="296" y="526" width="174" height="50" rx="3"/><path class="ln thin" d="M306 550 H460 M306 558 H460 M306 566 H460"/>' +
      '<text x="383" y="541" class="mu" text-anchor="middle">' + tr("kondenzátor", "condenser") + '</text></g>';
    s += '<g data-p="feed"><path class="ln thin" d="M470 552 H714 V310"/><path class="air wat" d="M470 552 H714 V310"/><circle class="w t" cx="510" cy="552" r="9"/><path class="ln" d="M505 547 L515 552 L505 557"/>' +
      '<text x="560" y="544" class="mu">' + tr("kondenzátum és tápvíz", "condensate and feed water") + '</text></g>';
    // ---- hűtővíz és hűtőtorony
    s += '<g data-p="cw"><path class="w o" d="M838 586 C850 528 852 478 842 424 H918 C908 478 910 528 922 586 Z"/>' +
      '<path class="ln thin" d="M470 566 H846"/><path class="air cw" d="M470 566 H846"/><path class="ln thin" d="M846 580 H470"/><path class="air cw" d="M846 580 H470"/>' +
      '<path class="air vap slow" d="M880 418 C874 396 886 376 880 350"/><path class="air vap" d="M862 418 C856 398 866 382 860 362"/><path class="air vap" d="M898 418 C904 398 894 382 900 362"/>' +
      '<text x="880" y="414" class="mu" text-anchor="middle" transform="translate(0 -10)">' + tr("hűtőtorony", "cooling tower") + '</text><text x="716" y="561" class="mu">' + tr("hűtővíz", "cooling water") + '</text></g>';
    // ---- villamos kivezetés: generátorsín, blokktranszformátor, hálózat
    s += '<g data-p="bus"><path class="elb" d="M108 294 V380 H190 M236 470 H190 V380"/><path class="el" d="M108 294 V380 H190 M236 470 H190 V380"/><path class="elb" d="M150 380 V396"/><path class="el" d="M150 380 V396"/>' +
      '<path class="elb" d="M150 442 V492 H108"/><path class="el" d="M150 442 V492 H108"/></g>';
    s += '<g data-p="trafo" class="e"><circle class="w" cx="150" cy="410" r="14"/><circle class="w" cx="150" cy="428" r="14"/>' +
      '<text x="200" y="408" class="mu">' + tr("transzformátor", "transformer") + '</text><text x="200" y="421" class="mu">' + tr("15,75 / 400 kV", "15.75 / 400 kV") + '</text></g>';
    s += '<g data-p="grid"><path class="w t" d="M92 586 L102 474 H110 L120 586"/><path class="ln" d="M82 490 H130 M88 512 H124 M96 560 L106 520 M108 560 L98 520"/>' +
      '<text x="106" y="452" class="mu" text-anchor="middle">400 kV</text><text x="106" y="465" class="mu" text-anchor="middle">' + tr("hálózat", "grid") + '</text></g>';
    s += '<g data-p="dim"><text x="500" y="598" text-anchor="middle" class="mu xs">' + tr("A rajz nem méretarányos; egy blokk, külön tengelyen a gáz- és a gőzturbina.", "Not to scale; one block, with the gas and steam turbines on separate shafts.") + '</text></g>';
    return s;
  }

  // az aspektus minden kameránál 880 : 546 (≈ 1,612)
  var CAM = {
    all: [40, 30, 920, 571], comp: [50, 112, 339, 210], comb: [190, 100, 350, 217], turb: [40, 120, 490, 304], hrsg: [430, 48, 520, 323],
    st: [226, 380, 350, 217], cond: [290, 190, 650, 403], trafo: [30, 190, 640, 397]
  };

  // ---------------------------------------------------------------- a lépések, magyarul és angolul
  function steps(st) {
    var p = T.ccgtPhysics(st.v), off = p.off, pct = nf(p.Lpct, 0), rpmU = tr("1/min", "rpm");
    var low = tr("A blokk áll: a terhelés a legkisebb stabil terhelés (" + LMIN + " %) alatt van.", "The unit is stopped: the load is below the minimum stable load (" + LMIN + " %).");
    return [
      { id: "cycle", cam: "all", on: ["dim", "inlet", "comp", "comb", "fuel", "turb", "gtgen", "gshaft", "exh", "hrsg", "stack", "steam", "st", "stgen", "cond", "feed", "cw", "bus", "trafo", "grid"],
        title: tr("Ugyanazt a hőt kétszer hasznosítjuk", "The same heat is used twice"), kick: tr("A kombinált ciklus", "The combined cycle"),
        text: tr("<p>A <b>gázturbina</b> a földgáz égéséből kapott energia mintegy 40 %-át alakítja villamos energiává. A kipufogógáza még kb. 600 °C-os: ezt a hőt a <b>hőhasznosító kazán</b> gőzzé alakítja, a <b>gőzturbina</b> pedig további villamos energiát termel belőle.</p><p>Két körfolyamat egymás után, egyetlen tüzelőanyaggal: ezért haladja meg a kombinált ciklus hatásfoka az 55 %-ot, szemben az egyszerű gázturbina kb. 40 %-ával.</p>",
          "<p>The <b>gas turbine</b> converts about 40 % of the energy from burning natural gas into electrical energy. Its exhaust gas is still at about 600 °C: the <b>heat recovery steam generator</b> turns this heat into steam, and the <b>steam turbine</b> produces further electrical energy from it.</p><p>Two thermodynamic cycles in series with a single fuel: that is why the efficiency of the combined cycle exceeds 55 %, against about 40 % for a simple gas turbine.</p>"),
        calc: off ? low : tr("A blokk most <b>" + nf(p.P, 0) + " MW</b> villamos teljesítményt ad (a névleges " + P0 + " MW " + pct + " %-a), és <b>" + nf(p.F, 0) + " MW</b> tüzelőanyag-teljesítményt használ: a hatásfok <b>" + nf(100 * p.eta, 1) + " %</b>.<small>η = P / F; a generátorkapcson mért, bruttó érték, az alsó fűtőértékre vonatkoztatva. Példagép, szemléltető.</small>",
          "The unit now delivers <b>" + nf(p.P, 0) + " MW</b> of electrical power (" + pct + " % of the rated " + P0 + " MW) and uses <b>" + nf(p.F, 0) + " MW</b> of fuel power: the efficiency is <b>" + nf(100 * p.eta, 1) + " %</b>.<small>η = P / F; gross value at the generator terminals, based on the lower heating value. Illustrative example machine.</small>") },
      { id: "comp", cam: "comp", on: ["inlet", "comp", "gshaft", "gtgen"],
        title: tr("A kompresszor sűríti a levegőt", "The compressor squeezes the air"), kick: tr("Levegő és kompresszor", "Air and compressor"),
        text: tr("<p>A gázturbina nagy mennyiségű levegőt szív be. A <b>szűrő</b> a port és a sót tartja vissza, mert a lerakódás rontja a kompresszor hatásfokát. A többfokozatú <b>axiális kompresszor</b> a levegőt kb. 18-szoros nyomásra sűríti.</p><p>A sűrítés sok munkát igényel: a turbina munkájának nagyjából <b>felét</b> a kompresszor viszi el, ugyanazon a tengelyen.</p>",
          "<p>The gas turbine draws in a large amount of air. The <b>filter</b> retains dust and salt, because deposits reduce the efficiency of the compressor. The multi-stage <b>axial compressor</b> squeezes the air to about 18 times the pressure.</p><p>Compression takes a lot of work: the compressor absorbs roughly <b>half</b> of the turbine's work, on the same shaft.</p>"),
        calc: off ? low : tr("A gép most kb. <b>" + nf(p.air, 0) + " kg/s</b> levegőt szív be. A kompresszor kb. <b>" + nf(p.Wcomp, 0) + " MW</b> mechanikai teljesítményt vesz fel.<small>Részterhelésen a belépő vezetőlapátok (IGV) csökkentik a légáramot; névlegesen kb. " + AIR0 + " kg/s. A kompresszor munkáját a turbinamunka felével közelítjük.</small>",
          "The machine now draws in about <b>" + nf(p.air, 0) + " kg/s</b> of air. The compressor absorbs about <b>" + nf(p.Wcomp, 0) + " MW</b> of mechanical power.<small>At part load the inlet guide vanes (IGV) reduce the air flow; at rated load about " + AIR0 + " kg/s. The compressor work is approximated as half of the turbine work.</small>") },
      { id: "comb", cam: "comb", on: ["fuel", "comb", "comp", "turb"],
        title: tr("Az égőtérben a földgáz elég", "Natural gas burns in the combustor"), kick: tr("Égőtér és tüzelőgáz", "Combustor and fuel gas"),
        text: tr("<p>A földgázt <b>gázszelepek</b> adagolják az égőtérbe, ahol a sűrített levegőben folyamatosan ég. Az égéstermék hőmérséklete kb. <b>1400 °C</b>-ra nő, a nyomása alig csökken. A modern égők <b>előkeveréses</b> (DLN) kivitelűek, hogy kevés nitrogén-oxid keletkezzen.</p><p>A teljesítményt a gázszelepek állása szabja meg; vészleállításkor a gyorszáró szelep elzárja a gázt.</p>",
          "<p><b>Gas valves</b> meter the natural gas into the combustor, where it burns continuously in the compressed air. The temperature of the combustion gas rises to about <b>1400 °C</b> while its pressure hardly falls. Modern burners are of the <b>premixed</b> (DLN) type, so that few nitrogen oxides form.</p><p>The output is set by the position of the gas valves; in an emergency stop the quick-closing valve shuts off the gas.</p>"),
        calc: off ? low : tr("A gép most <b>" + nf(p.F, 0) + " MW</b> tüzelőanyag-teljesítményt használ, ez kb. <b>" + nf(Math.round(p.gas / 100) * 100, 0) + " m³/h</b> földgáz (normál köbméter).<small>F = V̇ · H; H ≈ " + HGAS + " MJ/m³ (alsó fűtőérték). Szemléltető érték.</small>",
          "The machine now uses <b>" + nf(p.F, 0) + " MW</b> of fuel power, which is about <b>" + nf(Math.round(p.gas / 100) * 100, 0) + " m³/h</b> of natural gas (normal cubic metres).<small>F = V̇ · H; H ≈ " + HGAS + " MJ/m³ (lower heating value). Illustrative value.</small>") },
      { id: "turb", cam: "turb", on: ["turb", "gshaft", "comp", "comb", "gtgen"],
        title: tr("A gázturbina forgatja a tengelyt", "The gas turbine turns the shaft"), kick: tr("Gázturbina és generátor", "Gas turbine and generator"),
        text: tr("<p>A forró, nagynyomású égéstermék a turbinában kitágul, és forgatja a tengelyt. A lapátokat a kompresszorból elvett levegővel hűtik, mert a gáz hőmérséklete a lapátanyag tűrőképessége fölött van. A turbina és a kompresszor közös tengelyen van; ami a kompresszor után marad, a <b>generátort</b> hajtja.</p><p>A generátor kétpólusú szinkron gép: 50 Hz-hez <b>3000 " + "1/min" + "</b> fordulat kell (f = p · n / 60, p = 1).</p>",
          "<p>The hot, high-pressure combustion gas expands in the turbine and turns the shaft. The blades are cooled with air taken from the compressor, because the gas temperature is above what the blade material can withstand. The turbine and the compressor sit on the same shaft; what is left after the compressor drives the <b>generator</b>.</p><p>The generator is a two-pole synchronous machine: 50 Hz needs <b>3000 rpm</b> (f = p · n / 60, p = 1).</p>"),
        calc: off ? low : tr("A turbina kb. <b>" + nf(p.Wturb, 0) + " MW</b> mechanikai teljesítményt ad, ebből " + nf(p.Wcomp, 0) + " MW a kompresszoré, <b>" + nf(p.Pgt, 0) + " MW</b> marad a generátornak. f = 1 · " + nf(p.rpm, 0) + " / 60 = <b>" + nf(p.f, 0) + " Hz</b>.<small>Kapocsfeszültség: " + nf(UG, 2) + " kV (szemléltető). Turbinabelépő kb. 1400 °C, kilépő kb. 600 °C.</small>",
          "The turbine delivers about <b>" + nf(p.Wturb, 0) + " MW</b> of mechanical power; " + nf(p.Wcomp, 0) + " MW goes to the compressor and <b>" + nf(p.Pgt, 0) + " MW</b> is left for the generator. f = 1 · " + nf(p.rpm, 0) + " / 60 = <b>" + nf(p.f, 0) + " Hz</b>.<small>Terminal voltage: " + nf(UG, 2) + " kV (illustrative). Turbine inlet about 1400 °C, outlet about 600 °C.</small>") },
      { id: "hrsg", cam: "hrsg", on: ["exh", "hrsg", "stack"],
        title: tr("A kipufogógáz hője gőzt termel", "The exhaust heat makes steam"), kick: tr("Hőhasznosító kazán", "Heat recovery steam generator"),
        text: tr("<p>A kipufogógáz kb. 600 °C-on a <b>hőhasznosító kazánba</b> (HRSG) áramlik. Itt <b>nincs külön égő</b>: a gáz csak a hőjét adja le. Előbb a <b>túlhevítőt</b> melegíti (ez adja a legforróbb gőzt), azután az <b>elpárologtatót</b>, végül a <b>gazdaságosítót</b>, amely a tápvizet előmelegíti. A <b>gőzdobban</b> válik szét a gőz és a víz.</p><p>A füstgáz kb. 90 °C-ra lehűlve távozik a kéményen.</p>",
          "<p>The exhaust gas flows at about 600 °C into the <b>heat recovery steam generator</b> (HRSG). There is <b>no separate burner</b> here: the gas only gives up its heat. It first heats the <b>superheater</b> (which gives the hottest steam), then the <b>evaporator</b>, and finally the <b>economiser</b>, which preheats the feed water. The <b>steam drum</b> separates steam from water.</p><p>The flue gas leaves through the stack, cooled to about 90 °C.</p>"),
        calc: off ? low : tr("A kipufogógáz hőteljesítménye <b>" + nf(p.Qexh, 0) + " MW</b>; ebből a kazán <b>" + nf(p.Qrec, 0) + " MW</b>-ot hasznosít, <b>" + nf(p.Qstack, 0) + " MW</b> a kéményen távozik.<small>A kéményveszteséget a tüzelőanyag-teljesítmény " + nf(100 * K_STACK, 0) + " %-ával közelítjük; a füstgáz nem hűthető a savas harmatpont alá.</small>",
          "The heat flow of the exhaust gas is <b>" + nf(p.Qexh, 0) + " MW</b>; the boiler recovers <b>" + nf(p.Qrec, 0) + " MW</b> of it, and <b>" + nf(p.Qstack, 0) + " MW</b> leaves through the stack.<small>The stack loss is approximated as " + nf(100 * K_STACK, 0) + " % of the fuel power; the flue gas must not be cooled below the acid dew point.</small>") },
      { id: "st", cam: "st", on: ["steam", "st", "stgen", "hrsg"],
        title: tr("A gőzturbina még egy generátort hajt", "The steam turbine drives a second generator"), kick: tr("Gőzturbina", "Steam turbine"),
        text: tr("<p>A túlhevített gőz (itt kb. 130 bar, 565 °C) a gőzturbinába lép, kitágul, és forgatja a saját generátorát. A vastag falú gőzkör érzékeny a hőfeszültségre, ezért a gőzturbina lassabban terhelhető, mint a gázturbina.</p><p>A gőzturbina a kazán hőjéből dolgozik, saját tüzelőanyagot nem fogyaszt: a kombinált ciklus hatásfokának többletét ez adja.</p>",
          "<p>The superheated steam (here about 130 bar, 565 °C) enters the steam turbine, expands, and turns its own generator. The thick-walled steam circuit is sensitive to thermal stress, so the steam turbine can be loaded more slowly than the gas turbine.</p><p>The steam turbine works from the heat of the boiler and burns no fuel of its own: this is where the extra efficiency of the combined cycle comes from.</p>"),
        calc: off ? low : tr("A gőzturbina generátora <b>" + nf(p.Pst, 0) + " MW</b>-ot ad, a gázturbináé <b>" + nf(p.Pgt, 0) + " MW</b>: a gőzkör adja a villamos teljesítmény <b>" + nf(100 * p.Pst / p.P, 0) + " %</b>-át.<small>A gőzkör hatásfoka a hasznosított hőre kb. " + nf(100 * p.Pst / p.Qrec, 0) + " % (" + nf(p.Pst, 0) + " / " + nf(p.Qrec, 0) + "). A gáz- és a gőzturbina teljesítményarányát 2 : 1-nek vesszük.</small>",
          "The steam-turbine generator delivers <b>" + nf(p.Pst, 0) + " MW</b>, the gas-turbine generator <b>" + nf(p.Pgt, 0) + " MW</b>: the steam cycle supplies <b>" + nf(100 * p.Pst / p.P, 0) + " %</b> of the electrical power.<small>The efficiency of the steam cycle on the recovered heat is about " + nf(100 * p.Pst / p.Qrec, 0) + " % (" + nf(p.Pst, 0) + " / " + nf(p.Qrec, 0) + "). The gas-to-steam power ratio is taken as 2 : 1.</small>") },
      { id: "cond", cam: "cond", on: ["cond", "cw", "feed", "st"],
        title: tr("A gőz a kondenzátorban lecsapódik", "The steam condenses in the condenser"), kick: tr("Kondenzátor és hűtés", "Condenser and cooling"),
        text: tr("<p>A turbinából távozó gőz a hűtővízzel átjárt csövek felületén <b>lecsapódik</b>. A lecsapódás vákuumot hoz létre (itt kb. 0,05 bar, 33 °C-os telítési hőmérséklet), és ez növeli a turbina teljesítményét: minél mélyebb a vákuum, annál nagyobb a nyomásesés. A kondenzátumot szivattyú nyomja vissza a kazánba.</p><p>A lecsapódáskor felszabaduló hőt a hűtővíz a <b>hűtőtoronyba</b> viszi, ahol a víz egy része elpárolog. Ez a fel nem használt hő a blokk legnagyobb vesztesége.</p>",
          "<p>The steam leaving the turbine <b>condenses</b> on the surface of tubes through which cooling water flows. The condensation creates a vacuum (here about 0.05 bar, a saturation temperature of 33 °C), and this raises the turbine output: the deeper the vacuum, the larger the pressure drop. A pump forces the condensate back to the boiler.</p><p>The heat released on condensation is carried by the cooling water to the <b>cooling tower</b>, where part of the water evaporates. This unused heat is the largest loss of the unit.</p>"),
        calc: off ? low : tr("A kondenzátor <b>" + nf(p.Qcond, 0) + " MW</b> hőt ad át a hűtővíznek (a tüzelőanyag-teljesítmény <b>" + nf(100 * p.Qcond / p.F, 0) + " %</b>-át), a hűtővíz <b>" + nf(p.dT, 1) + " K</b>-nel melegszik fel.<small>ΔT = Q / (ρ · c · V̇); V̇ = " + QW + " m³/s, ρ = 1000 kg/m³, c = 4186 J/(kg·K).</small>",
          "The condenser passes <b>" + nf(p.Qcond, 0) + " MW</b> of heat to the cooling water (<b>" + nf(100 * p.Qcond / p.F, 0) + " %</b> of the fuel power); the cooling water warms up by <b>" + nf(p.dT, 1) + " K</b>.<small>ΔT = Q / (ρ · c · V̇); V̇ = " + QW + " m³/s, ρ = 1000 kg/m³, c = 4186 J/(kg·K).</small>") },
      { id: "trafo", cam: "trafo", on: ["gtgen", "stgen", "bus", "trafo", "grid"],
        title: tr("Két generátor, egy transzformátor", "Two generators, one transformer"), kick: tr("Transzformátor és hálózat", "Transformer and grid"),
        text: tr("<p>A két generátor ugyanarra a generátorsínre dolgozik. A <b>blokktranszformátor</b> a generátor " + nf(UG, 2) + " kV-os feszültségét a " + UN + " kV-os átviteli hálózat szintjére emeli. Magasabb feszültségen ugyanakkora teljesítményhez kisebb áram tartozik, ezért kisebb a veszteség.</p><p>A generátorok a hálózat frekvenciájával szinkronban forognak: a blokkot a szinkronizálás után kapcsolják a villamosenergia-rendszerre.</p>",
          "<p>Both generators feed the same generator bus. The <b>unit transformer</b> raises the generator voltage of " + nf(UG, 2) + " kV to the level of the " + UN + " kV transmission grid. At a higher voltage the same power means a smaller current, so the losses are smaller.</p><p>The generators turn in synchronism with the grid frequency: after synchronisation the unit is connected to the electricity system.</p>"),
        calc: off ? low : tr("A generátorsíni áram <b>" + nf(p.iBus / 1000, 1) + " kA</b>, a " + UN + " kV-os oldalon <b>" + nf(p.iNet, 0) + " A</b>.<small>I = P / (√3 · U · cos φ), cos φ = 0,9; szemléltető feszültségek.</small>",
          "The generator-bus current is <b>" + nf(p.iBus / 1000, 1) + " kA</b>, on the " + UN + " kV side <b>" + nf(p.iNet, 0) + " A</b>.<small>I = P / (√3 · U · cos φ), cos φ = 0.9; illustrative voltages.</small>") },
      { id: "ctl", cam: "all", on: ["inlet", "comp", "comb", "fuel", "turb", "gtgen", "gshaft", "exh", "hrsg", "stack", "steam", "st", "stgen", "cond", "feed", "cw", "bus", "trafo", "grid"], inset: "eta",
        title: tr("Rugalmas: követi a terhelést", "Flexible: it follows the load"), kick: tr("Terhelés és hatásfok", "Load and efficiency"),
        text: tr("<p>A blokk teljesítményét a gázturbina szabja meg: a gázszelepek és a belépő vezetőlapátok (IGV) állításával. A vezetőlapátok csökkentett légáramnál is magasan tartják a kipufogógáz hőmérsékletét, így a gőzkör tovább dolgozik. A <b>legkisebb stabil terhelés</b> alatt (itt " + LMIN + " %) a blokk nem tud tartósan üzemelni (égési stabilitás, kibocsátási határértékek).</p><p>A kombinált ciklus ezért jól szabályozható erőmű a villamosenergia-rendszerben; hatásfoka részterhelésen csökken, de kevésbé, mint a gázturbináé egyedül.</p>",
          "<p>The output of the unit is set by the gas turbine: by adjusting the gas valves and the inlet guide vanes (IGV). Even at a reduced air flow the guide vanes keep the exhaust-gas temperature high, so the steam cycle keeps working. Below the <b>minimum stable load</b> (here " + LMIN + " %) the unit cannot run continuously (combustion stability, emission limits).</p><p>The combined cycle is therefore a well-controllable plant in the electricity system; its efficiency falls at part load, but less than that of the gas turbine alone.</p>"),
        calc: off ? low : tr("A munkapont: <b>" + pct + " %</b> terhelés → <b>" + nf(p.P, 0) + " MW</b>, hatásfok <b>" + nf(100 * p.eta, 1) + " %</b>. A legkisebb stabil terhelés " + LMIN + " % (<b>" + nf(p.Pmin, 0) + " MW</b>).<small>Szemléltető közelítés: η(L) = η₀ · (1 − 0,22 · (1 − L)^1,5); a pontos görbe gépenként eltér.</small>",
          "The operating point: <b>" + pct + " %</b> load → <b>" + nf(p.P, 0) + " MW</b>, efficiency <b>" + nf(100 * p.eta, 1) + " %</b>. The minimum stable load is " + LMIN + " % (<b>" + nf(p.Pmin, 0) + " MW</b>).<small>Illustrative approximation: η(L) = η₀ · (1 − 0.22 · (1 − L)^1.5); the real curve differs from machine to machine.</small>") }
    ];
  }

  // A hatásfok a terhelés függvényében: kombinált ciklus és gázturbina egyedül (a kis ablak)
  function etaInset(st) {
    var x0 = 30, y0 = 10, w = 204, h = 96, e0 = 0.30, e1 = 0.64, sx = function (l) { return x0 + w * (l - 30) / 70; }, sy = function (e) { return y0 + h - h * (e - e0) / (e1 - e0); }, s = "";
    s += '<path d="M' + x0 + " " + y0 + " V" + (y0 + h) + " H" + (x0 + w) + '" fill="none" stroke="#2a3d45"/>';
    var path = function (key) { var d = ""; for (var l = LMIN; l <= 100; l += 5) d += (l === LMIN ? "M" : "L") + sx(l).toFixed(1) + " " + sy(T.ccgtPhysics(l)[key]).toFixed(1) + " "; return d; };
    s += '<path d="' + path("etaGT") + '" fill="none" stroke="#6f8680" stroke-width="1.4" stroke-dasharray="4 3"/><path d="' + path("eta") + '" fill="none" stroke="#8ab4ff" stroke-width="2"/>';
    [[LMIN, "" + LMIN], [100, "100"]].forEach(function (q) { var x = sx(q[0]); s += '<path d="M' + x + " " + y0 + " V" + (y0 + h) + '" stroke="#2a3d45" stroke-dasharray="3 3"/><text x="' + x + '" y="' + (y0 + h + 12) + '" text-anchor="middle" fill="#6f8680" font-size="10" font-family="inherit">' + q[1] + "</text>"; });
    var ec = T.ccgtPhysics(100).eta, eg = T.ccgtPhysics(100).etaGT;
    s += '<text x="' + (x0 + w) + '" y="' + (sy(ec) - 5).toFixed(1) + '" text-anchor="end" fill="#8ab4ff" font-size="9.5" font-family="inherit">' + tr("kombinált ciklus", "combined cycle") + '</text>';
    s += '<text x="' + (x0 + w) + '" y="' + (sy(eg) + 13).toFixed(1) + '" text-anchor="end" fill="#6f8680" font-size="9.5" font-family="inherit">' + tr("csak gázturbina", "gas turbine alone") + '</text>';
    s += '<text x="' + (x0 + w) + '" y="' + (y0 + h + 24) + '" text-anchor="end" fill="#6f8680" font-size="10" font-family="inherit">' + tr("terhelés (%)", "load (%)") + '</text><text x="' + (x0 - 4) + '" y="' + (sy(0.6) + 3).toFixed(1) + '" text-anchor="end" fill="#6f8680" font-size="10" font-family="inherit">60 %</text><text x="' + (x0 - 4) + '" y="' + (sy(0.4) + 3).toFixed(1) + '" text-anchor="end" fill="#6f8680" font-size="10" font-family="inherit">40 %</text>';
    var p = T.ccgtPhysics(st.v);
    if (!p.off) s += '<circle cx="' + sx(p.Lpct).toFixed(1) + '" cy="' + sy(p.eta).toFixed(1) + '" r="5" fill="#f2b84b" stroke="#090f14" stroke-width="2"/>';
    return "<h4>" + tr("Hatásfok a terhelés függvényében (szemléltető)", "Efficiency versus load (illustrative)") + '</h4><svg viewBox="-12 0 262 130">' + s + "</svg>";
  }

  // a terhelés hajtja a lángot, a lapátok és a tengelyek forgását, a közegáramok sebességét; a minimum alatt a blokk áll
  function apply(st, c) {
    var p = T.ccgtPhysics(st.v), svg = c.svg;
    svg.querySelectorAll(".rot").forEach(function (g) { g.classList.toggle("still", p.off); });
    svg.style.setProperty("--rs", "0.5s");
    svg.style.setProperty("--ad", (p.off ? 0 : clamp(3.4 - 1.6 * p.L, 1.6, 3.4)).toFixed(2) + "s");
    svg.style.setProperty("--fl", p.off ? "0" : (0.5 + 0.5 * p.L).toFixed(2));
    svg.querySelectorAll(".air").forEach(function (e) { e.style.animationPlayState = p.off || st.paused ? "paused" : ""; });
  }

  T.register("ccgt", {
    camBase: 880, cam: CAM, svg: ccgtSvg, steps: steps, apply: apply,
    param: { min: 0, max: 100, step: 5, def: 80, hu: "Terhelés", en: "Load", fmt: function (v) { return nf(v, 0) + " %"; } },
    insets: [{ id: "eta", pos: "r", w: 250, dyn: true, html: etaInset }],
    aria: function () { return tr("Kombinált ciklusú gázturbinás erőmű animált rajza, lépésenként nagyítva", "Animated drawing of a combined-cycle gas turbine power plant, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép: egy " + P0 + " MW-os blokk (280 MW gázturbina + 140 MW gőzturbina), hűtőtornyos kondenzációs üzem; nem egy konkrét erőmű adata.", "Illustrative example machine: one " + P0 + " MW unit (280 MW gas turbine + 140 MW steam turbine), condensing operation with a cooling tower; not data of a specific plant."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

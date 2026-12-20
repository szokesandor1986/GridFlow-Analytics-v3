/* GridFlow – vezetett jelenet: akkumulátoros energiatároló (lítium-vas-foszfát, konténeres, 20 MW / 41 MWh), a GFTour nyilvántartásába regisztrálva.
   Guided scene: containerised lithium-iron-phosphate battery energy storage (20 MW / 41 MWh), registered in the GFTour scene registry. HU/EN.
   A számolás tiszta függvény (GFTour.batteryPhysics); a rajz és az értékek szemléltetők, nem egy konkrét tároló adatai. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika (példagép)
  // 110 rack × 416 cella (LFP, 3,2 V, 280 Ah) → 41,0 MWh; 4 × 5 MW-os inverter (PCS), 0,69 / 20 kV; a teljesítmény a 20 kV-os csatlakozási ponton értendő.
  var PN = 20, NPCS = 4, NSTR = 110, NCELL = 416, UCELL = 3.2, AH = 280, NMOD = 8, NCM = 52;
  var ECELL = UCELL * AH / 1000;                          // kWh / cella
  var ESTR = NCELL * ECELL;                               // kWh / rack
  var ETOT = NSTR * ESTR / 1000;                          // MWh
  var UDC = NCELL * UCELL;                                // V, névleges
  var UAC = 0.69, UMV = 20;                               // kV
  var ETR = 0.995, EPCS = 0.985, LB = 0.04;               // trafó, inverter, a cellák belső vesztesége a névleges teljesítménynél
  var SOC0 = 60, SOCMIN = 10, SOCMAX = 90;                // %, példa
  var TSET = 25, DTC = 8, COP = 3, PAUX0 = 0.05, TALARM = 45, TLO = 15, THI = 35;
  T.batteryPhysics = function (pct, mode) {
    pct = clamp(+pct, 0, 100);
    var chg = mode === "chg", k = pct / 100, pMv = PN * k, etaB = 1 - LB * k, pAc, pDc, pChem;
    if (chg) { pAc = pMv * ETR; pDc = pAc * EPCS; pChem = pDc * etaB; }
    else { pAc = pMv / ETR; pDc = pAc / EPCS; pChem = pDc / etaB; }
    var lossTr = Math.abs(pMv - pAc), lossPcs = Math.abs(pAc - pDc), lossBat = Math.abs(pDc - pChem);
    var iDc = pDc * 1e6 / UDC, iStr = iDc / NSTR;
    var tMin = null;
    if (pChem > 1e-9) tMin = (chg ? (SOCMAX - SOC0) : (SOC0 - SOCMIN)) / 100 * ETOT / pChem * 60;
    var rt = Math.pow(ETR * EPCS * etaB, 2);
    return {
      pct: pct, k: k, off: pct < 1, chg: chg, pMv: pMv, pAc: pAc, pDc: pDc, pChem: pChem, etaB: etaB,
      lossTr: lossTr, lossPcs: lossPcs, lossBat: lossBat, loss: lossTr + lossPcs + lossBat,
      iDc: iDc, iStr: iStr, cRate: iStr / AH, pCell: iStr * UCELL,
      iAcUnit: pAc / NPCS * 1e6 / (Math.sqrt(3) * UAC * 1e3), iMvUnit: pMv / NPCS * 1e6 / (Math.sqrt(3) * UMV * 1e3), iMv: pMv * 1e6 / (Math.sqrt(3) * UMV * 1e3),
      tMin: tMin, rt: rt, tCell: TSET + DTC * k * k, qBat: lossBat, pAux: PAUX0 + lossBat / COP
    };
  };

  // ---------------------------------------------------------------- a rajz (viewBox 1000 × 620; balról jobbra: konténer, egyenáramú kör, inverter, transzformátor, kapcsolóberendezés, hálózat)
  function batSvg() {
    var s = "", i, x;
    s += '<rect class="ground" x="-400" y="500" width="1800" height="400"/><path class="ln thin" d="M-400 500 H1400"/>';
    // cella → modul → rack
    s += '<g data-p="hier">' +
      '<rect class="w m" x="60" y="150" width="26" height="56" rx="3"/><rect class="w t" x="64" y="144" width="6" height="6"/><rect class="w t" x="76" y="144" width="6" height="6"/>' +
      '<text x="73" y="226" class="mu xs" text-anchor="middle">' + tr("cella", "cell") + '</text><text x="73" y="238" class="mu xs" text-anchor="middle">' + tr("3,2 V", "3.2 V") + '</text><text x="73" y="250" class="mu xs" text-anchor="middle">280 Ah</text>' +
      '<path class="ln thin" d="M96 178 H126 M121 174 L127 178 L121 182"/>' +
      '<rect class="w" x="134" y="130" width="96" height="96" rx="4"/>';
    for (i = 0; i < 6; i++) s += '<rect class="w t" x="' + (142 + i * 14) + '" y="142" width="10" height="72" rx="2"/>';
    s += '<text x="182" y="246" class="mu xs" text-anchor="middle">' + tr("modul", "module") + '</text><text x="182" y="258" class="mu xs" text-anchor="middle">' + tr("52 cella · 166 V", "52 cells · 166 V") + '</text>' +
      '<path class="ln thin" d="M240 178 H268 M263 174 L269 178 L263 182"/>' +
      '<rect class="w" x="274" y="100" width="80" height="150" rx="4"/>';
    for (i = 0; i < 8; i++) s += '<rect class="w t" x="282" y="' + (108 + i * 17.5) + '" width="64" height="13" rx="2"/>';
    s += '<text x="314" y="264" class="mu xs" text-anchor="middle">rack</text><text x="314" y="276" class="mu xs" text-anchor="middle">' + tr("8 modul · 1331 V", "8 modules · 1331 V") + '</text></g>';
    // konténer: rackek
    s += '<g data-p="cont"><rect class="w" x="40" y="330" width="290" height="170" rx="4"/>';
    for (i = 0; i < 5; i++) {
      x = 56 + i * 50;
      s += '<rect class="w t" x="' + x + '" y="350" width="40" height="130" rx="2"/><path class="ln thin" d="M' + (x + 5) + ' 372 h30 M' + (x + 5) + ' 392 h30 M' + (x + 5) + ' 412 h30 M' + (x + 5) + ' 432 h30 M' + (x + 5) + ' 452 h30"/>';
    }
    s += '<text x="185" y="516" class="mu xs" text-anchor="middle">' + tr("akkumulátorkonténer (a 22-ből egy, 5 rack)", "battery container (one of 22, 5 racks)") + '</text></g>';
    // BMS
    s += '<g data-p="bms"><path class="ln thin" style="stroke-dasharray:4 3" d="M76 346 H312 V352"/>';
    for (i = 0; i < 5; i++) { x = 56 + i * 50; s += '<rect class="w m" x="' + (x + 8) + '" y="352" width="24" height="9" rx="2"/><path class="ln thin" d="M' + (x + 20) + ' 346 V352"/>'; }
    s += '<rect class="w m" x="300" y="352" width="24" height="38" rx="3"/><text x="312" y="376" class="mu xs" text-anchor="middle">BMS</text>' +
      '<path class="ln thin" style="stroke-dasharray:4 3" d="M324 372 H350 V404 H392"/><text x="336" y="364" class="mu xs">' + tr("BMS-jel", "BMS signal") + '</text></g>';
    // hűtés és tűzvédelem
    s += '<g data-p="cool"><rect class="w t" x="96" y="302" width="184" height="28" rx="3"/><circle class="w t" cx="132" cy="316" r="8"/><path class="ln thin" d="M126 310 L138 322 M138 310 L126 322"/><circle class="w t" cx="244" cy="316" r="8"/><path class="ln thin" d="M238 310 L250 322 M250 310 L238 322"/>' +
      '<rect class="w t" x="290" y="314" width="24" height="16" rx="2"/><path class="ln thin" d="M294 320 h16 M294 325 h16"/><circle class="w t" cx="62" cy="322" r="5"/>' +
      '<text x="188" y="294" class="mu xs" text-anchor="middle">' + tr("hűtőegység (HVAC)", "cooling unit (HVAC)") + '</text><text x="302" y="306" class="mu xs" text-anchor="middle">' + tr("elszívó", "exhaust") + '</text><text x="62" y="308" class="mu xs" text-anchor="middle">' + tr("tűzjelző", "detector") + '</text>' +
      '<path class="air wat" d="M101 331 V488 M201 331 V488"/><path class="air hot" d="M151 488 V331 M251 488 V331"/><path class="air hot" d="M104 300 V288 M272 300 V288"/></g>';
    // egyenáramú kör
    s += '<g data-p="dc"><path class="elb dc" d="M330 440 H392"/><path class="el dc" d="M330 440 H392"/><rect class="w t" x="346" y="430" width="14" height="20" rx="2"/>' +
      '<text x="361" y="424" class="mu xs" text-anchor="middle">' + tr("egyenáram", "DC") + '</text><text x="353" y="466" class="mu xs" text-anchor="middle">' + tr("DC-védelem", "DC protection") + '</text></g>';
    // inverter
    s += '<g data-p="pcs"><rect class="w" x="392" y="380" width="84" height="120" rx="4"/><text x="434" y="396" class="k" text-anchor="middle">PCS</text><text x="434" y="408" class="mu xs" text-anchor="middle">4 × 5 MW</text>' +
      '<rect class="w t" x="404" y="418" width="60" height="50" rx="2"/><path class="ln" d="M404 468 L464 418"/><text x="418" y="436" class="mu xs">DC</text><text x="438" y="462" class="mu xs">AC</text>' +
      '<path class="ln thin" d="M410 484 H458 M452 480 L458 484 L452 488 M416 480 L410 484 L416 488"/></g>';
    // váltakozó áramú kábel az inverter és a transzformátor között
    s += '<g data-p="ac"><path class="elb" d="M476 452 H528"/><path class="el" d="M476 452 H528"/><text x="502" y="444" class="mu xs" text-anchor="middle">' + tr("0,69 kV", "0.69 kV") + '</text></g>';
    // transzformátor
    s += '<g data-p="trafo"><rect class="w t" x="522" y="490" width="104" height="10" rx="2"/><rect class="w" x="528" y="416" width="84" height="74" rx="6"/><rect class="w t" x="570" y="390" width="12" height="26" rx="2"/><path class="ln thin" d="M570 398 h12 M570 406 h12"/>' +
      '<rect class="w t" x="612" y="424" width="14" height="58" rx="2"/><path class="ln thin" d="M612 436 h14 M612 448 h14 M612 460 h14"/>' +
      '<text x="570" y="460" class="mu xs" text-anchor="middle">' + tr("0,69 / 20 kV", "0.69 / 20 kV") + '</text><text x="574" y="516" class="mu xs" text-anchor="middle">' + tr("transzformátor", "transformer") + '</text></g>';
    // 20 kV-os kapcsolóberendezés és a hálózat felé vezető kábel
    s += '<g data-p="rmu"><path class="elb" d="M576 390 V366 H685 V396"/><path class="el" d="M576 390 V366 H685 V396"/><rect class="w" x="650" y="396" width="70" height="104" rx="3"/>';
    for (i = 0; i < 3; i++) s += '<rect class="w t" x="' + (656 + i * 21) + '" y="410" width="18" height="80" rx="2"/><circle class="ln" cx="' + (665 + i * 21) + '" cy="424" r="4"/>';
    s += '<path class="elb" d="M702 500 V532 H1000"/><path class="el" d="M702 500 V532 H1000"/>' +
      '<text x="640" y="358" class="mu xs" text-anchor="middle">' + tr("20 kV-os kapcsolóberendezés", "20 kV switchgear") + '</text><text x="970" y="520" class="mu xs" text-anchor="end">' + tr("20 kV-os kábel a hálózat felé", "20 kV cable to the grid") + '</text></g>';
    // vezérlőépület, EMS
    s += '<g data-p="ems"><rect class="w" x="770" y="370" width="130" height="130" rx="3"/><rect class="w t" x="790" y="392" width="70" height="44" rx="2"/><path class="ln thin" d="M796 428 L810 416 L824 422 L840 402 L854 410"/>' +
      '<rect class="w t" x="866" y="440" width="22" height="60" rx="2"/><path class="ln" d="M835 370 V338"/><path class="ln thin" d="M822 346 Q835 334 848 346 M814 338 Q835 316 856 338"/>' +
      '<text x="835" y="462" class="k" text-anchor="middle">EMS</text><text x="822" y="478" class="mu xs" text-anchor="middle">' + tr("vezérlőépület", "control building") + '</text>' +
      '<path class="ln thin" style="stroke-dasharray:4 3" d="M770 384 H744 V340 H434 V380"/><text x="590" y="334" class="mu xs" text-anchor="middle">' + tr("teljesítmény-előírás", "power setpoint") + '</text>' +
      '<path class="ln thin" style="stroke-dasharray:4 3" d="M940 276 Q900 300 852 320"/><text x="970" y="270" class="mu xs" text-anchor="end">' + tr("rendszerirányító, piaci jelek", "system operator, market signals") + '</text></g>';
    s += '<g data-p="dim"><text x="500" y="614" text-anchor="middle" class="mu xs">' + tr("A rajz nem méretarányos; a 22 konténerből egy, a négy inverterből egy közös egység látszik, a három fázist egy vezető jelöli.", "Not to scale; one of the 22 containers and one combined unit for the four inverters are shown, the three phases as a single conductor.") + '</text></g>';
    return s;
  }

  // az aspektus minden kameránál 880 : 546 (≈ 1,612)
  var CAM = {
    all: [40, 30, 960, 595], cell: [30, 60, 480, 298], dc: [220, 300, 418, 259], bms: [30, 290, 520, 322],
    pcs: [330, 330, 300, 186], trafo: [480, 330, 320, 198], therm: [30, 284, 520, 322], ems: [540, 250, 460, 285]
  };

  // ---------------------------------------------------------------- a lépések, magyarul és angolul
  function steps(st) {
    var p = T.batteryPhysics(st.v, st.variant), off = p.off, chg = p.chg, pct = nf(p.pct, 0);
    var mw = function (x, d) { return nf(x, d === undefined ? 1 : d) + " MW"; };
    var idle = tr("A tároló készenlétben áll: nem tölt és nem süt ki, a cellákon nem folyik áram. A BMS és a hűtés alapterhelése (kb. " + nf(PAUX0, 2) + " MW) ilyenkor is működik.", "The storage unit stands by: it neither charges nor discharges, and no current flows in the cells. The base load of the BMS and the cooling (about " + nf(PAUX0, 2) + " MW) keeps running.");
    var mins = function (m) { return m >= 120 ? tr(nf(m / 60, 1) + " óra", nf(m / 60, 1) + " h") : tr(nf(m, 0) + " perc", nf(m, 0) + " min"); };
    var dirHu = chg ? "vesz fel a hálózatból" : "ad a hálózatnak", dirEn = chg ? "takes from the grid" : "feeds into the grid";
    return [
      { id: "cycle", cam: "all", on: ["dim", "hier", "cont", "bms", "cool", "dc", "pcs", "ac", "trafo", "rmu", "ems"],
        title: tr("Az akkumulátor a villamos energiát vegyi energiaként tárolja", "The battery stores electricity as chemical energy"), kick: tr("Akkumulátoros tároló", "Battery storage"),
        text: tr("<p>Az akkumulátoros tároló <b>nem termel</b> villamos energiát: ha a villamosenergia-rendszerben többlet van, <b>tölt</b> (energiát vesz fel), ha hiány van, <b>kisüt</b> (energiát ad vissza). Így a termelés és a fogyasztás különbségét másodpercek és órák között is ellensúlyozza.</p><p>Az energia útja: <b>cellák</b> (egyenáram) → <b>kétirányú inverter</b> (egyenáram ↔ váltakozó áram) → <b>transzformátor</b> (0,69 → 20 kV) → <b>hálózat</b>. A felül lévő váltó az irányt, a csúszka a teljesítményt állítja.</p>",
          "<p>A battery storage unit <b>does not generate</b> electricity: when the power system has a surplus it <b>charges</b> (takes energy in), when there is a shortage it <b>discharges</b> (gives energy back). It balances the difference between generation and consumption on timescales from seconds to hours.</p><p>The energy path: <b>cells</b> (direct current) → <b>bidirectional inverter</b> (DC ↔ AC) → <b>transformer</b> (0.69 → 20 kV) → <b>grid</b>. The switch at the top sets the direction, the slider the power.</p>"),
        calc: off ? idle : tr("Most <b>" + mw(p.pMv) + "</b>-ot " + dirHu + " (a névleges " + PN + " MW <b>" + pct + " %</b>-a). A cellákban ehhez <b>" + mw(p.pChem) + "</b> teljesítmény " + (chg ? "tárolódik" : "szabadul fel") + "; a láncon <b>" + mw(p.loss, 2) + "</b> veszteség keletkezik.<small>Veszteség = cella + inverter + transzformátor. A teljesítmény a 20 kV-os csatlakozási ponton értendő. Példagép, szemléltető.</small>",
          "It now " + dirEn + " <b>" + mw(p.pMv) + "</b> (<b>" + pct + " %</b> of the rated " + PN + " MW). In the cells that means <b>" + mw(p.pChem) + "</b> " + (chg ? "being stored" : "being released") + "; the chain loses <b>" + mw(p.loss, 2) + "</b>.<small>Loss = cells + inverter + transformer. Power is understood at the 20 kV connection point. Illustrative example machine.</small>") },
      { id: "cell", cam: "cell", on: ["hier", "cont"],
        title: tr("A cellától a rackig", "From cell to rack"), kick: tr("Cella, modul, rack", "Cell, module, rack"),
        text: tr("<p>Az energiát a <b>cellák</b> tárolják: töltéskor a lítiumionok az egyik elektródából a másikba vándorolnak, kisütéskor vissza. A példában választott lítium-vas-foszfát (LFP) cella névleges feszültsége kb. 3,2 V, ezért több száz cellát kapcsolnak <b>sorba</b>, hogy a feszültség az inverter üzemi tartományába essen.</p><p>A cellák <b>modulokba</b>, a modulok <b>rackekbe</b>, a rackek <b>konténerekbe</b> kerülnek: itt 52 cella egy modul, 8 modul egy rack (416 cella sorosan), 5 rack egy konténer.</p>",
          "<p>The energy is stored in the <b>cells</b>: when charging, lithium ions move from one electrode to the other, and back when discharging. The lithium iron phosphate (LFP) cell chosen for the example has a nominal voltage of about 3.2 V, so several hundred cells are connected <b>in series</b> to bring the voltage into the operating range of the inverter.</p><p>Cells go into <b>modules</b>, modules into <b>racks</b>, racks into <b>containers</b>: here 52 cells make a module, 8 modules a rack (416 cells in series), 5 racks a container.</p>"),
        calc: off ? idle + tr("<small>Egy cella: 3,2 V · 280 Ah = " + nf(ECELL, 3) + " kWh; egy rack: " + NCELL + " cella, " + nf(UDC, 0) + " V, " + nf(ESTR, 0) + " kWh; a tároló " + NSTR + " rackből áll, ez " + nf(ETOT, 1) + " MWh.</small>", "<small>One cell: 3.2 V · 280 Ah = " + nf(ECELL, 3) + " kWh; one rack: " + NCELL + " cells, " + nf(UDC, 0) + " V, " + nf(ESTR, 0) + " kWh; the plant has " + NSTR + " racks, which is " + nf(ETOT, 1) + " MWh.</small>")
          : tr("Egy rack árama most <b>" + nf(p.iStr, 0) + " A</b>, ami a 280 Ah-s cellára vetítve <b>" + nf(p.cRate, 2) + " C</b>; egy cella kb. <b>" + nf(p.pCell, 0) + " W</b>-ot " + (chg ? "vesz fel" : "ad le") + ".<small>Cella: 3,2 V · 280 Ah = " + nf(ECELL, 3) + " kWh; rack: " + NCELL + " cella, " + nf(UDC, 0) + " V, " + nf(ESTR, 0) + " kWh; " + NSTR + " rack = " + nf(ETOT, 1) + " MWh. Szemléltető LFP-példa.</small>",
            "The current of one rack is now <b>" + nf(p.iStr, 0) + " A</b>, which is <b>" + nf(p.cRate, 2) + " C</b> for a 280 Ah cell; one cell " + (chg ? "takes in" : "delivers") + " about <b>" + nf(p.pCell, 0) + " W</b>.<small>Cell: 3.2 V · 280 Ah = " + nf(ECELL, 3) + " kWh; rack: " + NCELL + " cells, " + nf(UDC, 0) + " V, " + nf(ESTR, 0) + " kWh; " + NSTR + " racks = " + nf(ETOT, 1) + " MWh. Illustrative LFP example.</small>") },
      { id: "dc", cam: "dc", on: ["cont", "dc", "pcs"],
        title: tr("Az egyenáramú kör köti össze a rackeket az inverterrel", "The DC circuit connects the racks to the inverter"), kick: tr("Egyenáramú kör", "DC circuit"),
        text: tr("<p>A rackek az <b>egyenáramú gyűjtősínre</b> csatlakoznak. Minden rackhez <b>olvadóbiztosító</b> és <b>kontaktor</b> tartozik: zárlat vagy hiba esetén ezek leválasztják az érintett racket.</p><p>Az egyenáramnak nincs nullátmenete, ezért az egyenáramú ív oltása nehéz; ezért kell gyors, egyenáramra méretezett védelem. Az egyenfeszültség a töltöttséggel és az árammal változik; itt a névleges értékkel számolunk.</p>",
          "<p>The racks connect to the <b>DC busbar</b>. Every rack has a <b>fuse</b> and a <b>contactor</b>: in a short circuit or fault they isolate the rack concerned.</p><p>Direct current has no zero crossing, so a DC arc is hard to extinguish; that is why fast protection rated for DC is needed. The DC voltage varies with the state of charge and the current; here the nominal value is used.</p>"),
        calc: off ? idle : tr("Az egyenáramú oldalon most <b>" + mw(p.pDc) + "</b> megy " + (chg ? "a cellák felé" : "az inverter felé") + ": ez a gyűjtősínen <b>" + nf(p.iDc / 1000, 1) + " kA</b>, rackenként <b>" + nf(p.iStr, 0) + " A</b>.<small>I = P_DC / U; U = " + nf(UDC, 0) + " V (névleges). A cellák kivezetésénél a belső veszteség miatt a cellák teljesítménye " + mw(p.pChem) + ".</small>",
          "<b>" + mw(p.pDc) + "</b> now flows on the DC side " + (chg ? "towards the cells" : "towards the inverter") + ": that is <b>" + nf(p.iDc / 1000, 1) + " kA</b> on the busbar, <b>" + nf(p.iStr, 0) + " A</b> per rack.<small>I = P_DC / U; U = " + nf(UDC, 0) + " V (nominal). Because of internal loss the power inside the cells is " + mw(p.pChem) + ".</small>") },
      { id: "bms", cam: "bms", on: ["cont", "bms", "pcs"], inset: "soc",
        title: tr("A BMS őrzi a cellákat", "The BMS protects the cells"), kick: tr("Akkumulátor-felügyelet (BMS)", "Battery management (BMS)"),
        text: tr("<p>Az <b>akkumulátor-felügyeleti rendszer (BMS)</b> minden cella <b>feszültségét</b> és a modulok <b>hőmérsékletét</b> méri, számolja a <b>töltöttségi szintet</b> (SoC), és a cellákat <b>kiegyenlíti</b>, hogy ne távolodjanak el egymástól.</p><p>A BMS határértékeket ad az inverternek (legnagyobb töltő- és kisütőáram), szélsőséges esetben pedig <b>leválasztja</b> a racket. A cellákat nem szabad túltölteni vagy mélyen kisütni, ezért a névleges kapacitásnak csak egy sávját használják.</p>",
          "<p>The <b>battery management system (BMS)</b> measures the <b>voltage</b> of every cell and the <b>temperature</b> of the modules, calculates the <b>state of charge</b> (SoC), and <b>balances</b> the cells so that they do not drift apart.</p><p>The BMS gives limits to the inverter (maximum charge and discharge current) and, in an extreme case, <b>disconnects</b> the rack. Cells must not be overcharged or deeply discharged, so only a band of the nominal capacity is used.</p>"),
        calc: off ? tr("A tároló készenlétben áll: a BMS ilyenkor is méri a cellák feszültségét és hőmérsékletét, de áram nem folyik. A töltöttség példa szerint <b>" + SOC0 + " %</b>.<small>A használt sáv " + SOCMIN + " és " + SOCMAX + " % között a példa feltevése.</small>",
            "The storage unit stands by: the BMS keeps measuring cell voltage and temperature, but no current flows. The state of charge is <b>" + SOC0 + " %</b> in the example.<small>The used band of " + SOCMIN + " to " + SOCMAX + " % is an assumption of the example.</small>")
          : tr("A töltöttség a példában <b>" + SOC0 + " %</b>; ezen a teljesítményen még kb. <b>" + mins(p.tMin) + "</b> " + (chg ? "tölthető a " + SOCMAX + " %-os felső határig" : "süthető ki a " + SOCMIN + " %-os alsó határig") + ".<small>t = ΔSoC · E / P_cella; E = " + nf(ETOT, 1) + " MWh; a " + SOCMIN + "–" + SOCMAX + " %-os sáv és a " + SOC0 + " % kiinduló érték példa.</small>",
            "The state of charge is <b>" + SOC0 + " %</b> in the example; at this power it can be " + (chg ? "charged for about" : "discharged for about") + " <b>" + mins(p.tMin) + "</b> " + (chg ? "until the " + SOCMAX + " % upper limit" : "until the " + SOCMIN + " % lower limit") + ".<small>t = ΔSoC · E / P_cells; E = " + nf(ETOT, 1) + " MWh; the " + SOCMIN + "–" + SOCMAX + " % band and the " + SOC0 + " % starting value are examples.</small>") },
      { id: "pcs", cam: "pcs", on: ["dc", "pcs", "ac"],
        title: tr("A kétirányú inverter vált egyen- és váltakozó áram között", "The bidirectional inverter converts between DC and AC"), kick: tr("Kétirányú inverter (PCS)", "Bidirectional inverter (PCS)"),
        text: tr("<p>A <b>PCS</b> (power conversion system) <b>töltéskor egyenirányít</b>: a hálózat váltakozó feszültségéből egyenfeszültséget állít elő a celláknak. <b>Kisütéskor invertál</b>: a cellák egyenfeszültségéből a hálózat frekvenciájú váltakozó feszültséget állít elő.</p><p>A PCS teljesítményelektronikai kapcsolókkal (IGBT-kkel) dolgozik, és jellemzően a másodperc törtrésze alatt tud irányt váltani és teljesítményt szabályozni; az előírást az EMS adja. Közben meddő teljesítményt is tud szolgáltatni a feszültség támogatására.</p>",
          "<p>The <b>PCS</b> (power conversion system) <b>rectifies when charging</b>: from the AC voltage of the grid it produces a DC voltage for the cells. <b>When discharging it inverts</b>: from the DC voltage of the cells it produces AC voltage at the grid frequency.</p><p>The PCS works with power-electronic switches (IGBTs) and can typically reverse direction and change power within a fraction of a second; the setpoint comes from the EMS. It can also supply reactive power to support the voltage.</p>"),
        calc: off ? tr("A PCS készenlétben áll: nem alakít át teljesítményt, de a hálózathoz csatlakozva készen áll az azonnali irányváltásra.<small>Négy egység, egyenként 5 MW; η_PCS = " + nf(100 * EPCS, 1) + " % (példa).</small>",
            "The PCS stands by: it converts no power but stays connected to the grid, ready to reverse direction at once.<small>Four units of 5 MW each; η_PCS = " + nf(100 * EPCS, 1) + " % (example).</small>")
          : tr("A PCS <b>" + mw(chg ? p.pAc : p.pDc) + "</b> " + (chg ? "váltakozó" : "egyenáramú") + " teljesítményből <b>" + mw(chg ? p.pDc : p.pAc) + "</b> " + (chg ? "egyenáramú" : "váltakozó") + " teljesítményt állít elő (" + nf(UAC * 1000, 0) + " V): a veszteség <b>" + mw(p.lossPcs, 2) + "</b>. Egy 5 MW-os egység váltakozó áramú árama <b>" + nf(p.iAcUnit / 1000, 1) + " kA</b>.<small>η_PCS = " + nf(100 * EPCS, 1) + " % (példa); I = P / (√3 · U); négy egység, egyenként 5 MW.</small>",
            "From <b>" + mw(chg ? p.pAc : p.pDc) + "</b> of " + (chg ? "AC" : "DC") + " power the PCS produces <b>" + mw(chg ? p.pDc : p.pAc) + "</b> of " + (chg ? "DC" : "AC") + " power (" + nf(UAC * 1000, 0) + " V): the loss is <b>" + mw(p.lossPcs, 2) + "</b>. The AC current of one 5 MW unit is <b>" + nf(p.iAcUnit / 1000, 1) + " kA</b>.<small>η_PCS = " + nf(100 * EPCS, 1) + " % (example); I = P / (√3 · U); four units of 5 MW each.</small>") },
      { id: "trafo", cam: "trafo", on: ["ac", "trafo", "rmu"],
        title: tr("A transzformátor 0,69 kV-ról 20 kV-ra emel", "The transformer steps 0.69 kV up to 20 kV"), kick: tr("Transzformátor és kapcsolóberendezés", "Transformer and switchgear"),
        text: tr("<p>Az inverter kimeneti feszültsége kicsi (itt 0,69 kV), ezért a tároló <b>transzformátora</b> a 20 kV-os középfeszültségre emeli. A feszültség kb. 29-szeresére nő, az áram a 29-ed részére csökken, így a hálózatra kisebb áram és kisebb veszteség jut.</p><p>A <b>20 kV-os kapcsolóberendezés</b> védi a tárolót, és szükség esetén leválasztja a hálózatról; a csatlakozás feltételeit a hálózat üzemeltetője írja elő.</p>",
          "<p>The output voltage of the inverter is low (here 0.69 kV), so the storage unit's <b>transformer</b> raises it to the 20 kV medium voltage. The voltage rises about 29-fold and the current falls to a 29th, so a smaller current and smaller losses reach the grid.</p><p>The <b>20 kV switchgear</b> protects the storage unit and isolates it from the grid when necessary; the conditions of the connection are set by the network operator.</p>"),
        calc: off ? idle : tr("Egy 5 MW-os egységnél a kisfeszültségű oldalon <b>" + nf(p.iAcUnit / 1000, 1) + " kA</b>, a 20 kV-on csak <b>" + nf(p.iMvUnit, 0) + " A</b> folyik (az arány " + nf(UMV / UAC, 0) + "); a négy egység együtt <b>" + nf(p.iMv, 0) + " A</b>-t visz a 20 kV-os kábelen. A transzformátorok vesztesége <b>" + mw(p.lossTr, 2) + "</b>.<small>I = P / (√3 · U); η_trafó = " + nf(100 * ETR, 1) + " % (példa).</small>",
          "At a 5 MW unit <b>" + nf(p.iAcUnit / 1000, 1) + " kA</b> flows on the low-voltage side and only <b>" + nf(p.iMvUnit, 0) + " A</b> at 20 kV (ratio " + nf(UMV / UAC, 0) + "); the four units together carry <b>" + nf(p.iMv, 0) + " A</b> on the 20 kV cable. The transformer loss is <b>" + mw(p.lossTr, 2) + "</b>.<small>I = P / (√3 · U); η_transformer = " + nf(100 * ETR, 1) + " % (example).</small>") },
      { id: "therm", cam: "therm", on: ["cont", "cool"], inset: "temp",
        title: tr("A veszteség hővé válik, a hűtés viszi el", "Losses turn into heat, cooling carries it away"), kick: tr("Hűtés és tűzvédelem", "Cooling and fire protection"),
        text: tr("<p>A cellák belső ellenállásán a töltő- és kisütőáram <b>hőt</b> termel (a veszteség az áram négyzetével nő). A cellák csak szűk hőmérséklet-tartományban élnek hosszan és biztonságosan, ezért a <b>hűtőegység</b> (HVAC) szabályozott hőmérsékleten tartja a konténert, és a levegő a rackek között kering.</p><p>A <b>tűzvédelem</b> érzékelőkből (füst, gáz, hő), oltórendszerből és <b>elszívásból</b> áll: ha egy cella meghibásodik, a hő- és gázfejlődést korán jelezni kell, a gázokat pedig el kell vezetni.</p>",
          "<p>The charge and discharge current produces <b>heat</b> in the internal resistance of the cells (the loss grows with the square of the current). Cells live long and safely only in a narrow temperature range, so the <b>cooling unit</b> (HVAC) keeps the container at a controlled temperature, and the air circulates between the racks.</p><p><b>Fire protection</b> consists of detectors (smoke, gas, heat), an extinguishing system and <b>exhaust ventilation</b>: if a cell fails, heat and gas generation must be detected early and the gases must be carried away.</p>"),
        calc: off ? tr("A tároló készenlétben áll: a cellákban nincs veszteségi hő, a cellák hőmérséklete a beállított <b>" + TSET + " °C</b>-hoz közeli. A hűtés csak az alapterhelést viszi (kb. " + nf(PAUX0, 2) + " MW).<small>A hűtés beállított értéke és a példa-hőmérsékletek feltevések.</small>",
            "The storage unit stands by: there is no loss heat in the cells, and their temperature is close to the setpoint of <b>" + TSET + " °C</b>. The cooling only carries its base load (about " + nf(PAUX0, 2) + " MW).<small>The cooling setpoint and the example temperatures are assumptions.</small>")
          : tr("A cellákban most kb. <b>" + mw(p.qBat, 2) + "</b> hő keletkezik; a cellamag hőmérséklete kb. <b>" + nf(p.tCell, 0) + " °C</b>. A segédüzem (hűtés, BMS) kb. <b>" + mw(p.pAux, 2) + "</b> villamos teljesítményt vesz fel.<small>Q = P_DC · (1/η_cella − 1); T_cella = " + TSET + " °C + " + DTC + " K · terhelés² (példa-feltevés); hűtési tényező " + COP + ". A javasolt sáv (" + TLO + "–" + THI + " °C) és a riasztási szint (" + TALARM + " °C) példa.</small>",
            "The cells now produce about <b>" + mw(p.qBat, 2) + "</b> of heat; the cell core temperature is about <b>" + nf(p.tCell, 0) + " °C</b>. The auxiliaries (cooling, BMS) draw about <b>" + mw(p.pAux, 2) + "</b> of electric power.<small>Q = P_DC · (1/η_cell − 1); T_cell = " + TSET + " °C + " + DTC + " K · loading² (example assumption); coefficient of performance " + COP + ". The recommended band (" + TLO + "–" + THI + " °C) and the alarm level (" + TALARM + " °C) are examples.</small>") },
      { id: "ems", cam: "ems", on: ["pcs", "rmu", "ems"],
        title: tr("Az EMS dönti el, mikor töltsön és mikor süssön ki", "The EMS decides when to charge and when to discharge"), kick: tr("EMS és hálózat", "EMS and grid"),
        text: tr("<p>Az <b>energiamenedzsment-rendszer (EMS)</b> a piaci jelek, a rendszerirányító utasításai és a mért adatok alapján adja ki a <b>teljesítmény-előírást</b> az inverternek. Jellemzően akkor tölt, amikor a villamos energia olcsó vagy bőséges, és akkor süt ki, amikor drága vagy hiány van; a hálózati frekvencia 50 Hz-től való eltérésére is gyorsan reagálhat.</p><p>A tároló a hálózatból felvett villamos energiának csak egy részét adja vissza: a különbség a veszteség (hő).</p>",
          "<p>The <b>energy management system (EMS)</b> issues the <b>power setpoint</b> to the inverter from market signals, instructions of the system operator and measured data. It typically charges when electricity is cheap or plentiful and discharges when it is expensive or scarce; it can also react quickly to a deviation of the grid frequency from 50 Hz.</p><p>The storage unit gives back only a part of the electricity it took from the grid: the difference is the loss (heat).</p>"),
        calc: off ? idle : tr("Egy órányi üzem ezen a teljesítményen: a hálózattal <b>" + nf(p.pMv, 1) + " MWh</b>, a cellákkal <b>" + nf(p.pChem, 1) + " MWh</b> energiát cserél; a különbség a veszteség (<b>" + nf(p.loss, 2) + " MWh</b>). A körfolyamat hatásfoka (töltés + kisütés) ezen a teljesítményen kb. <b>" + nf(100 * p.rt, 1) + " %</b>.<small>η = (η_cella · η_inverter · η_trafó)²; a segédüzem nélkül. Példagép, szemléltető; a valós érték gyártótól és üzemtől függ.</small>",
          "One hour of operation at this power: it exchanges <b>" + nf(p.pMv, 1) + " MWh</b> with the grid and <b>" + nf(p.pChem, 1) + " MWh</b> with the cells; the difference is the loss (<b>" + nf(p.loss, 2) + " MWh</b>). The round-trip efficiency (charge + discharge) at this power is about <b>" + nf(100 * p.rt, 1) + " %</b>.<small>η = (η_cell · η_inverter · η_transformer)²; without auxiliaries. Illustrative example machine; real values depend on the manufacturer and operation.</small>") }
    ];
  }

  // ---------------------------------------------------------------- beszúrt ábrák
  function socInset(st) {
    var p = T.batteryPhysics(st.v, st.variant), x0 = 12, x1 = 238, s = "";
    var X = function (v) { return x0 + (x1 - x0) * v / 100; };
    s += '<rect x="' + x0 + '" y="26" width="' + (x1 - x0) + '" height="14" rx="3" fill="#2a3d45"/>' +
      '<rect x="' + X(SOCMIN) + '" y="26" width="' + (X(SOCMAX) - X(SOCMIN)).toFixed(1) + '" height="14" fill="#1d4d63" opacity=".8"/>' +
      '<rect x="' + x0 + '" y="26" width="' + (X(SOC0) - x0).toFixed(1) + '" height="14" rx="3" fill="#7fd6a5" opacity=".9"/>' +
      '<path d="M' + X(SOCMIN) + " 22 V44 M" + X(SOCMAX) + ' 22 V44" stroke="#ffd166" stroke-width="1.5" stroke-dasharray="3 2"/>' +
      '<text x="' + X(SOCMIN) + '" y="56" text-anchor="middle" fill="#a3b6b1" font-size="9" font-family="inherit">' + SOCMIN + " %</text>" +
      '<text x="' + X(SOCMAX) + '" y="56" text-anchor="middle" fill="#a3b6b1" font-size="9" font-family="inherit">' + SOCMAX + " %</text>" +
      '<text x="' + X(SOC0) + '" y="16" text-anchor="middle" fill="#7fd6a5" font-size="10" font-weight="600" font-family="inherit">SoC ' + SOC0 + " %</text>" +
      '<text x="' + x0 + '" y="74" fill="#e9f1ee" font-size="10" font-family="inherit">' + tr("használt sáv: ", "used band: ") + SOCMIN + "–" + SOCMAX + " %" + tr(" (példa)", " (example)") + "</text>";
    return "<h4>" + tr("Töltöttségi szint (SoC), példa", "State of charge (SoC), example") + '</h4><svg viewBox="0 0 250 80">' + s + "</svg>";
  }
  function tempInset(st) {
    var p = T.batteryPhysics(st.v, st.variant), x0 = 12, x1 = 238, tmin = 0, tmax = 60, s = "";
    var X = function (t) { return x0 + (x1 - x0) * (t - tmin) / (tmax - tmin); };
    s += '<rect x="' + x0 + '" y="26" width="' + (x1 - x0) + '" height="14" rx="3" fill="#2a3d45"/>' +
      '<rect x="' + X(TLO) + '" y="26" width="' + (X(THI) - X(TLO)).toFixed(1) + '" height="14" fill="#1d4d63" opacity=".8"/>' +
      '<path d="M' + X(p.tCell) + ' 22 V44" stroke="' + (p.tCell >= TALARM ? "#ff9f6b" : "#ffd166") + '" stroke-width="3"/>' +
      '<path d="M' + X(TALARM) + ' 20 V46" stroke="#ff9f6b" stroke-width="1.5" stroke-dasharray="3 2"/>' +
      '<text x="' + (X(TALARM) + 4) + '" y="14" text-anchor="end" fill="#ff9f6b" font-size="9" font-family="inherit">' + tr("riasztási szint (példa): ", "alarm level (example): ") + TALARM + " °C</text>" +
      '<text x="' + ((X(TLO) + X(THI)) / 2) + '" y="56" text-anchor="middle" fill="#a3b6b1" font-size="9" font-family="inherit">' + tr("javasolt sáv ", "recommended band ") + TLO + "–" + THI + " °C</text>" +
      '<text x="' + Math.min(X(p.tCell), 214) + '" y="74" text-anchor="middle" fill="#e9f1ee" font-size="10" font-weight="600" font-family="inherit">' + tr("cellamag: ", "cell core: ") + nf(p.tCell, 0) + " °C</text>";
    return "<h4>" + tr("A cellák hőmérséklete a terheléssel", "Cell temperature with loading") + '</h4><svg viewBox="0 0 250 82">' + s + "</svg>";
  }

  // a teljesítmény hajtja az animációk sebességét; az irány a töltés / kisütés; terhelés nélkül az áramlás áll
  function apply(st, c) {
    var p = T.batteryPhysics(st.v, st.variant), svg = c.svg, q = clamp(st.v / 100, 0, 1);
    svg.style.setProperty("--ad", (p.off ? 0 : 3.6 - 1.8 * q).toFixed(2) + "s");
    svg.querySelectorAll(".air, .el").forEach(function (e) { e.style.animationPlayState = p.off || st.paused ? "paused" : ""; });
    svg.querySelectorAll(".el").forEach(function (e) { e.style.animationDirection = p.chg ? "reverse" : ""; e.style.opacity = p.off ? "0.15" : ""; });
  }

  T.register("battery", {
    camBase: 880, cam: CAM, svg: batSvg, steps: steps, apply: apply,
    variants: [{ id: "dis", hu: "Kisütés", en: "Discharging" }, { id: "chg", hu: "Töltés", en: "Charging" }],
    variantsLabel: { hu: "Üzemmód", en: "Mode" },
    param: { min: 0, max: 100, step: 10, def: 60, hu: "Teljesítmény (a névleges %-a)", en: "Power (% of rating)", fmt: function (v) { return nf(v, 0) + " %"; } },
    insets: [{ id: "soc", pos: "r", w: 250, dyn: true, html: socInset }, { id: "temp", pos: "r", w: 250, dyn: true, html: tempInset }],
    aria: function () { return tr("Akkumulátoros energiatároló animált rajza, lépésenként nagyítva", "Animated drawing of a battery energy storage plant, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép: " + PN + " MW / " + nf(ETOT, 0) + " MWh-s, lítium-vas-foszfát (LFP) akkumulátoros tároló, 22 konténer (" + NSTR + " rack), 4 × 5 MW-os inverter, 0,69 / 20 kV; nem egy konkrét tároló adata.", "Illustrative example machine: " + PN + " MW / " + nf(ETOT, 0) + " MWh lithium iron phosphate (LFP) battery storage plant, 22 containers (" + NSTR + " racks), 4 × 5 MW inverters, 0.69 / 20 kV; not data of a specific plant."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

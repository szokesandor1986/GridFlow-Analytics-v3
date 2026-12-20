/* GridFlow – vezetett jelenet: naperőmű (földre telepített, inverteres erőmű), a GFTour nyilvántartásába regisztrálva.
   Guided scene: ground-mounted photovoltaic plant with inverters, registered in the GFTour scene registry. HU/EN.
   A számolás tiszta függvény (GFTour.solarPhysics); a rajz és az értékek szemléltetők, nem egy konkrét erőmű adatai. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika (példagép: 5 MWp, 550 Wp-os modulok, 28 modulos stringek, 98 %-os inverter, 0,69 / 20 kV)
  // Ugyanaz a modell, mint a részletes sémában: P_DC = P_n · (G/1000) · (1 − 0,0035 · (T − 25)) · 0,96, P_AC = 0,98 · P_DC.
  // A modulhőmérséklet: T = T_környezet + G · (NOCT − 20) / 800, itt T_környezet = 25 °C (feltevés), NOCT = 45 °C.
  var PN = 5, WP = 550, NMOD = 28, VMPP = 41.5, NCELL = 72, TAMB = 25, NOCT = 45, KT = 0.0035, LOSS = 0.96, ETAI = 0.98, GMIN = 20, GMAX = 1100, UAC = 690, UMV = 20000, ULIM = 1500;
  function unitCurve(Gi, Tm) {                                                         // egységértékű I–U görbe (ugyanaz az alak, mint a részletes sémában)
    var g = Math.max(0, +Gi), n = 48, i, pw = [], best = { v: 0, i: 0, p: 0 };
    var voc = Math.max(0.3, 1 + 0.055 * Math.log(g / 1000) - 0.0027 * (Tm - 25)), isc = g / 1000 * (1 + 0.0005 * (Tm - 25)), k = 0.07, den = 1 - Math.exp(-1 / k);
    for (i = 0; i <= n; i++) {
      var v = voc * i / n, c = isc * (1 - Math.exp((v - voc) / (k * voc))) / den, pp = v * c;
      pw.push([v, pp]);
      if (pp > best.p) best = { v: v, i: c, p: pp };
    }
    return { pw: pw, mpp: best, voc: voc, isc: isc };
  }
  var C0 = unitCurve(1000, 25), SV = NMOD * VMPP / C0.mpp.v;                           // SV: V / egységfeszültség (a STC-beli csúcspont = 28 · 41,5 V)
  T.solarPhysics = function (G) {
    G = clamp(+G, 0, GMAX);
    var tm = TAMB + G * (NOCT - 20) / 800, off = G < GMIN, tf = Math.max(0, 1 - KT * (tm - 25)), rel = G / 1000 * tf;
    var dcM = off ? 0 : PN * rel, dc = dcM * LOSS, ac = dc * ETAI;
    var cv = off ? null : unitCurve(G, tm), pStr = off ? 0 : NMOD * WP * rel;          // W
    var uMpp = off ? 0 : cv.mpp.v * SV, iMpp = uMpp > 0 ? pStr / uMpp : 0, iScale = off ? 0 : iMpp / cv.mpp.i;
    var pu = off ? [] : cv.pw.map(function (q) { return [q[0] * SV, q[1] / cv.mpp.p * pStr / 1000]; }), pu0 = C0.pw.map(function (q) { return [q[0] * SV, q[1] / C0.mpp.p * NMOD * WP / 1000]; });
    return {
      G: G, tm: tm, off: off, tf: tf, rel: rel, tempPct: -100 * KT * (tm - 25),
      dcM: dcM, dc: dc, ac: ac, lossSys: dcM - dc, lossInv: dc - ac, share: ac / PN, pr: G > 0 && !off ? ac / (PN * G / 1000) : 0,
      nStr: Math.round(PN * 1e6 / (NMOD * WP)),
      pStr: pStr / 1000, uMpp: uMpp, iMpp: iMpp, uOc: off ? 0 : cv.voc * SV, iSc: off ? 0 : cv.isc * iScale,
      uCellOc: off ? 0 : cv.voc * SV / (NMOD * NCELL), uCellMpp: uMpp / (NMOD * NCELL),
      iDC: uMpp > 0 ? dc * 1e6 / uMpp : 0, iLV: ac * 1e6 / (Math.sqrt(3) * UAC), iMV: ac * 1e6 / (Math.sqrt(3) * UMV),
      pu: pu, pu0: pu0, f: off ? 0 : 50
    };
  };

  // ---------------------------------------------------------------- a rajz (viewBox 1000 × 620; oldalnézet: balra a nap, középen a modulsorok, jobbra az inverter és a hálózat)
  var PANELX = [140, 250, 360];
  function panel(x) {
    var d = "M" + x + " 468 L" + (x + 68) + " 424 L" + (x + 71.3) + " 428.9 L" + (x + 3.3) + " 473 Z", i, cells = "";
    for (i = 1; i < 6; i++) cells += "M" + (x + 68 * i / 6 + 1.6) + " " + (468 - 44 * i / 6 + 2.4) + " l1.6 2.4 ";
    return '<path class="w t" d="' + d + '"/><path class="ln thin" d="' + cells + '"/>' +
      '<path class="ln m" d="M' + (x + 14) + " 466 V500 M" + (x + 58) + " 438 V500" + '"/>';
  }
  function solarSvg() {
    var s = "", i, a, ray = "";
    s += '<rect class="ground" x="-400" y="500" width="1800" height="400"/><path class="ln thin" d="M-400 500 H1400"/>';
    // nap és sugarak
    for (i = 0; i < 8; i++) { a = i * Math.PI / 4; ray += "M" + (100 + 31 * Math.cos(a)).toFixed(1) + " " + (92 + 31 * Math.sin(a)).toFixed(1) + " L" + (100 + 41 * Math.cos(a)).toFixed(1) + " " + (92 + 41 * Math.sin(a)).toFixed(1) + " "; }
    s += '<g data-p="sun"><circle class="glow" style="fill:#ffd166" cx="100" cy="92" r="24"/><path class="ln thin" d="' + ray + '"/>' +
      '<path class="air sun" d="M114 114 L176 441"/><path class="air sun" d="M122 108 L286 441"/><path class="air sun" d="M130 102 L396 441"/>' +
      '<text x="100" y="154" class="k" text-anchor="middle" data-k="g"></text><text x="100" y="170" class="mu xs" text-anchor="middle">' + tr("napsugárzás", "solar irradiance") + '</text></g>';
    // napelem-modulok a tartószerkezeten
    s += '<g data-p="mod">' + PANELX.map(panel).join("") + '<path class="ln thin" d="M171 457 H174 M281 457 H284 M391 457 H394" opacity="0"/>' +
      '<text x="285" y="412" class="mu" text-anchor="middle">' + tr("napelem-modulok és tartószerkezet", "solar modules on the mounting structure") + '</text>' +
      '<text x="285" y="398" class="k" text-anchor="middle" data-k="tm"></text></g>';
    // besugárzásmérő
    s += '<g data-p="ctl"><path class="ln" d="M440 500 V421"/><circle class="w t" cx="440" cy="414" r="7"/><text x="440" y="396" class="mu xs" text-anchor="middle">' + tr("besugárzásmérő", "pyranometer") + '</text>';
    s += '<rect class="w" x="690" y="338" width="130" height="46" rx="4"/><text x="755" y="357" class="k" text-anchor="middle">' + tr("erőműszabályozó", "plant controller") + '</text><text x="755" y="373" class="mu xs" text-anchor="middle">PPC</text>' +
      '<path class="ln thin" style="stroke-dasharray:4 4" d="M446 414 V362 H690 M720 384 V404 H670 V432 M820 361 H890 V455"/></g>';
    // egyenáramú kábel
    s += '<g data-p="dc"><path class="elb dc" d="M176 452 V488 M286 452 V488 M396 452 V488 M176 488 H520 M576 488 H620"/><path class="el dc" d="M176 488 H520 M576 488 H620"/>' +
      '<path class="el dc" d="M176 452 V488 M286 452 V488 M396 452 V488"/><text x="330" y="518" class="mu" text-anchor="middle">' + tr("string: sorba kötött modulok, egyenáramú kábel", "string: modules in series, DC cable") + '</text></g>';
    // egyenáramú elosztó
    s += '<g data-p="comb"><rect class="w" x="520" y="444" width="56" height="56" rx="3"/><path class="ln thin" d="M528 470 H568 M528 486 H568"/>' +
      '<rect class="w t" x="531" y="456" width="8" height="16" rx="1"/><rect class="w t" x="544" y="456" width="8" height="16" rx="1"/><rect class="w t" x="557" y="456" width="8" height="16" rx="1"/>' +
      '<text x="548" y="436" class="mu" text-anchor="middle">' + tr("DC elosztó", "DC combiner") + '</text></g>';
    // inverter
    s += '<g data-p="inv"><rect class="w" x="620" y="432" width="100" height="68" rx="4"/>' +
      '<rect class="w t" x="627" y="470" width="28" height="24" rx="2"/><rect class="w t" x="658" y="470" width="28" height="24" rx="2"/><rect class="w t" x="689" y="470" width="26" height="24" rx="2"/>' +
      '<text x="641" y="486" class="mu xs" text-anchor="middle">MPPT</text><text x="672" y="486" class="mu xs" text-anchor="middle">' + tr("híd", "bridge") + '</text><text x="702" y="486" class="mu xs" text-anchor="middle">' + tr("szűrő", "filter") + '</text>' +
      '<path class="ln thin" d="M655 482 H658 M686 482 H689"/><text x="670" y="452" class="k" text-anchor="middle">= → ~</text>' +
      '<text x="670" y="424" class="mu" text-anchor="middle">' + tr("inverter", "inverter") + '</text></g>';
    // váltakozó áramú kivezetés: inverter → transzformátor → megszakító → mérő → hálózat
    s += '<g data-p="trafo"><path class="elb" d="M720 488 H744 V466 H758"/><path class="el" d="M720 488 H744 V466 H758"/><circle class="w" cx="772" cy="466" r="14"/><circle class="w" cx="790" cy="466" r="14"/>' +
      '<path class="elb" d="M804 466 H832"/><path class="el" d="M804 466 H832"/>' +
      '<text x="781" y="428" class="mu" text-anchor="middle">' + tr("transzformátor", "transformer") + '</text><text x="781" y="442" class="mu xs" text-anchor="middle">' + tr("0,69 / 20 kV", "0.69 / 20 kV") + '</text>' +
      '<text x="730" y="514" class="mu xs" text-anchor="middle">' + tr("váltakozó áram (AC)", "alternating current (AC)") + '</text></g>';
    s += '<g data-p="mvsw"><rect class="w t" x="832" y="458" width="16" height="16" rx="2"/><path class="ln" d="M836 470 L846 462"/><path class="elb" d="M848 466 H879"/><path class="el" d="M848 466 H879"/>' +
      '<circle class="w" cx="890" cy="466" r="11"/><text x="890" y="470" class="xs" text-anchor="middle" style="fill:var(--tr-ink)">Wh</text>' +
      '<text x="840" y="448" class="mu" text-anchor="middle">' + tr("megszakító", "breaker") + '</text><text x="890" y="448" class="mu" text-anchor="middle">' + tr("mérő", "meter") + '</text></g>';
    s += '<g data-p="grid"><path class="elb" d="M901 466 H916 V346 H928"/><path class="el" d="M901 466 H916 V346 H928"/><path class="w t" d="M930 500 L944 330 H956 L970 500"/>' +
      '<path class="ln" d="M926 346 H974 M932 372 H968 M938 440 L962 380 M962 440 L938 380"/><text x="950" y="316" class="mu" text-anchor="middle">' + tr("hálózat (20 kV)", "grid (20 kV)") + '</text></g>';
    // a napelem cellája (keresztmetszet, nagyítva)
    s += '<g data-p="cell"><circle class="ln thin" style="stroke-dasharray:3 3" cx="286" cy="446" r="15"/><path class="ln thin" style="stroke-dasharray:3 3" d="M299 438 L420 258"/>' +
      '<rect class="ln thin" x="420" y="44" width="350" height="214" rx="6"/>' +
      '<rect class="w t" x="450" y="82" width="160" height="12"/><rect class="w m" x="466" y="94" width="6" height="7"/><rect class="w m" x="516" y="94" width="6" height="7"/><rect class="w m" x="566" y="94" width="6" height="7"/><path class="ln m" d="M469 97 H610"/>' +
      '<rect class="w" x="450" y="101" width="160" height="14"/><rect class="w" x="450" y="115" width="160" height="56"/><path class="ln thin" style="stroke-dasharray:4 3" d="M450 115 H610"/><rect class="w m" x="450" y="171" width="160" height="8"/>' +
      '<path class="air sun" d="M548 52 L562 112"/><path class="air sun" d="M586 50 L598 112"/><path class="air sun" d="M510 54 L522 112"/>' +
      '<circle class="w t" cx="528" cy="109" r="4.5"/><circle class="w t" cx="528" cy="124" r="4.5"/><text x="528" y="111.5" class="xs" text-anchor="middle" style="fill:var(--tr-ink)">−</text><text x="528" y="126.5" class="xs" text-anchor="middle" style="fill:var(--tr-ink)">+</text>' +
      '<text x="540" y="150" class="mu xs">' + tr("elektron–lyuk pár", "electron–hole pair") + '</text>' +
      '<path class="elb" d="M610 97 H628 V222 H440 V175 H450"/><path class="el" d="M610 97 H628 V222 H440 V175 H450"/><circle class="w" cx="540" cy="222" r="12"/><path class="ln thin" d="M532 214 L548 230 M548 214 L532 230"/>' +
      '<text x="540" y="246" class="mu xs" text-anchor="middle">' + tr("fogyasztó (külső áramkör)", "load (external circuit)") + '</text>' +
      '<text x="642" y="88" class="mu xs">' + tr("üveg", "glass") + '</text><text x="642" y="99" class="mu xs">' + tr("elülső érintkező", "front contact") + '</text><text x="642" y="111" class="mu xs">' + tr("n-réteg", "n-layer") + '</text>' +
      '<text x="642" y="124" class="mu xs">' + tr("p–n átmenet", "p–n junction") + '</text><text x="642" y="146" class="mu xs">' + tr("p-réteg", "p-layer") + '</text><text x="642" y="178" class="mu xs">' + tr("hátoldali érintkező", "rear contact") + '</text>' +
      '<text x="612" y="64" class="mu xs">' + tr("fény (fotonok)", "light (photons)") + '</text>' +
      '<text x="762" y="250" class="mu xs" text-anchor="end">' + tr("cella (keresztmetszet, nem méretarányos)", "cell (cross-section, not to scale)") + '</text></g>';
    s += '<g data-p="dim"><text x="500" y="604" text-anchor="middle" class="mu xs">' + tr("A rajz nem méretarányos; három modulsor és egy inverter látható.", "Not to scale; three module rows and one inverter are shown.") + '</text></g>';
    return s;
  }

  // az aspektus minden kameránál 880 : 546 (≈ 1,612)
  var CAM = {
    all: [40, 30, 920, 571], cell: [410, 36, 370, 230], mod: [110, 340, 440, 273], temp: [100, 322, 480, 298],
    comb: [420, 380, 330, 205], inv: [520, 330, 330, 205], grid: [610, 318, 380, 236], ctl: [380, 296, 620, 385]
  };

  // ---------------------------------------------------------------- a lépések, magyarul és angolul
  function steps(st) {
    var p = T.solarPhysics(st.v), off = p.off, g = nf(p.G, 0), tm = nf(p.tm, 0);
    var low = tr("A naperőmű áll: a besugárzás " + GMIN + " W/m² alatt van, az inverter nem indul.", "The plant is stopped: the irradiance is below " + GMIN + " W/m², so the inverter does not start.");
    var mw = function (x) { return nf(x, 2) + " MW"; }, kw = function (x) { return nf(x, 1) + " kW"; };
    return [
      { id: "cycle", cam: "all", on: ["dim", "sun", "mod", "dc", "comb", "inv", "trafo", "mvsw", "grid", "ctl"],
        title: tr("A napfényből hálózati villamos energia lesz", "Sunlight becomes grid electricity"), kick: tr("A naperőmű", "The solar plant"),
        text: tr("<p>A napelem-modulok a napfény energiáját közvetlenül <b>egyenfeszültségű villamos energiává</b> alakítják: nincs forgó gép, nincs tüzelőanyag. A modulok egyenáramú kábeleken át az <b>egyenáramú elosztóba</b>, onnan az <b>inverterbe</b> jutnak; az inverter a hálózat frekvenciáján (50 Hz) váltakozó feszültséget állít elő.</p><p>A <b>transzformátor</b> a hálózati csatlakozás feszültségére emeli a villamos energiát, és a megszakítón és a mérőn át kerül a hálózatra. A termelés a besugárzással változik: éjjel nulla.</p>",
          "<p>The solar modules convert the energy of sunlight directly into <b>direct-voltage electricity</b>: there is no rotating machine and no fuel. The modules feed the <b>DC combiner</b> through DC cables, and from there the <b>inverter</b>; the inverter produces alternating voltage at the grid frequency (50 Hz).</p><p>The <b>transformer</b> raises the electricity to the voltage of the grid connection, and it reaches the grid through the breaker and the meter. Production follows the irradiance: at night it is zero.</p>"),
        calc: off ? low : tr("A besugárzás most <b>" + g + " W/m²</b>, a modulok hőmérséklete <b>" + tm + " °C</b>: az erőmű <b>" + mw(p.ac) + "</b> váltakozó áramú villamos teljesítményt ad (a névleges " + PN + " MW<sub>p</sub> " + nf(100 * p.share, 0) + " %-a).<small>P_AC = P_n · (G / 1000) · (1 − 0,0035 · (T − 25)) · 0,96 · 0,98. A MW<sub>p</sub> a szabványos vizsgálati feltételek melletti csúcsteljesítmény. Példagép, szemléltető.</small>",
          "The irradiance is now <b>" + g + " W/m²</b> and the module temperature <b>" + tm + " °C</b>: the plant delivers <b>" + mw(p.ac) + "</b> of AC electrical power (" + nf(100 * p.share, 0) + " % of the rated " + PN + " MW<sub>p</sub>).<small>P_AC = P_n · (G / 1000) · (1 − 0.0035 · (T − 25)) · 0.96 · 0.98. MW<sub>p</sub> is the peak power under standard test conditions. Illustrative example machine.</small>") },
      { id: "cell", cam: "cell", on: ["cell", "sun", "mod"],
        title: tr("A cella a fényből egyenfeszültséget állít elő", "The cell turns light into a direct voltage"), kick: tr("Napelem-cella", "Solar cell"),
        text: tr("<p>A modul szilíciumcellákból áll. A cellában <b>p–n átmenet</b> van: az egyik réteg elektronfelesleges (n), a másik elektronhiányos (p). Ha egy foton energiája nagyobb a szilícium tiltott sávjánál (kb. 1,1 eV), <b>elektron–lyuk párt</b> kelt, és az átmenet belső elektromos tere szétválasztja a két töltést.</p><p>Az elektronok az n-rétegből az elülső érintkezőn és a <b>külső áramkörön</b> át jutnak a hátoldali érintkezőhöz: így lesz a fényből villamos energia. Az áram a besugárzással arányos, a feszültség alig függ tőle.</p>",
          "<p>The module consists of silicon cells. The cell has a <b>p–n junction</b>: one layer has an excess of electrons (n), the other a shortage (p). If the energy of a photon is greater than the band gap of silicon (about 1.1 eV), it creates an <b>electron–hole pair</b>, and the built-in electric field of the junction separates the two charges.</p><p>The electrons travel from the n-layer through the front contact and the <b>external circuit</b> to the rear contact: this is how light becomes electricity. The current is proportional to the irradiance, while the voltage hardly depends on it.</p>"),
        calc: off ? low : tr("Egy cella nyitott feszültsége most kb. <b>" + nf(p.uCellOc, 2) + " V</b>, terhelt (csúcsponti) feszültsége <b>" + nf(p.uCellMpp, 2) + " V</b>; a modul rövidzárási árama <b>" + nf(p.iSc, 1) + " A</b> (G = " + g + " W/m²).<small>Modulonként 72 sorba kötött cella (félcellás kivitel); a rövidzárási áram arányos a besugárzással. Szemléltető értékek.</small>",
          "The open-circuit voltage of one cell is now about <b>" + nf(p.uCellOc, 2) + " V</b>, its loaded (maximum-power) voltage <b>" + nf(p.uCellMpp, 2) + " V</b>; the short-circuit current of the module is <b>" + nf(p.iSc, 1) + " A</b> (G = " + g + " W/m²).<small>72 cells in series per module (half-cell design); the short-circuit current is proportional to the irradiance. Illustrative values.</small>") },
      { id: "mod", cam: "mod", on: ["mod", "dc", "sun"],
        title: tr("A modulok sorba kötve stringet alkotnak", "Modules in series form a string"), kick: tr("Modulok és stringek", "Modules and strings"),
        text: tr("<p>Egy modul feszültsége kicsi (kb. 40 V), ezért a modulokat <b>sorba kötik</b>: ez a <b>string</b>. A feszültségek összeadódnak, az áram ugyanaz marad. Itt 28 modul alkot egy stringet, így az üzemi feszültség ezer volt fölött van, a nyitott feszültség pedig a 1500 V-os rendszerhatár alatt marad. A nagyobb feszültség kisebb áramot és kisebb kábelveszteséget jelent.</p><p>A modulok a <b>tartószerkezeten</b> állnak, délre néznek, a dőlésszögük jellemzően 20–35°.</p>",
          "<p>The voltage of one module is low (about 40 V), so the modules are <b>connected in series</b>: this is a <b>string</b>. The voltages add up, the current stays the same. Here 28 modules make a string, so the operating voltage is above a thousand volts, while the open-circuit voltage stays below the 1500 V system limit. A higher voltage means a lower current and lower cable losses.</p><p>The modules stand on the <b>mounting structure</b>, facing south, typically tilted at 20–35°.</p>"),
        calc: off ? low : tr("Egy string <b>" + NMOD + " modul</b>: üzemi feszültsége <b>" + nf(p.uMpp, 0) + " V</b>, árama <b>" + nf(p.iMpp, 1) + " A</b>, teljesítménye <b>" + kw(p.pStr) + "</b>; nyitott feszültsége <b>" + nf(p.uOc, 0) + " V</b> (a " + ULIM + " V-os határ alatt). Az erőműben kb. <b>" + p.nStr + " string</b> van.<small>P_string = 28 · 550 W<sub>p</sub> · (G / 1000) · (1 − 0,0035 · (T − 25)); a feszültség a görbe csúcspontja. Szemléltető.</small>",
          "One string has <b>" + NMOD + " modules</b>: operating voltage <b>" + nf(p.uMpp, 0) + " V</b>, current <b>" + nf(p.iMpp, 1) + " A</b>, power <b>" + kw(p.pStr) + "</b>; open-circuit voltage <b>" + nf(p.uOc, 0) + " V</b> (below the " + ULIM + " V limit). The plant has about <b>" + p.nStr + " strings</b>.<small>P_string = 28 · 550 W<sub>p</sub> · (G / 1000) · (1 − 0.0035 · (T − 25)); the voltage is the maximum-power point of the curve. Illustrative.</small>") },
      { id: "temp", cam: "temp", on: ["mod", "sun"], inset: "temp",
        title: tr("A meleg modul kevesebbet ad", "A hot module delivers less"), kick: tr("Hőmérséklet", "Temperature"),
        text: tr("<p>A napelem teljesítménye a hőmérséklettel csökken: a szilíciumcella feszültsége minden, 25 °C fölötti fokon kb. <b>0,35 %</b>-kal esik vissza. A modul hőmérsékletét a környezet és a besugárzás szabja meg: a napsütötte modul jóval melegebb a levegőnél.</p><p>Ezért egy hűvös, derült napon ugyanaz a besugárzás több villamos energiát ad, mint egy forró nyári napon. A hűtést a szél és a szellőző hátoldal segíti.</p>",
          "<p>The power of a solar module falls with temperature: the voltage of a silicon cell drops by about <b>0.35 %</b> for every degree above 25 °C. The module temperature is set by the surroundings and the irradiance: a module in the sun is much warmer than the air.</p><p>That is why, on a cool, clear day, the same irradiance gives more electricity than on a hot summer day. Cooling is helped by the wind and a ventilated back side.</p>"),
        calc: off ? low : tr("A modul hőmérséklete most <b>" + tm + " °C</b>: a teljesítménye <b>" + nf(p.tempPct, 1) + " %</b> a 25 °C-os modulhoz képest.<small>T_modul = T_környezet + G · (NOCT − 20 °C) / 800 W/m²; NOCT = 45 °C; a hőmérsékleti tényező −0,35 %/K. A környezeti hőmérséklet itt állandó 25 °C: feltevés.</small>",
          "The module temperature is now <b>" + tm + " °C</b>: its power is <b>" + nf(p.tempPct, 1) + " %</b> compared with a module at 25 °C.<small>T_module = T_ambient + G · (NOCT − 20 °C) / 800 W/m²; NOCT = 45 °C; temperature coefficient −0.35 %/K. The ambient temperature is a constant 25 °C here: an assumption.</small>") },
      { id: "comb", cam: "comb", on: ["dc", "comb", "inv", "mod"],
        title: tr("Az egyenáramú elosztó egyesíti a stringeket", "The DC combiner joins the strings"), kick: tr("Egyenáramú oldal", "DC side"),
        text: tr("<p>A stringek egyenáramú kábelei az <b>egyenáramú elosztóban</b> (combiner box) futnak össze. A <b>biztosítók</b> védik a stringeket a visszaáramtól, a <b>túlfeszültség-védő</b> és a <b>szakaszoló</b> a berendezést és a karbantartókat. A párhuzamosan kapcsolt stringek áramai összeadódnak, a feszültség közös.</p><p>A kábelezés, a szennyeződés, az árnyékolás és a modulok közötti eltérések együtt kb. <b>4 %</b> veszteséget okoznak (itt egy értékben feltételezve).</p>",
          "<p>The DC cables of the strings meet in the <b>DC combiner</b> (combiner box). <b>Fuses</b> protect the strings against reverse current, and a <b>surge protector</b> and a <b>disconnector</b> protect the equipment and the maintenance staff. The currents of the strings connected in parallel add up, the voltage is common.</p><p>Cabling, soiling, shading and mismatch between modules together cause a loss of about <b>4 %</b> (assumed here as a single value).</p>"),
        calc: off ? low : tr("A " + p.nStr + " string együtt <b>" + nf(p.iDC / 1000, 2) + " kA</b>-t ad <b>" + nf(p.uMpp, 0) + " V</b>-on. A modulok <b>" + mw(p.dcM) + "</b>-ot adnak, az inverter bemenetére <b>" + mw(p.dc) + "</b> érkezik (veszteség: <b>" + nf(p.lossSys * 1000, 0) + " kW</b>).<small>P_DC = 0,96 · P_modul; I = P_DC / U. Feltevés: 4 % együttes veszteség.</small>",
          "The " + p.nStr + " strings together deliver <b>" + nf(p.iDC / 1000, 2) + " kA</b> at <b>" + nf(p.uMpp, 0) + " V</b>. The modules produce <b>" + mw(p.dcM) + "</b>, and <b>" + mw(p.dc) + "</b> reaches the inverter input (loss: <b>" + nf(p.lossSys * 1000, 0) + " kW</b>).<small>P_DC = 0.96 · P_module; I = P_DC / U. Assumption: 4 % combined loss.</small>") },
      { id: "inv", cam: "inv", on: ["inv", "comb", "trafo"], inset: "iv",
        title: tr("Az inverter váltakozó feszültséget csinál", "The inverter makes alternating voltage"), kick: tr("Inverter és MPPT", "Inverter and MPPT"),
        text: tr("<p>Az inverter első blokkja az <b>MPPT</b> (maximális teljesítménypont-követő): a napelem teljesítménye a feszültségtől függ (lásd a görbét), és az inverter a feszültséget folyamatosan úgy hangolja, hogy a <b>csúcsponton</b> járjon. A <b>híd</b> (kapcsolóelemek) az egyenfeszültségből impulzusokat vág, a <b>szűrő</b> sima szinuszhullámmá teszi.</p><p>Az inverter a hálózat frekvenciájához és fázisához <b>igazodik</b>. Nem forog benne semmi, ezért a napelemes betáplálás nem ad természetes tehetetlenséget a villamosenergia-rendszernek.</p>",
          "<p>The first block of the inverter is the <b>MPPT</b> (maximum power point tracker): the power of a solar string depends on its voltage (see the curve), and the inverter keeps tuning the voltage so that it stays at the <b>maximum-power point</b>. The <b>bridge</b> (switching devices) chops the direct voltage into pulses, and the <b>filter</b> turns them into a smooth sine wave.</p><p>The inverter <b>follows</b> the frequency and phase of the grid. Nothing rotates in it, so solar infeed does not provide natural inertia to the electricity system.</p>"),
        calc: off ? low : tr("Az inverter <b>" + mw(p.dc) + "</b> egyenáramú teljesítményt vesz fel, és <b>" + mw(p.ac) + "</b>-ot ad váltakozó áramon (η = " + nf(100 * ETAI, 0) + " %): a <b>" + nf(p.lossInv * 1000, 0) + " kW</b> veszteség hő. Egy string csúcspontja: <b>" + nf(p.uMpp, 0) + " V</b>, <b>" + kw(p.pStr) + "</b>.<small>P_AC = 0,98 · P_DC. A görbe alakja szemléltető, a csúcspont a számolt teljesítményből adódik.</small>",
          "The inverter takes <b>" + mw(p.dc) + "</b> of DC power and delivers <b>" + mw(p.ac) + "</b> of AC power (η = " + nf(100 * ETAI, 0) + " %): the <b>" + nf(p.lossInv * 1000, 0) + " kW</b> loss is heat. Maximum-power point of one string: <b>" + nf(p.uMpp, 0) + " V</b>, <b>" + kw(p.pStr) + "</b>.<small>P_AC = 0.98 · P_DC. The shape of the curve is illustrative, the maximum-power point follows from the calculated power.</small>") },
      { id: "grid", cam: "grid", on: ["inv", "trafo", "mvsw", "grid"],
        title: tr("A transzformátor a hálózatra illeszti", "The transformer matches the grid"), kick: tr("Transzformátor, megszakító, mérő", "Transformer, breaker, meter"),
        text: tr("<p>Az inverter kimenete kisfeszültségű (itt 690 V). A <b>transzformátor</b> középfeszültségre (20 kV) emeli, így ugyanahhoz a teljesítményhez sokkal kisebb áram tartozik, és a kábelveszteség is kisebb. A <b>megszakító</b> hiba esetén leválasztja az erőművet, a <b>hitelesített mérő</b> a betáplált villamos energiát (MWh) méri: az elszámolás ezen alapul.</p><p>A hálózati szabályzat előírja, hogy bizonyos feszültség- és frekvenciatartományban az erőműnek üzemben kell maradnia, azon kívül pedig le kell oldania.</p>",
          "<p>The output of the inverter is at low voltage (here 690 V). The <b>transformer</b> raises it to medium voltage (20 kV), so the same power needs a much smaller current, and cable losses are lower. The <b>breaker</b> disconnects the plant in case of a fault, and the <b>certified meter</b> measures the injected electrical energy (MWh): settlement is based on it.</p><p>The grid code requires the plant to stay in operation within certain voltage and frequency ranges, and to trip outside them.</p>"),
        calc: off ? low : tr("A betáplált teljesítmény <b>" + mw(p.ac) + "</b>: kisfeszültségen (" + UAC + " V) <b>" + nf(p.iLV / 1000, 2) + " kA</b>, középfeszültségen (20 kV) <b>" + nf(p.iMV, 0) + " A</b>; a transzformátor áttétele 20 kV / 0,69 kV ≈ <b>" + nf(UMV / UAC, 0) + "</b>.<small>I = P / (√3 · U); feltevés: cos φ = 1. Szemléltető.</small>",
          "The injected power is <b>" + mw(p.ac) + "</b>: <b>" + nf(p.iLV / 1000, 2) + " kA</b> at low voltage (" + UAC + " V) and <b>" + nf(p.iMV, 0) + " A</b> at medium voltage (20 kV); the transformer ratio is 20 kV / 0.69 kV ≈ <b>" + nf(UMV / UAC, 0) + "</b>.<small>I = P / (√3 · U); assumption: cos φ = 1. Illustrative.</small>") },
      { id: "ctl", cam: "ctl", on: ["ctl", "inv", "mvsw", "grid", "mod"],
        title: tr("A szabályozás és a védelem", "Control and protection"), kick: tr("Erőműszabályozó (PPC)", "Plant controller (PPC)"),
        text: tr("<p>Az <b>erőműszabályozó</b> (PPC) a csatlakozási pont mérésére és a besugárzásmérőre támaszkodik. Szükség esetén <b>visszaszabályozza</b> a teljesítményt (például hálózati korlát vagy rendszerirányítói utasítás miatt), és a hálózati szabályzat szerint <b>meddő teljesítményt</b> és feszültséget is szabályoz.</p><p>Ha a hálózat kiesik, az inverter <b>leold</b>, hogy ne alakuljon ki szigetüzem, és a hálózaton dolgozókat ne érje váratlanul feszültség. A betáplálás időjárásfüggő, ezért az előrejelzés és a többi erőmű (szabályozható termelés, tárolás, import) egyenlíti ki.</p>",
          "<p>The <b>plant controller</b> (PPC) relies on the measurement at the connection point and on the pyranometer. When needed, it <b>curtails</b> the power (for example because of a grid limit or an instruction from the system operator), and, as the grid code requires, it also controls <b>reactive power</b> and voltage.</p><p>If the grid is lost, the inverter <b>trips</b>, so that no island forms and people working on the grid are not exposed to unexpected voltage. The infeed depends on the weather, so forecasts and the other power plants (controllable generation, storage, imports) balance it.</p>"),
        calc: off ? low : tr("Az erőmű most a névleges teljesítmény <b>" + nf(100 * p.share, 0) + " %</b>-át adja (" + nf(p.ac, 2) + " / " + PN + " MW). A teljesítményarány (PR) <b>" + nf(100 * p.pr, 0) + " %</b>: a besugárzásnak megfelelő névleges teljesítményhez képest ennyi jut a hálózatra.<small>PR = P_AC / (P_n · G / 1000). A hőmérséklet, a veszteségek és az inverter együtt rontják. Szemléltető.</small>",
          "The plant now delivers <b>" + nf(100 * p.share, 0) + " %</b> of its rated power (" + nf(p.ac, 2) + " / " + PN + " MW). The performance ratio (PR) is <b>" + nf(100 * p.pr, 0) + " %</b>: this share of the rated power matching the irradiance reaches the grid.<small>PR = P_AC / (P_n · G / 1000). Temperature, losses and the inverter together reduce it. Illustrative.</small>") }
    ];
  }

  // ---------------------------------------------------------------- beszúrt ábrák
  function tempInset(st) {
    var p = T.solarPhysics(st.v), rows = [[25, null], [45, null], [65, null], [p.tm, "now"]], s = "";
    rows.forEach(function (r, i) {
      var rel = Math.max(0, 1 - KT * (r[0] - 25)), y = 4 + i * 24, w = 120 * rel, now = r[1] === "now";
      s += '<text x="0" y="' + (y + 12) + '" fill="' + (now ? "#e9f1ee" : "#a3b6b1") + '" font-size="10" font-family="inherit"' + (now ? ' font-weight="600"' : "") + ">" + (now ? tr("most: ", "now: ") : "") + nf(r[0], 0) + " °C</text>" +
        '<rect x="82" y="' + y + '" width="' + w.toFixed(1) + '" height="16" rx="3" fill="' + (now ? "#ffd166" : "#5aa8ff") + '" opacity="' + (now ? ".9" : ".6") + '"/>' +
        '<text x="' + (82 + w + 4).toFixed(1) + '" y="' + (y + 12) + '" fill="#e9f1ee" font-size="10" font-family="inherit">' + nf(100 * rel, 1) + " %</text>";
    });
    return "<h4>" + tr("Teljesítmény a modulhőmérséklet szerint (azonos besugárzásnál)", "Power by module temperature (at the same irradiance)") + '</h4><svg viewBox="0 0 250 100">' + s + "</svg>";
  }
  function ivInset(st) {
    var p = T.solarPhysics(st.v), x0 = 40, x1 = 240, y0 = 120, y1 = 18, umax = 1500, pmax = 18, i, s = "";
    var X = function (u) { return (x0 + (x1 - x0) * u / umax).toFixed(1); }, Y = function (k) { return (y0 - (y0 - y1) * k / pmax).toFixed(1); };
    var line = function (pts) { return pts.map(function (q, j) { return (j ? "L" : "M") + X(q[0]) + " " + Y(q[1]); }).join(" "); };
    s += '<path d="M' + x0 + " " + y0 + " H" + x1 + " M" + x0 + " " + y0 + " V" + y1 + '" stroke="#6f8680" stroke-width="1" fill="none"/>';
    [0, 500, 1000, 1500].forEach(function (u) { s += '<path d="M' + X(u) + " " + y0 + " v3" + '" stroke="#6f8680" fill="none"/><text x="' + X(u) + '" y="' + (y0 + 13) + '" text-anchor="middle" fill="#a3b6b1" font-size="9" font-family="inherit">' + u + (u === 1500 ? " V" : "") + "</text>"; });
    [0, 6, 12, 18].forEach(function (k) { s += '<text x="' + (x0 - 5) + '" y="' + (+Y(k) + 3) + '" text-anchor="end" fill="#a3b6b1" font-size="9" font-family="inherit">' + k + "</text>"; });
    s += '<path d="M' + X(ULIM) + " " + y0 + " V" + y1 + '" stroke="#ff9f6b" stroke-width="1" stroke-dasharray="2 3" fill="none" opacity=".7"/><text x="' + (+X(ULIM) - 3) + '" y="' + (y1 + 8) + '" text-anchor="end" fill="#ff9f6b" font-size="9" font-family="inherit">' + ULIM + " V " + tr("határ", "limit") + "</text>";
    s += '<text x="' + x0 + '" y="' + (y1 - 6) + '" fill="#a3b6b1" font-size="9" font-family="inherit">P (kW)</text>';
    s += '<path d="' + line(p.pu0) + '" stroke="#a3b6b1" stroke-width="1.2" stroke-dasharray="1 3" fill="none" opacity=".8"/>';
    if (p.off) {
      s += '<text x="146" y="70" text-anchor="middle" fill="#e9f1ee" font-size="10" font-family="inherit">' + tr("nincs termelés", "no production") + "</text>";
    } else {
      s += '<path d="' + line(p.pu) + '" stroke="#ffd166" stroke-width="2" fill="none"/><circle cx="' + X(p.uMpp) + '" cy="' + Y(p.pStr) + '" r="4.5" fill="#ffd166" stroke="#090f14" stroke-width="1.5"/>' +
        '<text x="' + (+X(p.uMpp) + 7) + '" y="' + (+Y(p.pStr) - 6) + '" fill="#e9f1ee" font-size="10" font-family="inherit" font-weight="600">MPP: ' + nf(p.pStr, 1) + " kW</text>";
    }
    s += '<path d="M44 ' + (y0 + 26) + ' h18" stroke="#ffd166" stroke-width="2"/><text x="66" y="' + (y0 + 29) + '" fill="#a3b6b1" font-size="9" font-family="inherit">' + tr("most", "now") + '</text><path d="M104 ' + (y0 + 26) + ' h18" stroke="#a3b6b1" stroke-width="1.2" stroke-dasharray="1 3"/><text x="126" y="' + (y0 + 29) + '" fill="#a3b6b1" font-size="9" font-family="inherit">' + tr("1000 W/m², 25 °C", "1000 W/m², 25 °C") + "</text>";
    return "<h4>" + tr("Egy string teljesítménye a feszültség függvényében (az alak szemléltető)", "Power of one string versus voltage (the shape is illustrative)") + '</h4><svg viewBox="0 0 270 164">' + s + "</svg>";
  }

  // a besugárzás hajtja a sugarak sebességét és fényét; a minimum alatt a blokk áll
  function apply(st, c) {
    var p = T.solarPhysics(st.v), svg = c.svg, q = clamp(st.v / GMAX, 0, 1);
    svg.style.setProperty("--ad", (p.off ? 0 : 3.4 - 1.6 * q).toFixed(2) + "s");
    svg.style.setProperty("--fl", p.off ? "0.12" : (0.35 + 0.65 * q).toFixed(2));
    svg.querySelectorAll(".air.sun").forEach(function (e) { e.style.opacity = p.off ? "0.06" : (0.25 + 0.6 * q).toFixed(2); });
    svg.querySelectorAll(".air, .el").forEach(function (e) { e.style.animationPlayState = p.off || st.paused ? "paused" : ""; });
    var g = svg.querySelector('[data-k="g"]'), t = svg.querySelector('[data-k="tm"]');
    if (g) g.textContent = "G = " + nf(p.G, 0) + " W/m²";
    if (t) t.textContent = tr("modulhőmérséklet: ", "module temperature: ") + nf(p.tm, 0) + " °C";
  }

  T.register("solar", {
    camBase: 880, cam: CAM, svg: solarSvg, steps: steps, apply: apply,
    param: { min: 0, max: GMAX, step: 50, def: 800, hu: "Besugárzás", en: "Irradiance", fmt: function (v) { return nf(v, 0) + " W/m²"; } },
    insets: [{ id: "temp", pos: "l", w: 250, dyn: true, html: tempInset }, { id: "iv", pos: "r", w: 262, dyn: true, html: ivInset }],
    aria: function () { return tr("Naperőmű animált rajza, lépésenként nagyítva", "Animated drawing of a solar power plant, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép: " + PN + " MW<sub>p</sub>-os, földre telepített naperőmű (28 modulos stringek, 550 W<sub>p</sub>-os modulok, " + nf(100 * ETAI, 0) + " %-os inverter, 0,69 / 20 kV); nem egy konkrét erőmű adata.", "Illustrative example machine: " + PN + " MW<sub>p</sub> ground-mounted solar plant (strings of 28 modules, 550 W<sub>p</sub> modules, " + nf(100 * ETAI, 0) + " % inverter, 0.69 / 20 kV); not data of a specific plant."); }
  });
})(typeof window !== "undefined" ? window : globalThis);

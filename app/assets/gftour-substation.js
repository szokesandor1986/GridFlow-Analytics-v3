/* GridFlow – vezetett jelenet: alállomás (120 / 20 kV-os transzformátorállomás egy mezővel), a GFTour nyilvántartásába regisztrálva.
   Guided scene: 120 / 20 kV transformer substation with one bay, registered in the GFTour scene registry. HU/EN.
   A számolás tiszta függvény (GFTour.subPhysics); a rajz és az értékek szemléltetők, nem egy konkrét alállomás adatai. */
(function (root) {
  "use strict";
  var T = root.GFTour;
  if (!T || !T.register) return;
  var nf = T.nf, tr = T.tr, clamp = T.clamp;

  // ---------------------------------------------------------------- fizika (példagép: 40 MVA-es 120 / 20 kV-os transzformátor, cos φ = 0,95, u_k = 12 %, fokozatkapcsoló 21 állással)
  var SN = 40, UH = 120, UL = 20, COSF = 0.95, P0 = 0.025, PK = 0.15, UK = 12, TAMB = 20, DTR = 55, XEXP = 0.8, TAP = 1.25, NTAP = 10, CTR = 300, ALARM = 95, NFEED = 6, PMAX = 120, IDLE = 5;
  T.subPhysics = function (pct) {
    pct = clamp(+pct, 0, PMAX);
    var k = pct / 100, s = SN * k, sinf = Math.sqrt(1 - COSF * COSF), p = s * COSF, q = s * sinf, off = pct < IDLE;
    var pcu = PK * k * k, ploss = P0 + pcu, rl = PK / P0;
    var dTop = DTR * Math.pow((1 + rl * k * k) / (1 + rl), XEXP);
    var ur = 100 * PK / SN, ux = Math.sqrt(UK * UK - ur * ur), dU = k * (ur * COSF + ux * sinf);   // a kisfeszültségű oldal feszültségesése, %
    var steps = Math.min(NTAP, Math.round(dU / TAP)), uReg = UL * (1 - dU / 100 + steps * TAP / 100);
    var iH = s * 1e6 / (Math.sqrt(3) * UH * 1e3), iL = s * 1e6 / (Math.sqrt(3) * UL * 1e3);
    return {
      pct: pct, k: k, off: off, s: s, p: p, q: q, iH: iH, iL: iL, uPh: UH / Math.sqrt(3), iCT: iH / CTR,
      p0: P0 * 1000, pcu: pcu * 1000, ploss: ploss * 1000, eta: p > 0 ? p / (p + ploss) : 0, top: TAMB + dTop, dTop: dTop,
      dU: dU, steps: steps, uNoTap: UL * (1 - dU / 100), uReg: uReg, tapPos: NTAP + 1 + steps, iFeed: iL / NFEED, pFeed: p / NFEED
    };
  };

  // ---------------------------------------------------------------- a rajz (viewBox 1000 × 620; oldalnézet: balról a távvezeték, a mező készülékei, a transzformátor, jobbról a 20 kV-os kapcsolóház)
  var YB = 176, YC = 340;                                                              // a gyűjtősín és a mező vezetőinek magassága
  function stand(x) { return '<path class="ln m" d="M' + (x - 16) + " 440 L" + (x - 20) + " 520 M" + (x + 16) + " 440 L" + (x + 20) + " 520 M" + (x - 18) + " 480 H" + (x + 18) + '"/>'; }
  function subSvg() {
    var s = "", i, ribs = "";
    s += '<rect class="ground" x="-400" y="500" width="1800" height="400"/><path class="ln thin" d="M-400 500 H1400"/>';
    // bejövő távvezeték
    s += '<g data-p="line"><path class="w t" d="M44 520 L60 150 H80 L96 520"/><path class="ln" d="M30 168 H110 M40 214 H100 M52 380 L88 220 M88 380 L52 220"/>' +
      '<path class="elb" d="M110 168 Q130 178 150 ' + YB + '"/><path class="el" d="M110 168 Q130 178 150 ' + YB + '"/><rect class="w t" x="144" y="' + (YB - 14) + '" width="12" height="14" rx="2"/>' +
      '<text x="46" y="132" class="mu">' + tr("bejövő 120 kV", "incoming 120 kV") + '</text></g>';
    // gyűjtősín
    s += '<g data-p="hvbus"><path class="elb" d="M150 ' + YB + " H270 M200 " + YB + " V" + YC + '"/><path class="el" d="M150 ' + YB + " H270 M200 " + YB + " V" + YC + '"/><path class="ln thin" style="stroke-dasharray:4 4" d="M270 ' + YB + ' H340"/>';
    [200, 260].forEach(function (x) { s += '<rect class="w t" x="' + (x - 5) + '" y="' + (YB - 16) + '" width="10" height="16" rx="2"/><path class="ln thin" d="M' + (x - 5) + " " + (YB - 8) + " h10" + '"/>'; });
    s += '<path class="ln m" d="M150 ' + (YB - 14) + " V520 M270 " + (YB - 14) + ' V520"/>' +
      '<text x="210" y="150" class="mu" text-anchor="middle">' + tr("gyűjtősín (120 kV)", "busbar (120 kV)") + '</text></g>';
    // szakaszoló
    s += '<g data-p="disc">' + stand(216) + '<rect class="w t" x="195" y="346" width="10" height="94" rx="2"/><rect class="w t" x="227" y="346" width="10" height="94" rx="2"/><path class="ln m" d="M200 ' + YC + " L232 " + (YC - 2) + '"/>' +
      '<circle class="w t" cx="200" cy="' + YC + '" r="3"/><circle class="w t" cx="232" cy="' + (YC - 2) + '" r="3"/><path class="elb" d="M232 ' + YC + ' H286"/><path class="el" d="M232 ' + YC + ' H286"/>' +
      '<text x="190" y="372" class="mu xs" text-anchor="end">' + tr("szakaszoló", "disconnector") + '</text></g>';
    // megszakító
    s += '<g data-p="brk">' + stand(300) + '<rect class="w" x="286" y="326" width="28" height="72" rx="4"/><path class="ln thin" d="M288 346 H312 M288 362 H312 M288 378 H312"/><rect class="w t" x="294" y="398" width="12" height="42" rx="2"/>' +
      '<path class="elb" d="M314 ' + YC + ' H371"/><path class="el" d="M314 ' + YC + ' H371"/><text x="300" y="316" class="mu xs" text-anchor="middle">' + tr("megszakító", "circuit breaker") + '</text></g>';
    // áramváltó
    s += '<g data-p="ct">' + stand(385) + '<rect class="w t" x="376" y="352" width="18" height="88" rx="2"/><rect class="w" x="371" y="326" width="28" height="26" rx="4"/><circle class="ln" cx="385" cy="339" r="7"/>' +
      '<path class="elb" d="M399 ' + YC + " H500 V347" + '"/><path class="el" d="M399 ' + YC + " H500 V347" + '"/><text x="385" y="316" class="mu xs" text-anchor="middle">' + tr("áramváltó", "current transformer") + '</text></g>';
    // védelem: relé és másodlagos kábelek
    s += '<g data-p="prot"><rect class="w" x="112" y="452" width="70" height="68" rx="4"/><path class="ln thin" d="M122 472 H172 M122 486 H172 M122 500 H150"/><circle class="w t" cx="164" cy="500" r="5"/>' +
      '<text x="147" y="444" class="mu xs" text-anchor="middle">' + tr("védelmi relé", "protection relay") + '</text>' +
      '<path class="ln thin" style="stroke-dasharray:4 4" d="M147 520 V540 H385 V520 M300 540 V520"/><text x="266" y="556" class="mu xs" text-anchor="middle">' + tr("másodlagos kábelek (mérőjel, kioldás)", "secondary cables (measurement, trip)") + '</text></g>';
    // transzformátor: tartály, átvezetők, talapzat
    s += '<g data-p="trafo"><rect class="w t" x="474" y="500" width="150" height="12" rx="2"/><rect class="w" x="480" y="392" width="130" height="108" rx="7"/>' +
      '<rect class="w t" x="494" y="347" width="12" height="45" rx="2"/><path class="ln thin" d="M494 357 h12 M494 367 h12 M494 377 h12"/>' +
      '<rect class="w t" x="590" y="362" width="12" height="30" rx="2"/><path class="ln thin" d="M590 372 h12 M590 382 h12"/>' +
      '<text x="545" y="446" class="k" text-anchor="middle">' + tr("transzformátor", "transformer") + '</text><text x="545" y="464" class="mu xs" text-anchor="middle">120 / 20 kV · 40 MVA</text></g>';
    // konzervátor és Buchholz-relé
    s += '<g data-p="cons"><rect class="w" x="516" y="352" width="56" height="18" rx="8"/><path class="ln m" d="M544 370 V392"/><circle class="w t" cx="544" cy="381" r="5"/>' +
      '<text x="544" y="342" class="mu xs" text-anchor="middle">' + tr("konzervátor", "conservator") + '</text></g>';
    // fokozatkapcsoló
    s += '<g data-p="oltc"><rect class="w m" x="462" y="424" width="18" height="68" rx="3"/><path class="ln thin" d="M466 436 h10 M466 448 h10 M466 460 h10 M466 472 h10"/>' +
      '<text x="474" y="416" class="mu xs" text-anchor="end">' + tr("fokozatkapcsoló", "tap changer") + '</text></g>';
    // hűtés: radiátorok, ventilátorok, olaj- és levegőáram
    for (i = 0; i < 4; i++) ribs += '<rect class="w t" x="' + (618 + i * 13) + '" y="412" width="9" height="86" rx="2"/>';
    s += '<g data-p="cool"><rect class="w t" x="610" y="404" width="64" height="8" rx="2"/><rect class="w t" x="610" y="498" width="64" height="8" rx="2"/>' + ribs +
      '<circle class="w t" cx="696" cy="440" r="11"/><path class="ln thin" d="M688 432 L704 448 M704 432 L688 448"/><circle class="w t" cx="696" cy="476" r="11"/><path class="ln thin" d="M688 468 L704 484 M704 468 L688 484"/>' +
      '<path class="air hot" d="M610 410 H668"/><path class="air wat" d="M622 416 V496 M635 416 V496 M648 416 V496 M661 416 V496"/><path class="air wat" d="M668 502 H610"/>' +
      '<path class="air" d="M744 440 H674 M744 476 H674"/>' +
      '<text x="642" y="394" class="mu xs" text-anchor="middle">' + tr("hűtőradiátor", "radiator") + '</text><text x="710" y="504" class="mu xs" text-anchor="middle">' + tr("ventilátor", "fan") + '</text></g>';
    // 20 kV-os kapcsolóház és leágazások
    s += '<g data-p="lvsw"><path class="elb" d="M596 362 V340 H790 V376"/><path class="el" d="M596 362 V340 H790 V376"/><rect class="w" x="750" y="352" width="170" height="148" rx="3"/><path class="ln thin" d="M750 352 L835 336 L920 352"/>' +
      '<rect class="w m" x="762" y="372" width="146" height="8" rx="2"/>';
    for (i = 0; i < 6; i++) s += '<rect class="w t" x="' + (762 + i * 25) + '" y="392" width="21" height="100" rx="2"/><circle class="ln" cx="' + (772.5 + i * 25) + '" cy="414" r="5"/>';
    s += '<text x="835" y="326" class="mu xs" text-anchor="middle">' + tr("20 kV-os kapcsolóház", "20 kV switchgear house") + '</text><text x="690" y="332" class="mu xs" text-anchor="middle">20 kV</text></g>';
    s += '<g data-p="feed">';
    for (i = 0; i < 6; i++) { var yy = 526 + i * 6, xx = 772.5 + i * 25; s += '<path class="elb" d="M' + xx + " 492 V" + yy + " H1000" + '"/><path class="el" d="M' + xx + " 492 V" + yy + " H1000" + '"/>'; }
    s += '<text x="990" y="570" class="mu xs" text-anchor="end">' + tr("20 kV-os kábelek (leágazások)", "20 kV cables (feeders)") + '</text></g>';
    // földelőháló
    s += '<g data-p="earth"><path class="ln thin" d="M90 584 H910 M90 600 H910"/>';
    for (i = 0; i <= 10; i++) s += '<path class="ln thin" d="M' + (90 + i * 82) + " 584 V600" + '"/>';
    s += '<path class="ln thin" style="stroke-dasharray:3 3" d="M216 520 V584 M300 520 V584 M385 520 V584 M545 512 V584 M835 520 V584"/><text x="700" y="578" class="mu xs" text-anchor="middle">' + tr("földelőháló", "earthing grid") + '</text></g>';
    s += '<g data-p="dim"><text x="500" y="614" text-anchor="middle" class="mu xs">' + tr("A rajz nem méretarányos; egy mező és egy transzformátor látható, a három fázist egy vezető jelöli.", "Not to scale; one bay and one transformer are shown, the three phases as a single conductor.") + '</text></g>';
    return s;
  }

  // az aspektus minden kameránál 880 : 546 (≈ 1,612)
  var CAM = {
    all: [40, 30, 960, 595], line: [20, 110, 480, 298], swg: [120, 160, 480, 298], prot: [90, 300, 480, 298],
    trafo: [410, 310, 340, 211], oltc: [400, 340, 260, 161], cool: [520, 330, 340, 211], lv: [480, 280, 520, 323]
  };

  // ---------------------------------------------------------------- a lépések, magyarul és angolul
  function steps(st) {
    var p = T.subPhysics(st.v), off = p.off, pct = nf(p.pct, 0);
    var idle = tr("Nincs terhelés: a leágazásokon nem folyik terhelőáram, a transzformátor üresjárásban áll, csak az üresjárási veszteség (" + nf(p.p0, 0) + " kW) marad.", "No load: no load current flows in the feeders, the transformer stands idle on no-load, and only the no-load loss (" + nf(p.p0, 0) + " kW) remains.");
    var mva = function (x) { return nf(x, 1) + " MVA"; }, mw = function (x) { return nf(x, 1) + " MW"; };
    return [
      { id: "cycle", cam: "all", on: ["dim", "line", "hvbus", "disc", "brk", "ct", "prot", "trafo", "cons", "oltc", "cool", "lvsw", "feed", "earth"],
        title: tr("Az alállomás átalakítja és szétosztja a villamos energiát", "The substation transforms and distributes electricity"), kick: tr("A 120 / 20 kV-os alállomás", "The 120 / 20 kV substation"),
        text: tr("<p>Az alállomás a nagyfeszültségű átviteli vagy elosztóhálózat és a kisebb feszültségű elosztóhálózat találkozási pontja. A <b>bejövő távvezeték</b> a <b>gyűjtősínre</b> érkezik; a mező készülékei (<b>szakaszoló</b>, <b>megszakító</b>, <b>áramváltó</b>) kapcsolják, védik és mérik az áramkört. A <b>transzformátor</b> 120 kV-ról 20 kV-ra alakítja a feszültséget, és a <b>kapcsolóház</b> leágazásai a kisebb feszültségű hálózatra viszik tovább.</p><p>Az alállomás nem termel villamos energiát: az átvitelt irányítja, a hibát leválasztja, és a feszültséget szabályozza.</p>",
          "<p>The substation is where a high-voltage transmission or distribution network meets a lower-voltage distribution network. The <b>incoming line</b> arrives at the <b>busbar</b>; the devices of the bay (<b>disconnector</b>, <b>circuit breaker</b>, <b>current transformer</b>) switch, protect and measure the circuit. The <b>transformer</b> converts the voltage from 120 kV to 20 kV, and the feeders of the <b>switchgear house</b> carry it on to the lower-voltage network.</p><p>A substation does not generate electricity: it routes the flow, isolates faults and regulates the voltage.</p>"),
        calc: off ? idle : tr("A transzformátor most <b>" + mva(p.s) + "</b> látszólagos teljesítményt visz át (a névleges " + SN + " MVA <b>" + pct + " %</b>-a): ez <b>" + mw(p.p) + "</b> hatásos teljesítmény (cos φ = " + COSF + "), a hatásfok <b>" + nf(100 * p.eta, 2) + " %</b>.<small>S = névleges × terhelés; P = S · cos φ; η = P / (P + veszteség). Példagép, szemléltető.</small>",
          "The transformer now carries <b>" + mva(p.s) + "</b> of apparent power (<b>" + pct + " %</b> of the rated " + SN + " MVA): that is <b>" + mw(p.p) + "</b> of active power (cos φ = " + COSF + "), at an efficiency of <b>" + nf(100 * p.eta, 2) + " %</b>.<small>S = rating × loading; P = S · cos φ; η = P / (P + losses). Illustrative example machine.</small>") },
      { id: "line", cam: "line", on: ["line", "hvbus"],
        title: tr("A távvezeték a gyűjtősínre érkezik", "The line arrives at the busbar"), kick: tr("Bejövő vezeték és gyűjtősín", "Incoming line and busbar"),
        text: tr("<p>A távvezeték a rácsos oszlopról a <b>portálra</b> fut, ahol <b>szigetelők</b> választják el a feszültség alatt álló vezetőt a földelt acélszerkezettől. A <b>gyűjtősín</b> közös csomópont: a rá csatlakozó mezők mind ugyanazon a feszültségen vannak, és innen ágaznak le a készülékek.</p><p>A rajz egy vezetőt mutat, a valóságban három fázis van; a 120 kV a fázisok közötti (vonali) feszültség.</p>",
          "<p>The line runs from the lattice tower to the <b>gantry</b>, where <b>insulators</b> separate the live conductor from the earthed steelwork. The <b>busbar</b> is a common node: all bays connected to it are at the same voltage, and the devices branch off from it.</p><p>The drawing shows one conductor, in reality there are three phases; 120 kV is the phase-to-phase (line) voltage.</p>"),
        calc: off ? idle : tr("A vonali feszültség <b>" + UH + " kV</b> (fázisfeszültség <b>" + nf(p.uPh, 1) + " kV</b>); a most átvitt " + mva(p.s) + " teljesítményhez fázisonként <b>" + nf(p.iH, 0) + " A</b> tartozik.<small>I = S / (√3 · U). Szemléltető.</small>",
          "The line voltage is <b>" + UH + " kV</b> (phase voltage <b>" + nf(p.uPh, 1) + " kV</b>); the " + mva(p.s) + " now carried means <b>" + nf(p.iH, 0) + " A</b> per phase.<small>I = S / (√3 · U). Illustrative.</small>") },
      { id: "swg", cam: "swg", on: ["hvbus", "disc", "brk"],
        title: tr("A szakaszoló leválaszt, a megszakító kapcsol", "The disconnector isolates, the breaker switches"), kick: tr("Szakaszoló és megszakító", "Disconnector and circuit breaker"),
        text: tr("<p>A <b>szakaszoló</b> látható szakadást hoz létre, így a berendezés biztonságosan leválasztható és földelhető. <b>Terhelés alatt nem kapcsolható</b>: azt a <b>megszakító</b> végzi, amely a terhelőáramot és a zárlati áramot is meg tudja szakítani. A megszakító a védelem jelére kapcsol ki.</p><p>A kapcsolási sorrend biztonsági szabály: bekapcsoláskor előbb a szakaszoló zár, utána a megszakító; kikapcsoláskor fordítva.</p>",
          "<p>The <b>disconnector</b> creates a visible isolating gap, so the equipment can be isolated and earthed safely. It <b>must not be operated under load</b>: that is the job of the <b>circuit breaker</b>, which can interrupt both load current and fault current. The breaker opens on a signal from the protection.</p><p>The switching sequence is a safety rule: when closing, the disconnector closes first and then the breaker; when opening, the other way round.</p>"),
        calc: off ? idle : tr("Az üzemi áram most <b>" + nf(p.iH, 0) + " A</b> (a transzformátor névleges áramának <b>" + pct + " %</b>-a). A megszakítót a hálózat zárlati áramára kell méretezni; ez hálózatszámításból adódik, itt nem ábrázoljuk.<small>I = S / (√3 · U). A zárlati áram nincs megadva: nem találunk ki értéket.</small>",
          "The operating current is now <b>" + nf(p.iH, 0) + " A</b> (<b>" + pct + " %</b> of the transformer rated current). The breaker must be rated for the fault current of the network; that follows from a network calculation and is not shown here.<small>I = S / (√3 · U). The fault current is not given: no value is made up.</small>") },
      { id: "prot", cam: "prot", on: ["ct", "prot", "brk"],
        title: tr("Az áramváltó méri az áramot, a védelem dönt", "The current transformer measures, the protection decides"), kick: tr("Áramváltó és védelem", "Current transformer and protection"),
        text: tr("<p>Az <b>áramváltó</b> a nagy primer áramot kis, mérhető másodlagos árammá (itt amper nagyságrendűvé) alakítja, és elválasztja a mérőkört a nagyfeszültségtől. A <b>védelmi relé</b> ezt a jelet figyeli: ha az áram vagy a két oldal árainak aránya a beállított érték fölé megy (túláram-, differenciálvédelem), <b>kioldja a megszakítót</b>.</p><p>A védelem másodpercek tört része alatt leválasztja a hibás részt, hogy a hiba ne terjedjen tovább és ne okozzon nagyobb kárt.</p>",
          "<p>The <b>current transformer</b> converts the large primary current into a small, measurable secondary current (here of the order of an ampere) and isolates the measuring circuit from the high voltage. The <b>protection relay</b> watches this signal: if the current, or the ratio of the currents on the two sides, goes above the set value (overcurrent, differential protection), it <b>trips the circuit breaker</b>.</p><p>The protection isolates the faulty part within a fraction of a second, so that the fault does not spread and cause greater damage.</p>"),
        calc: off ? idle : tr("Az áramváltó áttétele <b>" + CTR + " / 1 A</b>: a <b>" + nf(p.iH, 0) + " A</b> primer áramból <b>" + nf(p.iCT, 2) + " A</b> másodlagos áram lesz a relén.<small>I_szekunder = I_primer / " + CTR + " (példa áttétel). A relé beállított értéke üzemeltetőfüggő, itt nincs megadva.</small>",
          "The current transformer ratio is <b>" + CTR + " / 1 A</b>: the <b>" + nf(p.iH, 0) + " A</b> primary current becomes <b>" + nf(p.iCT, 2) + " A</b> of secondary current at the relay.<small>I_secondary = I_primary / " + CTR + " (example ratio). The relay setting depends on the operator and is not given here.</small>") },
      { id: "trafo", cam: "trafo", on: ["trafo", "cons"],
        title: tr("A transzformátor 120 kV-ról 20 kV-ra alakít", "The transformer converts 120 kV to 20 kV"), kick: tr("Teljesítménytranszformátor", "Power transformer"),
        text: tr("<p>A transzformátor a <b>váltakozó feszültségű</b> villamos energiát a vasmagon át, a két tekercs menetszám-arányának megfelelően alakítja át. A teljesítmény (a veszteségektől eltekintve) megmarad, ezért a feszültség a hatodára csökken, az áram hatszorosára nő.</p><p>A tekercseket és a vasmagot <b>olaj</b> hűti és szigeteli. A <b>konzervátor</b> az olaj hőtágulását veszi fel, a <b>Buchholz-relé</b> a belső hibából keletkező gázt érzékeli, és jelez vagy kioldat.</p>",
          "<p>The transformer converts <b>alternating-voltage</b> electricity through the iron core, in proportion to the turns ratio of the two windings. Power is conserved (apart from losses), so the voltage falls to a sixth and the current rises sixfold.</p><p>The windings and the core are cooled and insulated by <b>oil</b>. The <b>conservator</b> takes up the thermal expansion of the oil, and the <b>Buchholz relay</b> detects gas produced by an internal fault and gives an alarm or trips.</p>"),
        calc: off ? idle : tr("A 120 kV-os oldalon <b>" + nf(p.iH, 0) + " A</b>, a 20 kV-os oldalon <b>" + nf(p.iL, 0) + " A</b> folyik (az arány " + nf(UH / UL, 0) + ")." + " Összes veszteség: <b>" + nf(p.ploss, 0) + " kW</b>, a hatásfok <b>" + nf(100 * p.eta, 2) + " %</b>.<small>I = S / (√3 · U); S = " + mva(p.s) + ". Veszteség = üresjárási (25 kW) + terhelési (150 kW · terhelés²). Példagép.</small>",
          "The current is <b>" + nf(p.iH, 0) + " A</b> on the 120 kV side and <b>" + nf(p.iL, 0) + " A</b> on the 20 kV side (ratio " + nf(UH / UL, 0) + "). Total loss: <b>" + nf(p.ploss, 0) + " kW</b>, efficiency <b>" + nf(100 * p.eta, 2) + " %</b>.<small>I = S / (√3 · U); S = " + mva(p.s) + ". Loss = no-load (25 kW) + load (150 kW · loading²). Example machine.</small>") },
      { id: "oltc", cam: "oltc", on: ["oltc", "trafo"], inset: "tap",
        title: tr("A fokozatkapcsoló a 20 kV-ot tartja", "The tap changer holds 20 kV"), kick: tr("Feszültségszabályozás", "Voltage regulation"),
        text: tr("<p>Terhelés alatt a transzformátor soros impedanciáján <b>feszültség esik</b>, így a 20 kV-os oldal feszültsége a terheléssel csökken. A <b>terhelés alatt kapcsolható fokozatkapcsoló</b> a nagyfeszültségű tekercs menetszámát változtatja, anélkül hogy a szolgáltatás megszakadna, és így a kisebb feszültségű sínt a névleges érték közelében tartja.</p><p>A szabályozót a feszültségszabályozó relé vezérli; egy lépés itt 1,25 % (21 állás, ±10 lépés).</p>",
          "<p>Under load, <b>voltage drops</b> across the series impedance of the transformer, so the 20 kV side voltage falls as the loading rises. The <b>on-load tap changer</b> changes the number of turns of the high-voltage winding without interrupting supply, and so keeps the lower-voltage busbar near its rated value.</p><p>The tap changer is driven by a voltage regulating relay; one step here is 1.25 % (21 positions, ±10 steps).</p>"),
        calc: off ? idle : tr("A terhelés <b>" + nf(p.dU, 1) + " %</b>-os feszültségesést okozna (" + nf(p.uNoTap, 2) + " kV); a fokozatkapcsoló <b>" + p.steps + " lépést</b> lép, így a sín feszültsége <b>" + nf(p.uReg, 2) + " kV</b>.<small>ΔU ≈ K · (u_r · cos φ + u_x · sin φ); u_k = " + UK + " %, u_r = " + nf(100 * PK / SN, 2) + " %. Közelítő képlet; a nagyfeszültségű oldal feszültsége állandó.</small>",
          "The loading would cause a voltage drop of <b>" + nf(p.dU, 1) + " %</b> (" + nf(p.uNoTap, 2) + " kV); the tap changer moves <b>" + p.steps + " steps</b>, so the busbar voltage is <b>" + nf(p.uReg, 2) + " kV</b>.<small>ΔU ≈ K · (u_r · cos φ + u_x · sin φ); u_k = " + UK + " %, u_r = " + nf(100 * PK / SN, 2) + " %. Approximate formula; the high-voltage side voltage is taken as constant.</small>") },
      { id: "cool", cam: "cool", on: ["cool", "trafo", "cons"], inset: "oil",
        title: tr("A veszteség hővé válik, a hűtés viszi el", "Losses turn into heat, cooling carries it away"), kick: tr("Veszteség és hűtés", "Losses and cooling"),
        text: tr("<p>A transzformátor vasmagjában <b>üresjárási veszteség</b> keletkezik (üzemben állandó), a tekercsekben <b>terhelési veszteség</b>, amely a terhelés négyzetével nő. Ez hővé válik: az <b>olaj</b> felmelegszik, felszáll a <b>radiátorokba</b>, ott a környezeti levegőnek adja át a hőt, lehűlve visszasüllyed. Nagyobb terhelésnél <b>ventilátorok</b> segítik a hűtést.</p><p>Az olaj hőmérsékletét figyelik: a jelzési és a kioldási szint a szigetelés élettartamát védi, az érték beállítás kérdése.</p>",
          "<p>In the core of the transformer there is <b>no-load loss</b> (constant in service), and in the windings <b>load loss</b>, which rises with the square of the loading. It turns into heat: the <b>oil</b> warms up, rises into the <b>radiators</b>, gives its heat to the ambient air there, and sinks back, cooled. At higher loading, <b>fans</b> help the cooling.</p><p>The oil temperature is monitored: the alarm and trip levels protect the life of the insulation, and their values are a matter of settings.</p>"),
        calc: tr("Az olaj teteje kb. <b>" + nf(p.top, 0) + " °C</b> (környezet " + TAMB + " °C + " + nf(p.dTop, 0) + " K). A veszteség <b>" + nf(p.ploss, 0) + " kW</b> hő: ebből <b>" + nf(p.p0, 0) + " kW</b> üresjárási, <b>" + nf(p.pcu, 0) + " kW</b> terhelési.<small>T_olaj = T_környezet + 55 K · ((1 + 6 · K²) / 7)^0,8; K = terhelés / névleges. Állandósult állapot (IEC-modell szerinti közelítés), a jelzési szint (" + ALARM + " °C) példa.</small>",
          "The top of the oil is at about <b>" + nf(p.top, 0) + " °C</b> (ambient " + TAMB + " °C + " + nf(p.dTop, 0) + " K). The loss is <b>" + nf(p.ploss, 0) + " kW</b> of heat: <b>" + nf(p.p0, 0) + " kW</b> no-load and <b>" + nf(p.pcu, 0) + " kW</b> load loss.<small>T_oil = T_ambient + 55 K · ((1 + 6 · K²) / 7)^0.8; K = loading / rating. Steady state (approximation after the IEC model); the alarm level (" + ALARM + " °C) is an example.</small>") },
      { id: "lv", cam: "lv", on: ["trafo", "lvsw", "feed", "earth"],
        title: tr("A 20 kV-os oldalról a leágazások viszik tovább", "The feeders carry it on from the 20 kV side"), kick: tr("Kapcsolóház, leágazások, földelés", "Switchgear, feeders, earthing"),
        text: tr("<p>A transzformátor a <b>20 kV-os gyűjtősínre</b> táplál a kapcsolóházban. Innen indulnak a <b>leágazások</b>: földkábelek, amelyek a fogyasztókat és a további középfeszültségű hálózatot látják el. Minden leágazásnak saját megszakítója és védelme van.</p><p>A kapcsolóház és az állomás minden fém része a <b>földelőhálóra</b> csatlakozik: hiba esetén ez korlátozza az érintési és lépésfeszültséget, és védi az embert. Ez az alállomás biztonságának alapja.</p>",
          "<p>The transformer feeds the <b>20 kV busbar</b> in the switchgear house. From there the <b>feeders</b> start: underground cables that supply consumers and the rest of the medium-voltage network. Every feeder has its own circuit breaker and protection.</p><p>All metal parts of the switchgear house and the station are connected to the <b>earthing grid</b>: in a fault it limits the touch and step voltages and protects people. This is the foundation of substation safety.</p>"),
        calc: off ? idle : tr("A 20 kV-os sínen <b>" + mw(p.p) + "</b> és <b>" + nf(p.iL, 0) + " A</b> folyik; ha a " + NFEED + " leágazás egyformán terhelt, egyenként kb. <b>" + nf(p.iFeed, 0) + " A</b> (" + nf(p.pFeed, 1) + " MW).<small>Feltevés: " + NFEED + " egyforma leágazás; a valóságban a terhelés nem egyenletes. Szemléltető.</small>",
          "<b>" + mw(p.p) + "</b> and <b>" + nf(p.iL, 0) + " A</b> flow on the 20 kV busbar; if the " + NFEED + " feeders are loaded equally, each carries about <b>" + nf(p.iFeed, 0) + " A</b> (" + nf(p.pFeed, 1) + " MW).<small>Assumption: " + NFEED + " identical feeders; in reality the loading is not even. Illustrative.</small>") }
    ];
  }

  // ---------------------------------------------------------------- beszúrt ábrák
  function tapInset(st) {
    var p = T.subPhysics(st.v), s = "", i, w = 11, x0 = 4, cur = p.tapPos;
    for (i = 1; i <= 2 * NTAP + 1; i++) {
      var on = i === cur, mid = i === NTAP + 1;
      s += '<rect x="' + (x0 + (i - 1) * w) + '" y="22" width="' + (w - 2) + '" height="22" rx="2" fill="' + (on ? "#ffd166" : mid ? "#5aa8ff" : "#2a3d45") + '" opacity="' + (on ? 1 : mid ? 0.7 : 0.9) + '"/>';
    }
    s += '<text x="' + (x0 + (NTAP) * w + (w - 2) / 2) + '" y="14" text-anchor="middle" fill="#5aa8ff" font-size="9" font-family="inherit">' + tr("közép", "neutral") + "</text>" +
      '<text x="' + (x0 + (cur - 1) * w + (w - 2) / 2) + '" y="58" text-anchor="middle" fill="#ffd166" font-size="10" font-weight="600" font-family="inherit">' + cur + "</text>" +
      '<text x="4" y="76" fill="#a3b6b1" font-size="9" font-family="inherit">' + tr("jobbra: magasabb feszültség a 20 kV-os sínen", "right: higher voltage on the 20 kV busbar") + "</text>" +
      '<text x="4" y="90" fill="#e9f1ee" font-size="10" font-family="inherit">' + tr("sín: ", "busbar: ") + nf(p.uReg, 2) + " kV · " + tr("fokozatkapcsoló nélkül: ", "without tap changer: ") + nf(p.uNoTap, 2) + " kV</text>";
    return "<h4>" + tr("Fokozatkapcsoló-állás (21 állású példa)", "Tap-changer position (21-position example)") + '</h4><svg viewBox="0 0 250 96">' + s + "</svg>";
  }
  function oilInset(st) {
    var p = T.subPhysics(st.v), x0 = 12, x1 = 238, tmin = 0, tmax = 110, s = "";
    var X = function (t) { return x0 + (x1 - x0) * (t - tmin) / (tmax - tmin); };
    s += '<rect x="' + x0 + '" y="26" width="' + (x1 - x0) + '" height="14" rx="3" fill="#2a3d45"/>' +
      '<rect x="' + X(TAMB) + '" y="26" width="' + Math.max(0, X(p.top) - X(TAMB)).toFixed(1) + '" height="14" rx="3" fill="' + (p.top >= ALARM ? "#ff9f6b" : "#ffd166") + '" opacity=".9"/>' +
      '<path d="M' + X(ALARM) + " 20 V46" + '" stroke="#ff9f6b" stroke-width="1.5" stroke-dasharray="3 2"/>' +
      '<text x="' + (X(ALARM) + 4) + '" y="14" text-anchor="end" fill="#ff9f6b" font-size="9" font-family="inherit">' + tr("jelzési szint (példa): ", "alarm level (example): ") + ALARM + " °C</text>" +
      '<text x="' + X(TAMB) + '" y="58" text-anchor="middle" fill="#a3b6b1" font-size="9" font-family="inherit">' + tr("környezet ", "ambient ") + TAMB + " °C</text>" +
      '<text x="' + Math.min(X(p.top), 214) + '" y="74" text-anchor="middle" fill="#e9f1ee" font-size="10" font-weight="600" font-family="inherit">' + tr("olaj teteje: ", "top oil: ") + nf(p.top, 0) + " °C</text>";
    return "<h4>" + tr("Az olaj hőmérséklete a terheléssel (állandósult állapot)", "Oil temperature with loading (steady state)") + '</h4><svg viewBox="0 0 250 82">' + s + "</svg>";
  }

  // a terhelés hajtja az áram- és hűtésanimáció sebességét; terhelés nélkül az áramlás áll
  function apply(st, c) {
    var p = T.subPhysics(st.v), svg = c.svg, q = clamp(st.v / PMAX, 0, 1);
    svg.style.setProperty("--ad", (p.off ? 0 : 3.6 - 1.8 * q).toFixed(2) + "s");
    svg.querySelectorAll(".air, .el").forEach(function (e) { e.style.animationPlayState = p.off || st.paused ? "paused" : ""; });
    svg.querySelectorAll(".el").forEach(function (e) { e.style.opacity = p.off ? "0.15" : ""; });
  }

  T.register("substation", {
    camBase: 880, cam: CAM, svg: subSvg, steps: steps, apply: apply,
    param: { min: 0, max: PMAX, step: 10, def: 70, hu: "Terhelés (a névleges %-a)", en: "Loading (% of rating)", fmt: function (v) { return nf(v, 0) + " %"; } },
    insets: [{ id: "tap", pos: "l", w: 250, dyn: true, html: tapInset }, { id: "oil", pos: "l", w: 250, dyn: true, html: oilInset }],
    aria: function () { return tr("Alállomás animált rajza, lépésenként nagyítva", "Animated drawing of a substation, zoomed step by step"); },
    src: function () { return tr("Szemléltető példagép: 120 / 20 kV-os, " + SN + " MVA-es transzformátoros alállomás, cos φ = " + COSF + ", u_k = " + UK + " %; nem egy konkrét alállomás adata.", "Illustrative example machine: 120 / 20 kV substation with a " + SN + " MVA transformer, cos φ = " + COSF + ", u_k = " + UK + " %; not data of a specific substation."); }
  });
})(typeof window !== "undefined" ? window : globalThis);
